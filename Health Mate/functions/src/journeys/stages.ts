export type StageStatus = 'pending' | 'active' | 'done' | 'skipped' | 'blocked';
export type StageOwner = 'AIRA' | 'staff' | 'patient';

export interface JourneyStage {
  key: string;
  title: string;
  status: StageStatus;
  owner: StageOwner;
  timestamp?: string;
  eta?: string;
  notes?: string;
}

export function createInitialJourneyStages(nowIso: string, reason?: string): JourneyStage[] {
  return [
    { key: 'first_contact', title: 'First contact', status: 'done', owner: 'AIRA', timestamp: nowIso },
    {
      key: 'triage_completed',
      title: 'Triage completed',
      status: 'done',
      owner: 'AIRA',
      timestamp: nowIso,
      notes: reason || 'Specialty guidance completed',
    },
    {
      key: 'appointment_booked',
      title: 'Appointment booked',
      status: 'done',
      owner: 'AIRA',
      timestamp: nowIso,
    },
    {
      key: 'reminder_sent',
      title: 'Reminder sent',
      status: 'active',
      owner: 'AIRA',
      eta: '24h & 2h before visit',
    },
    { key: 'checked_in', title: 'Checked in', status: 'pending', owner: 'patient' },
    { key: 'consultation', title: 'Consultation', status: 'pending', owner: 'staff' },
    { key: 'tests_ordered', title: 'Tests / diagnostics ordered', status: 'pending', owner: 'staff' },
    { key: 'reports_ready', title: 'Reports ready', status: 'pending', owner: 'staff' },
    { key: 'billing', title: 'Billing', status: 'pending', owner: 'staff' },
    { key: 'pharmacy', title: 'Pharmacy', status: 'pending', owner: 'patient' },
    { key: 'follow_up', title: 'Follow-up check-in', status: 'pending', owner: 'AIRA' },
    { key: 'closed', title: 'Closed', status: 'pending', owner: 'AIRA' },
  ];
}
