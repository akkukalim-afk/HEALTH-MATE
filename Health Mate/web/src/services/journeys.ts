import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions, shouldUseCloudFunctions } from '@/lib/firebase';

export interface JourneyStageRecord {
  key: string;
  title: string;
  status: 'pending' | 'active' | 'done' | 'skipped' | 'blocked';
  owner: 'AIRA' | 'staff' | 'patient';
  timestamp?: string;
  eta?: string;
  notes?: string;
}

export interface JourneyRecord {
  id: string;
  patientId: string;
  patientName: string;
  appointmentId: string;
  doctorName: string;
  specialty: string;
  hospitalName: string;
  token: string;
  stages: JourneyStageRecord[];
  currentStage: string;
  currentStageIndex: number;
  status: 'active' | 'closed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

export function subscribePatientJourneys(
  patientId: string,
  onData: (items: JourneyRecord[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'journeys'), where('patientId', '==', patientId));
  return onSnapshot(q, (snap) => {
    const items = snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<JourneyRecord, 'id'>),
      }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    onData(items);
  });
}

export async function checkInJourneyCall(journeyId: string) {
  if (shouldUseCloudFunctions()) {
    try {
      const fn = httpsCallable<{ journeyId: string }, { currentStage: string }>(
        functions,
        'checkInJourney',
      );
      return (await fn({ journeyId })).data;
    } catch (err) {
      if (import.meta.env.VITE_USE_EMULATORS === 'true') throw err;
    }
  }
  const ref = doc(db, 'journeys', journeyId);
  const now = new Date().toISOString();
  let currentStage = 'Consultation';
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Journey not found.');
    const stages = (snap.data().stages as JourneyStageRecord[]) || [];
    const updated = stages.map((st, idx) => {
      if (idx <= 4) return { ...st, status: 'done' as const, timestamp: st.timestamp || now };
      if (idx === 5) return { ...st, status: 'active' as const, eta: 'Doctor will call your token shortly' };
      return st;
    });
    currentStage = updated[5]?.title || 'Consultation';
    tx.update(ref, { stages: updated, currentStage, currentStageIndex: 5, updatedAt: now });
  });
  return { currentStage };
}

export async function advanceJourneyStageCall(journeyId: string, skipOptional = false) {
  if (shouldUseCloudFunctions()) {
    try {
      const fn = httpsCallable<
        { journeyId: string; skipOptional?: boolean },
        { currentStage: string; completed: boolean }
      >(functions, 'advanceJourneyStage');
      return (await fn({ journeyId, skipOptional })).data;
    } catch (err) {
      if (import.meta.env.VITE_USE_EMULATORS === 'true') throw err;
    }
  }
      const ref = doc(db, 'journeys', journeyId);
      const now = new Date().toISOString();
      let result = {
        currentStage: 'Closed',
        completed: false,
        activatedKey: '',
        patientId: '',
        hospitalName: '',
        doctorName: '',
      };

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Journey not found.');
        const data = snap.data();
        const stages = [...((data.stages as JourneyStageRecord[]) || [])];
        let activeIdx = stages.findIndex((s) => s.status === 'active');
        if (activeIdx === -1) activeIdx = stages.findIndex((s) => s.status === 'pending');
        if (activeIdx === -1) return;

        stages[activeIdx] = {
          ...stages[activeIdx]!,
          status: skipOptional ? 'skipped' : 'done',
          timestamp: now,
        };
        const nextIdx = activeIdx + 1;
        let nextTitle = stages[activeIdx]!.title;
        let jStatus = 'active';
        if (nextIdx < stages.length) {
          const next = stages[nextIdx]!;
          stages[nextIdx] = {
            ...next,
            status: next.key === 'closed' ? 'done' : 'active',
            ...(next.key === 'closed' ? { timestamp: now } : {}),
          };
          nextTitle = next.title;
          if (next.key === 'closed') jStatus = 'closed';
        } else {
          jStatus = 'closed';
        }

        tx.update(ref, {
          stages,
          currentStage: nextTitle,
          currentStageIndex: Math.min(nextIdx, stages.length - 1),
          status: jStatus,
          updatedAt: now,
        });

        result = {
          currentStage: nextTitle,
          completed: jStatus === 'closed',
          activatedKey: stages[nextIdx]?.key || '',
          patientId: String(data.patientId || ''),
          hospitalName: String(data.hospitalName || 'Partner Hospital'),
          doctorName: String(data.doctorName || 'Specialist'),
        };
      });

      if (result.activatedKey === 'reports_ready' && result.patientId) {
        const existing = await getDocs(
          query(collection(db, 'reports'), where('journeyId', '==', journeyId), limit(1)),
        );
        if (existing.empty) {
          await addDoc(collection(db, 'reports'), {
            patientId: result.patientId,
            journeyId,
            title: 'Outpatient Consultation & Lab Summary',
            category: 'Diagnostics',
            hospitalName: result.hospitalName,
            status: 'ready',
            date: now.slice(0, 10),
            summaryNote: 'Ready for review with your doctor. AIRA does not interpret clinical results.',
          });
        }
      }

      if (result.activatedKey === 'billing' && result.patientId) {
        const existing = await getDocs(
          query(collection(db, 'billing'), where('journeyId', '==', journeyId), limit(1)),
        );
        if (existing.empty) {
          await addDoc(collection(db, 'billing'), {
            patientId: result.patientId,
            journeyId,
            invoiceNumber: `INV-${Math.floor(10000 + Math.random() * 90000)}`,
            hospitalName: result.hospitalName,
            items: [
              {
                label: `Consultation — ${result.doctorName}`,
                amount: 600,
                explanation: 'Outpatient specialist consultation fee.',
              },
              {
                label: 'Diagnostics & Lab Panel',
                amount: 450,
                explanation: 'Standard outpatient diagnostic panel.',
              },
            ],
            total: 1050,
            insuranceStatus: 'Self-Pay (Eligible for reimbursement)',
            status: 'unpaid',
            createdAt: now,
          });
        }
      }

      return { currentStage: result.currentStage, completed: result.completed };
}

export async function submitFollowUpCall(payload: {
  journeyId: string;
  feeling: 'better' | 'same' | 'worsening';
  newSymptoms?: string;
  startedMedicines: boolean;
}) {
  if (shouldUseCloudFunctions()) {
    try {
      const fn = httpsCallable<
        typeof payload,
        { ok: boolean; escalated: boolean; handoffId?: string }
      >(functions, 'submitFollowUpCheckIn');
      return (await fn(payload)).data;
    } catch (err) {
      if (import.meta.env.VITE_USE_EMULATORS === 'true') throw err;
    }
  }
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in.');
  const ref = doc(db, 'journeys', payload.journeyId);
  const now = new Date().toISOString();
  const escalated = payload.feeling === 'worsening';
  let handoffId: string | undefined;

  if (escalated) {
    const hRef = await addDoc(collection(db, 'handoffs'), {
      patientId: user.uid,
      patientName: user.displayName || 'Patient',
      reason: 'Post-visit symptoms worsening',
      priority: 'high',
      priorityRank: 2,
      status: 'open',
      summary: `Follow-up check-in: feeling=${payload.feeling}, notes="${payload.newSymptoms || 'none'}"`,
      journeyId: payload.journeyId,
      createdAt: now,
      updatedAt: now,
    });
    handoffId = hRef.id;
  }

  await updateDoc(ref, {
    currentStage: 'Closed',
    status: 'closed',
    updatedAt: now,
  });
  return { ok: true, escalated, handoffId };
}
