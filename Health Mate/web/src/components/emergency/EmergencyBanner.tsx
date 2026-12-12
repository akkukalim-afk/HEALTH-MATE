import { useState } from 'react';
import { AlertTriangle, HeartHandshake, Map as MapIcon, MapPin, PhoneCall, ShieldAlert, X } from 'lucide-react';
import { HospitalMiniMap } from '@/components/maps/HospitalMiniMap';
import type { EscalationPayload } from '@/types/chat';

interface EmergencyBannerProps {
  escalation: EscalationPayload;
  message: string;
  onDismiss: () => void;
}

export function EmergencyBanner({ escalation, message, onDismiss }: EmergencyBannerProps) {
  const isSelfHarm = Boolean(escalation.isSelfHarm);
  const [showMap, setShowMap] = useState(false);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Emergency Medical Alert"
      className="fixed inset-0 z-50 flex items-center justify-center bg-rose-950/90 backdrop-blur-md p-4 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-card-lg border-2 border-rose-300 bg-gradient-to-br from-rose-700 via-red-700 to-rose-900 text-white p-6 sm:p-8 shadow-2xl space-y-6 relative">
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Acknowledge emergency banner"
          className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 transition"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-rose-700 shadow-lg">
            {isSelfHarm ? (
              <HeartHandshake className="h-8 w-8" />
            ) : (
              <AlertTriangle className="h-8 w-8" />
            )}
          </div>
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>{isSelfHarm ? 'Immediate Support Available' : 'Emergency Triage Activated'}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
              {isSelfHarm ? 'Please Reach Out Right Now' : 'Seek Emergency Care Immediately'}
            </h2>
          </div>
        </div>

        <p className="rounded-2xl bg-black/25 border border-white/15 p-4 text-base leading-relaxed">
          {message}
        </p>

        {/* Emergency Call Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href={isSelfHarm ? 'tel:14416' : 'tel:112'}
            className="flex items-center justify-center gap-2.5 rounded-full bg-white px-6 py-4 text-base font-extrabold text-rose-700 shadow-lg hover:bg-rose-50 transition"
          >
            <PhoneCall className="h-5 w-5" />
            <span>{isSelfHarm ? 'Call Tele-MANAS 14416' : 'Call 112 (Emergency)'}</span>
          </a>

          <a
            href={isSelfHarm ? 'tel:112' : 'tel:108'}
            className="flex items-center justify-center gap-2.5 rounded-full border-2 border-white bg-rose-800/70 px-6 py-4 text-base font-bold text-white hover:bg-rose-800 transition"
          >
            <PhoneCall className="h-5 w-5" />
            <span>{isSelfHarm ? 'Call 112 (Emergency)' : 'Call 108 (Ambulance)'}</span>
          </a>
        </div>

        {/* Nearest Emergency Hospital */}
        {escalation.nearestHospital && !isSelfHarm && (
          <div className="rounded-2xl bg-white/15 border border-white/20 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-rose-100">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Nearest 24x7 Emergency Hospital</span>
                </div>
                <div className="font-display text-lg font-bold">
                  {escalation.nearestHospital.name}
                </div>
                <div className="text-xs text-rose-100">{escalation.nearestHospital.address}</div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-expanded={showMap}
                  onClick={() => setShowMap((prev) => !prev)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/50 bg-rose-800/70 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-800"
                >
                  <MapIcon className="h-4 w-4" />
                  <span>{showMap ? 'Hide Map' : 'Mini Map'}</span>
                </button>
                <a
                  href={`tel:${escalation.nearestHospital.phone}`}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>Call Hospital</span>
                </a>
              </div>
            </div>

            {showMap && (
              <HospitalMiniMap
                hospitalName={escalation.nearestHospital.name}
                address={escalation.nearestHospital.address}
                heightClass="h-44"
                onClose={() => setShowMap(false)}
              />
            )}
          </div>
        )}

        {/* Staff Alert Confirmation */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-rose-100 border-t border-white/20 pt-4">
          <span>
            Hospital Staff Notified • Priority Handoff{' '}
            {escalation.handoffId ? `#${escalation.handoffId.slice(0, 6)}` : 'Created'}
          </span>
          <span>No routine booking flow started for your safety.</span>
        </div>
      </div>
    </div>
  );
}
