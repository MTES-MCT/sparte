from django.conf import settings
from django.contrib.auth.signals import user_logged_in, user_login_failed
from django.dispatch import receiver

from users.login_throttle import record_failure, reset_failures
from utils.mattermost import Mattermost


@receiver(user_logged_in)
def on_login(sender, user, request, **kwargs):
    if user.is_staff or user.is_superuser:
        Mattermost(
            msg=f"[{user.email}]({settings.DOMAIN_URL}/admin/users/user/{user.id}/change) vient de se connecter au serveur {settings.DOMAIN_URL} ",  # noqa: E501
            channel=settings.MATTER_DEV_CHANNEL,
        ).send()


@receiver(user_login_failed)
def on_login_failed(sender, credentials, request=None, **kwargs):
    if username := credentials.get("username"):
        record_failure(request, username)


@receiver(user_logged_in)
def on_login_reset_failures(sender, user, request, **kwargs):
    reset_failures(request, user.email)
