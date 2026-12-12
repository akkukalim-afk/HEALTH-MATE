import { test, expect } from '@playwright/test';

const ARTIFACT_SCRATCH =
  '/Users/shaikmohammadkalimakmal/.gemini/antigravity/brain/ca43b4fc-5769-4a9c-8e3b-bc3e79e9505c/scratch';

test.describe('Phase 1 & 2 Auth, Onboarding, and UI Shell', () => {
  test('Protected route redirects unauthenticated users and landing renders cleanly', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Firebase Auth Emulator returns HTTP 501 for v2/recaptchaConfig by design
        if (!text.includes('501 (Not Implemented)')) errors.push(text);
      }
    });

    // Unauthenticated access to /home redirects to /
    await page.goto('/home');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Health Mate' })).toBeVisible();
    await expect(page.getByText('Your AI Hospital Companion')).toBeVisible();

    // Language switch on Landing
    await page.getByRole('button', { name: 'Select language' }).click();
    await page.getByRole('button', { name: /हिन्दी/ }).click();
    await expect(page.getByText('आपका एआई अस्पताल साथी')).toBeVisible();
    await page.getByRole('button', { name: 'Select language' }).click();
    await page.getByRole('button', { name: /English/ }).click();

    expect(errors).toEqual([]);
  });

  test('Full signup -> onboarding -> home -> reload -> settings -> logout -> login flow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Firebase Auth Emulator returns HTTP 501 for v2/recaptchaConfig by design
        if (!text.includes('501 (Not Implemented)')) errors.push(text);
      }
    });

    const uniqueEmail = `priya.${Date.now()}@healthmate.test`;

    await page.goto('/');
    await page.getByRole('button', { name: /Create New Account/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Accept consent & create account
    await dialog.getByRole('checkbox').check();
    await dialog.getByLabel('Email address').fill(uniqueEmail);
    await dialog.getByLabel('Password').fill('Secret123!');
    await dialog.getByRole('button', { name: 'Create Account' }).click();

    // Redirected to Onboarding
    await expect(page).toHaveURL(/\/onboarding$/, { timeout: 10_000 });
    await page.getByPlaceholder('e.g. Priya Sharma').fill('Priya Sharma');
    await page.getByPlaceholder('32', { exact: true }).fill('29');
    await page.getByPlaceholder('+91 98765 43210', { exact: true }).fill('+91 9876543210');
    await page.getByRole('button', { name: /Complete Setup & Meet AIRA/i }).click();

    // Lands on Home Dashboard
    await expect(page).toHaveURL(/\/home$/, { timeout: 10_000 });
    await expect(page.getByText('Hi, Priya')).toBeVisible();
    await expect(page.getByText(/I'm AIRA, your AI hospital assistant/i)).toBeVisible();

    await page.screenshot({ path: `${ARTIFACT_SCRATCH}/phase2-home-auth.png`, fullPage: true });

    // Reload and verify session & Firestore profile persist
    await page.reload();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByText('Hi, Priya')).toBeVisible();

    // Test More languages dropdown (Marathi) & back to English
    await page.getByRole('button', { name: /More/i }).click();
    await page.getByRole('button', { name: /मराठी/ }).click();
    await expect(page.getByText(/मी AIRA, तुमची AI हॉस्पिटल सहाय्यक/)).toBeVisible();
    await page.getByRole('button', { name: 'English' }).click();

    // Test Phase 4 airaChat orchestrator: symptom triage + non-diagnosis disclaimer
    await page.getByRole('button', { name: 'Toggle text input' }).click();
    await page
      .getByPlaceholder('Type your symptoms or question...')
      .fill('I have had a fever and a bad headache for two days');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('Conversation with AIRA')).toBeVisible({ timeout: 10_000 });
    await expect(
      page.getByText(/This is guidance on which specialist to see, not a diagnosis/i),
    ).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Demo data').first()).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_SCRATCH}/phase5-doctor-cards.png`, fullPage: true });

    // Test Phase 6: Select first recommended doctor -> book a slot -> verify confirmation & double-book guard
    await page.getByRole('button', { name: 'Select', exact: true }).first().click();
    await expect(page).toHaveURL(/\/appointments\?doctorId=/);
    const bookedDoctorUrl = page.url();

    // Pick first open time slot chip (e.g. "9:00 am" / "am" or "pm")
    const slotChip = page.locator('button:not([disabled])', { hasText: /(am|pm)/i }).first();
    const chosenSlotText = (await slotChip.textContent())?.trim() || '';
    await slotChip.click();
    await page.getByRole('button', { name: 'Confirm Booking' }).click();
    await expect(page.getByText('Appointment Confirmed!')).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: `${ARTIFACT_SCRATCH}/phase6-booking-confirmed.png`, fullPage: true });
    await page.getByRole('button', { name: 'Track in My Journey' }).click();
    await expect(page).toHaveURL(/\/journey$/);

    // Verify Phase 7 real-time 12-stage journey timeline + check-in + simulate next stage
    await expect(page.getByText('Live Journey Timeline (12 Stages)')).toBeVisible();
    await page.getByRole('button', { name: "I've arrived" }).click();
    await expect(page.getByText('Current Stage: Consultation')).toBeVisible({ timeout: 8_000 });
    await page.getByRole('button', { name: 'Simulate Next Stage' }).click();
    await expect(page.getByText('Current Stage: Tests / diagnostics ordered')).toBeVisible({
      timeout: 8_000,
    });
    // Advance twice more -> Reports ready -> Billing (auto-creates linked report & invoice)
    await page.getByRole('button', { name: 'Skip Optional' }).click();
    await expect(page.getByText('Current Stage: Reports ready')).toBeVisible({ timeout: 8_000 });
    await page.getByRole('button', { name: 'Simulate Next Stage' }).click();
    await expect(page.getByText('Current Stage: Billing')).toBeVisible({ timeout: 8_000 });
    await page.screenshot({ path: `${ARTIFACT_SCRATCH}/phase7-journey.png`, fullPage: true });

    // Phase 8: Reports, Billing (Pay Now mock), Medicine Info
    await page.goto('/reports');
    await expect(page.getByText('cannot interpret clinical lab results')).toBeVisible();
    await expect(page.getByText('Outpatient Consultation & Lab Summary').first()).toBeVisible();

    await page.goto('/billing');
    await expect(page.getByText('₹1050').first()).toBeVisible();
    await page.getByRole('button', { name: 'Pay Now (Mock)' }).first().click();
    await expect(page.getByText(/Paid \(MOCK-PAY-/i).first()).toBeVisible({ timeout: 8_000 });
    await page.screenshot({ path: `${ARTIFACT_SCRATCH}/phase8-billing-paid.png`, fullPage: true });

    await page.goto('/medicines');
    await page.getByPlaceholder(/Search a medicine name/i).fill('Paracetamol');
    await expect(page.getByText('Analgesic & Antipyretic')).toBeVisible();
    await expect(page.getByText("Please follow your doctor's prescription.").first()).toBeVisible();

    // Verify slot is now disabled (booked) when revisiting the same doctor URL in another session
    await page.goto(bookedDoctorUrl);
    await expect(page.locator('button[disabled]', { hasText: chosenSlotText }).first()).toBeVisible();

    // Navigate back to /home for chat reload test
    await page.goto('/home');
    await expect(page.getByText('Conversation with AIRA')).toBeVisible();
    await expect(
      page.getByText(/I have had a fever and a bad headache for two days/i),
    ).toBeVisible();

    // Test Phase 4 emergency red-flag triage -> immediate EmergencyBanner
    await page.getByRole('button', { name: 'Toggle text input' }).click();
    await page
      .getByPlaceholder('Type your symptoms or question...')
      .fill("I have severe chest pain and I'm sweating");
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Emergency Medical Alert' })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText('Call 112 (Emergency)')).toBeVisible();
    await expect(page.getByText('Call 108 (Ambulance)')).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_SCRATCH}/phase4-emergency.png`, fullPage: true });
    await page.getByRole('button', { name: 'Acknowledge emergency banner' }).click();

    // Test "forget my last conversation"
    await page
      .getByPlaceholder('Type your symptoms or question...')
      .fill('forget my last conversation');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('You can say or type...')).toBeVisible();

    // Visit Hospitals & Doctors Directory (/doctors)
    await page.goto('/doctors');
    await expect(
      page.getByRole('heading', { name: 'Hospitals, Locations & Doctors' }),
    ).toBeVisible();
    await expect(page.getByText('Bengaluru Hospitals (10)')).toBeVisible();
    await expect(page.getByText('All Specialists (41)')).toBeVisible();
    await expect(page.getByText('Source: OpenStreetMap').first()).toBeVisible();

    // Test direct "Message Doctor" flow
    await page.getByRole('button', { name: 'Message', exact: true }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByPlaceholder(/Write your message/i).fill('Please check my fever history before visit.');
    await page.getByRole('button', { name: 'Send Message to Doctor' }).click();
    await expect(page.getByText(/Message Shared with Care Desk/i)).toBeVisible({ timeout: 8_000 });
    await page.getByRole('button', { name: 'Done' }).click();

    // Switch to Hindi and verify AIRA answers in Hindi
    await page.goto('/home');
    await page.getByRole('button', { name: 'हिन्दी' }).click();
    await page.getByRole('button', { name: 'Toggle text input' }).click();
    await page.getByPlaceholder(/अपने लक्षण/i).fill('मुझे दो दिन से बुखार है');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText(/यह केवल विशेषज्ञ चुनने का मार्गदर्शन है/i).first()).toBeVisible({
      timeout: 10_000,
    });
    await page.getByRole('button', { name: 'English' }).click();

    // Visit Settings
    await page.getByRole('link', { name: /Settings/i }).first().click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByText('Your Privacy & Data Rights (DPDP Act 2023)')).toBeVisible();

    // Logout & re-login directly to /home
    await page.getByRole('button', { name: /Logout/i }).first().click();
    await expect(page).toHaveURL(/\/$/);

    await page.getByRole('button', { name: /Login to Continue/i }).click();
    await page.getByLabel('Email address').fill(uniqueEmail);
    await page.getByLabel('Password').fill('Secret123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/home$/, { timeout: 10_000 });
    await expect(page.getByText('Hi, Priya')).toBeVisible();

    // Staff Console verification with seeded staff@healthmate.test
    await page.getByRole('button', { name: /Logout/i }).first().click();
    await expect(page).toHaveURL(/\/$/);
    await page.getByRole('button', { name: /Login to Continue/i }).click();
    await page.getByLabel('Email address').fill('staff@healthmate.test');
    await page.getByLabel('Password').fill('Password123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/home$/, { timeout: 10_000 });
    await page.getByRole('link', { name: /Staff Queue/i }).first().click();
    await expect(page).toHaveURL(/\/staff$/);
    await expect(page.getByRole('heading', { name: 'Staff Handoff Console' })).toBeVisible();
    await page.getByPlaceholder('Reply in-app to patient...').first().fill('On our way to assist you.');
    await page.getByRole('button', { name: 'Send Reply' }).first().click();
    await expect(page.getByText('On our way to assist you.').first()).toBeVisible({
      timeout: 8_000,
    });
    await page.screenshot({ path: `${ARTIFACT_SCRATCH}/phase8-staff-console.png`, fullPage: true });

    // Admin Analytics Dashboard verification with seeded admin@healthmate.test
    await page.getByRole('button', { name: /Logout/i }).first().click();
    await expect(page).toHaveURL(/\/$/);
    await page.getByRole('button', { name: /Login to Continue/i }).click();
    await page.getByLabel('Email address').fill('admin@healthmate.test');
    await page.getByLabel('Password').fill('Password123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/home$/, { timeout: 10_000 });
    await page.getByRole('link', { name: /Admin/i }).first().click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Hospital Admin Analytics' })).toBeVisible();
    await expect(page.getByText('Total Conversations')).toBeVisible();
    await expect(page.getByText('AIRA Automation Rate')).toBeVisible();
    await expect(page.getByText('Language Distribution')).toBeVisible();
    await page.getByRole('button', { name: '30 Days' }).click();
    await page.screenshot({ path: `${ARTIFACT_SCRATCH}/phase9-admin-dashboard.png`, fullPage: true });

    expect(errors).toEqual([]);
  });

  test('Voice assistant flow: tap mic, capture speech, call airaChat, and trigger TTS reply', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Firebase Auth Emulator returns HTTP 501 for v2/recaptchaConfig by design
        if (!text.includes('501 (Not Implemented)')) errors.push(text);
      }
    });

    await page.addInitScript(() => {
      const spoken: string[] = [];
      (window as unknown as { __spokenUtterances: string[] }).__spokenUtterances = spoken;

      window.speechSynthesis.speak = (u: SpeechSynthesisUtterance) => {
        spoken.push(u.text);
        u.onstart?.(new Event('start') as SpeechSynthesisEvent);
        setTimeout(() => u.onend?.(new Event('end') as SpeechSynthesisEvent), 50);
      };

      class FakeSpeechRecognition {
        lang = 'en-IN';
        continuous = false;
        interimResults = true;
        maxAlternatives = 1;
        onresult: ((e: unknown) => void) | null = null;
        onerror: ((e: unknown) => void) | null = null;
        onend: (() => void) | null = null;
        start() {
          setTimeout(() => {
            this.onresult?.({
              resultIndex: 0,
              results: {
                length: 1,
                0: {
                  isFinal: true,
                  length: 1,
                  0: {
                    transcript: 'I have had a fever and a bad headache for two days',
                    confidence: 0.98,
                  },
                },
              },
            });
          }, 150);
        }
        stop() {
          this.onend?.();
        }
        abort() {}
      }

      (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition =
        FakeSpeechRecognition;
    });

    await page.goto('/');
    await page.getByRole('button', { name: /Login to Continue/i }).click();
    await page.getByLabel('Email address').fill('patient@healthmate.test');
    await page.getByLabel('Password').fill('Password123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/home$/, { timeout: 10_000 });

    // Tap mic, wait for live interim transcript pill, tap stop -> sends to airaChat and speaks reply
    await page.getByRole('button', { name: 'Tap to speak' }).click();
    await expect(page.locator('[aria-live="polite"]')).toContainText(
      'I have had a fever and a bad headache for two days',
      { timeout: 5_000 },
    );
    await page.getByRole('button', { name: 'Listening...' }).click();

    await expect(
      page.getByText(/This is guidance on which specialist to see, not a diagnosis/i).first(),
    ).toBeVisible({ timeout: 10_000 });

    await expect
      .poll(
        () =>
          page.evaluate(
            () => (window as unknown as { __spokenUtterances: string[] }).__spokenUtterances.length,
          ),
        { timeout: 10_000 },
      )
      .toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('Phone OTP send, resend, and verification flow against Auth Emulator', async ({
    page,
    request,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Firebase Auth Emulator returns HTTP 501 for v2/recaptchaConfig by design
        if (!text.includes('501 (Not Implemented)')) errors.push(text);
      }
    });

    const testPhone = '+917670842423';
    await page.goto('/');
    await page.getByRole('button', { name: /Create New Account/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('checkbox').check();
    await dialog.getByRole('button', { name: /Phone OTP/i }).click();
    await dialog.getByLabel('Phone number').fill('7670842423');
    await dialog.getByRole('button', { name: 'Send OTP' }).click();

    await expect(dialog.getByText(/OTP sent to \+917670842423/i).first()).toBeVisible({
      timeout: 10_000,
    });
    const beforeData = (await (
      await request.get(
        'http://127.0.0.1:9099/emulator/v1/projects/demo-health-mate/verificationCodes',
      )
    ).json()) as { verificationCodes?: Array<{ phoneNumber?: string; code?: string }> };
    const beforeCount = (beforeData.verificationCodes || []).filter(
      (entry) => entry.phoneNumber === testPhone,
    ).length;

    // Test Resend OTP works cleanly with RecaptchaVerifier cleanup
    await dialog.getByRole('button', { name: /Resend OTP/i }).click();
    await expect
      .poll(
        async () => {
          const d = (await (
            await request.get(
              'http://127.0.0.1:9099/emulator/v1/projects/demo-health-mate/verificationCodes',
            )
          ).json()) as { verificationCodes?: Array<{ phoneNumber?: string; code?: string }> };
          return (d.verificationCodes || []).filter((entry) => entry.phoneNumber === testPhone)
            .length;
        },
        { timeout: 10_000 },
      )
      .toBeGreaterThan(beforeCount);
    await expect(dialog.getByText(/OTP sent to \+917670842423/i).first()).toBeVisible({
      timeout: 10_000,
    });

    const res = await request.get(
      'http://127.0.0.1:9099/emulator/v1/projects/demo-health-mate/verificationCodes',
    );
    const data = (await res.json()) as {
      verificationCodes?: Array<{ phoneNumber?: string; code?: string }>;
    };
    const match = [...(data.verificationCodes || [])]
      .reverse()
      .find((entry) => entry.phoneNumber === testPhone);
    expect(match?.code).toBeTruthy();

    await dialog.getByLabel('Verification OTP').fill(match!.code!);
    await dialog.getByRole('button', { name: 'Verify OTP & Continue' }).click();
    await expect(page).toHaveURL(/\/onboarding$/, { timeout: 10_000 });
    await expect(page.getByPlaceholder('+91 98765 43210', { exact: true })).toHaveValue(testPhone);
    expect(errors).toEqual([]);
  });
});
