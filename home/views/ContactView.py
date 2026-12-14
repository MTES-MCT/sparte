from django.conf import settings
from django.views.generic import TemplateView


class ContactView(TemplateView):
    """Page de contact : renvoie vers la fenêtre Messages du site, ou vers l'e-mail de l'équipe."""

    template_name = "home/contact.html"

    def get_context_data(self, **kwargs):
        kwargs["messages_widget_activated"] = settings.MESSAGES_WIDGET_ACTIVATED
        kwargs["team_email"] = settings.TEAM_EMAIL
        return super().get_context_data(**kwargs)
