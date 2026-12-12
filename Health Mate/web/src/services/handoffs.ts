import {
  addDoc,
  collection,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions, shouldUseCloudFunctions } from '@/lib/firebase';

export interface DoctorMessageTicket {
  id: string;
  patientId: string;
  patientName: string;
  doctorId?: string;
  doctorName?: string;
  specialty?: string;
  hospitalId?: string;
  hospitalName?: string;
  reason: string;
  priority: 'urgent' | 'high' | 'normal';
  status: 'open' | 'in_progress' | 'resolved';
  summary: string;
  messages?: Array<{ sender: string; text: string; ts: string }>;
  createdAt: string;
  updatedAt: string;
}

export async function sendDoctorMessage(params: {
  patientId: string;
  patientName: string;
  doctorId?: string;
  doctorName?: string;
  specialty?: string;
  hospitalId?: string;
  hospitalName?: string;
  message: string;
  journeyId?: string;
}): Promise<{ handoffId: string }> {
  const cleanMsg = params.message.trim();
  const reason = params.doctorName
    ? `Direct message to ${params.doctorName} (${params.specialty || 'Specialist'})`
    : 'Patient requested doctor / staff callback';

  if (shouldUseCloudFunctions()) {
    try {
      const fn = httpsCallable<
        { reason: string; summary: string; priority: 'normal'; journeyId?: string },
        { handoffId: string }
      >(functions, 'createPatientHandoff');
      const res = await fn({
        reason,
        summary: params.doctorName
          ? `For ${params.doctorName} at ${params.hospitalName || 'Hospital'}: "${cleanMsg}"`
          : cleanMsg,
        priority: 'normal',
        ...(params.journeyId ? { journeyId: params.journeyId } : {}),
      });
      return res.data;
    } catch (err) {
      if (import.meta.env.VITE_USE_EMULATORS === 'true') throw err;
    }
  }

  const now = new Date().toISOString();
  const ref = await addDoc(collection(db, 'handoffs'), {
    patientId: params.patientId,
    patientName: params.patientName || 'Patient',
    doctorId: params.doctorId || null,
    doctorName: params.doctorName || null,
    specialty: params.specialty || null,
    hospitalId: params.hospitalId || null,
    hospitalName: params.hospitalName || null,
    reason,
    priority: 'normal',
    priorityRank: 1,
    status: 'open',
    assignedTo: null,
    summary: params.doctorName
      ? `For ${params.doctorName} (${params.hospitalName || 'Hospital'}): ${cleanMsg}`
      : cleanMsg,
    journeyId: params.journeyId || null,
    messages: [{ sender: 'patient', text: cleanMsg, ts: now }],
    createdAt: now,
    updatedAt: now,
  });
  return { handoffId: ref.id };
}

export function subscribePatientDoctorMessages(
  patientId: string,
  onData: (items: DoctorMessageTicket[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'handoffs'), where('patientId', '==', patientId));
  return onSnapshot(q, (snap) => {
    const items = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DoctorMessageTicket, 'id'>) }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    onData(items);
  });
}
