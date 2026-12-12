import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  CATALOG_DOCTORS,
  CATALOG_HOSPITALS,
  generateScheduleSlots,
} from '@/data/hospitalCatalog';

export interface HospitalRecord {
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
  source: string;
  sourceUrl?: string;
  fetchedAt?: string;
}

export interface DoctorRecord {
  id: string;
  name: string;
  specialty: string;
  hospitalId: string;
  hospitalName: string;
  city: string;
  languages: string[];
  experienceYears: number;
  rating: number;
  nextAvailableLabel?: string;
  consultationFee?: number;
  isDemo: boolean;
}

export interface SlotRecord {
  id: string;
  doctorId: string;
  date: string;
  start: string;
  end: string;
  label: string;
  status: 'open' | 'booked';
  bookedBy?: string;
}

export async function fetchHospitals(): Promise<HospitalRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'hospitals'), limit(50)));
    if (!snap.empty) {
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<HospitalRecord, 'id'>),
      }));
    }
  } catch {
    // Fallback to curated catalog if Firestore is empty or offline
  }
  return CATALOG_HOSPITALS;
}

export async function fetchDoctors(): Promise<DoctorRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'doctors'), limit(80)));
    if (!snap.empty) {
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DoctorRecord, 'id'>),
      }));
    }
  } catch {
    // Fallback to curated catalog
  }
  return CATALOG_DOCTORS;
}

export async function fetchDoctorSlots(doctorId: string): Promise<SlotRecord[]> {
  const baseline = generateScheduleSlots(doctorId, 4);
  try {
    const snap = await getDocs(
      query(collection(db, 'doctors', doctorId, 'slots'), orderBy('start', 'asc'), limit(80)),
    );
    if (snap.empty) {
      return baseline;
    }

    const fsMap = new Map<string, SlotRecord>();
    snap.docs.forEach((d) => {
      fsMap.set(d.id, { id: d.id, ...(d.data() as Omit<SlotRecord, 'id'>) });
    });

    // Merge Firestore slot status (so booked slots stay booked!) with baseline open slots
    const merged = baseline.map((slot) => fsMap.get(slot.id) || slot);
    // Also include any Firestore slots outside baseline range
    fsMap.forEach((slot, id) => {
      if (!merged.some((m) => m.id === id)) merged.push(slot);
    });
    return merged.sort((a, b) => a.start.localeCompare(b.start));
  } catch {
    return baseline;
  }
}
