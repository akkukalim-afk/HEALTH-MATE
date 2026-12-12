export type MessageRole = 'user' | 'assistant' | 'system' | 'staff';

export interface DoctorSummary {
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
  reason?: string;
}

export interface EscalationPayload {
  isEmergency: boolean;
  isSelfHarm?: boolean;
  reason: string;
  helpline?: string;
  nearestHospital?: {
    name: string;
    address: string;
    phone: string;
  };
  handoffId?: string;
}

export interface UiHint {
  type:
    | 'quick_replies'
    | 'doctor_suggestions'
    | 'slot_picker'
    | 'hospital_map'
    | 'appointments_card'
    | 'journey_card'
    | 'billing_card'
    | 'medicine_card'
    | 'handoff_card'
    | 'emergency';
  payload?: unknown;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  language: string;
  intent?: string;
  entities?: Record<string, unknown>;
  quickReplies?: string[];
  doctors?: DoctorSummary[];
  escalation?: EscalationPayload;
  uiHints?: UiHint[];
  feedback?: 'up' | 'down' | null;
  ts: string;
}

export interface ConversationDoc {
  id: string;
  patientId: string;
  language: string;
  channel: 'web' | 'telephony' | 'whatsapp';
  startedAt: string;
  updatedAt: string;
  outcome?: string;
  satisfaction?: 'up' | 'down' | null;
}
