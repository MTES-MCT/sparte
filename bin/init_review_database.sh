#!/bin/bash

# Ensure the APP environment variable is set, otherwise exit with an error message
: "${APP?Need to set APP}"
echo "APP=$APP"

# Ensure the STAGING_DATABASE_URL environment variable is set, otherwise exit with an error message
: "${STAGING_DATABASE_URL?STAGING_DATABASE_URL is not set}"
echo "STAGING_DATABASE_UR is set"

# Une adresse de connexion ne contient jamais d'espace. On retire ceux qui se sont
# glissés dans la variable : un espace en tête du mot de passe coupait l'adresse en
# deux arguments, et pg_dump s'arrêtait sur « too many command-line arguments ».
# L'adresse contient un mot de passe : ne jamais l'afficher.
staging_database_url="${STAGING_DATABASE_URL//[[:space:]]/}"
if [[ "$staging_database_url" != "$STAGING_DATABASE_URL" ]]; then
    echo "Attention : STAGING_DATABASE_URL contient des espaces, ils sont ignorés"
fi

# Check if the APP variable contains the substring "-pr". If not, print a message and exit
if [[ $APP != *-pr* ]]; then
    echo "Not a PR"
    exit 1
fi
echo "Inside PR detected"

echo "Get postgresql client"

# temp fix while scalingo fix it
export PATH=/app/bin:$PATH

dbclient-fetcher postgresql 18
psql_version=$(psql --version | awk '{print $3}')
echo "psql version=$psql_version"

echo "Drop all tables"
# Drop all tables in the 'public' schema of the database specified by DATABASE_URL
psql -t -c "select 'drop table if exists \"' || tablename || '\" cascade;'
            from pg_tables
            where schemaname = 'public'; " "$DATABASE_URL" | psql "$DATABASE_URL"


echo "Dump and restore at once"
# Dump the staging database and restore it to the target database
# -x: Do not dump any privilege information
# -O: Do not set ownership for the dumped objects
# --if-exists: Use conditional statements to drop objects if they exist
# --clean: Clean (drop) database objects before recreating them
#
# Les tables de données (public_data_*, l'essentiel des 11 Go) sont créées « UNLOGGED » :
# PostgreSQL n'écrit alors leur contenu qu'une fois, sans le doubler dans son journal, qui
# remplissait le disque d'une base neuve avant la fin de la copie (« No space left on
# device »). Contrepartie, acceptable pour une review app : ces tables sont vidées si le
# serveur PostgreSQL s'arrête brutalement. Les autres tables restent normales : une
# migration doit pouvoir créer une clé étrangère vers elles.
pg_dump -x -O --if-exists --clean "$staging_database_url" \
    | sed 's/^CREATE TABLE public\.public_data_/CREATE UNLOGGED TABLE public.public_data_/' \
    | psql "$DATABASE_URL"
copy_status=("${PIPESTATUS[@]}")

# Sans ce contrôle, un pg_dump en échec laissait le script continuer : les migrations
# créaient alors les tables dans une base vide et le déploiement passait pour réussi.
# Seuls sont détectés l'échec de pg_dump et l'échec de connexion de psql. Une erreur
# SQL isolée pendant le rechargement n'arrête pas psql : ON_ERROR_STOP n'est pas
# activé, car rien ne garantit qu'un rechargement complet passe sans aucune erreur.
if [[ ${copy_status[0]} -ne 0 || ${copy_status[2]} -ne 0 ]]; then
    echo "ERREUR : la copie de la base de staging a échoué (code de sortie de pg_dump : ${copy_status[0]}, de psql : ${copy_status[2]})" >&2
    echo "La base de la review app est vide ou incomplète : arrêt avant les migrations" >&2
    exit 1
fi

echo "Trigger classical post deployment script"
source bin/post_deploy_hook.sh
