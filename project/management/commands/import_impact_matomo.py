import csv

from django.core.management.base import BaseCommand

from project.impact import import_matomo


class Command(BaseCommand):
    help = (
        "Importe dans la mesure d'impact l'historique Matomo des pages de leviers consultées et des "
        "liens externes cliqués. Le fichier CSV a pour colonnes : date, project_id, land_type, land_id, "
        "page, visits (project_id pour les adresses de l'ancien système, sinon land_type et land_id ; "
        "page de la forme lien:<site> pour un clic). Chaque import remplace le précédent."
    )

    def add_arguments(self, parser):
        parser.add_argument("csv_path", help="Chemin du fichier CSV extrait des journaux Matomo")

    def handle(self, *args, **options):
        with open(options["csv_path"], newline="", encoding="utf-8") as fichier:
            bilan = import_matomo(csv.DictReader(fichier))
        for cle, nombre in bilan.items():
            self.stdout.write(f"{cle} : {nombre}")
        self.stdout.write(self.style.SUCCESS("Historique Matomo importé."))
