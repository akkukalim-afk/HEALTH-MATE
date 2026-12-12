import { getFirestore } from 'firebase-admin/firestore';

export interface DoctorRecommendation {
  id: string;
  name: string;
  specialty: string;
  hospitalId: string;
  hospitalName: string;
  experienceYears: number;
  languages: string[];
  rating: number;
  nextSlotLabel: string;
  isDemo: boolean;
  reason: string;
}

const MEDICINE_REFERENCE: Record<
  string,
  { category: string; purpose: string; precautions: string }
> = {
  paracetamol: {
    category: 'Analgesic & Antipyretic',
    purpose: 'Commonly used to help reduce fever and mild-to-moderate aches.',
    precautions:
      'Avoid exceeding daily limits or combining multiple fever medicines containing paracetamol; consult a doctor if you have liver conditions.',
  },
  ibuprofen: {
    category: 'NSAID (Anti-inflammatory)',
    purpose: 'Commonly used for inflammation, joint/muscle pain, and fever.',
    precautions:
      'Usually taken with food; avoid if you have stomach ulcers, kidney issues, or NSAID sensitivity unless advised by your doctor.',
  },
  cetirizine: {
    category: 'Antihistamine',
    purpose: 'Commonly used to relieve allergy symptoms such as sneezing, itching, and runny nose.',
    precautions: 'May cause mild drowsiness; avoid driving if you feel sleepy.',
  },
  metformin: {
    category: 'Oral Antidiabetic',
    purpose: 'Commonly prescribed to help manage blood sugar levels in Type 2 diabetes.',
    precautions: 'Take exactly as scheduled by your doctor and keep regular follow-up tests.',
  },
  amoxicillin: {
    category: 'Antibiotic (Penicillin class)',
    purpose: 'Used for bacterial infections only when prescribed by a doctor.',
    precautions:
      'Complete the prescribed course and inform your doctor immediately of any penicillin allergy or rash.',
  },
};

export async function findDoctorsTool(params: {
  specialty?: string;
  city?: string;
  language?: string;
  queryName?: string;
}): Promise<DoctorRecommendation[]> {
  const db = getFirestore();
  const snap = await db.collection('doctors').limit(50).get();
  if (snap.empty) return [];

  const targetSpec = params.specialty?.toLowerCase();
  const targetLang = params.language?.toLowerCase();
  const targetName = params.queryName?.toLowerCase();

  const hospitalsSnap = await db.collection('hospitals').limit(50).get();
  const hospitalMap = new Map<string, { name: string; city: string }>();
  hospitalsSnap.docs.forEach((h) => {
    const d = h.data();
    hospitalMap.set(h.id, { name: String(d.name || ''), city: String(d.city || '') });
  });

  const doctors = snap.docs
    .map((d) => {
      const data = d.data();
      const hosp = hospitalMap.get(String(data.hospitalId || ''));
      const langs: string[] = Array.isArray(data.languages) ? data.languages : ['English'];
      const spec = String(data.specialty || 'General Medicine');
      const rating = Number(data.rating || 4.5);

      let score = rating;
      if (targetSpec && spec.toLowerCase() === targetSpec) score += 10;
      if (targetLang && langs.some((l) => l.toLowerCase().includes(targetLang))) score += 3;
      if (params.city && hosp?.city.toLowerCase() === params.city.toLowerCase()) score += 2;
      if (targetName && String(data.name || '').toLowerCase().includes(targetName)) score += 15;

      const nextSlot = String(data.nextAvailableLabel || 'Today 4:30 PM');

      return {
        score,
        rec: {
          id: d.id,
          name: String(data.name || 'Dr. Demo Physician'),
          specialty: spec,
          hospitalId: String(data.hospitalId || ''),
          hospitalName: hosp?.name || String(data.hospitalName || 'Health Mate Partner Hospital'),
          experienceYears: Number(data.experienceYears || 8),
          languages: langs,
          rating,
          nextSlotLabel: nextSlot,
          isDemo: Boolean(data.isDemo ?? true),
          reason: `${spec}; speaks ${langs.join(', ')}; next slot ${nextSlot}`,
        } satisfies DoctorRecommendation,
      };
    })
    .filter(({ rec }) => {
      if (targetName) return rec.name.toLowerCase().includes(targetName);
      if (targetSpec) return rec.specialty.toLowerCase() === targetSpec;
      return true;
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.rec);

  return doctors;
}

export async function getNearestEmergencyHospital(city = 'Bengaluru'): Promise<{
  name: string;
  address: string;
  phone: string;
}> {
  const db = getFirestore();
  const snap = await db.collection('hospitals').where('emergency24x7', '==', true).limit(5).get();
  if (!snap.empty) {
    const match =
      snap.docs.find((d) => String(d.data().city || '').toLowerCase() === city.toLowerCase()) ||
      snap.docs[0];
    const data = match?.data();
    if (data) {
      return {
        name: String(data.name || 'Bengaluru Emergency Care Hospital'),
        address: String(data.address || `${city} Emergency Wing`),
        phone: String(data.phone || '108'),
      };
    }
  }
  return {
    name: `${city} General Emergency Hospital`,
    address: `Central Emergency Wing, ${city}`,
    phone: '108',
  };
}

export async function getJourneyTool(patientId: string) {
  const db = getFirestore();
  const snap = await db
    .collection('journeys')
    .where('patientId', '==', patientId)
    .limit(5)
    .get();
  if (snap.empty) return null;
  const docs = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) =>
      String((b as { updatedAt?: string }).updatedAt || '').localeCompare(
        String((a as { updatedAt?: string }).updatedAt || ''),
      ),
    );
  return docs[0] ?? null;
}

