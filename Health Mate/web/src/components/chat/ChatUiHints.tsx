import { useState } from 'react';
import {
  Calendar,
  CreditCard,
  Map as MapIcon,
  PhoneCall,
  Pill,
  Route as RouteIcon,
  Ticket,
} from 'lucide-react';
import { HospitalMiniMap } from '@/components/maps/HospitalMiniMap';
import { InlineBookingSlotPicker } from '@/components/chat/InlineBookingSlotPicker';
import type { DoctorSummary, UiHint } from '@/types/chat';

interface HospitalHintItem {
  id: string;
  name: string;
  address?: string;
  lat?: number;
  lng?: number;
  phone?: string;
  emergency24x7?: boolean;
}

interface AppointmentHintItem {
  id: string;
  doctorName?: string;
  specialty?: string;
  hospitalName?: string;
  slotLabel?: string;
  token?: string;
}

interface JourneyHintPayload {
  currentStage?: string;
  currentStageIndex?: number;
  doctorName?: string;
  hospitalName?: string;
  token?: string;
}

interface BillHintItem {
  id: string;
  invoiceNumber?: string;
  hospitalName?: string;
  total?: number;
  status?: string;
}

interface MedicineHintPayload {
  found?: boolean;
  name?: string;
  category?: string;
  purpose?: string;
  precautions?: string;
  disclaimer?: string;
}

