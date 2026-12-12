import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { z } from 'zod';
import { createInitialJourneyStages } from './journeys/stages';
import { enforceRateLimit } from './utils/rateLimit';

const BookSchema = z.object({
  doctorId: z.string().trim().min(1),
  slotId: z.string().trim().min(1),
  reason: z.string().trim().max(400).optional(),
});

const RescheduleSchema = z.object({
  appointmentId: z.string().trim().min(1),
  newSlotId: z.string().trim().min(1),
});

const CancelSchema = z.object({
  appointmentId: z.string().trim().min(1),
});

export function isSlotClaimable(status?: string): boolean {
  return status === 'open';
}

export function isNoShowEligible(slotStartIso: string, nowMs: number, status: string): boolean {
  if (status !== 'confirmed') return false;
  const startMs = new Date(slotStartIso).getTime();
  return Number.isFinite(startMs) && nowMs - startMs >= 30 * 60_000;
}

export const bookAppointment = onCall({ region: 'asia-south1', cors: true }, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Please sign in to book an appointment.');
  }
  const parsed = BookSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid booking parameters.');
  }

  const uid = request.auth.uid;
  const allowed = await enforceRateLimit(uid, 'bookAppointment', 20);
  if (!allowed) {
    throw new HttpsError('resource-exhausted', 'Too many booking attempts. Please wait.');
  }

  const { doctorId, slotId, reason } = parsed.data;
  const db = getFirestore();
  const doctorRef = db.collection('doctors').doc(doctorId);
  const slotRef = doctorRef.collection('slots').doc(slotId);
  const userRef = db.collection('users').doc(uid);

  const result = await db.runTransaction(async (tx) => {
    const [doctorSnap, slotSnap, userSnap] = await Promise.all([
      tx.get(doctorRef),
      tx.get(slotRef),
      tx.get(userRef),
    ]);

    if (!doctorSnap.exists) {
      throw new HttpsError('not-found', 'Selected doctor was not found.');
    }
    if (!slotSnap.exists) {
      throw new HttpsError('not-found', 'Selected time slot was not found.');
    }

    const slotData = slotSnap.data()!;
    if (!isSlotClaimable(String(slotData.status || ''))) {
      throw new HttpsError(
        'failed-precondition',
        'This slot was just booked by another patient. Please pick another time.',
      );
    }

    const doctorData = doctorSnap.data()!;
    const userData = userSnap.exists ? userSnap.data() || {} : {};
    const now = new Date().toISOString();
    const tokenNumber = `HM-${Math.floor(100 + Math.random() * 900)}`;

    const apptRef = db.collection('appointments').doc();
    const journeyRef = db.collection('journeys').doc();
    const notifRef = db.collection('notifications').doc();

    tx.update(slotRef, { status: 'booked', bookedBy: uid, updatedAt: now });

    const appointmentPayload = {
      patientId: uid,
      patientName: String(userData.fullName || 'Patient'),
      doctorId,
      doctorName: String(doctorData.name || 'Doctor'),
      specialty: String(doctorData.specialty || 'General Medicine'),
      hospitalId: String(doctorData.hospitalId || ''),
      hospitalName: String(doctorData.hospitalName || 'Partner Hospital'),
      slotId,
      slotStart: String(slotData.start || now),
      slotEnd: String(slotData.end || now),
      slotLabel: String(slotData.label || slotId),
      status: 'confirmed',
      token: tokenNumber,
      reason: reason || 'Consultation',
      journeyId: journeyRef.id,
      createdAt: now,
      updatedAt: now,
    };
    tx.set(apptRef, appointmentPayload);

    tx.set(journeyRef, {
      patientId: uid,
      patientName: String(userData.fullName || 'Patient'),
      appointmentId: apptRef.id,
      doctorName: String(doctorData.name || 'Doctor'),
      specialty: String(doctorData.specialty || 'General Medicine'),
      hospitalName: String(doctorData.hospitalName || 'Partner Hospital'),
      token: tokenNumber,
      stages: createInitialJourneyStages(now, reason),
      currentStage: 'Reminder sent',
      currentStageIndex: 3,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });

    tx.set(notifRef, {
      userId: uid,
      type: 'booking_confirmed',
      title: 'Appointment Confirmed',
      body: `Booked with ${doctorData.name} (${slotData.label}). Token ${tokenNumber}.`,
      read: false,
      ts: now,
    });

    return {
      appointmentId: apptRef.id,
      ...appointmentPayload,
    };
  });

  // Update daily analytics counter
  const dateKey = new Date().toISOString().slice(0, 10);
  const analyticsRef = db.collection('analytics').doc('daily').collection('days').doc(dateKey);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(analyticsRef);
    const data = snap.exists ? snap.data() || {} : {};
    tx.set(
      analyticsRef,
      {
        date: dateKey,
        appointmentsBooked: Number(data.appointmentsBooked || 0) + 1,
        airaAutomatedBookings: Number(data.airaAutomatedBookings || 0) + 1,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
  });

  return result;
});

