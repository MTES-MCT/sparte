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
        label="Mot de passe", widget=forms.PasswordInput(), validators=[validate_password], max_length=50
    )
    password2 = forms.CharField(
        label="Confirmer le mot de passe",
        widget=forms.PasswordInput(),
        max_length=50,
    )

    class Meta:
        model = User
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
        privacy_url = reverse("home:privacy")
        self.fields["accept_privacy"].label = mark_safe(
            (
                "En validant mon inscription, j'accepte la "
                f'<a href="{privacy_url}" target="_blank" rel="noopener">'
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
        label="Adresse E-mail",
        widget=forms.TextInput(attrs={"class": "form-control"}),
    )
    password = forms.CharField(
        label="Mot de passe",
        widget=forms.PasswordInput(attrs={"class": "form-control"}),
        max_length=50,
    )

    def get_invalid_login_error(self):
        if is_blocked(self.request, self.cleaned_data["username"]):
            return forms.ValidationError(
                "Trop de tentatives de connexion. Réessayez dans 15 minutes ou connectez-vous avec ProConnect.",
                code="too_many_attempts",
            )
        return super().get_invalid_login_error()


class UpdatePasswordForm(forms.Form):
    old_password = forms.CharField(label="Mot de passe actuel", widget=forms.PasswordInput())
    new_password = forms.CharField(
        label="Nouveau mot de passe",
        widget=forms.PasswordInput(),
        validators=[validate_password],
    )
    new_password2 = forms.CharField(
        label="Confirmer votre nouveau mot de passe",
        widget=forms.PasswordInput(),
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
            "organism": forms.Select(attrs={"class": "form-select"}),
            "function": forms.Select(attrs={"class": "form-select"}),
            "service": forms.Select(attrs={"class": "form-select"}),
            "main_land_type": forms.Select(attrs={"class": "form-select"}),
            "main_land_id": forms.TextInput(attrs={"class": "form-control"}),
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
            "first_name": forms.TextInput(attrs={"class": "form-control"}),
            "last_name": forms.TextInput(attrs={"class": "form-control"}),
            "organism": forms.Select(attrs={"class": "form-select"}),
            "function": forms.Select(attrs={"class": "form-select"}),
            "service": forms.Select(attrs={"class": "form-select"}),
            "main_land_type": forms.Select(attrs={"class": "form-select"}),
            "main_land_id": forms.TextInput(attrs={"class": "form-control"}),
        }
