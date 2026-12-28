# Pet Health Record

A self-hosted health record for your own pets. One household account keeps every pet's vaccines, medications, vet visits, weight, lab results, conditions, documents and reminders in one place, and shows what is overdue or due soon.

It runs as two containers: the web app and PostgreSQL.

## Features

- **Dashboard:** what is overdue or due soon across all pets, today's daily doses with one tap to log a dose, and the next 60 days of events.
- **Pet profile:** species, breed, sex, neutered status, birth date, color, microchip, insurance, feeding notes, general notes, primary vet and a profile photo. Archive a pet to hide it, or delete it by typing its name.
- **Vaccinations:** given date, next due date, lot number, clinic and cost. Overdue and due-soon flags.
- **Medications:** dose, frequency, start and end dates, refills, prescriber. Dose log with undo, last dose time and a warning when refills run out.
- **Vet visits:** reason, findings, diagnosis, treatment, follow-up date and cost.
- **Weight:** entries in kg or lb with a trend chart and change since the last entry.
- **Lab results:** grouped by date and panel, with high and low flags against the reference range and the previous value.
- **Conditions:** active, managed or resolved, with onset and notes.
- **Documents:** upload PDFs, images or text files (15 MB by default), filter by category, set an image as the profile photo.
- **Reminders:** one-off or repeating (daily, weekly, monthly, yearly). Marking a repeating reminder done moves it to the next date.
- **Appearance:** six color themes, light, dark or match device, and switches for which dashboard sections and pet tabs show. Saved to the account. Hiding a section never deletes its records.
- **Emergency card:** a read-only page for a pet sitter or ER, reached by a private link you can turn off or replace at any time. It shows allergies, conditions, current medications and care team contacts, and leaves out costs, labs and documents.
- **Print summary:** a printable one-page record for a new vet.
- **Care team:** vets, ER clinics, groomers, sitters and insurers, with one primary vet per pet.
- **Calendar feed:** an ICS link for due dates and reminders that any calendar app can subscribe to.
- **Backup and restore:** export everything as JSON and import it into any account.
- **Accounts:** sign up, sign in, change password. Each account only sees its own pets.

## Quick start

Needs Docker with Compose v2.

```bash
cp .env.example .env
# Edit .env: set POSTGRES_PASSWORD. Set SEED_DEMO=true to load sample pets.
docker compose up -d --build
```

Open http://localhost:3000. With `SEED_DEMO=true` you can sign in as `demo@example.com` with password `petdemo123`. Otherwise create an account on the sign-up page.

The app container waits for the database, applies migrations, optionally seeds the demo, then starts. Both containers have health checks:

```bash
docker compose ps
curl http://localhost:3000/api/health
```

## Sign in with GitHub

1. Register an OAuth app at https://github.com/settings/applications/new with the callback address `<your app address>/api/auth/github/callback`.
2. On Cloudflare run `bash scripts/setup-github.sh`. It asks for the client ID and secret, then deploys. With Docker, set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in `.env`.
3. Sign in with your password and connect GitHub in Settings.

GitHub never creates an account here. Only a GitHub account that was connected in Settings can sign in.

## Lost password

`bash scripts/reset-password.sh [email]` asks for the database connection string and the new password twice, saves it and signs that account out everywhere.

## Settings

| Variable | Default | What it does |
|---|---|---|
| `POSTGRES_PASSWORD` | `change-me` | Database password. Change it. |
| `POSTGRES_USER`, `POSTGRES_DB` | `petemr` | Database user and name. |
| `APP_PORT` | `3000` | Port on your machine. |
| `TZ` | `America/Los_Angeles` | Decides what "today" and "due" mean, and how dose times show. |
| `SEED_DEMO` | `false` | Loads the demo account on start if it does not exist yet. |
| `COOKIE_SECURE` | `false` | Set `true` when served over HTTPS so the session cookie is HTTPS-only. |
| `MAX_UPLOAD_MB` | `15` | Largest document upload. |
| `MAX_STORAGE_MB` | `1024` | Total document storage per account. |
| `SIGNUP` | `open` | `open` lets anyone sign up, `first` stops once an account exists, `closed` stops everyone. The Cloudflare setup uses `first`. |

