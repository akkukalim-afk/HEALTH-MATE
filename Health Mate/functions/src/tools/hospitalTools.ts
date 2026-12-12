import { getFirestore } from 'firebase-admin/firestore';

export interface DoctorRecommendation {
  id: string;
  name: string;
  specialty: string;
  hospitalId: string;
  hospitalName: string;
  hospitalAddress?: string;
  hospitalLat?: number;
  hospitalLng?: number;
  consultationFee?: number;
  experienceYears: number;
  languages: string[];
  rating: number;
  nextSlotLabel: string;
  isDemo: boolean;
  reason: string;
}

export interface HospitalSummary {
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
  azithromycin: {
    category: 'Antibiotic (Macrolide class)',
    purpose: 'Prescribed by physicians for specific bacterial respiratory, ear, or throat infections.',
    precautions:
      'Requires a doctor’s prescription; complete the prescribed course and inform your doctor of any heart rhythm or liver conditions.',
  },
  pantoprazole: {
    category: 'Proton Pump Inhibitor (PPI)',
    purpose: 'Commonly used to reduce stomach acid in acidity, reflux (GERD), and gastritis.',
    precautions:
      'Typically taken before a meal as advised; avoid long-term unmonitored daily use without medical review.',
  },
  omeprazole: {
    category: 'Proton Pump Inhibitor (PPI)',
    purpose: 'Commonly used to manage acid reflux, heartburn, and gastric ulcers.',
    precautions:
      'Usually taken before breakfast; check with your doctor if symptoms persist beyond 2 weeks.',
  },
  montelukast: {
    category: 'Leukotriene Receptor Antagonist',
    purpose: 'Commonly used for allergic rhinitis and asthma maintenance as prescribed.',
    precautions:
      'Take as advised (often in the evening) and report any unusual mood or sleep changes to your doctor.',
  },
  levocetirizine: {
    category: 'Second-generation Antihistamine',
    purpose: 'Commonly used to relieve allergy symptoms such as sneezing, hives, and watery eyes.',
    precautions: 'May cause mild drowsiness in some people; avoid alcohol while taking it.',
  },
  ors: {
    category: 'Oral Rehydration Salts',
    purpose: 'Used to replenish fluids and electrolytes lost during dehydration, diarrhea, or vomiting.',
    precautions:
      'Mix with clean drinking water strictly in the packet-recommended proportion; seek urgent care if unable to keep fluids down.',
  },
  atorvastatin: {
    category: 'Statin (Lipid-lowering)',
    purpose: 'Prescribed to help manage cholesterol levels and reduce cardiovascular risk.',
    precautions:
      'Take regularly as prescribed alongside diet/exercise; report unexplained muscle pain or weakness to your doctor.',
  },
  amlodipine: {
    category: 'Calcium Channel Blocker',
    purpose: 'Prescribed to help manage high blood pressure (hypertension) and certain chest conditions.',
    precautions:
      'Do not skip or stop doses abruptly; report significant ankle swelling or dizziness to your doctor.',
  },
};

const MEDICINE_ALIASES: Record<string, string> = {
  dolo: 'paracetamol',
  'dolo 650': 'paracetamol',
  crocin: 'paracetamol',
  calpol: 'paracetamol',
  panadol: 'paracetamol',
  advil: 'ibuprofen',
  brufen: 'ibuprofen',
  zyrtec: 'cetirizine',
  pantocid: 'pantoprazole',
  pan: 'pantoprazole',
  omez: 'omeprazole',
  electral: 'ors',
  'vitamin d': 'ors',
};

const SPECIALTY_ALIASES: Record<string, string> = {
  cardiologist: 'cardiology',
  dermatologist: 'dermatology',
  neurologist: 'neurology',
  orthopedics: 'orthopaedics',
  orthopaedic: 'orthopaedics',
  orthopedic: 'orthopaedics',
  pediatrics: 'paediatrics',
  pediatrician: 'paediatrics',
  paediatrician: 'paediatrics',
  gynecology: 'gynaecology',
  gynecologist: 'gynaecology',
  gynaecologist: 'gynaecology',
  pulmonologist: 'pulmonology',
  gastroenterologist: 'gastroenterology',
  ophthalmologist: 'ophthalmology',
  psychiatrist: 'psychiatry',
  physician: 'general medicine',
  'general physician': 'general medicine',
};

function normalizeSpecialtyFilter(raw?: string): string | undefined {
  const trimmed = raw?.trim().toLowerCase();
  if (!trimmed || trimmed === 'all' || trimmed === 'all specialties') return undefined;
  return SPECIALTY_ALIASES[trimmed] || trimmed;
}