export const rescheduleAppointment = onCall(
  { region: 'asia-south1', cors: true },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Please sign in.');
    }
    const parsed = RescheduleSchema.safeParse(request.data);
    if (!parsed.success) {
      throw new HttpsError('invalid-argument', 'Invalid reschedule request.');
    }

    const uid = request.auth.uid;
    const { appointmentId, newSlotId } = parsed.data;
    const db = getFirestore();
    const apptRef = db.collection('appointments').doc(appointmentId);

    const updated = await db.runTransaction(async (tx) => {
      const apptSnap = await tx.get(apptRef);
      if (!apptSnap.exists) {
        throw new HttpsError('not-found', 'Appointment not found.');
      }
      const appt = apptSnap.data()!;
      if (appt.patientId !== uid) {
        throw new HttpsError('permission-denied', 'You can only reschedule your own appointment.');
      }

      const doctorId = String(appt.doctorId);
      const oldSlotRef = db.collection('doctors').doc(doctorId).collection('slots').doc(String(appt.slotId));
      const newSlotRef = db.collection('doctors').doc(doctorId).collection('slots').doc(newSlotId);
      const newSlotSnap = await tx.get(newSlotRef);

      if (!newSlotSnap.exists || !isSlotClaimable(String(newSlotSnap.data()?.status || ''))) {
        throw new HttpsError(
          'failed-precondition',
          'The requested new slot is no longer open. Please choose another time.',
        );
      }

      const now = new Date().toISOString();
      const newSlotData = newSlotSnap.data()!;
      tx.update(oldSlotRef, { status: 'open', bookedBy: null, updatedAt: now });
      tx.update(newSlotRef, { status: 'booked', bookedBy: uid, updatedAt: now });
      tx.update(apptRef, {
        slotId: newSlotId,
        slotStart: String(newSlotData.start || now),
        slotEnd: String(newSlotData.end || now),
        slotLabel: String(newSlotData.label || newSlotId),
        status: 'confirmed',
        updatedAt: now,
      });

      return { appointmentId, slotId: newSlotId, slotLabel: String(newSlotData.label || newSlotId) };
    });

    return updated;
  },
);

export const cancelAppointment = onCall({ region: 'asia-south1', cors: true }, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Please sign in.');
  }
  const parsed = CancelSchema.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', 'Invalid cancel request.');
  }

  const uid = request.auth.uid;
  const { appointmentId } = parsed.data;
  const db = getFirestore();
  const apptRef = db.collection('appointments').doc(appointmentId);

  await db.runTransaction(async (tx) => {
    const apptSnap = await tx.get(apptRef);
    if (!apptSnap.exists) {
      throw new HttpsError('not-found', 'Appointment not found.');
    }
    const appt = apptSnap.data()!;
    if (appt.patientId !== uid) {
      throw new HttpsError('permission-denied', 'You can only cancel your own appointment.');
    }

    const now = new Date().toISOString();
    const slotRef = db
      .collection('doctors')
      .doc(String(appt.doctorId))
      .collection('slots')
      .doc(String(appt.slotId));

    tx.update(slotRef, { status: 'open', bookedBy: null, updatedAt: now });
    tx.update(apptRef, { status: 'cancelled', updatedAt: now });

    if (appt.journeyId) {
      const journeyRef = db.collection('journeys').doc(String(appt.journeyId));
      tx.set(journeyRef, { status: 'cancelled', updatedAt: now }, { merge: true });
    }
  });

  return { ok: true, appointmentId };
});

export const scheduledRemindersAndNoShows = onSchedule(
  { schedule: 'every 15 minutes', region: 'asia-south1' },
  async () => {
    const db = getFirestore();
    const nowMs = Date.now();
    const snap = await db
      .collection('appointments')
      .where('status', '==', 'confirmed')
      .limit(100)
      .get();

    for (const docSnap of snap.docs) {
      const appt = docSnap.data();
      const startMs = new Date(String(appt.slotStart)).getTime();
      if (!Number.isFinite(startMs)) continue;

      const diffMs = startMs - nowMs;
      // 24h / 2h reminders
      if (diffMs > 0 && diffMs <= 2 * 3600_000 && !appt.reminded2h) {
        await db.collection('notifications').add({
          userId: appt.patientId,
          type: 'reminder_2h',
          title: 'Appointment in 2 hours',
          body: `Reminder: Your visit with ${appt.doctorName} at ${appt.hospitalName} is at ${appt.slotLabel}.`,
          read: false,
          ts: new Date().toISOString(),
        });
        await docSnap.ref.update({ reminded2h: true });
      } else if (diffMs > 2 * 3600_000 && diffMs <= 24 * 3600_000 && !appt.reminded24h) {
        await db.collection('notifications').add({
          userId: appt.patientId,
          type: 'reminder_24h',
          title: 'Appointment tomorrow',
          body: `Reminder: ${appt.doctorName} (${appt.slotLabel}). Tap "I've arrived" when you reach the hospital.`,
          read: false,
          ts: new Date().toISOString(),
        });
        await docSnap.ref.update({ reminded24h: true });
      }

      // 30-min No-Show Recovery
      if (isNoShowEligible(String(appt.slotStart), nowMs, String(appt.status))) {
        const nowIso = new Date().toISOString();
        await docSnap.ref.update({ status: 'no_show', updatedAt: nowIso });
        await db.collection('notifications').add({
          userId: appt.patientId,
          type: 'no_show_recovery',
          title: 'Missed your slot? AIRA can rebook',
          body: `It looks like you missed your ${appt.slotLabel} slot with ${appt.doctorName}. Tap to pick a new time right away.`,
          read: false,
          ts: nowIso,
        });
        await db.collection('users').doc(String(appt.patientId)).set(
          {
            pendingPrompt: `You missed your appointment with ${appt.doctorName} (${appt.slotLabel}). Would you like me to rebook a new slot?`,
          },
          { merge: true },
        );
      }
    }
  },
);
