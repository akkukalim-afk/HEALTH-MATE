import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HOSPITALS_PATH = path.resolve(__dirname, '../seed/hospitals.json');
const DOCTORS_PATH = path.resolve(__dirname, '../seed/doctors.json');

interface SeedHospital {
  id: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  phone: string;
  departments: string[];
  emergency24x7: boolean;
  rating: number;
  source: string;
  sourceUrl: string;
  fetchedAt: string;
}

interface SeedDoctor {
  id: string;
  name: string;
  specialty: string;
  hospitalId: string;
  languages: string[];
  experienceYears: number;
  rating: number;
  isDemo: boolean;
}

const WORKING_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
  '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00',
];

function buildSlotsForDoctor(doctorId: string, days = 4) {
  const now = new Date();
  const slots: Array<{
    id: string;
    doctorId: string;
    date: string;
    start: string;
    end: string;
    label: string;
    status: 'open';
  }> = [];

  for (let d = 0; d < days; d += 1) {
    const day = new Date(now);
    day.setDate(now.getDate() + d);
    const yyyy = day.getFullYear();
    const mm = String(day.getMonth() + 1).padStart(2, '0');
    const dd = String(day.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;

    for (const hhmm of WORKING_SLOTS) {
      const [hStr, mStr] = hhmm.split(':');
      const startDate = new Date(yyyy, day.getMonth(), day.getDate(), Number(hStr), Number(mStr));
      // Keep future slots for today, all slots for upcoming days
      if (d === 0 && startDate.getTime() <= now.getTime() + 15 * 60_000) continue;

      const endDate = new Date(startDate.getTime() + 30 * 60_000);
      const slotId = `${dateStr}_${hhmm.replace(':', '')}`;
      const label = startDate.toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });

      slots.push({
        id: slotId,
        doctorId,
        date: dateStr,
        start: startDate.toISOString(),
        end: endDate.toISOString(),
        label: `${d === 0 ? 'Today' : dateStr} ${label}`,
        status: 'open',
      });
    }
  }

  return slots;
}

async function ensureDemoUser(params: {
  email: string;
  password: string;
  displayName: string;
  role: 'patient' | 'staff' | 'admin';
  city: string;
}) {
  const auth = getAuth();
  const db = getFirestore();
  let uid: string;

  try {
    const existing = await auth.getUserByEmail(params.email);
    uid = existing.uid;
  } catch {
    const created = await auth.createUser({
      email: params.email,
      password: params.password,
      displayName: params.displayName,
      emailVerified: true,
    });
    uid = created.uid;
  }

  await auth.setCustomUserClaims(uid, { role: params.role });
  const now = new Date().toISOString();
  await db.collection('users').doc(uid).set(
    {
      uid,
      fullName: params.displayName,
      email: params.email,
      phone: '+91 98765 43210',
      city: params.city,
      preferredLanguage: 'en',
      role: params.role,
      onboardingCompleted: true,
      voiceEnabled: true,
      voiceSpeed: 1,
      notificationsEnabled: true,
      consent: {
        accepted: true,
        acceptedAt: now,
        aiDisclosureAccepted: true,
        voiceProcessingAccepted: true,
        version: 'dpdp-2023-v1',
      },
      contextSummary: `Demo ${params.role} account (${params.displayName}) in ${params.city}.`,
      createdAt: now,
      updatedAt: now,
    },
    { merge: true },
  );

  return uid;
}

async function main() {
  if (!process.env.FIRESTORE_EMULATOR_HOST && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  }
  if (!process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FIRESTORE_EMULATOR_HOST) {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || 'demo-health-mate';
  if (getApps().length === 0) {
    initializeApp({ projectId });
  }

  const db = getFirestore();
  const hospitals = JSON.parse(await readFile(HOSPITALS_PATH, 'utf8')) as SeedHospital[];
  const doctors = JSON.parse(await readFile(DOCTORS_PATH, 'utf8')) as SeedDoctor[];

  const hospitalMap = new Map(hospitals.map((h) => [h.id, h]));

  console.log(`Seeding ${hospitals.length} hospitals to project "${projectId}"...`);
  for (const hosp of hospitals) {
    await db.collection('hospitals').doc(hosp.id).set(hosp, { merge: true });
  }

  console.log(`Seeding ${doctors.length} demo doctors and 30-min slots...`);
  for (const docItem of doctors) {
    const hosp = hospitalMap.get(docItem.hospitalId);
    const slots = buildSlotsForDoctor(docItem.id, 4);
    const nextSlot = slots[0]?.label || 'Tomorrow 9:00 AM';

    await db
      .collection('doctors')
      .doc(docItem.id)
      .set(
        {
          ...docItem,
          hospitalName: hosp?.name || 'Health Mate Partner Hospital',
          city: hosp?.city || 'Bengaluru',
          nextAvailableLabel: nextSlot,
          consultationFee: 600,
        },
        { merge: true },
      );

    // Batch write slots
    const batch = db.batch();
    for (const slot of slots) {
      const slotRef = db.collection('doctors').doc(docItem.id).collection('slots').doc(slot.id);
      batch.set(slotRef, slot, { merge: true });
    }
    await batch.commit();
  }

  // Seed demo Patient, Staff, and Admin accounts (works when Auth emulator or service account is active)
  try {
    const patientUid = await ensureDemoUser({
      email: 'patient@healthmate.test',
      password: 'Password123!',
      displayName: 'Priya Nair',
      role: 'patient',
      city: 'Bengaluru',
    });
    await ensureDemoUser({
      email: 'staff@healthmate.test',
      password: 'Password123!',
      displayName: 'NurseKavya Staff',
      role: 'staff',
      city: 'Bengaluru',
    });
    await ensureDemoUser({
      email: 'admin@healthmate.test',
      password: 'Password123!',
      displayName: 'Hospital Admin',
      role: 'admin',
      city: 'Bengaluru',
    });

    // Seed sample report & billing for demo patient
    const now = new Date().toISOString();
    await db.collection('reports').doc('rep-demo-cbc').set(
      {
        patientId: patientUid,
        title: 'Complete Blood Count (CBC)',
        category: 'Pathology Lab',
        hospitalName: "St. John's Medical College Hospital",
        status: 'ready',
        date: now.slice(0, 10),
        summaryNote: 'Sample mock report. Please review results with your physician.',
        storagePath: 'reports/demo/cbc.pdf',
      },
      { merge: true },
    );

    await db.collection('billing').doc('bill-demo-opd').set(
      {
        patientId: patientUid,
        invoiceNumber: 'INV-BLR-2026-1042',
        hospitalName: "St. John's Medical College Hospital",
        items: [
          { label: 'OPD Specialist Consultation', amount: 600, explanation: 'Standard 30-min outpatient doctor consultation fee.' },
          { label: 'Complete Blood Count (CBC)', amount: 450, explanation: 'Routine blood panel ordered at lab desk.' },
          { label: 'Registration & Digital Record Fee', amount: 100, explanation: 'One-time outpatient card & digital journey setup.' },
        ],
        total: 1150,
        insuranceStatus: 'Self-Pay (Cashless pre-auth optional)',
        status: 'unpaid',
        createdAt: now,
      },
      { merge: true },
    );

    console.log('Seeded demo Auth users (patient/staff/admin @healthmate.test) + sample report/bill.');
  } catch (err) {
    console.warn('Skipped Auth user seeding:', (err as Error).message);
  }

  console.log('Seeding completed successfully.');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exitCode = 1;
});
