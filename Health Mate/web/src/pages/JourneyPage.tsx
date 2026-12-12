import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clock,
  FastForward,
  HeartPulse,
  Loader2,
  MapPinCheck,
  SkipForward,
} from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuthStore } from '@/stores/authStore';
import {
  advanceJourneyStageCall,
  checkInJourneyCall,
  submitFollowUpCall,
  subscribePatientJourneys,
  type JourneyRecord,
  type JourneyStageRecord,
} from '@/services/journeys';

const STATUS_STYLE: Record<JourneyStageRecord['status'], string> = {
  done: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  active: 'border-primary bg-primary-soft text-primary-dark ring-2 ring-primary/20',
  pending: 'border-lavender-200 bg-white/70 text-slate-500',
  skipped: 'border-slate-200 bg-slate-50 text-slate-400',
  blocked: 'border-rose-300 bg-rose-50 text-rose-700',
};

function getNextStepGuidance(journey: JourneyRecord): string {
  switch (journey.currentStage) {
    case 'Reminder sent':
    case 'Checked in':
      return 'When you reach the hospital reception, tap "I\'ve arrived" so your doctor knows you are ready.';
    case 'Consultation':
      return `Please wait near ${journey.hospitalName} OPD desk with token ${journey.token}.`;
    case 'Tests / diagnostics ordered':
      return 'Proceed to the diagnostics wing or skip if no lab tests were ordered.';
    case 'Reports ready':
      return 'Your report is ready in the Reports tab. Share it with your doctor before leaving.';
    case 'Billing':
      return 'Review your itemized invoice on the Billing panel and complete checkout.';
    case 'Pharmacy':
      return 'Collect prescribed medicines from the hospital pharmacy.';
    case 'Follow-up check-in':
      return 'Complete AIRA\'s quick 24–48h post-visit check-in below.';
    case 'Closed':
      return 'Your visit journey is complete! AIRA is always here if you need a follow-up.';
    default:
      return 'AIRA is tracking every step of your hospital visit.';
  }
}

