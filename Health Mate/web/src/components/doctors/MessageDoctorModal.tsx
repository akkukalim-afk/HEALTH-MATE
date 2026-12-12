import { useState } from 'react';
import { CheckCircle2, Loader2, MessageSquareText, Send, X } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { sendDoctorMessage } from '@/services/handoffs';

export interface MessageDoctorTarget {
  id: string;
  name: string;
  specialty: string;
  hospitalId?: string;
  hospitalName: string;
}

interface MessageDoctorModalProps {
  doctor: MessageDoctorTarget;
  onClose: () => void;
}

const QUICK_PROMPTS = [
  'I would like to share my symptoms before my consultation.',
  'Can I bring previous blood test reports to this visit?',
  'Please arrange a callback from the doctor desk.',
];

export function MessageDoctorModal({ doctor, onClose }: MessageDoctorModalProps) {
  const { firebaseUser, profile } = useAuthStore();
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentTicketId, setSentTicketId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !message.trim()) return;
    setSending(true);
    setError(null);
    try {
      const res = await sendDoctorMessage({
        patientId: firebaseUser.uid,
        patientName: profile?.fullName || firebaseUser.displayName || 'Patient',
        doctorId: doctor.id,
        doctorName: doctor.name,
        specialty: doctor.specialty,
        hospitalId: doctor.hospitalId,
        hospitalName: doctor.hospitalName,
        message: message.trim(),
      });
      setSentTicketId(res.handoffId);
    } catch (err) {
      setError((err as Error)?.message || 'Unable to send message right now.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Message ${doctor.name}`}
    >
      <div className="w-full max-w-lg rounded-card-lg bg-white p-6 shadow-2xl space-y-4 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close message dialog"
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-lavender-50"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <MessageSquareText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-primary-dark">
              Message {doctor.name}
            </h2>
            <p className="text-xs text-slate-600">
              {doctor.specialty} • {doctor.hospitalName}
            </p>
          </div>
        </div>

        {sentTicketId ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
              <CheckCircle2 className="h-5 w-5" />
              <span>Message Shared with Care Desk (#{sentTicketId.slice(0, 6)})</span>
            </div>
            <p className="text-xs text-emerald-800">
              Your message has been delivered to {doctor.name}&apos;s team at {doctor.hospitalName}.
              You can track their reply under Sent Messages.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-semibold text-white"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700"
              >
                {error}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setMessage(q)}
                  className="rounded-full border border-lavender-300 bg-lavender-50 px-3 py-1 text-[11px] font-medium text-primary-dark hover:border-primary"
                >
                  {q}
                </button>
              ))}
            </div>

            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Write your message for ${doctor.name}...`}
              className="w-full rounded-2xl border border-lavender-300 p-3.5 text-sm focus:border-primary focus:outline-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-lavender-300 px-4 py-2 text-xs font-semibold text-primary-dark"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sending || !message.trim()}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-primary to-primary-light px-5 py-2.5 text-xs font-semibold text-white shadow disabled:opacity-50"
              >
                {sending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>Send Message to Doctor</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
