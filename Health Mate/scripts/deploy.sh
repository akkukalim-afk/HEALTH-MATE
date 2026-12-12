#!/usr/bin/env bash
set -euo pipefail

TARGET="${1:-prod}"

echo "==> 1. Installing dependencies & running verification checks..."
npm --prefix web ci
npm --prefix functions ci
npm run lint
npm run typecheck
npm run test

echo "==> 2. Building production web/dist and functions/lib..."
npm run build

echo "==> 3. Scanning web/dist for leaked secrets..."
if grep -rnE "GEMINI_API_KEY|GOOGLE_PLACES_API_KEY|BEGIN PRIVATE KEY" web/dist; then
  echo "ERROR: Potential secret detected in web/dist!" >&2
  exit 1
fi

if [ "$TARGET" = "preview" ]; then
  echo "==> Deploying Hosting preview channel..."
  firebase hosting:channel:deploy preview --expires 7d
else
  echo "==> 4. Deploying Firestore rules/indexes & Storage rules..."
  firebase deploy --only firestore:rules,firestore:indexes,storage

  echo "==> 5. Deploying Cloud Functions..."
  firebase deploy --only functions

  echo "==> 6. Deploying Firebase Hosting..."
  firebase deploy --only hosting

  echo "==> 7. Seeding hospitals and demo doctors..."
  npm run seed

  echo "==> 8. Deployment complete. Run Playwright smoke tests against your live URL:"
  echo "    BASE_URL=https://<your-project>.web.app npm --prefix web run test:e2e"
fi
