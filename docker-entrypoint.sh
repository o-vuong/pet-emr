#!/bin/sh
# Apply database migrations, optionally load demo data, then start the server.
set -e

echo "Applying database migrations..."
node node_modules/prisma/build/index.js migrate deploy

if [ "${SEED_DEMO:-false}" = "true" ]; then
  echo "Loading demo data (SEED_DEMO=true)..."
  node dist/seed.mjs
fi

exec node server.mjs
