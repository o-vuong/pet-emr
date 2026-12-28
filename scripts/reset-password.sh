#!/usr/bin/env bash
# Sets a new password for an account when the old one is lost, and signs that account out everywhere.
# Usage: bash scripts/reset-password.sh [email]   (the email is only needed when there is more than one account)
# Nothing typed here is shown, saved or passed on a command line.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -z "${DATABASE_URL:-}" ]; then
  IFS= read -rsp "Paste the database connection string, then press Enter: " DATABASE_URL; echo
fi
# Accept Neon's full psql command too.
DATABASE_URL=$(printf %s "$DATABASE_URL" | tr -d "\47\42 ")
DATABASE_URL="postgres${DATABASE_URL#*postgres}"
case "$DATABASE_URL" in
  *\**) echo "Stopped: the database password is hidden. Click Show password in Neon, then copy again."; exit 1 ;;
  postgres://*@*|postgresql://*@*) ;;
  *) echo "Stopped: that is not a database connection string."; exit 1 ;;
esac
export DATABASE_URL

for try in 1 2 3; do
  IFS= read -rsp "New password (at least 8 characters): " first; echo
  if [ "${#first}" -lt 8 ]; then echo "Too short. Try again."; continue; fi
  IFS= read -rsp "Type it again: " second; echo
  if [ "$first" != "$second" ]; then echo "Those do not match. Try again."; continue; fi
  printf %s "$first" | npx tsx scripts/reset-password.ts "${1:-}"
  exit
done
echo "Stopped after 3 tries. Nothing changed."
exit 1
