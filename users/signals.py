from django.conf import settings
from django.contrib.auth.signals import user_logged_in
from django.db import transaction
from django.db.models import Q
from django.db.models.signals import pre_delete
from django.dispatch import receiver

from home.models import Newsletter
from project.models import ExportJob, Request
from users.models import User
from utils.emails import delete_brevo_contact
from utils.mattermost import Mattermost


@receiver(user_logged_in)
def on_login(sender, user, request, **kwargs):
    if user.is_staff or user.is_superuser:
        Mattermost(
            msg=f"[{user.email}]({settings.DOMAIN_URL}/admin/users/user/{user.id}/change) vient de se connecter au serveur {settings.DOMAIN_URL} ",  # noqa: E501
            channel=settings.MATTER_DEV_CHANNEL,
        ).send()


@receiver(pre_delete, sender=User)
def erase_personal_data(sender, instance: User, **kwargs):
    """
    Efface ce que la suppression du compte laisserait derrière elle : nom et adresse dans les
    demandes de téléchargement (gardées pour les statistiques), inscription à la lettre
    d'information, fichiers PDF et contact Brevo.
    """
    requests = Request.objects.filter(Q(user=instance) | Q(email__iexact=instance.email))
    request_ids = list(requests.values_list("pk", flat=True))
    files = [request.sent_file for request in requests.exclude(sent_file="").exclude(sent_file=None)]
    files += [job.pdf_file for job in ExportJob.objects.filter(user=instance).exclude(pdf_file="")]

    anonymous = {"first_name": None, "last_name": None, "email": "", "sent_file": ""}
    Request.objects.filter(pk__in=request_ids).update(**anonymous)
    Request.history.filter(id__in=request_ids).update(**anonymous)
    Newsletter.objects.filter(email__iexact=instance.email).delete()

    # Hors de la base : seulement une fois la suppression confirmée. « robust » : une panne du
    # stockage ou de Brevo est journalisée, sans empêcher la suppression du compte.
    email = instance.email
    for file in files:
        transaction.on_commit(lambda file=file: file.storage.delete(file.name), robust=True)
    transaction.on_commit(lambda: delete_brevo_contact(email), robust=True)
