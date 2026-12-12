# Health Mate — AI Hospital Receptionist (`AIRA`)

**Care. Closer. Always.** — *Talk. Book. Get Care. All in one place.*

Health Mate is a voice-first, multilingual AI hospital companion built with **React 18 + Vite + TypeScript + Tailwind CSS** and **Firebase** (Auth, Firestore, Cloud Functions v2, Cloud Storage, Hosting).

> **Medical Disclaimer:** Health Mate is an administrative and navigation assistant. It does not provide medical diagnosis or treatment. In an emergency, call **112** or **108**.

---

## Architecture

- `/web` — React 18 + Vite PWA frontend, Tailwind design tokens, Framer Motion, `react-i18next`, Web Speech API voice hooks, TanStack Query, Zustand.
- `/functions` — Firebase Cloud Functions v2 (Node 20, TypeScript), `airaChat` orchestrator, rules-first triage engine, transactional appointment booking, scheduled reminders/no-show recovery.
- `/scripts` — Hospital ingestion (`ingest` from OpenStreetMap / Google Places) and Firestore + Auth demo seeding (`seed`).
- `/firebase` — `firestore.rules`, `firestore.indexes.json`, `storage.rules`.

---

## Local Development (Firebase Emulators)

### Prerequisites
- Node.js 20+
- Java 21+ (JDK 24 recommended; required for Firebase Firestore & Storage Emulators)
- Firebase CLI (`npm i -g firebase-tools`)

### Setup
1. Install dependencies:
   ```bash
   npm install
   npm --prefix web install
   npm --prefix functions install
   npm --prefix scripts install
   ```
2. Copy `.env.example` or use the included `web/.env.development` (already configured for local emulators).
3. Run the web app and Firebase Emulators together:
   ```bash
   npm run dev
   ```
4. Seed demo hospitals, doctors, slots, and sample accounts (in another terminal while emulators are running):
   ```bash
   npm run seed
   ```

---

## Hospital Data Ingestion & API Keys

- To refresh hospital data from OpenStreetMap Overpass API (no API key required) or Google Places API:
  ```bash
  GOOGLE_PLACES_API_KEY=your_key DEFAULT_CITY=Bengaluru npm run ingest
  ```
- Cloud Functions secrets (never commit to git):
  ```bash
  firebase functions:secrets:set GEMINI_API_KEY
  firebase functions:secrets:set GOOGLE_PLACES_API_KEY
  ```

---

## Testing & Verification

```bash
npm run typecheck
npm run lint
npm run test
npm run test:e2e
```

---

## Deployment & Rollback

- Preview channel:
  ```bash
  npm run deploy:preview
  ```
- Production deploy:
  ```bash
  npm run deploy
  ```
- Rollback Firebase Hosting to a previous release:
  1. Open **Firebase Console → Hosting → Release history**, click **Rollback** on the desired release, **or**
  2. Run:
     ```bash
     firebase hosting:clone <SOURCE_SITE_ID>:<VERSION_ID> <TARGET_SITE_ID>:live
     ```

---

## Known Limitations (v1)
- No medical diagnosis, prescriptions, or lab result interpretation.
- Billing payment links are mocked for demonstration.
- Telephony (Twilio/Exotel) and real HIS/EMR integrations are structured behind adapters for future phases.
