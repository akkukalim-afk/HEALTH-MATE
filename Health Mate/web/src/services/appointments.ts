import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions, shouldUseCloudFunctions } from '@/lib/firebase';
import { fetchDoctors, fetchDoctorSlots } from '@/services/hospitals';

export interface AppointmentRecord {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  specialty: string;
  hospitalId: string;
  hospitalName: string;
  slotId: string;
  slotStart: string;
  slotEnd: string;
  slotLabel: string;
  status: 'confirmed' | 'cancelled' | 'completed' | 'no_show';
  token: string;
  reason?: string;
  journeyId?: string;
  createdAt: string;
  updatedAt: string;
}

export function subscribePatientAppointments(
  patientId: string,
  onData: (items: AppointmentRecord[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'appointments'), where('patientId', '==', patientId));
  return onSnapshot(q, (snap) => {
    const items = snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AppointmentRecord, 'id'>),
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    onData(items);
  });
}

async function bookAppointmentClientFallback(payload: {
  doctorId: string;
  slotId: string;
  reason?: string;
}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to book an appointment.');

  const [doctors, slots] = await Promise.all([
    fetchDoctors(),
    fetchDoctorSlots(payload.doctorId),
  ]);
  const doctor = doctors.find((d) => d.id === payload.doctorId);
  const slot = slots.find((s) => s.id === payload.slotId);
  if (!doctor || !slot) throw new Error('Selected doctor or slot not found.');

  const slotRef = doc(db, 'doctors', payload.doctorId, 'slots', payload.slotId);
  const apptRef = doc(collection(db, 'appointments'));
  const journeyRef = doc(collection(db, 'journeys'));
  const notifRef = doc(collection(db, 'notifications'));

  const now = new Date().toISOString();
  const token = `HM-${Math.floor(100 + Math.random() * 900)}`;

  await runTransaction(db, async (tx) => {
    const existingSlot = await tx.get(slotRef);
    if (existingSlot.exists() && existingSlot.data().status !== 'open') {
      throw new Error('This slot was just booked by another patient. Please pick another time.');
    }

    tx.set(
      slotRef,
      {
        doctorId: payload.doctorId,
        date: slot.date,
        start: slot.start,
        end: slot.end,
        label: slot.label,
        status: 'booked',
        bookedBy: user.uid,
        updatedAt: now,
      },
      { merge: true },
    );

    tx.set(apptRef, {
      patientId: user.uid,
      patientName: user.displayName || 'Patient',
      doctorId: doctor.id,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      hospitalId: doctor.hospitalId,
      hospitalName: doctor.hospitalName,
      slotId: slot.id,
      slotStart: slot.start,
      slotEnd: slot.end,
      slotLabel: slot.label,
      status: 'confirmed',
      token,
      reason: payload.reason || 'Consultation',
      journeyId: journeyRef.id,
      createdAt: now,
      updatedAt: now,
    });

    tx.set(journeyRef, {
      patientId: user.uid,
      patientName: user.displayName || 'Patient',
      appointmentId: apptRef.id,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      hospitalName: doctor.hospitalName,
      token,
      stages: [
        { key: 'first_contact', title: 'First contact', status: 'done', owner: 'AIRA', timestamp: now },
        {
          key: 'triage_completed',
          title: 'Triage completed',
          status: 'done',
          owner: 'AIRA',
          timestamp: now,
          notes: payload.reason || 'Specialty guidance completed',
        },
        { key: 'appointment_booked', title: 'Appointment booked', status: 'done', owner: 'AIRA', timestamp: now },
        { key: 'reminder_sent', title: 'Reminder sent', status: 'active', owner: 'AIRA', eta: '24h & 2h before visit' },
        { key: 'checked_in', title: 'Checked in', status: 'pending', owner: 'patient' },
        { key: 'consultation', title: 'Consultation', status: 'pending', owner: 'staff' },
        { key: 'tests_ordered', title: 'Tests / diagnostics ordered', status: 'pending', owner: 'staff' },
        { key: 'reports_ready', title: 'Reports ready', status: 'pending', owner: 'staff' },
        { key: 'billing', title: 'Billing', status: 'pending', owner: 'staff' },
        { key: 'pharmacy', title: 'Pharmacy', status: 'pending', owner: 'patient' },
        { key: 'follow_up', title: 'Follow-up check-in', status: 'pending', owner: 'AIRA' },
        { key: 'closed', title: 'Closed', status: 'pending', owner: 'AIRA' },
      ],
      currentStage: 'Reminder sent',
      currentStageIndex: 3,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });

    tx.set(notifRef, {
      userId: user.uid,
      type: 'booking_confirmed',
      title: 'Appointment Confirmed',
      body: `Booked with ${doctor.name} (${slot.label}). Token ${token}.`,
      read: false,
      ts: now,
    });
  });

  return {
    appointmentId: apptRef.id,
    journeyId: journeyRef.id,
    token,
    slotLabel: slot.label,
  };
}

