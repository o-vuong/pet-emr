#!/usr/bin/env bash
# Stores the GitHub OAuth app's keys on the Worker and deploys. The keys go to Cloudflare only and are not shown.
set -euo pipefail
cd "$(dirname "$0")/.."
IFS= read -rp "GitHub client ID: " id
IFS= read -rsp "GitHub client secret, then press Enter: " secret; echo
id=$(printf %s "$id" | tr -d '[:space:]'); secret=$(printf %s "$secret" | tr -d '[:space:]')
[[ "$id" =~ ^[A-Za-z0-9._-]{10,60}$ ]] || { echo "Stopped: that does not look like a client ID. Nothing changed."; exit 1; }
[[ "$secret" =~ ^[A-Za-z0-9_-]{30,100}$ ]] || { echo "Stopped: that does not look like a client secret. Nothing changed."; exit 1; }
umask 077
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
printf '{"GITHUB_CLIENT_ID":"%s","GITHUB_CLIENT_SECRET":"%s"}\n' "$id" "$secret" > "$dir/secrets.json"
npx prisma generate >/dev/null
npm run cf:deploy -- --secrets-file "$dir/secrets.json"
