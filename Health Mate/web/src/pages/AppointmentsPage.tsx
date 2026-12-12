import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Map as MapIcon,
  MapPin,
  MessageSquareText,
  RefreshCw,
  Stethoscope,
  Ticket,
  X,
  XCircle,
} from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import {
  MessageDoctorModal,
  type MessageDoctorTarget,
} from '@/components/doctors/MessageDoctorModal';
import { HospitalMiniMap } from '@/components/maps/HospitalMiniMap';
import { useAuthStore } from '@/stores/authStore';
import {
  fetchDoctors,
  fetchDoctorSlots,
  fetchHospitals,
  type DoctorRecord,
  type SlotRecord,
} from '@/services/hospitals';
import {
  bookAppointmentCall,
  cancelAppointmentCall,
  rescheduleAppointmentCall,
  subscribePatientAppointments,
  type AppointmentRecord,
} from '@/services/appointments';

function SlotPickerPanel({
  doctor,
  slots,
  loadingSlots,
  selectedDate,
  onSelectDate,
  selectedSlot,
  onSelectSlot,
}: {
  doctor: DoctorRecord;
  slots: SlotRecord[];
  loadingSlots: boolean;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  selectedSlot: SlotRecord | null;
  onSelectSlot: (slot: SlotRecord) => void;
}) {
  const dates = useMemo(() => {
    const set = Array.from(new Set(slots.map((s) => s.date))).sort();
    return set;
  }, [slots]);

  const activeDate = selectedDate || dates[0] || '';
  const daySlots = slots.filter((s) => s.date === activeDate);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display text-lg font-bold text-primary-dark">{doctor.name}</h3>
          <p className="text-xs text-slate-600">
            {doctor.specialty} • {doctor.hospitalName}
          </p>
        </div>
        {doctor.isDemo && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
            Demo data
          </span>
        )}
      </div>

      {/* Date strip */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {dates.map((d) => {
          const isToday = d === new Date().toISOString().slice(0, 10);
          const formatted = new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          });
          return (
            <button
              key={d}
              type="button"
              onClick={() => onSelectDate(d)}
              className={`rounded-2xl border px-4 py-2 text-xs font-semibold shrink-0 transition ${
                activeDate === d
                  ? 'border-primary bg-primary text-white shadow'
                  : 'border-lavender-300 bg-white text-primary-dark hover:border-primary'
              }`}
            >
              {isToday ? `Today (${formatted})` : formatted}
            </button>
          );
        })}
      </div>

      {/* 30-min time chips */}
      {loadingSlots ? (
        <div className="text-xs text-slate-500">Loading 30-minute slots...</div>
      ) : daySlots.length === 0 ? (
        <div className="text-xs text-slate-500">No slots available for this date.</div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
          {daySlots.map((slot) => {
            const isOpen = slot.status === 'open';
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
                disabled={!isOpen}
                onClick={() => onSelectSlot(slot)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  !isOpen
                    ? 'border-slate-200 bg-slate-100 text-slate-400 line-through cursor-not-allowed'
                    : isSelected
                      ? 'border-primary bg-gradient-to-r from-primary to-primary-light text-white shadow'
                      : 'border-lavender-300 bg-white text-primary-dark hover:border-primary'
                }`}
              >
                {timeLabel}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AppointmentsPage() {
  const { firebaseUser } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const doctorIdParam = searchParams.get('doctorId') || '';
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<SlotRecord | null>(null);
  const [reason, setReason] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    doctorName: string;
    hospitalId: string;
    hospitalName: string;
    slotLabel: string;
    token: string;
    journeyId: string;
  } | null>(null);
  const [showSlotPickerMap, setShowSlotPickerMap] = useState(false);
  const [showConfirmedMap, setShowConfirmedMap] = useState(true);
  const [expandedApptMapId, setExpandedApptMapId] = useState<string | null>(null);

  // Reschedule modal state
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentRecord | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlot, setRescheduleSlot] = useState<SlotRecord | null>(null);
  const [messageTarget, setMessageTarget] = useState<MessageDoctorTarget | null>(null);

  const { data: doctors = [] } = useQuery({ queryKey: ['doctors'], queryFn: fetchDoctors });
  const { data: hospitals = [] } = useQuery({ queryKey: ['hospitals'], queryFn: fetchHospitals });
  const hospitalById = useMemo(
    () => new Map(hospitals.map((h) => [h.id, h])),
    [hospitals],
  );
  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === doctorIdParam) || null,
    [doctors, doctorIdParam],
  );

  const activeSlotDoctorId = rescheduleTarget?.doctorId || selectedDoctor?.id || '';
  const { data: slots = [], isLoading: loadingSlots } = useQuery({
    queryKey: ['doctor-slots', activeSlotDoctorId],
    queryFn: () => fetchDoctorSlots(activeSlotDoctorId),
    enabled: Boolean(activeSlotDoctorId),
  });

  useEffect(() => {
    if (!firebaseUser) return;
    const unsub = subscribePatientAppointments(firebaseUser.uid, setAppointments);
    return () => unsub();
  }, [firebaseUser]);

  const handleConfirmBooking = async () => {
    if (!selectedDoctor || !selectedSlot) return;
    setBookingBusy(true);
    setErrorMsg(null);
    try {
      const res = await bookAppointmentCall({
        doctorId: selectedDoctor.id,
        slotId: selectedSlot.id,
        reason: reason.trim() || 'Consultation',
      });
      setConfirmedBooking({
        doctorName: selectedDoctor.name,
        hospitalId: selectedDoctor.hospitalId,
        hospitalName: selectedDoctor.hospitalName,
        slotLabel: res.slotLabel,
        token: res.token,
        journeyId: res.journeyId,
      });
      setShowConfirmedMap(true);
      setSelectedSlot(null);
      setReason('');
      setSearchParams({});
      await queryClient.invalidateQueries({ queryKey: ['doctor-slots', selectedDoctor.id] });
    } catch (err) {
      setErrorMsg((err as Error)?.message || 'Unable to book that slot. Please try another.');
      await queryClient.invalidateQueries({ queryKey: ['doctor-slots', selectedDoctor.id] });
    } finally {
      setBookingBusy(false);
    }
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget || !rescheduleSlot) return;
    setBookingBusy(true);
    setErrorMsg(null);
    try {
      await rescheduleAppointmentCall({
        appointmentId: rescheduleTarget.id,
        newSlotId: rescheduleSlot.id,
      });
      setRescheduleTarget(null);
      setRescheduleSlot(null);
      await queryClient.invalidateQueries({
        queryKey: ['doctor-slots', rescheduleTarget.doctorId],
      });
    } catch (err) {
      setErrorMsg((err as Error)?.message || 'Reschedule failed. Please pick another slot.');
    } finally {
      setBookingBusy(false);
    }
  };

  const handleCancel = async (appt: AppointmentRecord) => {
    setErrorMsg(null);
    try {
      await cancelAppointmentCall({ appointmentId: appt.id });
      await queryClient.invalidateQueries({ queryKey: ['doctor-slots', appt.doctorId] });
    } catch (err) {
      setErrorMsg((err as Error)?.message || 'Failed to cancel appointment.');
    }
  };

  const noShowAppt = appointments.find((a) => a.status === 'no_show');
  const upcoming = appointments.filter((a) => a.status === 'confirmed');
  const past = appointments.filter((a) => a.status !== 'confirmed');

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-primary-dark">Appointments</h1>
            <p className="text-sm text-slate-600">
              Atomic 30-minute slot booking, rescheduling, and cancellation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/doctors')}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-primary to-primary-light px-5 py-2.5 text-sm font-semibold text-white shadow hover:opacity-95"
          >
            <Stethoscope className="h-4 w-4" />
            <span>Book New Appointment</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {errorMsg}
          </div>
        )}

        {/* Proactive No-Show Recovery Banner */}
        {noShowAppt && (
          <div className="rounded-card border border-amber-300 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-amber-900">
                Missed Appointment Recovery
              </h2>
              <p className="text-xs text-amber-800 mt-0.5">
                You missed your {noShowAppt.slotLabel} slot with {noShowAppt.doctorName}. AIRA can
                rebook you immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSearchParams({ doctorId: noShowAppt.doctorId })}
              className="rounded-full bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 shrink-0"
            >
              Rebook Now
            </button>
          </div>
        )}

        {/* Booking Confirmation Card */}
        {confirmedBooking && (
          <div className="hm-glass-card rounded-card-lg border-2 border-emerald-300 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              <div>
                <h2 className="font-display text-xl font-bold text-primary-dark">
                  Appointment Confirmed!
                </h2>
                <p className="text-sm text-slate-600">
                  {confirmedBooking.doctorName} • {confirmedBooking.hospitalName}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div className="rounded-2xl bg-white p-3 border border-lavender-200">
                <span className="text-xs text-slate-500 block">Token Number</span>
                <span className="font-display font-bold text-primary text-lg">
                  {confirmedBooking.token}
                </span>
              </div>
              <div className="rounded-2xl bg-white p-3 border border-lavender-200">
                <span className="text-xs text-slate-500 block">Date & Time</span>
                <span className="font-semibold text-primary-dark">{confirmedBooking.slotLabel}</span>
              </div>
              <div className="rounded-2xl bg-white p-3 border border-lavender-200 flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-500 block">Directions</span>
                  <button
                    type="button"
                    aria-expanded={showConfirmedMap}
                    onClick={() => setShowConfirmedMap((prev) => !prev)}
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    <MapIcon className="h-3.5 w-3.5" />
                    <span>{showConfirmedMap ? 'Hide Mini Map' : 'Show Mini Map'}</span>
                  </button>
                </div>
              </div>
            </div>

            {showConfirmedMap && (
              <HospitalMiniMap
                hospitalName={
                  hospitalById.get(confirmedBooking.hospitalId)?.name ||
                  confirmedBooking.hospitalName
                }
                address={hospitalById.get(confirmedBooking.hospitalId)?.address}
                lat={hospitalById.get(confirmedBooking.hospitalId)?.lat}
                lng={hospitalById.get(confirmedBooking.hospitalId)?.lng}
                heightClass="h-48"
                onClose={() => setShowConfirmedMap(false)}
              />
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/journey')}
                className="rounded-full bg-gradient-to-r from-primary to-primary-light px-5 py-2.5 text-sm font-semibold text-white shadow"
              >
                Track in My Journey
              </button>
              <button
                type="button"
                onClick={() => setConfirmedBooking(null)}
                className="rounded-full border border-lavender-300 bg-white px-5 py-2.5 text-sm font-semibold text-primary-dark"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* Slot Picker Card when doctor selected */}
        {selectedDoctor && (
          <section className="hm-glass-card rounded-card-lg p-6 space-y-5">
            <div className="flex justify-end">
              <button
                type="button"
                aria-expanded={showSlotPickerMap}
                onClick={() => setShowSlotPickerMap((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-white px-3.5 py-1.5 text-xs font-semibold text-primary-dark hover:border-primary"
              >
                <MapIcon className="h-3.5 w-3.5 text-primary" />
                <span>{showSlotPickerMap ? 'Hide Hospital Map' : 'Hospital Mini Map'}</span>
              </button>
            </div>

            {showSlotPickerMap && (
              <HospitalMiniMap
                hospitalName={
                  hospitalById.get(selectedDoctor.hospitalId)?.name ||
                  selectedDoctor.hospitalName
                }
                address={hospitalById.get(selectedDoctor.hospitalId)?.address}
                lat={hospitalById.get(selectedDoctor.hospitalId)?.lat}
                lng={hospitalById.get(selectedDoctor.hospitalId)?.lng}
                heightClass="h-48"
                onClose={() => setShowSlotPickerMap(false)}
              />
            )}

            <SlotPickerPanel
              doctor={selectedDoctor}
              slots={slots}
              loadingSlots={loadingSlots}
              selectedDate={selectedDate}
              onSelectDate={(d) => {
                setSelectedDate(d);
                setSelectedSlot(null);
              }}
              selectedSlot={selectedSlot}
              onSelectSlot={setSelectedSlot}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center pt-2 border-t border-lavender-200">
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for visit (optional, e.g. fever & headache)"
                className="sm:col-span-2 rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
              />
              <button
                type="button"
                disabled={!selectedSlot || bookingBusy}
                onClick={() => void handleConfirmBooking()}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-primary-light px-6 py-3 text-sm font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-50"
              >
                {bookingBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Confirm Booking</span>
              </button>
            </div>
          </section>
        )}

        {/* Upcoming Appointments */}
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-primary-dark">
            Upcoming Appointments ({upcoming.length})
          </h2>

          {upcoming.length === 0 ? (
            <div className="hm-glass-card rounded-card p-6 text-sm text-slate-600">
              No upcoming appointments yet. Choose a doctor to pick a 30-minute slot.
            </div>
          ) : (
            <div className="space-y-3">
              {upcoming.map((appt) => {
                const apptHosp = hospitalById.get(appt.hospitalId);
                const isApptMapOpen = expandedApptMapId === appt.id;
                return (
                  <div
                    key={appt.id}
                    className="hm-glass-card rounded-card p-5 space-y-4"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-base font-bold text-primary-dark">
                            {appt.doctorName}
                          </span>
                          <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary">
                            {appt.specialty}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                            <Ticket className="h-3 w-3" />
                            {appt.token}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-primary" />
                            {appt.hospitalName}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-primary-dark">
                            <Clock className="h-3.5 w-3.5 text-primary" />
                            {appt.slotLabel}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-expanded={isApptMapOpen}
                          onClick={() => setExpandedApptMapId(isApptMapOpen ? null : appt.id)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-white px-4 py-2 text-xs font-semibold text-primary-dark hover:border-primary"
                        >
                          <MapIcon className="h-3.5 w-3.5 text-primary" />
                          <span>{isApptMapOpen ? 'Hide Map' : 'Mini Map'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMessageTarget({
                              id: appt.doctorId,
                              name: appt.doctorName,
                              specialty: appt.specialty,
                              hospitalId: appt.hospitalId,
                              hospitalName: appt.hospitalName,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-white px-4 py-2 text-xs font-semibold text-primary-dark hover:border-primary"
                        >
                          <MessageSquareText className="h-3.5 w-3.5 text-primary" />
                          <span>Message Doctor</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRescheduleTarget(appt);
                            setRescheduleDate('');
                            setRescheduleSlot(null);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-white px-4 py-2 text-xs font-semibold text-primary-dark hover:border-primary"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Reschedule</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCancel(appt)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Cancel</span>
                        </button>
                      </div>
                    </div>

                    {isApptMapOpen && (
                      <HospitalMiniMap
                        hospitalName={apptHosp?.name || appt.hospitalName}
                        address={apptHosp?.address}
                        lat={apptHosp?.lat}
                        lng={apptHosp?.lng}
                        heightClass="h-44"
                        onClose={() => setExpandedApptMapId(null)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Past / Cancelled Appointments */}
        {past.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold text-primary-dark">
              Past & Cancelled ({past.length})
            </h2>
            <div className="space-y-2">
              {past.map((appt) => (
                <div
                  key={appt.id}
                  className="rounded-card border border-lavender-200 bg-white/60 p-4 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold text-primary-dark">
                      {appt.doctorName} ({appt.specialty})
                    </div>
                    <div className="text-slate-500 flex items-center gap-2 mt-0.5">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>{appt.slotLabel}</span>
                    </div>
                  </div>
                  <span className="rounded-full bg-slate-200 px-3 py-1 font-semibold capitalize text-slate-700">
                    {appt.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-card-lg bg-white p-6 shadow-2xl space-y-5 relative">
            <button
              type="button"
              onClick={() => setRescheduleTarget(null)}
              aria-label="Close reschedule modal"
              className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-lavender-50"
            >
              <X className="h-5 w-5" />
            </button>

            <h2 className="font-display text-xl font-bold text-primary-dark">
              Reschedule Appointment
            </h2>

            {doctors.find((d) => d.id === rescheduleTarget.doctorId) && (
              <SlotPickerPanel
                doctor={doctors.find((d) => d.id === rescheduleTarget.doctorId)!}
                slots={slots}
                loadingSlots={loadingSlots}
                selectedDate={rescheduleDate}
                onSelectDate={(d) => {
                  setRescheduleDate(d);
                  setRescheduleSlot(null);
                }}
                selectedSlot={rescheduleSlot}
                onSelectSlot={setRescheduleSlot}
              />
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-full border border-lavender-300 px-5 py-2 text-xs font-semibold text-primary-dark"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rescheduleSlot || bookingBusy}
                onClick={() => void handleConfirmReschedule()}
                className="rounded-full bg-gradient-to-r from-primary to-primary-light px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {bookingBusy ? 'Updating...' : 'Confirm New Slot'}
              </button>
            </div>
          </div>
        </div>
      )}
      {messageTarget && (
        <MessageDoctorModal doctor={messageTarget} onClose={() => setMessageTarget(null)} />
      )}
    </DashboardLayout>
  );
}
