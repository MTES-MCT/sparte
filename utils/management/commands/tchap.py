from django.core.management.base import BaseCommand

from utils.tchap import send_message


class Command(BaseCommand):
    """Envoie un message dans le salon Tchap de l'équipe."""

    help = "Envoie un message dans le salon Tchap de l'équipe (TCHAP_ROOM_ID par défaut)."

    def add_arguments(self, parser):
        parser.add_argument("--msg", type=str, default="Bonjour !", help="Message à envoyer")
        parser.add_argument(
            "--room",
            type=str,
            default=None,
            help="Identifiant d'un autre salon (!xxx:serveur) ; TCHAP_ROOM_ID par défaut",
        )

    def handle(self, *args, **options):
        # Ne jamais échouer : la commande est appelée par le hook de post-déploiement.
        if send_message(options["msg"], room_id=options["room"]):
            self.stdout.write("Message envoyé sur Tchap.")
        else:
            self.stdout.write("Message non envoyé sur Tchap (voir les journaux).")
