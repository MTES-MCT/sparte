# Variables d'environnement

Le projet utilise deux fichiers `.env` :

| Fichier | Description |
|---------|-------------|
| `.env` | Variables de l'application Django et des services Docker |
| `airflow/.env` | Variables d'Airflow et des connexions aux bases de données |

Les deux fichiers sont créés automatiquement par `make install` depuis leurs `.env.example` respectifs.

`make install` propose trois modes pour configurer les variables :

1. **Saisie interactive** : chaque variable à compléter est affichée avec sa description
2. **Import Vaultwarden** : importe les fichiers complets depuis deux secure notes Bitwarden/Vaultwarden
3. **Manuel** : compléter les fichiers `.env` soi-même

Les valeurs marquées `ASK_A_MAINTAINER` sont à demander à un mainteneur du projet.

## Vaultwarden

Pour utiliser l'import automatique, créer deux **secure notes** dans Vaultwarden contenant uniquement les variables secrètes (celles marquées `ASK_A_MAINTAINER`, `PICK_A_PASSWORD`, etc.) au format `KEY=VALUE` :

Exemple de contenu d'une note :

```
POSTGRES_PASSWORD=monmotdepasse
SECRET=une-cle-secrete
API_KEY_SENDINBLUE=xkeysib-...
PROCONNECT_SECRET=...
```

Les fichiers `.env` sont d'abord créés depuis `.env.example`, puis le script remplace les placeholders par les valeurs de Vaultwarden.

Le script demande :

1. **URL du serveur** Vaultwarden (ex: `https://vault.example.com`)
2. **Email + mot de passe** du compte Vaultwarden
3. **Lien ou ID** de chaque secure note — copiable depuis l'URL de la note dans Vaultwarden (ex: `https://vault.example.com/#/vault?itemId=xxxx-xxxx`)

