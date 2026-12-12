import { describe, expect, it, vi, beforeEach } from 'vitest';

const findDoctorsMock = vi.fn();
const findHospitalsMock = vi.fn();
const getAppointmentsMock = vi.fn();
const createHandoffMock = vi.fn();

vi.mock('../tools/hospitalTools', () => ({
  findDoctorsTool: (...args: unknown[]) => findDoctorsMock(...args),
  findHospitalsTool: (...args: unknown[]) => findHospitalsMock(...args),
  getAppointmentsTool: (...args: unknown[]) => getAppointmentsMock(...args),
  createHandoffTool: (...args: unknown[]) => createHandoffMock(...args),
  getBillingTool: vi.fn(async () => []),
  getJourneyTool: vi.fn(async () => null),
  getMedicineInfoTool: vi.fn(() => ({ found: false, summary: 'No match', disclaimer: '' })),
  getReportsTool: vi.fn(async () => []),
}));

import { DeterministicOrchestratorProvider } from './provider';

describe('DeterministicOrchestratorProvider', () => {
  beforeEach(() => {
    findDoctorsMock.mockReset();
    findHospitalsMock.mockReset();
    getAppointmentsMock.mockReset();
    createHandoffMock.mockReset();
    findDoctorsMock.mockResolvedValue([
      {
        id: 'doc-1',
        name: 'Dr. Ananya Rao',
        specialty: 'General Medicine',
        hospitalId: 'hosp-1',
        hospitalName: 'Partner Hospital',
        experienceYears: 10,
        languages: ['English'],
        rating: 4.8,
        nextSlotLabel: 'Today 4:30 PM',
        isDemo: true,
        reason: 'General Medicine',
      },
    ]);
    findHospitalsMock.mockResolvedValue([
      {
        id: 'hosp-1',
        name: 'NIMHANS Bengaluru',
        address: 'Hosur Road, Bengaluru',
        city: 'Bengaluru',
        lat: 12.9402,
        lng: 77.5968,
        phone: '+91 80 2699 5000',
        departments: ['Neurology', 'Psychiatry'],
        emergency24x7: true,
        rating: 4.7,
      },
    ]);
    getAppointmentsMock.mockResolvedValue([
      {
        id: 'appt-1',
        doctorName: 'Dr. Ananya Rao',
        specialty: 'General Medicine',
        hospitalName: 'Partner Hospital',
        slotLabel: 'Today 4:30 PM',
        token: 'HM-101',
        status: 'confirmed',
      },
    ]);
    createHandoffMock.mockResolvedValue('handoff-123');
  });

  it('never emits undefined values in uiHints when booking without a specific specialty', async () => {
    const provider = new DeterministicOrchestratorProvider();
    const out = await provider.generateResponse({
      patientId: 'u1',
      patientName: 'Priya Nair',
      city: 'Bengaluru',
      language: 'en',
      contextSummary: '',
      recentTurns: [],
      userMessage: 'Book an Appointment',
    });

    expect(out.intent).toBe('book_appointment');
    expect(out.doctors?.length).toBe(1);
    const payload = out.uiHints[0]?.payload as { specialty?: unknown } | undefined;
    expect(payload?.specialty).toBe('All Specialties');
  });

  it('routes specialty quick-reply chips directly to find_doctor', async () => {
    const provider = new DeterministicOrchestratorProvider();
    for (const chip of ['General Medicine', 'Cardiology', 'Dermatology']) {
      const out = await provider.generateResponse({
        patientId: 'u1',
        patientName: 'Priya Nair',
        city: 'Bengaluru',
        language: 'en',
        contextSummary: '',
        recentTurns: [],
        userMessage: chip,
      });

      expect(out.intent).toBe('find_doctor');
      expect(out.entities.specialty).toBe(chip);
      expect(findDoctorsMock).toHaveBeenLastCalledWith({
        specialty: chip,
        city: 'Bengaluru',
        language: 'English',
        queryName: undefined,
        hospitalQuery: undefined,
      });
    }
  });

  it('extracts doctor name, hospital area, mini map, and upcoming appointments interactively', async () => {
    const provider = new DeterministicOrchestratorProvider();

    const byDoctor = await provider.generateResponse({
      patientId: 'u1',
      patientName: 'Priya Nair',
      city: 'Bengaluru',
      language: 'en',
      contextSummary: '',
      recentTurns: [],
      userMessage: 'Book with Dr. Ananya',
    });
    expect(byDoctor.intent).toBe('find_doctor');
    expect(findDoctorsMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryName: 'Ananya' }),
    );
    expect(byDoctor.uiHints.some((h) => h.type === 'slot_picker')).toBe(true);

    const byArea = await provider.generateResponse({
      patientId: 'u1',
      patientName: 'Priya Nair',
      city: 'Bengaluru',
      language: 'en',
      contextSummary: '',
      recentTurns: [],
      userMessage: 'Cardiologist near Koramangala speaking Kannada',
    });
    expect(byArea.intent).toBe('find_doctor');
    expect(findDoctorsMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        specialty: 'Cardiology',
        hospitalQuery: 'koramangala',
        language: 'kannada',
      }),
    );

    const mapRes = await provider.generateResponse({
      patientId: 'u1',
      patientName: 'Priya Nair',
      city: 'Bengaluru',
      language: 'en',
      contextSummary: '',
      recentTurns: [],
      userMessage: 'Hospital mini map for NIMHANS',
    });
    expect(mapRes.intent).toBe('hospital_info');
    expect(mapRes.uiHints.some((h) => h.type === 'hospital_map')).toBe(true);

    const apptsRes = await provider.generateResponse({
      patientId: 'u1',
      patientName: 'Priya Nair',
      city: 'Bengaluru',
      language: 'en',
      contextSummary: '',
      recentTurns: [],
      userMessage: 'Show my appointments',
    });
    expect(apptsRes.intent).toBe('appointments_status');
    expect(apptsRes.uiHints.some((h) => h.type === 'appointments_card')).toBe(true);
  });

  it('does not falsely escalate quick booking actions on repeat, and escalates on 3 consecutive stuck turns', async () => {
    const provider = new DeterministicOrchestratorProvider();

    const bookingRepeat = await provider.generateResponse({
      patientId: 'u1',
      patientName: 'Priya Nair',
      city: 'Bengaluru',
      language: 'en',
      contextSummary: '',
      recentTurns: [
        { role: 'user', text: 'hi' },
        { role: 'assistant', text: 'Namaste', intent: 'smalltalk' },
        { role: 'user', text: 'Book an Appointment' },
        { role: 'assistant', text: 'Here are doctors', intent: 'book_appointment' },
      ],
      userMessage: 'Book an Appointment',
    });
    expect(bookingRepeat.intent).toBe('book_appointment');
    expect(createHandoffMock).not.toHaveBeenCalled();

    const stuckRepeat = await provider.generateResponse({
      patientId: 'u1',
      patientName: 'Priya Nair',
      city: 'Bengaluru',
      language: 'en',
      contextSummary: '',
      recentTurns: [
        { role: 'user', text: 'something is unclear' },
        { role: 'assistant', text: 'Please clarify', intent: 'symptom_triage' },
        { role: 'user', text: 'something is unclear' },
        { role: 'assistant', text: 'Please clarify', intent: 'symptom_triage' },
      ],
      userMessage: 'something is unclear',
    });
    expect(stuckRepeat.intent).toBe('talk_to_human');
    expect(createHandoffMock).toHaveBeenCalledTimes(1);
  });
});
