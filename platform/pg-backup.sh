#!/usr/bin/env bash
# Dump of matchima before core v2 applies migrations (migrate=1; matchima, 13 Dec 2026).
# platform/pg-backup.sh (in the burapha umbrella until 18 Dec 2026), installed on Terra as /usr/local/bin/matchima-pg-backup.sh; core runs it as user burapha and reads the
# dump's path from the last line. The nightly pg_dumpall of akashic-postgres covers this database too.
#
# Nothing secret reaches the argv of ANY process (ps on the box also lists the processes inside containers): the
# URL is split into libpq's PG* variables, which go to docker by NAME. Fixed 8 Nov 2026: the first version ran
# `pg_dump -d <url>` inside the container, which put the password in pg_dump's argv while the dump ran.
# pg_dump runs in the network namespace of the live app container when there is one, so the database host resolves as
# it does for the app.
set -euo pipefail

envf=${ENV_FILE:-/srv/matchima/env/api.env}
dir=${BACKUP_DIR:-/srv/matchima/backups}
cont=${APIS_CONTAINER:-matchima-api}
umask 077; mkdir -p "$dir"

url=$(grep -E '^DATABASE_URL=' "$envf" | head -1 | cut -d= -f2- | sed -E "s/^[\"']//; s/[\"']\$//")
[ -n "$url" ] || { echo "DATABASE_URL is missing in $envf" >&2; exit 1; }
# Ruby (stdlib, on the box) splits the URL into libpq's PG* variables; it gets the URL by env (U), never as an
# argument. Percent-encoding is decoded (PGPASSWORD wants the raw value); query parameters other than sslmode
# (Prisma's ?schema=) are dropped.
eval "$(U="$url" ruby -ruri -rshellwords -e '
  u = URI(ENV.fetch("U"))
  dec = ->(s) { URI.decode_www_form_component(s.to_s.gsub("+", "%2B")) }
  ssl = URI.decode_www_form(u.query.to_s).to_h["sslmode"]
  { "PGHOST" => u.host, "PGPORT" => (u.port || 5432), "PGUSER" => dec[u.user], "PGPASSWORD" => dec[u.password],
    "PGDATABASE" => dec[u.path.delete_prefix("/")], "PGSSLMODE" => (ssl || "prefer") }.each { |k, v| puts "#{k}=#{v.to_s.shellescape}" }')"
unset url
[ -n "${PGHOST:-}" ] && [ -n "${PGDATABASE:-}" ] || { echo "DATABASE_URL in $envf has no host or database" >&2; exit 1; }
export PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE PGSSLMODE

out=$dir/matchima-$(date -u +%Y%m%d-%H%M%S).dump
# First install (13 Dec 2026): no app container yet, so pg_dump runs on docker's default network, which reaches
# Luna's private address the same way (NAT through Terra).
net=()
if [ "$(docker inspect -f '{{.State.Running}}' "$cont" 2>/dev/null)" = true ]; then net=(--network "container:$cont"); fi
docker run --rm "${net[@]}" -e PGHOST -e PGPORT -e PGUSER -e PGPASSWORD -e PGDATABASE -e PGSSLMODE postgres:17 pg_dump -Fc > "$out.tmp"
docker run --rm -i postgres:17 pg_restore --list < "$out.tmp" > /dev/null && mv "$out.tmp" "$out"
find "$dir" -name 'matchima-2*.dump' -mtime +14 -delete
echo "$out"
