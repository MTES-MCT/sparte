from django.conf import settings
from django.contrib import messages
from django.shortcuts import redirect
from django.urls import reverse_lazy
from django.views.generic import CreateView

from home.models import ContactForm
from home.services import deliver_contact_form_to_messages


class ContactView(CreateView):
    """Formulaire de contact, transmis à Messages (support de La Suite) côté serveur."""

    model = ContactForm
    template_name = "home/contact.html"
    success_url = reverse_lazy("home:contact")
    fields = ["email", "content"]

    def get_context_data(self, **kwargs):
        kwargs["contact_form_activated"] = settings.MESSAGES_WIDGET_ACTIVATED
        kwargs["team_email"] = settings.TEAM_EMAIL
        return super().get_context_data(**kwargs)

    def post(self, request, *args, **kwargs):
        if not settings.MESSAGES_WIDGET_ACTIVATED:
            return redirect(self.success_url)
        return super().post(request, *args, **kwargs)

    def form_valid(self, form):
        self.object = form.save()
        if deliver_contact_form_to_messages(self.object, referer=self.request.build_absolute_uri()):
            messages.success(
                self.request,
                "Merci pour votre message ! Nous vous répondrons par e-mail dans les meilleurs délais.",
            )
            return redirect(self.success_url)
        messages.error(
            self.request,
            "Votre message n'a pas pu être envoyé. Réessayez dans quelques instants "
            f"ou écrivez-nous à {settings.TEAM_EMAIL}.",
        )
        return self.render_to_response(self.get_context_data(form=form))
