import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { updateProfile } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { db } from '@/lib/firebase';
import { useAuthStore } from '@/stores/authStore';
import { SUPPORTED_LANGUAGES } from '@/i18n/languages';
import { HealthMateLogo } from '@/components/brand/HealthMateLogo';
import { AiraMascot } from '@/components/brand/AiraMascot';
import { LavenderBackdrop } from '@/components/layout/LavenderBackdrop';
import { useLanguageSwitcher } from '@/hooks/useLanguageSwitcher';

export function OnboardingPage() {
  const { firebaseUser, profile } = useAuthStore();
  const { currentCode, changeLanguage } = useLanguageSwitcher();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(profile?.fullName || firebaseUser?.displayName || '');
  const [age, setAge] = useState(profile?.age ? String(profile.age) : '');
  const [gender, setGender] = useState<'female' | 'male' | 'other' | 'prefer_not_to_say'>(
    profile?.gender || 'prefer_not_to_say',
  );
  const [phone, setPhone] = useState(profile?.phone || firebaseUser?.phoneNumber || '');
  const [city, setCity] = useState(profile?.city || 'Bengaluru');
  const [preferredLanguage, setPreferredLanguage] = useState(
    profile?.preferredLanguage || currentCode || 'en',
  );
  const [emergencyContactName, setEmergencyContactName] = useState(
    profile?.emergencyContactName || '',
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    profile?.emergencyContactPhone || '',
  );
  const [allergies, setAllergies] = useState(profile?.allergies || '');
  const [conditions, setConditions] = useState(profile?.conditions || '');
  const [consentAccepted, setConsentAccepted] = useState(Boolean(profile?.consent?.accepted));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setError(null);

    if (!consentAccepted) {
      setError('Please confirm the AI & DPDP consent notice to continue.');
      return;
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const parsedAge = age ? Number(age) : undefined;
      await updateProfile(firebaseUser, { displayName: fullName.trim() });

      await setDoc(
        doc(db, 'users', firebaseUser.uid),
        {
          uid: firebaseUser.uid,
          fullName: fullName.trim(),
          ...(parsedAge ? { age: parsedAge } : {}),
          gender,
          phone: phone.trim(),
          email: firebaseUser.email || '',
          city: city.trim() || 'Bengaluru',
          preferredLanguage,
          emergencyContactName: emergencyContactName.trim(),
          emergencyContactPhone: emergencyContactPhone.trim(),
          allergies: allergies.trim(),
          conditions: conditions.trim(),
          role: profile?.role || 'patient',
          consent: profile?.consent?.accepted
            ? profile.consent
            : {
                accepted: true,
                acceptedAt: now,
                aiDisclosureAccepted: true,
                voiceProcessingAccepted: true,
                version: 'dpdp-2023-v1',
              },
          onboardingCompleted: true,
          voiceEnabled: true,
          voiceSpeed: 1,
          notificationsEnabled: true,
          contextSummary:
            profile?.contextSummary ||
            `Patient ${fullName.trim()} from ${city.trim() || 'Bengaluru'}. Preferred language: ${preferredLanguage}.`,
          createdAt: profile?.createdAt || now,
          updatedAt: now,
        },
        { merge: true },
      );

      changeLanguage(preferredLanguage);
      navigate('/home');
    } catch (err) {
      setError((err as Error)?.message || 'Failed to save your profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <LavenderBackdrop>
      <div className="min-h-screen max-w-4xl mx-auto px-5 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <HealthMateLogo />
          <span className="rounded-full bg-white/80 border border-lavender-200 px-3.5 py-1.5 text-xs font-semibold text-primary-dark">
            Step 1 of 1 • Quick Profile Setup
          </span>
        </div>

        <div className="hm-glass-card rounded-card-lg p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-center gap-4 border-b border-lavender-200/80 pb-5">
            <AiraMascot size="sm" mood="happy" />
            <div>
              <h1 className="font-display text-2xl font-bold text-primary-dark">
                Tell AIRA a little about you
              </h1>
              <p className="text-sm text-slate-600">
                AIRA remembers your details so you never have to repeat them during future visits.
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-primary-dark mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Priya Sharma"
                  className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-primary-dark mb-1.5">
                    Age *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="32"
                    className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-primary-dark mb-1.5">
                    Gender *
                  </label>
                  <select
                    value={gender}
                    onChange={(e) =>
                      setGender(
                        e.target.value as 'female' | 'male' | 'other' | 'prefer_not_to_say',
                      )
                    }
                    className="w-full rounded-2xl border border-lavender-300 bg-white px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
                  >
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="other">Other</option>
                    <option value="prefer_not_to_say">Prefer not to say</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary-dark mb-1.5">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary-dark mb-1.5">
                  Preferred Language *
                </label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeName} ({lang.name})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary-dark mb-1.5">
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Bengaluru"
                  className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary-dark mb-1.5">
                  Emergency Contact Name
                </label>
                <input
                  type="text"
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  placeholder="e.g. Rohan Sharma"
                  className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary-dark mb-1.5">
                  Emergency Contact Phone
                </label>
                <input
                  type="tel"
                  value={emergencyContactPhone}
                  onChange={(e) => setEmergencyContactPhone(e.target.value)}
                  placeholder="+91 98765 00000"
                  className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary-dark mb-1.5">
                  Known Allergies (Optional)
                </label>
                <input
                  type="text"
                  value={allergies}
                  onChange={(e) => setAllergies(e.target.value)}
                  placeholder="e.g. Penicillin, Peanuts"
                  className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-primary-dark mb-1.5">
                Existing Medical Conditions (Optional)
              </label>
              <input
                type="text"
                value={conditions}
                onChange={(e) => setConditions(e.target.value)}
                placeholder="e.g. Diabetes Type 2, Asthma"
                className="w-full rounded-2xl border border-lavender-300 bg-white px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
              />
            </div>

            <label className="flex items-start gap-3 rounded-2xl border border-lavender-200 bg-lavender-50/80 p-4 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-lavender-300 text-primary focus:ring-primary"
              />
              <span className="flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <span>
                  I understand that <strong>you are talking to an AI assistant</strong> (AIRA) and
                  not a licensed physician. I consent to Health Mate storing this profile under
                  DPDP Act 2023 principles for hospital coordination.
                </span>
              </span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-primary-light px-8 py-3.5 text-sm font-semibold text-white shadow-lg hover:opacity-95 disabled:opacity-60 transition"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              <span>Complete Setup & Meet AIRA</span>
            </button>
          </form>

          <p className="text-xs text-slate-500">{t('disclaimer')}</p>
        </div>
      </div>
    </LavenderBackdrop>
  );
}