Prérequis : [Bitwarden CLI](https://bitwarden.com/help/cli/) (`bw`) installé (`brew install bitwarden-cli`).

---

# `.env` — Application

## Application

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `ENVIRONMENT` | Environnement d'exécution : `local`, `staging`, `prod` | `local` |
| `SECRET` | Clé secrète Django | `CREATE_A_SECRET_KEY` |
| `DEBUG` | Activer le mode debug Django | `1` |
| `ALLOWED_HOSTS` | Hôtes autorisés à se connecter | `127.0.0.1,localhost,django,host.docker.internal` |
| `DOMAIN_URL` | URL de l'application | `http://localhost:8080/` |

## Base de données

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `POSTGRES_DB` | Nom de la base de données | `postgres` |
| `POSTGRES_USER` | Utilisateur PostgreSQL | `postgres` |
| `POSTGRES_PASSWORD` | Mot de passe PostgreSQL | `PICK_A_PASSWORD` |
| `POSTGRES_HOST` | Hôte PostgreSQL (`db` dans Docker) | `db` |
| `DATABASE_URL` | URL de connexion complète (construit à partir des variables ci-dessus) | `postgis://postgres:...@db:5432/postgres` |
| `DB_LOGGING_LEVEL` | Niveau de log de la base de données | `WARNING` |

## Redis

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `SCALINGO_REDIS_URL` | URL Redis | `redis://redis:6379/0` |
| `USE_REDIS` | `0` coupe tout accès à Redis : le site est servi sans cache (cache factice) et `SCALINGO_REDIS_URL` n'est plus lue. À poser pendant une panne ou une maintenance de l'addon | `1`, sauf en `local` (`0`) |

## Stockage S3

En local, un S3 compatible (versitygw) tourne dans Docker sur le port 7070.

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `AWS_ACCESS_KEY_ID` | Clé d'accès S3 | `localaccess` |
| `AWS_SECRET_ACCESS_KEY` | Clé secrète S3 | `localsecret` |
| `AWS_STORAGE_BUCKET_NAME` | Nom du bucket | `sparte-local` |
| `AWS_S3_REGION_NAME` | Région S3 | `us-east-1` |
| `AWS_S3_ENDPOINT_URL` | URL du endpoint S3 | `http://s3:7070` |
| `AWS_LOCATION` | Préfixe dans le bucket (évite les collisions entre instances) | `local` |
| `AWS_S3_USE_PROXY` | `1` fait transiter les tuiles vectorielles et GeoJSON du bucket Airflow par le proxy Django `/s3/…` (plateformes où le bucket n'est pas joignable depuis le navigateur, ex. IGN-MUT). L'accès S3 est signé avec `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` si renseignées, anonyme sinon | `0` |
| `LOCAL_FILE_DIRECTORY` | Répertoire local pour les fichiers (shapefiles, etc.) | `public_data/local_data` |

## Email

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `EMAIL_ENGINE` | Backend d'envoi : `local` (fichiers) ou `sendinblue` | `local` |
| `API_KEY_SENDINBLUE` | Clé API Sendinblue (Brevo) | `ASK_A_MAINTAINER` |
| `EMAIL_SMTP_KEY` | Clé SMTP Sendinblue | `ASK_A_MAINTAINER` |
| `EMAIL_HOST_USER` | Adresse email de l'expéditeur SMTP | `YOUR_EMAIL` |
| `DEFAULT_FROM_EMAIL` | Adresse email par défaut pour les envois | `YOUR_EMAIL` |
| `EMAIL_FILE_PATH` | Répertoire de stockage des emails en mode `local` | `emails/` |

## Messages (support, La Suite de l'ANCT)

Le widget de contact et le formulaire de la page `/contact` transmettent les messages à la boîte de support Messages.

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `MESSAGES_WIDGET_ACTIVATED` | Afficher le widget Messages et transmettre le formulaire de contact à Messages (sinon, la page de contact renvoie vers `TEAM_EMAIL`) | `0` |
| `MESSAGES_WIDGET_API` | Adresse de l'API inbound widget de Messages | `https://support.incubateur.net/api/v1.0/inbound/widget/` |
| `MESSAGES_WIDGET_CHANNEL` | Identifiant du canal Messages qui reçoit les messages | `231af05a-312a-4e24-be81-3356be8603f9` |
| `FAQ_URL` | Lien « Centre d'aide » de l'en-tête et du pied de page | `/aide/` |

## Analytics

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `MATOMO_ACTIVATE` | Activer le tracking Matomo | `0` |
| `GOOGLE_ADWORDS_ACTIVATE` | Activer les Google Tags | `0` |

## Export

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `EXPORT_SERVER_URL` | URL du serveur d'export PDF | `http://export-server:3000` |
| `EXPORT_BASE_URL` | URL de base utilisée par le serveur d'export pour accéder à Django | `http://django:8080` |

## Notifications

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `MATTERMOST_WEBHOOK` | URL du webhook Mattermost | _(webhook par défaut)_ |
| `ALERT_DIAG_MEDIUM` | Canal d'alerte diagnostics bloqués : `mattermost`, `email`, `both` | `both` |
| `ALERT_DIAG_EMAIL_RECIPIENTS` | Destinataires email des alertes | `YOUR_EMAIL` |
| `ALERT_DIAG_MATTERMOST_RECIPIENTS` | Destinataire Mattermost (`@user` ou `~channel`) | `@YOUR_MATTERMOST_USERNAME` |

## Sécurité

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `USE_SRI` | Ajouter `integrity`/`crossorigin` aux feuilles de style incluses par `{% sri_static %}` (django-sri). Demande les fichiers statiques sur disque (bundle webpack construit puis `collectstatic`) : `0` en local, `1` en staging et production (défaut : actif hors `DEBUG`) | `0` |
| `USE_CSP` | Émettre l'en-tête Content-Security-Policy (politique dans `config/csp.py`). Hors `ENVIRONMENT=local`, aucune source HTTP n'est autorisée et `upgrade-insecure-requests` est ajouté ; en local, le serveur de développement webpack (`http://localhost:3000`) et le S3 local sont tolérés (défaut : actif hors `DEBUG`) | `1` |
| `USE_CSP_REPORT_ONLY` | Envoyer la politique dans `Content-Security-Policy-Report-Only` : les violations sont signalées dans la console du navigateur sans être bloquées (déploiement progressif) | `0` |
| `CONTENT_SECURITY_POLICY_REPORT_URI` | Adresse où le navigateur envoie les rapports de violation CSP (directive `report-uri`), par exemple l'endpoint « security » du projet Sentry (`https://sentry.incubateur.net/api/21/security/?sentry_key=<clé>`). Vide : les violations ne sont visibles que dans la console du navigateur | vide |
| `ADMIN_PROCONNECT_MFA` | Réserver l'administration aux connexions ProConnect avec double authentification. Ferme alors la connexion à l'administration par mot de passe : chaque administrateur doit avoir un compte ProConnect avec la même adresse e-mail | `0` |
| `BLOCKED_ROBOTS` | Robots refusés (403), séparés par des virgules et reconnus à leur user-agent. Vide : aucun robot n'est bloqué | `ExaSearchBot` |

## ProConnect (OIDC)

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `PROCONNECT_DOMAIN` | Domaine ProConnect | `ASK_A_MAINTAINER` |
| `PROCONNECT_CLIENT_ID` | Client ID ProConnect | `ASK_A_MAINTAINER` |
| `PROCONNECT_SECRET` | Secret ProConnect | `ASK_A_MAINTAINER` |

## Variables Scalingo (production)

Ces variables sont gérées automatiquement sur Scalingo.

| Variable | Description |
|----------|-------------|
| `DISABLE_COLLECTSTATIC` | Requis pour déployer correctement les buildpacks |
| `GDAL_DATA` | Requis pour le buildpack GeoDjango |
| `LD_LIBRARY_PATH` | Requis pour le buildpack GeoDjango |
| `PROJ_LIB` | Requis pour le buildpack GeoDjango |
| `SCALINGO_POSTGRESQL_URL` | Ajouté automatiquement avec l'addon PostgreSQL |
| `SCALINGO_REDIS_URL` | Ajouté automatiquement avec l'addon Redis |

---

# `airflow/.env` — Airflow

## Airflow

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `ENVIRONMENT` | Environnement : `dev`, `staging`, `prod` | `dev` |
| `AIRFLOW_HOME` | Répertoire d'installation Airflow | `/usr/local/airflow` |
| `AIRFLOW__CORE__TEST_CONNECTION` | Activer le test de connexion dans l'UI | `Enabled` |
| `AIRFLOW__SCHEDULER__DAG_DIR_LIST_INTERVAL` | Intervalle de scan des DAGs (secondes) | `3` |
| `AIRFLOW__SCHEDULER__SCHEDULE_AFTER_TASK_EXECUTION` | Relancer le scheduler après chaque tâche | `False` |
| `AIRFLOW__WEBSERVER__UPDATE_FAB_PERMS` | Mettre à jour les permissions FAB au démarrage | `True` |
| `AIRFLOW__CORE__ENABLE_XCOM_PICKLING` | Activer le pickling pour les XCom | `True` |
| `OBJC_DISABLE_INITIALIZE_FORK_SAFETY` | Contourner un crash macOS avec le fork | `YES` |

## S3 (Scaleway)

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `AIRFLOW_S3_BUCKET_NAME` | Nom du bucket S3 Airflow | `ASK_A_MAINTAINER` |
| `AIRFLOW_S3_APP_BUCKET_NAME` | Nom du bucket S3 de l'application | `ASK_A_MAINTAINER` |
| `AIRFLOW_S3_LOGIN` | Clé d'accès S3 | `ASK_A_MAINTAINER` |
| `AIRFLOW_S3_PASSWORD` | Clé secrète S3 | `ASK_A_MAINTAINER` |
| `AIRFLOW_S3_ENDPOINT` | URL du endpoint S3 | `https://s3.fr-par.scw.cloud` |
| `AIRFLOW_S3_REGION_NAME` | Région S3 | `fr-par` |

## Bases de données

Airflow se connecte à plusieurs bases de données pour les pipelines DBT.

### Matomo

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `MATOMO_DB_NAME` | Nom de la base | `ASK_A_MAINTAINER` |
| `MATOMO_DB_USER` | Utilisateur | `ASK_A_MAINTAINER` |
| `MATOMO_DB_PASSWORD` | Mot de passe | `ASK_A_MAINTAINER` |
| `MATOMO_DB_HOST` | Hôte | `ASK_A_MAINTAINER` |
| `MATOMO_DB_PORT` | Port | `ASK_A_MAINTAINER` |
| `MATOMO_DB_SCHEMA` | Schéma | `matomo` |

### DBT (base de transformation)

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `DBT_DB_NAME` | Nom de la base | `ASK_A_MAINTAINER` |
| `DBT_DB_USER` | Utilisateur | `ASK_A_MAINTAINER` |
| `DBT_DB_PASSWORD` | Mot de passe | `ASK_A_MAINTAINER` |
| `DBT_DB_HOST` | Hôte | `ASK_A_MAINTAINER` |
| `DBT_DB_PORT` | Port | `ASK_A_MAINTAINER` |
| `DBT_DB_SCHEMA` | Schéma | `public` |

### Dev (Django local)

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `DEV_DB_NAME` | Nom de la base | `synthese` |
| `DEV_DB_USER` | Utilisateur | `postgres` |
| `DEV_DB_PASSWORD` | Mot de passe | `postgres` |
| `DEV_DB_HOST` | Hôte | `host.docker.internal` |
| `DEV_DB_PORT` | Port | `5432` |
| `DEV_DB_SCHEMA` | Schéma | `public` |

### Staging

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `STAGING_DB_NAME` | Nom de la base | `ASK_A_MAINTAINER` |
| `STAGING_DB_USER` | Utilisateur | `ASK_A_MAINTAINER` |
| `STAGING_DB_PASSWORD` | Mot de passe | `ASK_A_MAINTAINER` |
| `STAGING_DB_HOST` | Hôte | `ASK_A_MAINTAINER` |
| `STAGING_DB_PORT` | Port | `ASK_A_MAINTAINER` |
| `STAGING_DB_SCHEMA` | Schéma | `public` |

### Production

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `PROD_DB_NAME` | Nom de la base | `ASK_A_MAINTAINER` |
| `PROD_DB_USER` | Utilisateur | `ASK_A_MAINTAINER` |
| `PROD_DB_PASSWORD` | Mot de passe | `ASK_A_MAINTAINER` |
| `PROD_DB_HOST` | Hôte | `ASK_A_MAINTAINER` |
| `PROD_DB_PORT` | Port | `ASK_A_MAINTAINER` |
| `PROD_DB_SCHEMA` | Schéma | `public` |

## Notifications

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `MATTERMOST_WEBHOOK_URL` | URL du webhook Mattermost | `ASK_A_MAINTAINER` |
| `MATTERMOST_CHANNEL` | Canal ou utilisateur Mattermost | `@YOUR_MATTERMOST_USERNAME` |

## Data.gouv

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `DATA_GOUV_API_KEY` | Clé API data.gouv.fr | `ASK_A_MAINTAINER` |
| `DATA_GOUV_API_ENDPOINT` | URL de l'API data.gouv.fr | `https://demo.data.gouv.fr/api/1` |
| `DATA_GOUV_ORGANIZATION_ID` | Identifiant de l'organisation | `ASK_A_MAINTAINER` |

## GitHub OAuth

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `GITHUB_OAUTH_APP_ID` | Client ID de l'app OAuth GitHub | `ASK_A_MAINTAINER` |
| `GITHUB_OAUTH_APP_SECRET` | Secret de l'app OAuth GitHub | `ASK_A_MAINTAINER` |

## Brevo

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `BREVO_API_KEY` | Clé API Brevo (ex-Sendinblue) | `ASK_A_MAINTAINER` |
