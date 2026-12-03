from django.core.management.base import BaseCommand

from project.impact import collect
from project.models.impact_fact import ImpactFact


class Command(BaseCommand):
    help = "Recalcule la mesure d'impact (table ImpactFact) à partir des sources du site."

    def handle(self, *args, **options):
        bilan = collect()
        for source, nombre in bilan.items():
            self.stdout.write(f"{ImpactFact.Source(source).label} : {nombre} faits")
        self.stdout.write(self.style.SUCCESS(f"Mesure d'impact recalculée : {sum(bilan.values())} faits."))
