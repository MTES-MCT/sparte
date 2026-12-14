import django.core.validators
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("project", "0127_alter_historicalproject_target_2031_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="userlandpreference",
            name="target_2031_hectares",
            field=models.FloatField(
                blank=True,
                default=None,
                help_text="Renseigné si l'objectif a été saisi en hectares : il fait alors foi, target_2031 n'est que son équivalent en % au moment de la saisie.",
                null=True,
                validators=[django.core.validators.MinValueValidator(0)],
                verbose_name="Objectif 2031 saisi en hectares (consommation maximale 2021-2030)",
            ),
        ),
    ]