export async function getBillingTool(patientId: string) {
  const db = getFirestore();
  const snap = await db
    .collection('billing')
    .where('patientId', '==', patientId)
    .limit(5)
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getReportsTool(patientId: string) {
  const db = getFirestore();
  const snap = await db
    .collection('reports')
    .where('patientId', '==', patientId)
    .limit(10)
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export type MedicineInfoResult =
  | {
      found: true;
      name: string;
      category: string;
      purpose: string;
      precautions: string;
      disclaimer: string;
    }
  | {
      found: false;
      disclaimer: string;
      summary: string;
    };

export function getMedicineInfoTool(queryText: string): MedicineInfoResult {
  const lower = queryText.toLowerCase();
  const matchedKey = Object.keys(MEDICINE_REFERENCE).find((key) => lower.includes(key));
  if (!matchedKey) {
    return {
      found: false,
      disclaimer: "Please follow your doctor's prescription.",
      summary:
        "I can provide general category and precaution information for common medicines (e.g. Paracetamol, Ibuprofen, Cetirizine, Metformin, Amoxicillin). Please follow your doctor's prescription and never adjust doses without medical advice.",
    };
  }
  const info = MEDICINE_REFERENCE[matchedKey]!;
  return {
    found: true,
    name: matchedKey.charAt(0).toUpperCase() + matchedKey.slice(1),
    ...info,
    disclaimer: "Please follow your doctor's prescription.",
  };
}

export async function createHandoffTool(params: {
  patientId: string;
  patientName?: string;
  reason: string;
  priority: 'urgent' | 'high' | 'normal';
  summary: string;
  journeyId?: string;
}): Promise<string> {
  const db = getFirestore();
  const now = new Date().toISOString();
  const priorityRank = params.priority === 'urgent' ? 3 : params.priority === 'high' ? 2 : 1;
  const ref = await db.collection('handoffs').add({
    patientId: params.patientId,
    patientName: params.patientName || 'Patient',
    reason: params.reason,
    priority: params.priority,
    priorityRank,
    status: 'open',
    assignedTo: null,
    summary: params.summary,
    journeyId: params.journeyId || null,
    messages: [],
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}