function HospitalMapHintCard({ hospitals }: { hospitals: HospitalHintItem[] }) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const active = hospitals[selectedIdx] || hospitals[0];
  if (!active) return null;

  return (
    <div className="mt-3 space-y-2 rounded-2xl border border-lavender-200 bg-lavender-50/60 p-3">
      {hospitals.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {hospitals.map((h, idx) => (
            <button
              key={h.id || h.name}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                idx === selectedIdx
                  ? 'bg-primary text-white shadow-sm'
                  : 'border border-lavender-300 bg-white text-primary-dark hover:border-primary'
              }`}
            >
              {h.name.split(' ').slice(0, 3).join(' ')}
            </button>
          ))}
        </div>
      )}

      <HospitalMiniMap
        hospitalName={active.name}
        address={active.address}
        lat={active.lat}
        lng={active.lng}
        heightClass="h-44"
      />

      {active.phone && (
        <div className="flex items-center justify-between text-[11px] text-slate-600 px-1">
          <span>{active.emergency24x7 ? '24x7 Emergency Available' : 'OPD Clinic'}</span>
          <a
            href={`tel:${active.phone}`}
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
          >
            <PhoneCall className="h-3 w-3" />
            <span>{active.phone}</span>
          </a>
        </div>
      )}
    </div>
  );
}

export function ChatUiHints({
  hints,
  onNavigate,
}: {
  hints: UiHint[];
  onNavigate?: (path: string) => void;
}) {
  const [apptMapId, setApptMapId] = useState<string | null>(null);

  return (
    <>
      {hints.map((hint, idx) => {
        if (hint.type === 'slot_picker') {
          const payload = hint.payload as { doctor?: DoctorSummary } | undefined;
          if (!payload?.doctor) return null;
          return (
            <InlineBookingSlotPicker
              key={`slot-${idx}`}
              doctor={payload.doctor}
              onNavigate={onNavigate}
            />
          );
        }

        if (hint.type === 'hospital_map') {
          const payload = hint.payload as { hospitals?: HospitalHintItem[] } | undefined;
          if (!payload?.hospitals?.length) return null;
          return <HospitalMapHintCard key={`map-${idx}`} hospitals={payload.hospitals} />;
        }

        if (hint.type === 'appointments_card') {
          const payload = hint.payload as { appointments?: AppointmentHintItem[] } | undefined;
          const items = payload?.appointments || [];
          if (items.length === 0) return null;
          return (
            <div key={`appts-${idx}`} className="mt-3 space-y-2">
              {items.map((appt) => {
                const isMapOpen = apptMapId === appt.id;
                return (
                  <div
                    key={appt.id}
                    className="rounded-2xl border border-lavender-200 bg-lavender-50/70 p-3 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-primary-dark">
                        {appt.doctorName || 'Doctor'} • {appt.specialty || 'Consultation'}
                      </div>
                      {appt.token && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                          <Ticket className="h-3 w-3" />
                          {appt.token}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-primary" />
                        {appt.slotLabel} • {appt.hospitalName}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {appt.hospitalName && (
                          <button
                            type="button"
                            onClick={() => setApptMapId(isMapOpen ? null : appt.id)}
                            className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-white px-2.5 py-1 text-[11px] font-semibold text-primary-dark hover:border-primary"
                          >
                            <MapIcon className="h-3 w-3 text-primary" />
                            <span>{isMapOpen ? 'Hide Map' : 'Mini Map'}</span>
                          </button>
                        )}
                        {onNavigate && (
                          <button
                            type="button"
                            onClick={() => onNavigate('/appointments')}
                            className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Manage
                          </button>
                        )}
                      </div>
                    </div>
                    {isMapOpen && appt.hospitalName && (
                      <HospitalMiniMap
                        hospitalName={appt.hospitalName}
                        heightClass="h-40"
                        onClose={() => setApptMapId(null)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          );
        }

        if (hint.type === 'journey_card') {
          const payload = hint.payload as { journey?: JourneyHintPayload | null } | undefined;
          const journey = payload?.journey;
          if (!journey) return null;
          const pct = Math.min(100, Math.round((((journey.currentStageIndex ?? 0) + 1) / 12) * 100));
          return (
            <div
              key={`journey-${idx}`}
              className="mt-3 rounded-2xl border border-lavender-200 bg-lavender-50/75 p-3 text-xs space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-primary-dark">
                  <RouteIcon className="h-3.5 w-3.5 text-primary" />
                  <span>Stage: {journey.currentStage || 'Active'}</span>
                </span>
                {journey.token && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                    {journey.token}
                  </span>
                )}
              </div>
              <div className="h-2 w-full rounded-full bg-white overflow-hidden border border-lavender-200">
                <div
                  className="h-full bg-gradient-to-r from-primary to-primary-light"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>
                  {journey.doctorName} • {journey.hospitalName}
                </span>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/journey')}
                    className="font-semibold text-primary hover:underline"
                  >
                    Open Timeline →
                  </button>
                )}
              </div>
            </div>
          );
        }

        if (hint.type === 'billing_card') {
          const payload = hint.payload as { bills?: BillHintItem[] } | undefined;
          const bills = payload?.bills || [];
          if (bills.length === 0) return null;
          return (
            <div
              key={`billing-${idx}`}
              className="mt-3 rounded-2xl border border-lavender-200 bg-lavender-50/75 p-3 text-xs space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-bold text-primary-dark">
                  <CreditCard className="h-3.5 w-3.5 text-primary" />
                  <span>Billing Summary</span>
                </span>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/billing')}
                    className="font-semibold text-primary hover:underline"
                  >
                    Open Billing →
                  </button>
                )}
              </div>
              {bills.slice(0, 2).map((bill) => (
                <div
                  key={bill.id}
                  className="flex items-center justify-between rounded-xl bg-white px-2.5 py-1.5 border border-lavender-100"
                >
                  <span className="font-medium text-primary-dark">
                    {bill.invoiceNumber || 'Invoice'} • {bill.hospitalName}
                  </span>
                  <span className="font-bold text-primary">
                    ₹{bill.total ?? 0}{' '}
                    <span className="text-[10px] uppercase text-slate-500">({bill.status})</span>
                  </span>
                </div>
              ))}
            </div>
          );
        }

        if (hint.type === 'medicine_card') {
          const med = hint.payload as MedicineHintPayload | undefined;
          if (!med?.found) return null;
          return (
            <div
              key={`med-${idx}`}
              className="mt-3 rounded-2xl border border-lavender-200 bg-lavender-50/75 p-3 text-xs space-y-1.5"
            >
              <div className="flex items-center gap-1.5 font-bold text-primary-dark">
                <Pill className="h-3.5 w-3.5 text-primary" />
                <span>
                  {med.name} ({med.category})
                </span>
              </div>
              <p className="text-slate-700">{med.purpose}</p>
              {med.precautions && (
                <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5">
                  <strong>Precautions:</strong> {med.precautions}
                </p>
              )}
            </div>
          );
        }

        if (hint.type === 'handoff_card') {
          const payload = hint.payload as { handoffId?: string } | undefined;
          if (!payload?.handoffId) return null;
          return (
            <div
              key={`handoff-${idx}`}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-semibold text-emerald-800"
            >
              <span>Care Desk Ticket #{payload.handoffId.slice(0, 6)} • Active</span>
            </div>
          );
        }

        return null;
      })}
    </>
  );
}
