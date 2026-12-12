import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import type { JourneyStage } from './journeys/stages';
import { createHandoffTool } from './tools/hospitalTools';
import { evaluateRedFlags } from './triage/redFlags';

const JourneyIdSchema = z.object({
  journeyId: z.string().trim().min(1),
  skipOptional: z.boolean().optional(),
});

const FollowUpSchema = z.object({
  journeyId: z.string().trim().min(1),
  feeling: z.enum(['better', 'same', 'worsening']),
  newSymptoms: z.string().trim().max(400).optional(),
  startedMedicines: z.boolean(),
});

export const checkInJourney = onCall({ region: 'asia-south1', cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Please sign in.');
  const parsed = JourneyIdSchema.safeParse(request.data);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid journeyId.');

  const db = getFirestore();
  const ref = db.collection('journeys').doc(parsed.data.journeyId);

  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError('not-found', 'Journey not found.');
    const data = snap.data()!;
    const role = request.auth?.token.role;
    if (data.patientId !== request.auth!.uid && role !== 'staff' && role !== 'admin') {
      throw new HttpsError('permission-denied', 'Not authorized for this journey.');
    }

    const now = new Date().toISOString();
    const stages = (data.stages as JourneyStage[]) || [];
    const updatedStages = stages.map((st, idx) => {
      if (idx <= 4) {
        return { ...st, status: 'done' as const, timestamp: st.timestamp || now };
      }
      if (idx === 5) {
        return { ...st, status: 'active' as const, eta: 'Doctor will call your token shortly' };
      }
      return st;
    });

    tx.update(ref, {
      stages: updatedStages,
      currentStage: updatedStages[5]?.title || 'Consultation',
      currentStageIndex: 5,
      updatedAt: now,
    });

    return { currentStage: updatedStages[5]?.title || 'Consultation' };
  });

  return result;
});

export const advanceJourneyStage = onCall(
  { region: 'asia-south1', cors: true },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Please sign in.');
    const parsed = JourneyIdSchema.safeParse(request.data);
    if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid journeyId.');

    const db = getFirestore();
    const ref = db.collection('journeys').doc(parsed.data.journeyId);

    const outcome = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new HttpsError('not-found', 'Journey not found.');
      const data = snap.data()!;
      const role = request.auth?.token.role;
      if (data.patientId !== request.auth!.uid && role !== 'staff' && role !== 'admin') {
        throw new HttpsError('permission-denied', 'Not authorized to advance this journey.');
      }

      const now = new Date().toISOString();
      const stages = [...((data.stages as JourneyStage[]) || [])];
      let activeIdx = stages.findIndex((s) => s.status === 'active');
      if (activeIdx === -1) {
        activeIdx = stages.findIndex((s) => s.status === 'pending');
      }

      if (activeIdx === -1) {
        return { currentStage: 'Closed', completed: true };
      }

      const currentStage = stages[activeIdx]!;
      stages[activeIdx] = {
        ...currentStage,
        status: parsed.data.skipOptional ? 'skipped' : 'done',
        timestamp: now,
      };

      const nextIdx = activeIdx + 1;
      let nextStageTitle = currentStage.title;
      let journeyStatus = 'active';

      if (nextIdx < stages.length) {
        const nextStage = stages[nextIdx]!;
        stages[nextIdx] = {
          ...nextStage,
          status: nextStage.key === 'closed' ? 'done' : 'active',
          ...(nextStage.key === 'closed' ? { timestamp: now } : {}),
        };
        nextStageTitle = nextStage.title;
        if (nextStage.key === 'closed') {
          journeyStatus = 'closed';
        }
      } else {
        journeyStatus = 'closed';
      }

      tx.update(ref, {
        stages,
        currentStage: nextStageTitle,
        currentStageIndex: Math.min(nextIdx, stages.length - 1),
        status: journeyStatus,
        updatedAt: now,
      });

      return {
        currentStage: nextStageTitle,
        activatedKey: stages[nextIdx]?.key,
        patientId: String(data.patientId),
        hospitalName: String(data.hospitalName || 'Partner Hospital'),
        doctorName: String(data.doctorName || 'Specialist'),
        completed: journeyStatus === 'closed',
      };
    });

    // Auto-create linked report or invoice when reaching stage 8 or 9
    if (outcome.activatedKey === 'reports_ready' && outcome.patientId) {
      const existing = await db
        .collection('reports')
        .where('journeyId', '==', parsed.data.journeyId)
        .limit(1)
        .get();
      if (existing.empty) {
        await db.collection('reports').add({
          patientId: outcome.patientId,
          journeyId: parsed.data.journeyId,
          title: 'Outpatient Consultation & Lab Summary',
          category: 'Diagnostics',
          hospitalName: outcome.hospitalName,
          status: 'ready',
          date: new Date().toISOString().slice(0, 10),
          summaryNote: 'Ready for review with your doctor. AIRA does not interpret clinical results.',
          storagePath: `reports/${outcome.patientId}/summary.pdf`,
        });
      }
    }

    if (outcome.activatedKey === 'billing' && outcome.patientId) {
      const existing = await db
        .collection('billing')
        .where('journeyId', '==', parsed.data.journeyId)
        .limit(1)
        .get();
      if (existing.empty) {
        await db.collection('billing').add({
          patientId: outcome.patientId,
          journeyId: parsed.data.journeyId,
          invoiceNumber: `INV-${Math.floor(10000 + Math.random() * 90000)}`,
          hospitalName: outcome.hospitalName,
          items: [
            {
              label: `Consultation — ${outcome.doctorName}`,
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
          createdAt: new Date().toISOString(),
        });
      }
    }

    return { currentStage: outcome.currentStage, completed: outcome.completed };
  },
);

