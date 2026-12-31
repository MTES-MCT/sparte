from django import forms
from django.contrib.auth.forms import (
    AuthenticationForm,
    PasswordResetForm,
    UserChangeForm,
    UserCreationForm,
)
from django.contrib.auth.password_validation import validate_password
from django.urls import reverse
from django.utils.safestring import mark_safe

from utils.antispam import AntispamFormMixin

from .login_throttle import is_blocked
from .models import User

# Format attendu et exemple de saisie des adresses électroniques (RGAA 11.10 et 11.11)
EMAIL_HELP_TEXT = "Format attendu : nom@domaine.fr"
EMAIL_ERROR_MESSAGES = {"invalid": "Saisissez une adresse e-mail valide, par exemple : nom@domaine.fr"}


class CustomUserCreationForm(UserCreationForm):
    class Meta:
        model = User
        fields = ("email",)


class CustomUserChangeForm(UserChangeForm):
    class Meta:
        model = User
        fields = ("email",)


class SignupForm(AntispamFormMixin, forms.ModelForm):
    accept_privacy = forms.BooleanField(label="", required=True)
    password1 = forms.CharField(
        label="Mot de passe",
        # règles du mot de passe dans le libellé (texte d'aide fr-hint-text), donc reliées au champ
        help_text=(
            "Votre mot de passe doit contenir : 12 caractères minimum, "
            "1 caractère spécial minimum, 1 chiffre minimum."
        ),
        widget=forms.PasswordInput(attrs={"autocomplete": "new-password"}),
        validators=[validate_password],
        max_length=50,
    )
    password2 = forms.CharField(
        label="Confirmer le mot de passe",
        widget=forms.PasswordInput(attrs={"autocomplete": "new-password"}),
        max_length=50,
    )

    class Meta:
        model = User
        widgets = {
            "first_name": forms.TextInput(attrs={"autocomplete": "given-name"}),
            "last_name": forms.TextInput(attrs={"autocomplete": "family-name"}),
            "email": forms.EmailInput(attrs={"autocomplete": "email"}),
        }
        help_texts = {"email": EMAIL_HELP_TEXT}
        fields = (
            "first_name",
            "last_name",
            "email",
            "password1",
            "password2",
            "accept_privacy",
        )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["email"].error_messages.update(EMAIL_ERROR_MESSAGES)
        privacy_url = reverse("home:privacy")
        self.fields["accept_privacy"].label = mark_safe(
            (
                "En validant mon inscription, j'accepte la "
                f'<a href="{privacy_url}" target="_blank" rel="noopener" '
                'title="politique de confidentialité - nouvelle fenêtre">'
                "politique de confidentialité</a>"
            )
        )

    def clean(self):
        """
        Verify both passwords match.
        """
        cleaned_data = super().clean()
        password1 = cleaned_data.get("password1")
        password2 = cleaned_data.get("password2")

        if password1 is not None and password1 != password2:
            self.add_error("password2", "Les mots de passe ne sont pas identiques")

        return cleaned_data

    def save(self, commit=True):
        user = super().save(commit=False)
        user.set_password(self.cleaned_data.get("password1"))
        if commit:
            user.save()
        return user


class SigninForm(AuthenticationForm):
    username = forms.EmailField(
        label="Adresse électronique",
        help_text=EMAIL_HELP_TEXT,
        error_messages=EMAIL_ERROR_MESSAGES,
        widget=forms.EmailInput(attrs={"autocomplete": "email"}),
    )
    password = forms.CharField(
        label="Mot de passe",
        widget=forms.PasswordInput(attrs={"autocomplete": "current-password"}),
        max_length=50,
    )

    def get_invalid_login_error(self):
        if is_blocked(self.cleaned_data["username"]):
            return forms.ValidationError(
                "Trop de tentatives de connexion. Réessayez dans 15 minutes ou connectez-vous avec ProConnect.",
                code="too_many_attempts",
            )
        return super().get_invalid_login_error()