export async function findDoctorsTool(params: {
  specialty?: string;
  city?: string;
  language?: string;
  queryName?: string;
  hospitalQuery?: string;
}): Promise<DoctorRecommendation[]> {
  const db = getFirestore();
  const snap = await db.collection('doctors').limit(60).get();
  if (snap.empty) return [];

  const targetSpec = normalizeSpecialtyFilter(params.specialty);
  const targetLang = params.language?.trim().toLowerCase();
  const targetName = params.queryName?.trim().toLowerCase();
  const targetHospital = params.hospitalQuery?.trim().toLowerCase();

  const hospitalsSnap = await db.collection('hospitals').limit(50).get();
  const hospitalMap = new Map<
    string,
    { name: string; city: string; address: string; lat?: number; lng?: number }
  >();
  hospitalsSnap.docs.forEach((h) => {
    const d = h.data();
    hospitalMap.set(h.id, {
      name: String(d.name || ''),
      city: String(d.city || ''),
      address: String(d.address || ''),
      lat: typeof d.lat === 'number' ? d.lat : undefined,
      lng: typeof d.lng === 'number' ? d.lng : undefined,
    });
  });

  const scored = snap.docs.map((d) => {
    const data = d.data();
    const hosp = hospitalMap.get(String(data.hospitalId || ''));
    const langs: string[] = Array.isArray(data.languages) ? data.languages : ['English'];
    const spec = String(data.specialty || 'General Medicine');
    const rating = Number(data.rating || 4.5);
    const hospitalName =
      hosp?.name || String(data.hospitalName || 'Health Mate Partner Hospital');

    let score = rating;
    if (targetSpec && spec.toLowerCase() === targetSpec) score += 12;
    if (targetLang && langs.some((l) => l.toLowerCase().includes(targetLang))) score += 4;
    if (params.city && hosp?.city.toLowerCase() === params.city.toLowerCase()) score += 2;
    if (targetName && String(data.name || '').toLowerCase().includes(targetName)) score += 20;
    if (
      targetHospital &&
      (hospitalName.toLowerCase().includes(targetHospital) ||
        (hosp?.address || '').toLowerCase().includes(targetHospital))
    ) {
      score += 10;
    }

    const nextSlot = String(data.nextAvailableLabel || 'Today 4:30 PM');

    return {
      score,
      hospAddress: hosp?.address || '',
      rec: {
        id: d.id,
        name: String(data.name || 'Dr. Demo Physician'),
        specialty: spec,
        hospitalId: String(data.hospitalId || ''),
        hospitalName,
        hospitalAddress: hosp?.address,
        hospitalLat: hosp?.lat,
        hospitalLng: hosp?.lng,
        consultationFee: typeof data.consultationFee === 'number' ? data.consultationFee : 600,
        experienceYears: Number(data.experienceYears || 8),
        languages: langs,
        rating,
        nextSlotLabel: nextSlot,
        isDemo: Boolean(data.isDemo ?? true),
        reason: `${spec} • ${langs.join(', ')} • Next: ${nextSlot}`,
      } satisfies DoctorRecommendation,
    };
  });

  const strictFiltered = scored.filter(({ rec, hospAddress }) => {
    if (targetName && !rec.name.toLowerCase().includes(targetName)) return false;
    if (targetSpec && rec.specialty.toLowerCase() !== targetSpec) return false;
    if (
      targetHospital &&
      !rec.hospitalName.toLowerCase().includes(targetHospital) &&
      !hospAddress.toLowerCase().includes(targetHospital)
    ) {
      return false;
    }
    return true;
  });

  if (strictFiltered.length > 0) {
    return strictFiltered.sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.rec);
  }

  // Fallback: relax hospital filter first if exact specialty + hospital combination had 0 results
  if (targetSpec || targetHospital || targetName) {
    const relaxed = scored.filter(({ rec }) => {
      if (targetName) return rec.name.toLowerCase().includes(targetName);
      if (targetSpec) return rec.specialty.toLowerCase() === targetSpec;
      return true;
    });
    if (relaxed.length > 0) {
      return relaxed.sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.rec);
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.rec);
}

export async function findHospitalsTool(params: {
  query?: string;
  city?: string;
  emergencyOnly?: boolean;
}): Promise<HospitalSummary[]> {
  const db = getFirestore();
  const snap = await db.collection('hospitals').limit(50).get();
  if (snap.empty) return [];

  const q = params.query?.trim().toLowerCase();
  const list = snap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        address: String(data.address || ''),
        city: String(data.city || 'Bengaluru'),
        lat: Number(data.lat || 12.9716),
        lng: Number(data.lng || 77.5946),
        phone: String(data.phone || '108'),
        departments: Array.isArray(data.departments) ? (data.departments as string[]) : [],
        emergency24x7: Boolean(data.emergency24x7),
        rating: Number(data.rating || 4.5),
      } satisfies HospitalSummary;
    })
    .filter((h) => {
      if (params.emergencyOnly && !h.emergency24x7) return false;
      if (q) {
        return (
          h.name.toLowerCase().includes(q) ||
          h.address.toLowerCase().includes(q) ||
          h.departments.some((dep) => dep.toLowerCase().includes(q))
        );
      }
      return true;
    })
    .sort((a, b) => b.rating - a.rating);

  return list.slice(0, 3);
}

export async function getAppointmentsTool(patientId: string) {
  const db = getFirestore();
  const snap = await db
    .collection('appointments')
    .where('patientId', '==', patientId)
    .limit(10)
    .get();
  if (snap.empty) return [];
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) =>
      String((b as { createdAt?: string }).createdAt || '').localeCompare(
        String((a as { createdAt?: string }).createdAt || ''),
      ),
    );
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
  const directKey = Object.keys(MEDICINE_REFERENCE).find((key) => lower.includes(key));
  const aliasKey = !directKey
    ? Object.entries(MEDICINE_ALIASES).find(([alias]) => lower.includes(alias))?.[1]
    : undefined;
  const matchedKey = directKey || aliasKey;
  if (!matchedKey) {
    return {
      found: false,
      disclaimer: "Please follow your doctor's prescription.",
      summary:
        "I can share general category and safety information for common medicines (e.g., Paracetamol/Dolo, Ibuprofen, Cetirizine, Pantoprazole, Metformin, Amoxicillin, ORS), though I cannot prescribe or suggest dosages. Please follow your doctor's prescription.",
    };
  }
  const info = MEDICINE_REFERENCE[matchedKey]!;
  return {
    found: true,
    name: matchedKey.toUpperCase() === 'ORS' ? 'ORS (Oral Rehydration Salts)' : matchedKey.charAt(0).toUpperCase() + matchedKey.slice(1),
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
