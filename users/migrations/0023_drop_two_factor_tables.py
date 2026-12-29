from django.db import migrations


class Migration(migrations.Migration):
    """Supprime les tables de django-two-factor-auth et django-otp, qui ne sont plus installés.

    Leurs clés étrangères vers `users_user` empêcheraient sinon de supprimer un compte
    ayant encore un appareil enregistré.
    """

    dependencies = [
        ("users", "0022_clean_scot_main_land"),
    ]

    operations = [
        migrations.RunSQL(
            sql="""
                DROP TABLE IF EXISTS
                    otp_static_statictoken,
                    otp_static_staticdevice,
                    otp_totp_totpdevice,
                    two_factor_phonedevice;
            """,
            reverse_sql=migrations.RunSQL.noop,
        ),
    ]