## Deploy to Cloudflare Workers with Neon

The same code also runs as a Cloudflare Worker. The Worker serves the static files too, so there is no separate Pages project. Neon holds the database (through Hyperdrive) and an R2 bucket holds uploads.

You need a Neon project, R2 turned on in Cloudflare, and the Workers Paid plan: the Free plan allows 10 ms of CPU per request, and checking one password takes about 35 ms.

```bash
npm ci
npx cf auth login
./scripts/deploy-cloudflare.sh   # asks for the Neon connection string
```

The script applies migrations, creates the bucket and the Hyperdrive configuration, saves its ID in `cloudflare.config.ts` and deploys. Later deploys are `npm run cf:deploy`. Run `npx prisma migrate deploy` with `DATABASE_URL` set to Neon's direct connection string before deploying a schema change.

- Hyperdrive is created with query caching off. With it on, saved changes can show stale.
- `TZ` in `cloudflare.config.ts` decides what "today" means, because Workers run in UTC.
- Sign-up closes after the first account (`SIGNUP` in `cloudflare.config.ts`), so create yours right after deploying.
- Sign-in allows 10 tries a minute per address and 20 per account. Failed and blocked tries are in the Worker's logs as `"security"` lines.
- Do not load the demo data into a public deployment. Its password is in this repository.

To try the Worker locally against any Postgres:

```bash
export CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=postgresql://user:password@localhost:5432/petemr
npm run cf:preview   # http://localhost:8787
```

## Data and backups

Two Docker volumes hold everything: `db-data` (PostgreSQL) and `uploads` (documents and photos).

```bash
# Database
docker compose exec db pg_dump -U petemr petemr > petemr-$(date +%F).sql
# Uploaded files
docker run --rm -v pet-emr_uploads:/data -v "$PWD":/out alpine tar czf /out/uploads-$(date +%F).tgz -C /data .
```

The in-app export (Settings) gives a JSON file of all records and contacts. It does not include uploaded files.

## Security notes

- Passwords are hashed with scrypt. Sessions are random tokens stored hashed in the database, in an HTTP-only cookie.
- Put the app behind a reverse proxy with HTTPS (Caddy, Traefik, nginx or Tailscale Serve) before exposing it beyond your home network, and set `COOKIE_SECURE=true`.
- The emergency card link and the calendar feed link work without signing in. Anyone with the link can open them. Replace a link in the app if it leaks.
- Uploads are checked by type and size and served with `X-Content-Type-Options: nosniff`.

## Local development

```bash
npm install
docker run -d --name petemr-devdb -e POSTGRES_USER=petemr -e POSTGRES_PASSWORD=change-me-to-something-long -e POSTGRES_DB=petemr -p 5432:5432 postgres:17-alpine
cp .env.example .env
npx prisma migrate deploy
npm run db:seed
npm run dev
```

`npm run typecheck` runs the TypeScript checks.

## How it is built

- TypeScript (strict), React 19, TanStack Start and TanStack Router with file routes in `src/routes`.
- Server functions in `src/server/*.functions.ts`, each validated with Zod schemas from `src/lib/schemas.ts` and guarded by an auth middleware.
- Prisma 7 with PostgreSQL. Schema and migrations in `prisma/`.
- UI built from shadcn/ui-style components on Radix and Tailwind 4 in `src/components/ui`.
- Production server: `server.mjs` serves the built client and the app with srvx.
- Dates are stored as `YYYY-MM-DD`, weights in kg, money in cents.

## Not included

This is a record you keep yourself. It does not connect to vet clinic systems, send email or push notifications, or give medical advice.
