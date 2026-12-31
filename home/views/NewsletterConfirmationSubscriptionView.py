from django.shortcuts import render
from django.views.generic import FormView

from home.forms import NewsletterForm
from home.services import send_nwl_confirmation


class NewsletterConfirmationSubscriptionView(FormView):
    template_name = "home/partials/newsletter_confirm_subscription.html"
    form_class = NewsletterForm

    def form_valid(self, form):
        self.object = form.save()
        send_nwl_confirmation(self.object.id)
        return self.render_to_response(self.get_context_data())

    def form_invalid(self, form):
        # Adresse absente ou mal formée : le formulaire revient avec un message d'erreur (RGAA 11.10).
        # Les autres erreurs (champ piège, par exemple) gardent la réponse habituelle.
        email_codes = {error.code for error in form.errors.as_data().get("email", [])}
        if email_codes & {"required", "invalid"}:
            context = {
                "email_error": "Saisissez une adresse e-mail valide, par exemple : nom@domaine.fr",
                "email_value": form.data.get("email", ""),
            }
            return render(self.request, "home/partials/newsletter_email_form.html", context)
        return super().form_invalid(form)