export function JourneyPage() {
  const { firebaseUser } = useAuthStore();
  const navigate = useNavigate();

  const [journeys, setJourneys] = useState<JourneyRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [feeling, setFeeling] = useState<'better' | 'same' | 'worsening'>('better');
  const [startedMedicines, setStartedMedicines] = useState(true);
  const [newSymptoms, setNewSymptoms] = useState('');
  const [followUpMsg, setFollowUpMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseUser) return;
    const unsub = subscribePatientJourneys(firebaseUser.uid, setJourneys);
    return () => unsub();
  }, [firebaseUser]);

  const activeJourney = journeys[0] || null;

  const handleCheckIn = async () => {
    if (!activeJourney) return;
    setBusy(true);
    try {
      await checkInJourneyCall(activeJourney.id);
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateNext = async (skipOptional = false) => {
    if (!activeJourney) return;
    setBusy(true);
    try {
      await advanceJourneyStageCall(activeJourney.id, skipOptional);
    } finally {
      setBusy(false);
    }
  };

  const handleFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJourney) return;
    setBusy(true);
    setFollowUpMsg(null);
    try {
      const res = await submitFollowUpCall({
        journeyId: activeJourney.id,
        feeling,
        newSymptoms: newSymptoms.trim() || undefined,
        startedMedicines,
      });
      setFollowUpMsg(
        res.escalated
          ? `We've noticed worsening symptoms and alerted a care coordinator immediately (Ticket #${res.handoffId?.slice(0, 6)}).`
          : 'Thank you! Your post-visit check-in has been recorded and your journey is closed.',
      );
    } finally {
      setBusy(false);
    }
  };

  if (!activeJourney) {
    return (
      <DashboardLayout>
        <div className="hm-glass-card rounded-card-lg p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-primary-dark">My Journey</h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Once you book an appointment with AIRA, your live 12-stage hospital journey appears here
            from check-in through reports, billing, and follow-up.
          </p>
          <button
            type="button"
            onClick={() => navigate('/doctors')}
            className="rounded-full bg-gradient-to-r from-primary to-primary-light px-6 py-3 text-sm font-semibold text-white shadow"
          >
            Find a Doctor & Start Journey
          </button>
        </div>
      </DashboardLayout>
    );
  }

  const canCheckIn =
    activeJourney.currentStageIndex >= 3 && activeJourney.currentStageIndex <= 4;
  const activeStage = activeJourney.stages.find((s) => s.status === 'active');
  const isOptionalActive =
    activeStage?.key === 'tests_ordered' || activeStage?.key === 'pharmacy';
  const showFollowUpForm =
    activeStage?.key === 'follow_up' || activeJourney.currentStage === 'Follow-up check-in';

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header & Demo Controls */}
        <div className="hm-glass-card rounded-card-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
              <span>Token {activeJourney.token}</span>
              <span>•</span>
              <span className="capitalize">{activeJourney.status}</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-primary-dark">
              My Hospital Journey
            </h1>
            <p className="text-xs text-slate-600">
              {activeJourney.doctorName} ({activeJourney.specialty}) • {activeJourney.hospitalName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canCheckIn && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCheckIn()}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow hover:bg-emerald-700 disabled:opacity-50"
              >
                <MapPinCheck className="h-4 w-4" />
                <span>I&apos;ve arrived</span>
              </button>
            )}

            {activeJourney.status === 'active' && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSimulateNext(false)}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-primary to-primary-light px-5 py-2.5 text-xs font-semibold text-white shadow hover:opacity-95 disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FastForward className="h-4 w-4" />
                  )}
                  <span>Simulate Next Stage</span>
                </button>

                {isOptionalActive && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSimulateNext(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-lavender-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:border-primary"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    <span>Skip Optional</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* AIRA Next Step Guidance */}
        <div className="rounded-card border border-primary/25 bg-white/85 p-5 flex items-start gap-3.5 shadow-sm">
          <HeartPulse className="h-6 w-6 text-primary shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-primary">
              Current Stage: {activeJourney.currentStage}
            </div>
            <p className="text-sm font-medium text-primary-dark mt-0.5">
              {getNextStepGuidance(activeJourney)}
            </p>
          </div>
        </div>

        {followUpMsg && (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-900">
            {followUpMsg}
          </div>
        )}

        {/* Post-visit Follow-up Check-in Card */}
        {showFollowUpForm && (
          <form
            onSubmit={handleFollowUpSubmit}
            className="hm-glass-card rounded-card-lg border-2 border-primary/30 p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-primary-dark">
              Post-Visit Follow-Up Check-In (24–48h)
            </h2>
            <p className="text-sm text-slate-600">
              How are you feeling after your consultation? Any new symptoms? Have you started your
              medicines?
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['better', 'same', 'worsening'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setFeeling(opt)}
                  className={`rounded-2xl border py-2.5 text-xs font-semibold capitalize transition ${
                    feeling === opt
                      ? opt === 'worsening'
                        ? 'border-rose-500 bg-rose-600 text-white'
                        : 'border-primary bg-primary text-white'
                      : 'border-lavender-300 bg-white text-primary-dark'
                  }`}
                >
                  Feeling {opt}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-sm text-primary-dark cursor-pointer">
              <input
                type="checkbox"
                checked={startedMedicines}
                onChange={(e) => setStartedMedicines(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>I have started my prescribed medicines</span>
            </label>

            <input
              type="text"
              value={newSymptoms}
              onChange={(e) => setNewSymptoms(e.target.value)}
              placeholder="Any new or worsening symptoms? (optional)"
              className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm"
            />

            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-gradient-to-r from-primary to-primary-light px-6 py-2.5 text-sm font-semibold text-white shadow"
            >
              Submit Follow-Up
            </button>
          </form>
        )}

        {/* 12-Stage Vertical Timeline */}
        <section className="hm-glass-card rounded-card-lg p-6">
          <h2 className="font-display text-lg font-bold text-primary-dark mb-5">
            Live Journey Timeline (12 Stages)
          </h2>

          <ol className="relative space-y-3 border-l-2 border-lavender-300 ml-3 pl-6">
            {activeJourney.stages.map((stage, idx) => (
              <li key={stage.key} className="relative">
                <span className="absolute -left-[33px] top-3.5 flex h-5 w-5 items-center justify-center rounded-full bg-white">
                  {stage.status === 'done' ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : stage.status === 'active' ? (
                    <Clock className="h-5 w-5 text-primary animate-pulse" />
                  ) : stage.status === 'blocked' ? (
                    <AlertCircle className="h-5 w-5 text-rose-600" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-300" />
                  )}
                </span>

                <div className={`rounded-2xl border p-4 transition ${STATUS_STYLE[stage.status]}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold opacity-70">{idx + 1}.</span>
                      <span className="font-display text-sm font-bold">{stage.title}</span>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-primary-dark">
                        Owner: {stage.owner}
                      </span>
                      <span className="uppercase tracking-wider">{stage.status}</span>
                    </div>
                  </div>

                  {stage.eta && stage.status === 'active' && (
                    <p className="text-xs mt-1 opacity-85">ETA: {stage.eta}</p>
                  )}
                  {stage.notes && <p className="text-xs mt-1 opacity-85">{stage.notes}</p>}
                  {stage.timestamp && (
                    <p className="text-[11px] mt-1 opacity-70">
                      {new Date(stage.timestamp).toLocaleString()}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </DashboardLayout>
  );
}