export async function bookAppointmentCall(payload: {
  doctorId: string;
  slotId: string;
  reason?: string;
}) {
  if (shouldUseCloudFunctions()) {
    try {
      const fn = httpsCallable<
        typeof payload,
        { appointmentId: string; journeyId: string; token: string; slotLabel: string }
      >(functions, 'bookAppointment');
      const res = await fn(payload);
      return res.data;
    } catch (err) {
      if (import.meta.env.VITE_USE_EMULATORS === 'true') throw err;
    }
  }
  return bookAppointmentClientFallback(payload);
}

export async function rescheduleAppointmentCall(payload: {
  appointmentId: string;
  newSlotId: string;
}) {
  if (shouldUseCloudFunctions()) {
    try {
      const fn = httpsCallable<
        typeof payload,
        { appointmentId: string; slotId: string; slotLabel: string }
      >(functions, 'rescheduleAppointment');
      const res = await fn(payload);
      return res.data;
    } catch (err) {
      if (import.meta.env.VITE_USE_EMULATORS === 'true') throw err;
    }
  }
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in.');
  const apptRef = doc(db, 'appointments', payload.appointmentId);
  let doctorId = '';
  let oldSlotId = '';

  await runTransaction(db, async (tx) => {
    const apptSnap = await tx.get(apptRef);
    if (!apptSnap.exists()) throw new Error('Appointment not found.');
    const appt = apptSnap.data();
    doctorId = String(appt.doctorId);
    oldSlotId = String(appt.slotId);
    const slots = await fetchDoctorSlots(doctorId);
    const newSlot = slots.find((s) => s.id === payload.newSlotId);
    if (!newSlot) throw new Error('Selected slot not found.');

    const oldSlotRef = doc(db, 'doctors', doctorId, 'slots', oldSlotId);
    const newSlotRef = doc(db, 'doctors', doctorId, 'slots', payload.newSlotId);
    const newSlotSnap = await tx.get(newSlotRef);
    if (newSlotSnap.exists() && newSlotSnap.data().status !== 'open') {
      throw new Error('The requested new slot is no longer open.');
    }

    const now = new Date().toISOString();
    tx.set(oldSlotRef, { status: 'open', bookedBy: null, updatedAt: now }, { merge: true });
    tx.set(
      newSlotRef,
      {
        doctorId,
        date: newSlot.date,
        start: newSlot.start,
        end: newSlot.end,
        label: newSlot.label,
        status: 'booked',
        bookedBy: user.uid,
        updatedAt: now,
      },
      { merge: true },
    );
    tx.update(apptRef, {
      slotId: payload.newSlotId,
      slotStart: newSlot.start,
      slotEnd: newSlot.end,
      slotLabel: newSlot.label,
      status: 'confirmed',
      updatedAt: now,
    });
  });

  return {
    appointmentId: payload.appointmentId,
    slotId: payload.newSlotId,
    slotLabel: payload.newSlotId,
  };
}

export async function cancelAppointmentCall(payload: { appointmentId: string }) {
  if (shouldUseCloudFunctions()) {
    try {
      const fn = httpsCallable<typeof payload, { ok: boolean }>(functions, 'cancelAppointment');
      const res = await fn(payload);
      return res.data;
    } catch (err) {
      if (import.meta.env.VITE_USE_EMULATORS === 'true') throw err;
    }
  }
  const apptRef = doc(db, 'appointments', payload.appointmentId);
  await runTransaction(db, async (tx) => {
    const apptSnap = await tx.get(apptRef);
    if (!apptSnap.exists()) throw new Error('Appointment not found.');
    const appt = apptSnap.data();
    const now = new Date().toISOString();
    const slotRef = doc(db, 'doctors', String(appt.doctorId), 'slots', String(appt.slotId));
    tx.set(slotRef, { status: 'open', bookedBy: null, updatedAt: now }, { merge: true });
    tx.update(apptRef, { status: 'cancelled', updatedAt: now });
  });
  return { ok: true };
}
