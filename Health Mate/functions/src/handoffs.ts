import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { createHandoffTool } from './tools/hospitalTools';
import type { JourneyStage } from './journeys/stages';

const PaySchema = z.object({
  billingId: z.string().trim().min(1),
});

const CreateHandoffSchema = z.object({
  reason: z.string().trim().min(2).max(300),
  summary: z.string().trim().max(1000).nullish(),
  priority: z.enum(['urgent', 'high', 'normal']).default('normal'),
  journeyId: z.string().trim().nullish(),
});

const StaffReplySchema = z.object({
  handoffId: z.string().trim().min(1),
  replyText: z.string().trim().min(1).max(1000),
});

const ResolveSchema = z.object({
  handoffId: z.string().trim().min(1),
  resolutionNote: z.string().trim().max(500).optional(),
});

function assertStaff(request: { auth?: { uid: string; token: Record<string, unknown> } }) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Please sign in.');
  const role = request.auth.token.role;
  if (role !== 'staff' && role !== 'admin') {
    throw new HttpsError('permission-denied', 'Staff or Admin role required.');
  }
  return request.auth.uid;
}

export const payMockInvoice = onCall({ region: 'asia-south1', cors: true }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Please sign in.');
  const parsed = PaySchema.safeParse(request.data);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid billingId.');

  const db = getFirestore();
  const billRef = db.collection('billing').doc(parsed.data.billingId);
  const billSnap = await billRef.get();
  if (!billSnap.exists) throw new HttpsError('not-found', 'Invoice not found.');
  const bill = billSnap.data()!;
  if (bill.patientId !== request.auth.uid) {
    throw new HttpsError('permission-denied', 'Not authorized to pay this invoice.');
  }

  const now = new Date().toISOString();
  await billRef.update({
    status: 'paid',
    paidAt: now,
    paymentRef: `MOCK-PAY-${Math.floor(100000 + Math.random() * 900000)}`,
  });

  if (bill.journeyId) {
    const journeyRef = db.collection('journeys').doc(String(bill.journeyId));
    const jSnap = await journeyRef.get();
    if (jSnap.exists) {
      const stages = ((jSnap.data()?.stages as JourneyStage[]) || []).map((st) =>
        st.key === 'billing' ? { ...st, status: 'done' as const, timestamp: now } : st,
      );
      await journeyRef.update({ stages, updatedAt: now });
    }
  }

  return { ok: true, status: 'paid' };
});

export const createPatientHandoff = onCall(
  { region: 'asia-south1', cors: true },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Please sign in.');
    const parsed = CreateHandoffSchema.safeParse(request.data);
    if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid handoff request.');

    const db = getFirestore();
    const userSnap = await db.collection('users').doc(request.auth.uid).get();
    const patientName = String(userSnap.data()?.fullName || 'Patient');
    const contextSummary = String(userSnap.data()?.contextSummary || '');

    const handoffId = await createHandoffTool({
      patientId: request.auth.uid,
      patientName,
      reason: parsed.data.reason,
      priority: parsed.data.priority,
      summary:
        parsed.data.summary ||
        `Callback/Doctor handoff requested by ${patientName}. Context: ${contextSummary}`,
      journeyId: parsed.data.journeyId || undefined,
    });

    return { handoffId };
  },
);

export const replyToHandoff = onCall({ region: 'asia-south1', cors: true }, async (request) => {
  const staffUid = assertStaff(request);
  const parsed = StaffReplySchema.safeParse(request.data);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid reply payload.');

  const db = getFirestore();
  const ref = db.collection('handoffs').doc(parsed.data.handoffId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Handoff ticket not found.');

  const now = new Date().toISOString();
  const existingMsgs = Array.isArray(snap.data()?.messages) ? snap.data()!.messages : [];
  await ref.update({
    status: 'in_progress',
    assignedTo: staffUid,
    messages: [
      ...existingMsgs,
      {
        sender: 'staff',
        staffUid,
        text: parsed.data.replyText,
        ts: now,
      },
    ],
    updatedAt: now,
  });

  await db.collection('auditLogs').add({
    actorUid: staffUid,
    action: 'handoff_reply',
    patientId: snap.data()?.patientId,
    handoffId: parsed.data.handoffId,
    ts: now,
  });

  return { ok: true };
});

export const resolveHandoff = onCall({ region: 'asia-south1', cors: true }, async (request) => {
  const staffUid = assertStaff(request);
  const parsed = ResolveSchema.safeParse(request.data);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Invalid resolve payload.');

  const db = getFirestore();
  const ref = db.collection('handoffs').doc(parsed.data.handoffId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Handoff ticket not found.');

  const now = new Date().toISOString();
  await ref.update({
    status: 'resolved',
    assignedTo: staffUid,
    resolutionNote: parsed.data.resolutionNote || 'Resolved by care desk and returned to AIRA.',
    resolvedAt: now,
    updatedAt: now,
  });

  await db.collection('notifications').add({
    userId: snap.data()?.patientId,
    type: 'handoff_resolved',
    title: 'Care Team Response Ready',
    body: parsed.data.resolutionNote || 'Our hospital staff has responded to your request.',
    read: false,
    ts: now,
  });

  await db.collection('auditLogs').add({
    actorUid: staffUid,
    action: 'handoff_resolved',
    patientId: snap.data()?.patientId,
    handoffId: parsed.data.handoffId,
    ts: now,
  });

  return { ok: true };
});
