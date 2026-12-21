#!/usr/bin/env bash
# First deploy to Cloudflare Workers with Neon. Safe to rerun: finished steps are skipped.
# Needs `npx cf auth login` first. Asks for the Neon connection string without echoing it.
set -euo pipefail
cd "$(dirname "$0")/.."
PLACEHOLDER=REPLACE_WITH_HYPERDRIVE_ID
BUCKET=pet-emr-uploads

if [ -z "${DATABASE_URL:-}" ]; then
  read -rsp "Neon connection string: " DATABASE_URL; echo
fi
# Hyperdrive does its own pooling and migrations need a direct session, so use Neon's direct host.
DATABASE_URL="${DATABASE_URL/-pooler./.}"
export DATABASE_URL

echo "1/4 Applying migrations to Neon"
npx prisma generate
npx prisma migrate deploy

echo "2/4 Upload bucket"
if npx cf r2 buckets get "$BUCKET" >/dev/null 2>&1; then echo "exists"; else npx cf r2 buckets create --name "$BUCKET"; fi

echo "3/4 Hyperdrive"
if grep -q "$PLACEHOLDER" cloudflare.config.ts; then
  body=$(node -e '
    const u = new URL(process.env.DATABASE_URL)
    console.log(JSON.stringify({
      name: "pet-emr-neon",
      origin: { scheme: "postgresql", host: u.hostname, port: Number(u.port || 5432), database: u.pathname.slice(1), user: decodeURIComponent(u.username), password: decodeURIComponent(u.password) },
      caching: { disabled: true },
    }))')
  id=$(npx cf hyperdrive create --body "$body" | node -e '
    let s = ""
    process.stdin.on("data", (d) => (s += d)).on("end", () => { const r = JSON.parse(s); console.log(r.id ?? r.result?.id ?? "") })')
  [[ "$id" =~ ^[a-f0-9]{32}$ ]] || { echo "Hyperdrive did not return an ID" >&2; exit 1; }
  node -e 'const fs = require("fs"), f = "cloudflare.config.ts"; fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(process.argv[1], process.argv[2]))' "$PLACEHOLDER" "$id"
  echo "created $id (saved in cloudflare.config.ts, commit it)"
else
  echo "already configured"
fi

echo "4/4 Deploying"
npm run cf:deploy
