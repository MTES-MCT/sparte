def add_connected_user_to_context(request):
    # Une page d'erreur peut être rendue sans passer par le middleware d'authentification
    # (fichier statique introuvable servi par runserver, erreur avant le middleware) :
    # la requête n'a alors pas d'attribut user.
    user = getattr(request, "user", None)
    if user:
        return {
            "user": user,
            "is_staff": user.is_staff,
        }
    else:
        return dict()
