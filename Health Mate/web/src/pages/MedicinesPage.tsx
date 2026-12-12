import { useState } from 'react';
import { AlertTriangle, Pill, Search } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

interface MedicineEntry {
  name: string;
  category: string;
  purpose: string;
  precautions: string;
}

const MEDICINES: MedicineEntry[] = [
  {
    name: 'Paracetamol',
    category: 'Analgesic & Antipyretic',
    purpose: 'Commonly used to help reduce fever and mild-to-moderate aches.',
    precautions:
      'Avoid exceeding daily limits or combining multiple fever medicines containing paracetamol; consult a doctor if you have liver conditions.',
  },
  {
    name: 'Ibuprofen',
    category: 'NSAID (Anti-inflammatory)',
    purpose: 'Commonly used for inflammation, joint/muscle pain, and fever.',
    precautions:
      'Usually taken with food; avoid if you have stomach ulcers, kidney issues, or NSAID sensitivity unless advised by your doctor.',
  },
  {
    name: 'Cetirizine',
    category: 'Antihistamine',
    purpose: 'Commonly used to relieve allergy symptoms such as sneezing, itching, and runny nose.',
    precautions: 'May cause mild drowsiness; avoid driving if you feel sleepy.',
  },
  {
    name: 'Metformin',
    category: 'Oral Antidiabetic',
    purpose: 'Commonly prescribed to help manage blood sugar levels in Type 2 diabetes.',
    precautions: 'Take exactly as scheduled by your doctor and keep regular follow-up tests.',
  },
  {
    name: 'Amoxicillin',
    category: 'Antibiotic (Penicillin class)',
    purpose: 'Used for bacterial infections only when prescribed by a doctor.',
    precautions:
      'Complete the prescribed course and inform your doctor immediately of any penicillin allergy or rash.',
  },
];

export function MedicinesPage() {
  const [query, setQuery] = useState('');

  const filtered = MEDICINES.filter((m) =>
    `${m.name} ${m.category} ${m.purpose}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="hm-glass-card rounded-card-lg p-6 space-y-4">
          <h1 className="font-display text-2xl font-bold text-primary-dark">
            Medicine Information
          </h1>
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              <strong>Please follow your doctor&apos;s prescription.</strong> AIRA provides general
              category and precaution information only — never dosages or medicine substitutions.
            </span>
          </div>

          <div className="relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a medicine name (e.g. Paracetamol, Cetirizine)..."
              className="w-full rounded-2xl border border-lavender-300 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((med) => (
            <div key={med.name} className="hm-glass-card rounded-card p-5 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <Pill className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-primary-dark">{med.name}</h2>
                  <p className="text-xs font-semibold text-primary">{med.category}</p>
                </div>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{med.purpose}</p>
              <p className="text-xs text-slate-600 bg-white/80 rounded-xl p-3 border border-lavender-200">
                <strong>Precautions:</strong> {med.precautions}
              </p>
              <p className="text-[11px] font-semibold text-amber-700">
                Please follow your doctor&apos;s prescription.
              </p>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
