import { httpsCallable } from 'firebase/functions';
import { doc, getDoc } from 'firebase/firestore';
import { db, functions, shouldUseCloudFunctions } from '@/lib/firebase';
import { appendConversationMessage } from '@/services/conversations';
import { fetchDoctors } from '@/services/hospitals';
import {
  detectMultilingualIntent,
  getTemplatesForLanguage,
  inferMultilingualSpecialty,
} from '@/services/multilingualAira';
import type { DoctorSummary, EscalationPayload, UiHint } from '@/types/chat';

export interface AiraChatRequest {
  message: string;
  language: string;
  conversationId?: string;
  channel?: 'web' | 'telephony' | 'whatsapp';
}

export interface AiraChatResponse {
  conversationId: string;
  reply: string;
  intent: string;
  entities: Record<string, unknown>;
  quickReplies: string[];
  doctors?: DoctorSummary[];
  uiHints: UiHint[];
  escalation?: EscalationPayload;
  handoffId?: string;
}

const CLIENT_RED_FLAGS = [
  /\b(severe\s+)?chest\s*(pain|tightness|pressure)\b/i,
  /\b(difficulty\s*breathing|can'?t\s*breathe|cannot\s*breathe)\b/i,
  /\b(face\s*droop|arm\s*weakness|slurred\s*speech|stroke)\b/i,
  /\b(severe|uncontrolled)\s*bleeding\b/i,
  /\b(unconscious|passed\s*out|seizure|poison|overdose|anaphylaxis)\b/i,
  /\b(suicidal|suicide|kill\s*myself|want\s*to\s*die)\b/i,
  /सीने में (तेज )?दर्द|सांस लेने में तकलीफ|आत्महत्या/i,
  /ಎದೆ ನೋವು|ಉಸಿರಾಟದ ತೊಂದರೆ|ಆತ್ಮಹತ್ಯೆ/i,
  /மார்பு வலி|மூச்சுத் திணறல்/i,
  /ఛాతీ నొప్పి|శ్వాస తీసుకోవడంలో ఇబ్బంది/i,
];

async function sparkHostingFallback(
  payload: AiraChatRequest,
  patientName = 'Friend',
  city = 'Bengaluru',
): Promise<AiraChatResponse> {
  const msg = payload.message.trim();
  const lang = payload.language || 'en';
  const tpl = getTemplatesForLanguage(lang);
  const convId = payload.conversationId || `conv-${Date.now()}`;

  if (CLIENT_RED_FLAGS.some((rx) => rx.test(msg))) {
    const isSelfHarm = /\b(suicidal|suicide|kill\s*myself|want\s*to\s*die)\b|आत्महत्या|ಆತ್ಮಹತ್ಯೆ/i.test(
      msg,
    );
    const replyText = isSelfHarm ? tpl.selfHarm : tpl.emergency;
    const escalation: EscalationPayload = {
      isEmergency: true,
      isSelfHarm,
      reason: isSelfHarm
        ? 'Self-harm or suicidal ideation detected'
        : 'Red-flag emergency symptoms detected',
      helpline: isSelfHarm ? '14416' : '112',
      nearestHospital: {
        name: "St. John's Medical College Hospital",
        address: 'Sarjapur Road, Koramangala, Bengaluru',
        phone: '+91 80 2206 5000',
      },
    };

    if (payload.conversationId) {
      try {
        await appendConversationMessage(payload.conversationId, {
          role: 'user',
          text: msg,
          language: lang,
        });
        await appendConversationMessage(payload.conversationId, {
          role: 'assistant',
          text: replyText,
          language: lang,
          escalation,
        });
      } catch {
        // ignore
      }
    }

    return {
      conversationId: convId,
      reply: replyText,
      intent: 'emergency',
      entities: {},
      quickReplies: [],
      uiHints: [{ type: 'emergency', payload: escalation }],
      escalation,
    };
  }

  const intent = detectMultilingualIntent(msg);
  const specialty = inferMultilingualSpecialty(msg);
  const allDocs = await fetchDoctors();
  const matchingDocs: DoctorSummary[] = allDocs
    .filter((d) =>
      intent === 'find_doctor' || intent === 'symptom_triage' || intent === 'book_appointment'
        ? d.specialty === specialty || !/cardiology|neurology|pulmonology|orthopaedics|ent|dermatology|gastroenterology|ophthalmology|paediatrics|gynaecology|psychiatry/i.test(specialty)
        : false,
    )
    .slice(0, 3)
    .map((d) => ({
      id: d.id,
      name: d.name,
      specialty: d.specialty,
      hospitalId: d.hospitalId,
      hospitalName: d.hospitalName,
      experienceYears: d.experienceYears,
      languages: d.languages,
      rating: d.rating,
      nextSlotLabel: d.nextAvailableLabel || 'Today 4:30 PM',
      isDemo: d.isDemo,
      reason: `${d.specialty}; ${d.languages.join(', ')}; ${d.nextAvailableLabel || 'Today'}`,
    }));

  const doctorsToShow =
    intent === 'symptom_triage' || intent === 'find_doctor' || intent === 'book_appointment'
      ? matchingDocs.length > 0
        ? matchingDocs
        : allDocs.slice(0, 3).map((d) => ({
            id: d.id,
            name: d.name,
            specialty: d.specialty,
            hospitalId: d.hospitalId,
            hospitalName: d.hospitalName,
            experienceYears: d.experienceYears,
            languages: d.languages,
            rating: d.rating,
            nextSlotLabel: d.nextAvailableLabel || 'Today 4:30 PM',
            isDemo: d.isDemo,
          }))
      : undefined;

  let replyText = '';
  switch (intent) {
    case 'smalltalk':
      replyText = tpl.smalltalk(patientName);
      break;
    case 'find_doctor':
    case 'book_appointment':
      replyText = tpl.findDoctor(patientName, specialty);
      break;
    case 'journey_status':
      replyText = tpl.journey(patientName);
      break;
    case 'billing_details':
      replyText = tpl.billing(patientName);
      break;
    case 'medicine_info':
      replyText = tpl.medicine(patientName);
      break;
    case 'reports_status':
      replyText = tpl.reports(patientName);
      break;
    case 'talk_to_human':
      replyText = tpl.talkHuman(patientName);
      break;
    case 'hospital_info':
      replyText = tpl.hospitalInfo(city);
      break;
    default:
      replyText = tpl.triageRecommend(patientName, specialty, doctorsToShow?.length || 0);
      break;
  }

  if (payload.conversationId) {
    try {
      await appendConversationMessage(payload.conversationId, {
        role: 'user',
        text: msg,
        language: lang,
      });
      await appendConversationMessage(payload.conversationId, {
        role: 'assistant',
        text: replyText,
        language: lang,
        doctors: doctorsToShow,
        quickReplies: tpl.quickReplies,
      });
    } catch {
      // ignore if offline
    }
  }

  return {
    conversationId: convId,
    reply: replyText,
    intent,
    entities: { specialty },
    doctors: doctorsToShow,
    quickReplies: tpl.quickReplies,
    uiHints:
      doctorsToShow && doctorsToShow.length > 0
        ? [{ type: 'doctor_suggestions', payload: { specialty, doctors: doctorsToShow } }]
        : [],
  };
}

export async function callAiraChat(
  payload: AiraChatRequest,
  patientMeta?: { name?: string; city?: string; uid?: string },
): Promise<AiraChatResponse> {
  if (shouldUseCloudFunctions()) {
    try {
      const fn = httpsCallable<AiraChatRequest, AiraChatResponse>(functions, 'airaChat');
      const res = await fn(payload);
      return res.data;
    } catch (err) {
      if (import.meta.env.VITE_USE_EMULATORS === 'true') throw err;
    }
  }

  let firstName = patientMeta?.name?.split(' ')[0] || 'Friend';
  let city = patientMeta?.city || 'Bengaluru';
  if (patientMeta?.uid && !patientMeta.name) {
    try {
      const snap = await getDoc(doc(db, 'users', patientMeta.uid));
      if (snap.exists()) {
        firstName = String(snap.data().fullName || 'Friend').split(' ')[0] || 'Friend';
        city = String(snap.data().city || 'Bengaluru');
      }
    } catch {
      // ignore
    }
  }
  return sparkHostingFallback(payload, firstName, city);
}