class UpdatePasswordForm(forms.Form):
    old_password = forms.CharField(
        label="Mot de passe actuel", widget=forms.PasswordInput(attrs={"autocomplete": "current-password"})
    )
    new_password = forms.CharField(
        label="Nouveau mot de passe",
        widget=forms.PasswordInput(attrs={"autocomplete": "new-password"}),
        validators=[validate_password],
    )
    new_password2 = forms.CharField(
        label="Confirmer votre nouveau mot de passe",
        widget=forms.PasswordInput(attrs={"autocomplete": "new-password"}),
    )

    def __init__(self, *args, **kwargs):
        self.user = kwargs.pop("user")
        super().__init__(*args, **kwargs)

    def clean(self):
        cleaned_data = super().clean()
        old_password = cleaned_data.get("old_password")
        new_password = cleaned_data.get("new_password")
        new_password2 = cleaned_data.get("new_password2")
        if not self.user.check_password(old_password):
            self.add_error("old_password", "Ancien mot de passe incorrecte.")
        if new_password is None:
            self.add_error("new_password", "Votre mot de passe ne doit pas être vide.")
        if new_password != new_password2:
            self.add_error("new_password2", "Les mots de passe ne sont pas identiques")
        return cleaned_data

    def save(self):
        passwrd = self.cleaned_data.get("new_password")
        self.user.set_password(passwrd)
        self.user.save()
        return self.user


class CustomPasswordResetForm(PasswordResetForm):
    """
    Les comptes créés via ProConnect n'ont pas de mot de passe utilisable et sont
    ignorés par le formulaire de Django : on leur envoie à la place un e-mail les
    invitant à se connecter avec ProConnect.
    """

    proconnect_subject_template_name = "users/password_reset_proconnect_subject.txt"
    proconnect_email_template_name = "users/password_reset_proconnect_email.txt"
    proconnect_html_email_template_name = "users/password_reset_proconnect_email.html"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["email"].help_text = EMAIL_HELP_TEXT
        self.fields["email"].error_messages.update(EMAIL_ERROR_MESSAGES)

    def get_proconnect_users(self, email):
        users = User.objects.filter(email__iexact=email, is_active=True, proconnect=True)
        return (u for u in users if not u.has_usable_password())

    def save(self, from_email=None, extra_email_context=None, **kwargs):
        super().save(from_email=from_email, extra_email_context=extra_email_context, **kwargs)
        for user in self.get_proconnect_users(self.cleaned_data["email"]):
            context = {"email": user.email, "user": user, **(extra_email_context or {})}
            self.send_mail(
                self.proconnect_subject_template_name,
                self.proconnect_email_template_name,
                context,
                from_email,
                user.email,
                html_email_template_name=self.proconnect_html_email_template_name,
            )


class ProfileFormBase(forms.ModelForm):
    def clean(self):
        cleaned_data = super().clean()
        organism = cleaned_data.get("organism")

        # Validation pour le champ function/service en fonction de l'organisme
        if organism:
            if organism in [User.ORGANISM.COMMUNE, User.ORGANISM.EPCI, User.ORGANISM.SCOT]:
                if not cleaned_data.get("function"):
                    self.add_error("function", "Ce champ est obligatoire pour ce type d'organisme")
            elif organism in [User.ORGANISM.SERVICES_REGIONAUX, User.ORGANISM.SERVICES_DEPARTEMENTAUX]:
                if not cleaned_data.get("service"):
                    self.add_error("service", "Ce champ est obligatoire pour ce type d'organisme")

        # Validation pour les champs cachés
        if not cleaned_data.get("main_land_id"):
            self.add_error("main_land_id", "Vous devez sélectionner un territoire")
        if not cleaned_data.get("main_land_type"):
            self.add_error("main_land_type", "Le type de territoire est obligatoire")

        return cleaned_data

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["organism"].required = True
        self.fields["main_land_id"].required = True
        self.fields["main_land_type"].required = True


class ProfileCompletionForm(ProfileFormBase):
    class Meta:
        model = User
        fields = (
            "organism",
            "function",
            "service",
            "main_land_type",
            "main_land_id",
        )
        widgets = {
            "organism": forms.Select(),
            "function": forms.Select(),
            "service": forms.Select(),
            "main_land_type": forms.Select(),
            "main_land_id": forms.TextInput(),
        }


class ProfileForm(ProfileFormBase):
    class Meta:
        model = User
        fields = (
            "first_name",
            "last_name",
            "organism",
            "function",
            "service",
            "main_land_type",
            "main_land_id",
        )
        widgets = {
            "first_name": forms.TextInput(attrs={"autocomplete": "given-name"}),
            "last_name": forms.TextInput(attrs={"autocomplete": "family-name"}),
            "organism": forms.Select(),
            "function": forms.Select(),
            "service": forms.Select(),
            "main_land_type": forms.Select(),
            "main_land_id": forms.TextInput(),
        }