export const submitFollowUpCheckIn = onCall(
  { region: 'asia-south1', cors: true },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Please sign in.');
    const parsed = FollowUpSchema.safeParse(request.data);
    if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid follow-up payload.');

    const { journeyId, feeling, newSymptoms, startedMedicines } = parsed.data;
    const db = getFirestore();
    const ref = db.collection('journeys').doc(journeyId);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpsError('not-found', 'Journey not found.');

    const data = snap.data()!;
    if (data.patientId !== request.auth.uid) {
      throw new HttpsError('permission-denied', 'Not authorized.');
    }

    const redFlag = newSymptoms ? evaluateRedFlags(newSymptoms) : { isEmergency: false, isSelfHarm: false };
    let escalated = false;
    let handoffId: string | undefined;

    if (feeling === 'worsening' || redFlag.isEmergency) {
      escalated = true;
      handoffId = await createHandoffTool({
        patientId: request.auth.uid,
        patientName: String(data.patientName || 'Patient'),
        reason: redFlag.isEmergency
          ? `Post-visit red flag: ${redFlag.reason}`
          : 'Post-visit symptoms worsening',
        priority: redFlag.isEmergency ? 'urgent' : 'high',
        summary: `Follow-up check-in: feeling=${feeling}, newSymptoms="${newSymptoms || 'none'}", startedMedicines=${startedMedicines}`,
        journeyId,
      });
    }

    const now = new Date().toISOString();
    const stages = ((data.stages as JourneyStage[]) || []).map((st) => {
      if (st.key === 'follow_up') {
        return {
          ...st,
          status: 'done' as const,
          timestamp: now,
          notes: `Feeling: ${feeling}; Started medicines: ${startedMedicines ? 'Yes' : 'No'}${
            newSymptoms ? `; Notes: ${newSymptoms}` : ''
          }`,
        };
      }
      if (st.key === 'closed') {
        return { ...st, status: 'done' as const, timestamp: now };
      }
      return st;
    });

    await ref.update({
      stages,
      currentStage: 'Closed',
      currentStageIndex: stages.length - 1,
      status: 'closed',
      followUpResponse: { feeling, newSymptoms: newSymptoms || '', startedMedicines, escalated, handoffId, ts: now },
      updatedAt: now,
    });

    return { ok: true, escalated, handoffId };
  },
);
