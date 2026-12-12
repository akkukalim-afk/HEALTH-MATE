import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { deleteUser } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { Download, Loader2, Save, Trash2, Volume2 } from 'lucide-react';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/stores/authStore';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { SUPPORTED_LANGUAGES, getLanguageMeta } from '@/i18n/languages';
import { useLanguageSwitcher } from '@/hooks/useLanguageSwitcher';
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis';

export function SettingsPage() {
  const { firebaseUser, profile, logout } = useAuthStore();
  const { changeLanguage } = useLanguageSwitcher();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [city, setCity] = useState(profile?.city || 'Bengaluru');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [preferredLanguage, setPreferredLanguage] = useState(profile?.preferredLanguage || 'en');
  const [allergies, setAllergies] = useState(profile?.allergies || '');
  const [conditions, setConditions] = useState(profile?.conditions || '');
  const [voiceEnabled, setVoiceEnabled] = useState(profile?.voiceEnabled ?? true);
  const [voiceSpeed, setVoiceSpeed] = useState(profile?.voiceSpeed ?? 1);
  const [voicePitch, setVoicePitch] = useState(profile?.voicePitch ?? 1.12);
  const [preferredVoiceName, setPreferredVoiceName] = useState(profile?.preferredVoiceName || '');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    profile?.notificationsEnabled ?? true,
  );

  const tts = useSpeechSynthesis({
    enabled: voiceEnabled,
    rate: voiceSpeed,
    pitch: voicePitch,
    preferredVoiceName: preferredVoiceName || undefined,
  });

  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      await setDoc(
        doc(db, 'users', firebaseUser.uid),
        {
          fullName: fullName.trim(),
          city: city.trim(),
          phone: phone.trim(),
          preferredLanguage,
          allergies: allergies.trim(),
          conditions: conditions.trim(),
          voiceEnabled,
          voiceSpeed,
          voicePitch,
          preferredVoiceName: preferredVoiceName || '',
          notificationsEnabled,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );
      changeLanguage(preferredLanguage);
      setStatusMsg('Settings saved successfully.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadData = async () => {
    if (!firebaseUser) return;
    setExporting(true);
    try {
      const uid = firebaseUser.uid;
      const [appts, journeys, convs, billing, reports] = await Promise.all([
        getDocs(query(collection(db, 'appointments'), where('patientId', '==', uid))),
        getDocs(query(collection(db, 'journeys'), where('patientId', '==', uid))),
        getDocs(query(collection(db, 'conversations'), where('patientId', '==', uid))),
        getDocs(query(collection(db, 'billing'), where('patientId', '==', uid))),
        getDocs(query(collection(db, 'reports'), where('patientId', '==', uid))),
      ]);

      const exportBundle = {
        exportedAt: new Date().toISOString(),
        profile,
        appointments: appts.docs.map((d) => ({ id: d.id, ...d.data() })),
        journeys: journeys.docs.map((d) => ({ id: d.id, ...d.data() })),
        conversations: convs.docs.map((d) => ({ id: d.id, ...d.data() })),
        billing: billing.docs.map((d) => ({ id: d.id, ...d.data() })),
        reports: reports.docs.map((d) => ({ id: d.id, ...d.data() })),
      };

      const blob = new Blob([JSON.stringify(exportBundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `health-mate-data-${uid.slice(0, 8)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Your DPDP data export has been downloaded.');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!firebaseUser) return;
    setDeleting(true);
    try {
      const uid = firebaseUser.uid;
      const convs = await getDocs(query(collection(db, 'conversations'), where('patientId', '==', uid)));
      await Promise.all(convs.docs.map((d) => deleteDoc(d.ref)));
      await deleteDoc(doc(db, 'users', uid));
      await deleteUser(firebaseUser);
      await logout();
      navigate('/');
    } catch (err) {
      setStatusMsg(
        (err as Error)?.message ||
          'Please sign in again recently before deleting your account.',
      );
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="hm-glass-card rounded-card-lg p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-primary-dark">
              Settings & Privacy
            </h1>
            <p className="text-sm text-slate-600">
              Manage your profile, voice assistant settings, and DPDP Act 2023 data controls.
            </p>
          </div>

          {statusMsg && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              {statusMsg}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-primary-dark mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-primary-dark mb-1">
                  Phone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-primary-dark mb-1">
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-primary-dark mb-1">
                  Language
                </label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeName} ({lang.name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-primary-dark mb-1">
                  Known Allergies
                </label>
                <input
                  type="text"
                  value={allergies}
                  onChange={(e) => setAllergies(e.target.value)}
                  className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-primary-dark mb-1">
                  Conditions
                </label>
                <input
                  type="text"
                  value={conditions}
                  onChange={(e) => setConditions(e.target.value)}
                  className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm"
                />
              </div>
            </div>

            {/* Voice & Notification preferences */}
            <div className="rounded-2xl border border-lavender-200 bg-white/75 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Volume2 className="h-4 w-4 text-primary" />
                  <span className="text-sm font-semibold text-primary-dark">
                    AIRA Voice Responses
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={voiceEnabled}
                  onChange={(e) => setVoiceEnabled(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-600 mb-1">
                  <span>Voice Speed</span>
                  <span className="font-semibold text-primary-dark">{voiceSpeed.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={1.3}
                  step={0.1}
                  value={voiceSpeed}
                  onChange={(e) => setVoiceSpeed(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-600 mb-1">
                  <span>Voice Pitch (Warmth)</span>
                  <span className="font-semibold text-primary-dark">{voicePitch.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.95}
                  max={1.3}
                  step={0.02}
                  value={voicePitch}
                  onChange={(e) => setVoicePitch(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                <div className="flex-1">
                  <label className="block text-xs text-slate-600 mb-1">
                    AIRA Voice (Auto-selects smoothest female voice by default)
                  </label>
                  <select
                    value={preferredVoiceName}
                    onChange={(e) => setPreferredVoiceName(e.target.value)}
                    className="w-full rounded-2xl border border-lavender-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">Auto (Recommended Smooth Female Voice)</option>
                    {tts.availableVoices.map((v) => (
                      <option key={`${v.name}-${v.lang}`} value={v.name}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    tts.speak(
                      "Namaste! I'm AIRA, your AI hospital assistant. How can I help you today?",
                      getLanguageMeta(preferredLanguage).speechCode,
                    )
                  }
                  className="rounded-full border border-primary/40 bg-lavender-50 px-4 py-2 text-xs font-semibold text-primary-dark hover:bg-primary hover:text-white transition"
                >
                  Test Voice
                </button>
              </div>

              <label className="flex items-center justify-between text-sm text-primary-dark cursor-pointer">
                <span>Appointment & Journey Notifications</span>
                <input
                  type="checkbox"
                  checked={notificationsEnabled}
                  onChange={(e) => setNotificationsEnabled(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-primary to-primary-light px-6 py-3 text-sm font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>Save Preferences</span>
            </button>
          </form>
        </div>

        {/* DPDP Data Export & Deletion */}
        <div className="hm-glass-card rounded-card-lg p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-lg font-bold text-primary-dark">
            Your Privacy & Data Rights (DPDP Act 2023)
          </h2>
          <p className="text-sm text-slate-600">
            Download a machine-readable copy of your profile, conversations, appointments, and
            journeys, or permanently delete your account and stored data.
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleDownloadData}
              disabled={exporting}
              className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-white px-5 py-2.5 text-sm font-semibold text-primary-dark hover:border-primary"
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4 text-primary" />
              )}
              <span>Download my data</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-2 rounded-full border border-rose-300 bg-rose-50 px-5 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete my account and data</span>
            </button>
          </div>

          {confirmDelete && (
            <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 space-y-3">
              <p className="text-sm font-semibold text-rose-800">
                Are you sure? This permanently removes your profile, conversations, and account.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  disabled={deleting}
                  className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  {deleting ? 'Deleting...' : 'Confirm Permanent Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
