# Health Mate — Live Demo Script (Acceptance Walkthrough)

1. **Landing & Onboarding (AC 1)**
   - Open `/` → verify `Health Mate` hero, AIRA mascot, 3 feature cards, and `Login to Continue` / `Create New Account`.
   - Click **Create New Account**, accept the DPDP + AI consent checkbox, sign up, and complete the 1-step onboarding form → land on `/home`.

2. **Voice-First & Multilingual Switching (AC 2)**
   - On `/home`, click **Speak greeting** to hear AIRA greet in English.
   - Switch chips to **हिन्दी**, **ಕನ್ನಡ**, **தமிழ்**, **తెలుగు**, or **More ▾** (Marathi, Bengali, Malayalam, Gujarati, Punjabi, Urdu) and observe UI labels, greeting, and STT/TTS locale switch immediately.

3. **Symptom Triage → 3 Doctor Cards (AC 3)**
   - Tap the mic (or expand **Type**) and say: `"I have had a fever and a bad headache for two days"`.
   - AIRA returns the specialist recommendation with `"This is guidance on which specialist to see, not a diagnosis."` and 3 Firestore doctor cards (`Demo data` badge).

4. **Emergency Red-Flag Triage (AC 4)**
   - Say `"I have severe chest pain and I'm sweating"`.
   - AIRA bypasses the LLM immediately, opens the full-screen red Emergency Banner with **Call 112**, **Call 108**, nearest 24x7 emergency hospital, and creates an urgent staff handoff without booking.

5. **Atomic Appointment Booking & Double-Book Guard (AC 5)**
   - Click **Select** on a doctor card, pick a date and 30-minute slot, and confirm booking → Token `HM-XXX` is issued.
   - Attempting to book the same slot from a second session fails gracefully.

6. **Real-Time 12-Stage Journey & Follow-Up (AC 6)**
   - Open **My Journey** (`/journey`), tap **I've arrived**, and click **Simulate Next Stage** to watch stages update live through Consultation, Reports ready, Billing, and Follow-up check-in.

7. **Reports, Billing, Medicine Info & Staff Handoff (AC 7)**
   - Visit `/reports` (non-interpretation disclaimer + download), `/billing` (mock **Pay Now**), `/medicines` (non-prescriptive info + doctor prescription notice).
   - Log in as `staff@healthmate.test` (`Password123!`) → open **Staff Queue** (`/staff`) → view priority tickets with full AIRA context, reply in-app, and resolve.

8. **Admin Analytics Dashboard (AC 8)**
   - Log in as `admin@healthmate.test` (`Password123!`) → open **Admin** (`/admin`) → inspect live KPIs, language & peak-hour charts, escalation breakdown, Journey Kanban board, and **Export CSV**.
