import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, CheckCircle2, Loader2, Map as MapIcon, Ticket, X } from 'lucide-react';
import { bookAppointmentCall } from '@/services/appointments';
import { fetchDoctorSlots, type SlotRecord } from '@/services/hospitals';
import { HospitalMiniMap } from '@/components/maps/HospitalMiniMap';
import type { DoctorSummary } from '@/types/chat';

interface InlineBookingSlotPickerProps {
  doctor: DoctorSummary;
  onNavigate?: (path: string) => void;
  onClose?: () => void;
}

export function InlineBookingSlotPicker({
  doctor,
  onNavigate,
  onClose,
}: InlineBookingSlotPickerProps) {
  const queryClient = useQueryClient();
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<SlotRecord | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [booked, setBooked] = useState<{ token: string; slotLabel: string } | null>(null);

  const { data: slots = [], isLoading } = useQuery({
    queryKey: ['doctor-slots', doctor.id],
    queryFn: () => fetchDoctorSlots(doctor.id),
  });

  const dates = useMemo(() => Array.from(new Set(slots.map((s) => s.date))).sort(), [slots]);
  const activeDate = selectedDate || dates[0] || '';
  const daySlots = slots.filter((s) => s.date === activeDate && s.status === 'open').slice(0, 8);

  const handleBook = async () => {
    if (!selectedSlot) return;
    setBusy(true);
    setError(null);
    try {
      const res = await bookAppointmentCall({
        doctorId: doctor.id,
        slotId: selectedSlot.id,
        reason: reason.trim() || 'AIRA Chat Booking',
      });
      setBooked({ token: res.token, slotLabel: res.slotLabel });
      setSelectedSlot(null);
      await queryClient.invalidateQueries({ queryKey: ['doctor-slots', doctor.id] });
    } catch (err) {
      setError((err as Error)?.message || 'Unable to book that slot. Please try another.');
      await queryClient.invalidateQueries({ queryKey: ['doctor-slots', doctor.id] });
    } finally {
      setBusy(false);
    }
  };

  if (booked) {
    return (
      <div className="mt-2 rounded-2xl border border-emerald-300 bg-emerald-50/90 p-3 text-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>Booked with {doctor.name}!</span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-200 px-2.5 py-0.5 font-bold text-emerald-900">
            <Ticket className="h-3 w-3" />
            {booked.token}
          </span>
        </div>
        <div className="text-emerald-800">
          {booked.slotLabel} • {doctor.hospitalName}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowMap((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-full border border-emerald-400 bg-white px-3 py-1 font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            <MapIcon className="h-3 w-3" />
            <span>{showMap ? 'Hide Mini Map' : 'Hospital Mini Map'}</span>
          </button>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('/journey')}
              className="rounded-full bg-emerald-700 px-3 py-1 font-semibold text-white hover:bg-emerald-800"
            >
              Track Journey
            </button>
          )}
        </div>
        {showMap && (
          <HospitalMiniMap
            hospitalName={doctor.hospitalName}
            address={doctor.hospitalAddress}
            lat={doctor.hospitalLat}
            lng={doctor.hospitalLng}
            heightClass="h-40"
            onClose={() => setShowMap(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="mt-2 rounded-2xl border border-lavender-300 bg-white p-3 text-xs space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-primary-dark">
          <Calendar className="h-3.5 w-3.5 text-primary" />
          <span>Quick Book • {doctor.name}</span>
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close slot picker"
            className="rounded-full p-1 text-slate-400 hover:bg-lavender-50 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="text-slate-500">Loading open 30-min slots...</div>
      ) : dates.length === 0 ? (
        <div className="text-slate-500">No upcoming slots found.</div>
      ) : (
        <>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {dates.slice(0, 4).map((d) => {
              const isToday = d === new Date().toISOString().slice(0, 10);
              const label = isToday
                ? 'Today'
                : new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                  });
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setSelectedDate(d);
                    setSelectedSlot(null);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold shrink-0 transition ${
                    activeDate === d
                      ? 'bg-primary text-white'
                      : 'border border-lavender-300 bg-lavender-50/70 text-primary-dark'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {daySlots.length === 0 ? (
            <div className="text-slate-500">No open slots left for this date. Try another day.</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {daySlots.map((slot) => {
                const isSelected = selectedSlot?.id === slot.id;
                const timeLabel = new Date(slot.start).toLocaleTimeString('en-IN', {
                  hour: 'numeric',
                  minute: '2-digit',
                  hour12: true,
                });
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                      isSelected
                        ? 'border-primary bg-primary text-white shadow-sm'
                        : 'border-lavender-200 bg-lavender-50/60 text-primary-dark hover:border-primary'
                    }`}
                  >
                    {timeLabel}
                  </button>
                );
              })}
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-2.5 py-1.5 text-[11px] text-rose-700">
              {error}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Visit note (optional)"
              className="flex-1 rounded-xl border border-lavender-200 px-2.5 py-1.5 text-[11px] focus:border-primary focus:outline-none"
            />
            <button
              type="button"
              disabled={!selectedSlot || busy}
              onClick={() => void handleBook()}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-primary-light px-4 py-1.5 text-[11px] font-semibold text-white shadow disabled:opacity-50"
            >
              {busy && <Loader2 className="h-3 w-3 animate-spin" />}
              <span>Confirm Slot</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
