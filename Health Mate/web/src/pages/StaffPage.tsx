import { useEffect, useState } from 'react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { CheckCircle2, FastForward, Headset, Send } from 'lucide-react';
import { db, functions } from '@/lib/firebase';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { advanceJourneyStageCall, type JourneyRecord } from '@/services/journeys';

interface HandoffMessage {
  sender: string;
  text: string;
  ts: string;
}

interface HandoffRecord {
  id: string;
  patientId: string;
  patientName: string;
  reason: string;
  priority: 'urgent' | 'high' | 'normal';
  priorityRank: number;
  status: 'open' | 'in_progress' | 'resolved';
  summary: string;
  messages?: HandoffMessage[];
  createdAt: string;
}

const PRIORITY_BADGE: Record<HandoffRecord['priority'], string> = {
  urgent: 'bg-rose-100 text-rose-800 border-rose-300',
  high: 'bg-amber-100 text-amber-800 border-amber-300',
  normal: 'bg-indigo-100 text-indigo-800 border-indigo-300',
};

export function StaffPage() {
  const [handoffs, setHandoffs] = useState<HandoffRecord[]>([]);
  const [journeys, setJourneys] = useState<JourneyRecord[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const unsubHandoffs = onSnapshot(query(collection(db, 'handoffs')), (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<HandoffRecord, 'id'>) }))
        .sort((a, b) => {
          if (a.status === 'resolved' && b.status !== 'resolved') return 1;
          if (a.status !== 'resolved' && b.status === 'resolved') return -1;
          if ((b.priorityRank || 0) !== (a.priorityRank || 0)) {
            return (b.priorityRank || 0) - (a.priorityRank || 0);
          }
          return (b.createdAt || '').localeCompare(a.createdAt || '');
        });
      setHandoffs(items);
    });

    const unsubJourneys = onSnapshot(query(collection(db, 'journeys')), (snap) => {
      setJourneys(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<JourneyRecord, 'id'>) }))
          .filter((j) => j.status === 'active'),
      );
    });

    return () => {
      unsubHandoffs();
      unsubJourneys();
    };
  }, []);

  const handleReply = async (handoffId: string) => {
    const text = (replyDrafts[handoffId] || '').trim();
    if (!text) return;
    setBusyId(handoffId);
    try {
      const fn = httpsCallable<{ handoffId: string; replyText: string }, { ok: boolean }>(
        functions,
        'replyToHandoff',
      );
      await fn({ handoffId, replyText: text });
      setReplyDrafts((prev) => ({ ...prev, [handoffId]: '' }));
    } finally {
      setBusyId(null);
    }
  };

  const handleResolve = async (handoffId: string) => {
    setBusyId(handoffId);
    try {
      const fn = httpsCallable<{ handoffId: string }, { ok: boolean }>(functions, 'resolveHandoff');
      await fn({ handoffId });
    } finally {
      setBusyId(null);
    }
  };

  const openCount = handoffs.filter((h) => h.status !== 'resolved').length;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="hm-glass-card rounded-card-lg p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <Headset className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-primary-dark">
                Staff Handoff Console
              </h1>
              <p className="text-sm text-slate-600">
                Live priority queue with full AIRA context so patients never repeat themselves.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-primary text-white px-4 py-1.5 text-xs font-bold">
            {openCount} Open Tickets
          </span>
        </div>

        {/* Handoff Queue */}
        <section className="space-y-3">
          {handoffs.length === 0 ? (
            <div className="hm-glass-card rounded-card p-6 text-sm text-slate-600">
              No handoff tickets yet.
            </div>
          ) : (
            handoffs.map((ticket) => (
              <div
                key={ticket.id}
                className="hm-glass-card rounded-card-lg p-5 space-y-3 border border-lavender-200"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        PRIORITY_BADGE[ticket.priority]
                      }`}
                    >
                      {ticket.priority}
                    </span>
                    <span className="font-display text-base font-bold text-primary-dark">
                      {ticket.patientName}
                    </span>
                    <span className="text-xs text-slate-400">#{ticket.id.slice(0, 6)}</span>
                  </div>

                  <span className="rounded-full bg-lavender-100 px-3 py-1 text-xs font-semibold capitalize text-primary-dark">
                    {ticket.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="text-sm font-semibold text-rose-700">{ticket.reason}</div>
                <div className="rounded-2xl bg-white/80 border border-lavender-200 p-3 text-xs text-slate-700">
                  <strong>AIRA Context:</strong> {ticket.summary}
                </div>

                {ticket.messages && ticket.messages.length > 0 && (
                  <div className="space-y-1.5 pl-3 border-l-2 border-primary/40">
                    {ticket.messages.map((m, i) => (
                      <div key={i} className="text-xs text-primary-dark">
                        <span className="font-bold">Staff:</span> {m.text}
                      </div>
                    ))}
                  </div>
                )}

                {ticket.status !== 'resolved' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[ticket.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                      }
                      placeholder="Reply in-app to patient..."
                      className="flex-1 rounded-full border border-lavender-300 bg-white px-4 py-2 text-xs focus:border-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busyId === ticket.id}
                      onClick={() => void handleReply(ticket.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send Reply</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === ticket.id}
                      onClick={() => void handleResolve(ticket.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Resolve & Return to AIRA</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </section>

        {/* Live Journey Board */}
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-primary-dark">
            Active Patient Journeys ({journeys.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {journeys.map((j) => (
              <div key={j.id} className="hm-glass-card rounded-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-display font-bold text-primary-dark">
                      {j.patientName} • {j.token}
                    </div>
                    <div className="text-xs text-slate-600">
                      {j.doctorName} ({j.specialty})
                    </div>
                  </div>
                  <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
                    {j.currentStage}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void advanceJourneyStageCall(j.id)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-white px-4 py-1.5 text-xs font-semibold text-primary-dark hover:border-primary"
                >
                  <FastForward className="h-3.5 w-3.5 text-primary" />
                  <span>Advance Stage</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
