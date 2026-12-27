#!/usr/bin/env bash
# Restores a backup into a NEW database, so the running shop is never overwritten.
# Usage: restore.sh <file name on the remote> <new database name>
set -euo pipefail
umask 077
cd "$(dirname "$0")"
file="${1:?File name, see: rclone ls <BACKUP_REMOTE>}"
name="${2:?New database name, for example laundryku_uji}"
[[ "$name" =~ ^laundryku_[a-z0-9_]+$ ]] || { echo "Name must look like laundryku_uji" >&2; exit 1; }
remote="$(sed -n 's/^BACKUP_REMOTE=//p' .env)"

folder="$(mktemp -d)"
trap 'rm -rf "$folder"' EXIT
rclone copyto "$remote/$file" "$folder/backup.dump"
docker compose exec -T db createdb -U laundryku "$name"
docker compose exec -T db pg_restore -U laundryku -d "$name" --no-owner --exit-on-error < "$folder/backup.dump"
docker compose exec -T db psql -U laundryku -d "$name" -c \
  "select (select count(*) from orders) as orders, (select count(*) from payments) as payments, (select max(created_at) from orders) as last_order"
