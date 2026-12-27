#!/usr/bin/env bash
# Dumps the database, checks the file, and sends it to storage outside this server.
# Files older than 30 days are removed, but only after tonight's copy has arrived.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
setting() { sed -n "s/^$1=//p" .env; }
remote="$(setting BACKUP_REMOTE)"
ping="$(setting BACKUP_PING_URL)"
[ -n "$remote" ] || { echo "BACKUP_REMOTE is empty" >&2; exit 1; }

folder="$(mktemp -d)"
trap 'rm -rf "$folder"' EXIT
file="laundryku-$(date +%Y-%m-%d-%H%M).dump"

docker compose exec -T db pg_dump -U laundryku -d laundryku --format=custom > "$folder/$file"
docker compose exec -T db pg_restore --list < "$folder/$file" > /dev/null
rclone copyto "$folder/$file" "$remote/$file"
rclone check "$folder" "$remote" --one-way --download
rclone delete "$remote" --min-age 30d --include "laundryku-*.dump"

[ -z "$ping" ] || curl --fail --silent --show-error --max-time 20 --output /dev/null "$ping"
echo "Backup stored: $file"
