from crispy_forms.utils import render_crispy_form
from django.test import SimpleTestCase

from users.forms import SignupForm


class FormLabelsTests(SimpleTestCase):
    """Le caractère obligatoire d'un champ est visible dans son étiquette (RGAA 11.10)."""

    def test_required_fields_are_marked_in_their_label(self):
        html = " ".join(render_crispy_form(SignupForm()).split())

        for label in ["Prénom", "Nom", "Mot de passe", "Confirmer le mot de passe"]:
            with self.subTest(label=label):
                self.assertIn(f"> {label} (obligatoire) <", html)
