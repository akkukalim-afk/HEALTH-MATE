export type MedicalSpecialty =
  | 'General Medicine'
  | 'Cardiology'
  | 'Pulmonology'
  | 'Orthopaedics'
  | 'ENT'
  | 'Dermatology'
  | 'Gynaecology'
  | 'Paediatrics'
  | 'Neurology'
  | 'Gastroenterology'
  | 'Ophthalmology'
  | 'Psychiatry';

interface SpecialtyRule {
  specialty: MedicalSpecialty;
  keywords: RegExp[];
}

const SPECIALTY_RULES: SpecialtyRule[] = [
  {
    specialty: 'Cardiology',
    keywords: [
      /\b(cardiology|cardiologist|palpitation|heart|bp|blood pressure|hypertension|cardio|chest discomfort)\b/i,
      /दिल|हृदय|ಹೃದಯ|இதயம்|గుండె/,
    ],
  },
  {
    specialty: 'Pulmonology',
    keywords: [
      /\b(pulmonology|pulmonologist|cough|asthma|wheezing|bronchitis|lung|sputum|breathing|phlegm)\b/i,
      /खांसी|दमा|ಕೆಮ್ಮು|இருமல்|దగ్గు/,
    ],
  },
  {
    specialty: 'Neurology',
    keywords: [
      /\b(neurology|neurologist|migraine|headache|dizzy|dizziness|vertigo|numbness|tingling|tremor|nerve)\b/i,
      /सिरदर्द|माइग्रेन|ತಲೆನೋವು|தலைவலி|తలనొప్పి/,
    ],
  },
  {
    specialty: 'Orthopaedics',
    keywords: [
      /\b(orthopaedics|orthopedics|orthopaedic|orthopedic|fracture|joint|knee|back pain|spine|shoulder|sprain|ankle|bone|arthritis)\b/i,
      /कमर दर्द|हड्डी|ಮೂಳೆ|எலும்பு|ఎముక/,
    ],
  },
  {
    specialty: 'ENT',
    keywords: [
      /\b(ent|ear|hearing|throat|tonsil|sinus|nose|nasal|sore throat|hoarse)\b/i,
      /गला|कान|ಕಿವಿ|ಗಂಟಲು|காது|தொண்டை|చెవి|గొంతు/,
    ],
  },
  {
    specialty: 'Dermatology',
    keywords: [
      /\b(dermatology|dermatologist|rash|itch|itching|skin|acne|eczema|psoriasis|hair fall|allergy spot)\b/i,
      /त्वचा|खुजली|ಚರ್ಮ|தோல்|చర్మం/,
    ],
  },
  {
    specialty: 'Gynaecology',
    keywords: [
      /\b(gynaecology|gynecology|gynaecologist|gynecologist|period|menstrual|pcos|pregnancy|prenatal|gynec|pelvic|ovary)\b/i,
      /गर्भ|मासिक|ಗರ್ಭ/,
    ],
  },
  {
    specialty: 'Paediatrics',
    keywords: [
      /\b(paediatrics|pediatrics|paediatrician|pediatrician|child|kid|toddler|pediatric|paediatric|vaccination|school age)\b/i,
      /बच्चा|शिशु|ಮಗು|குழந்தை|పిల్లలు/,
    ],
  },
  {
    specialty: 'Gastroenterology',
    keywords: [
      /\b(gastroenterology|gastroenterologist|stomach|abdomen|acidity|gastric|ulcer|diarrhea|constipation|nausea|vomiting|liver)\b/i,
      /पेट|एसिडिटी|ಹೊಟ್ಟೆ|வயிறு|కడుపు/,
    ],
  },
  {
    specialty: 'Ophthalmology',
    keywords: [
      /\b(ophthalmology|ophthalmologist|eye|vision|blurry|cataract|red eye|conjunctivitis|spectacles)\b/i,
      /आंख|ಆಂಖ|ಕಣ್ಣು|கண்|కన్ను/,
    ],
  },
  {
    specialty: 'Psychiatry',
    keywords: [
      /\b(psychiatry|psychiatrist|anxiety|depression|insomnia|stress|panic|sleep disorder|mental health)\b/i,
      /चिंता|नींद|ಆತಂಕ/,
    ],
  },
  {
    specialty: 'General Medicine',
    keywords: [
      /\b(general medicine|general physician|physician|fever|flu|cold|fatigue|weakness|body ache|viral|infection|checkup)\b/i,
      /बुखार|जुकाम|ಜ್ವರ|காய்ச்சல்|జ్వరం|ताप|জ্বর|പനി|તાવ|ਬੁਖਾਰ|بخار/,
    ],
  },
];

export function mapSymptomsToSpecialty(text: string): {
  specialty: MedicalSpecialty;
  matched: boolean;
} {
  for (const rule of SPECIALTY_RULES) {
    if (rule.keywords.some((rx) => rx.test(text))) {
      return { specialty: rule.specialty, matched: true };
    }
  }
  return { specialty: 'General Medicine', matched: false };
}

export function extractDurationAndSeverity(text: string): {
  hasDuration: boolean;
  hasSeverity: boolean;
  duration?: string;
  severity?: string;
} {
  const durationMatch = text.match(
    /\b(\d+\s*(day|days|week|weeks|month|months|hour|hours)|since\s+\w+|yesterday|today|two days|three days)\b|(\d+|दो|तीन|एक)\s*(दिन|सप्ताह|महीने|ದಿನ|நாள்|రోజులు|दिवस|দিন|ദിവസം|દિવસ|ਦਿਨ|دن)/i,
  );
  const severityMatch = text.match(
    /\b(mild|moderate|severe|bad|high|low|manageable|intense|worsening)\b|तेज|हल्का|मध्यम|ತೀವ್ರ|கடுமையான|తీవ్రమైన/i,
  );

  return {
    hasDuration: Boolean(durationMatch),
    hasSeverity: Boolean(severityMatch),
    duration: durationMatch?.[0],
    severity: severityMatch?.[0],
  };
}
