#!/bin/sh
# The first start of a gateway database: the role WAHA connects as. It makes the databases of its own
# namespace (CREATEDB) and is no superuser, so it reads no file and runs no program of this container.
set -eu
psql -v ON_ERROR_STOP=1 -U postgres -v password="$WAHA_DB_PASSWORD" <<'SQL'
create role waha login createdb password :'password';
SQL
