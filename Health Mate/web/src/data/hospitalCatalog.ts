import hospitalsData from '../../../scripts/seed/hospitals.json';
import doctorsData from '../../../scripts/seed/doctors.json';
import type { DoctorRecord, HospitalRecord, SlotRecord } from '@/services/hospitals';

export const CATALOG_HOSPITALS: HospitalRecord[] = hospitalsData as HospitalRecord[];

const hospitalMap = new Map(CATALOG_HOSPITALS.map((h) => [h.id, h]));

const WORKING_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
];

export function generateScheduleSlots(doctorId: string, days = 4): SlotRecord[] {
  const now = new Date();
  const slots: SlotRecord[] = [];

  for (let d = 0; d < days; d += 1) {
    const day = new Date(now);
    day.setDate(now.getDate() + d);
    const yyyy = day.getFullYear();
    const mm = String(day.getMonth() + 1).padStart(2, '0');
    const dd = String(day.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;

    for (const hhmm of WORKING_SLOTS) {
      const [hStr, mStr] = hhmm.split(':');
      const startDate = new Date(yyyy, day.getMonth(), day.getDate(), Number(hStr), Number(mStr));
      if (d === 0 && startDate.getTime() <= now.getTime() + 15 * 60_000) continue;

      const endDate = new Date(startDate.getTime() + 30 * 60_000);
      const slotId = `${dateStr}_${hhmm.replace(':', '')}`;
      const label = startDate.toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });

      slots.push({
        id: slotId,
        doctorId,
        date: dateStr,
        start: startDate.toISOString(),
        end: endDate.toISOString(),
        label: `${d === 0 ? 'Today' : dateStr} ${label}`,
        status: 'open',
      });
    }
  }

  return slots;
}

export const CATALOG_DOCTORS: DoctorRecord[] = (
  doctorsData as Array<Omit<DoctorRecord, 'hospitalName' | 'city'>>
).map((doc) => {
  const hosp = hospitalMap.get(doc.hospitalId);
  const firstSlot = generateScheduleSlots(doc.id, 2)[0];
  return {
    ...doc,
    hospitalName: hosp?.name || 'Health Mate Partner Hospital',
    city: hosp?.city || 'Bengaluru',
    nextAvailableLabel: firstSlot?.label || 'Tomorrow 9:00 AM',
    consultationFee: 600,
  };
});
