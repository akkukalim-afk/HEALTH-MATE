export type UserRole = 'patient' | 'staff' | 'admin';

export interface ConsentRecord {
  accepted: boolean;
  acceptedAt: string;
  aiDisclosureAccepted: boolean;
  voiceProcessingAccepted: boolean;
  version: string;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  age?: number;
  gender?: 'female' | 'male' | 'other' | 'prefer_not_to_say';
  phone: string;
  email?: string;
  city: string;
  preferredLanguage: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  allergies?: string;
  conditions?: string;
  role: UserRole;
  consent?: ConsentRecord;
  onboardingCompleted: boolean;
  contextSummary?: string;
  voiceEnabled?: boolean;
  voiceSpeed?: number;
  voicePitch?: number;
  preferredVoiceName?: string;
  notificationsEnabled?: boolean;
  createdAt: string;
  updatedAt: string;
}
