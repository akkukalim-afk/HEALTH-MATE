import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Globe, Mic, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { HealthMateLogo } from '@/components/brand/HealthMateLogo';
import { AiraMascot } from '@/components/brand/AiraMascot';
import {
  FooterHospitalBanner,
  HeroHospitalBackdrop,
} from '@/components/brand/HospitalIllustration';
import { LavenderBackdrop } from '@/components/layout/LavenderBackdrop';
import { LanguageDropdownPill } from '@/components/layout/LanguageSelector';
import { AuthModal } from '@/components/auth/AuthModal';
import { useAuthStore } from '@/stores/authStore';

type AuthModalMode = 'login' | 'signup' | null;

export function LandingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { firebaseUser, profile } = useAuthStore();
  const [modalMode, setModalMode] = useState<AuthModalMode>(null);

  const features = [
    {
      icon: Mic,
      title: t('landing.features.voiceTitle'),
      desc: t('landing.features.voiceDesc'),
    },
    {
      icon: Globe,
      title: t('landing.features.langTitle'),
      desc: t('landing.features.langDesc'),
    },
    {
      icon: ShieldCheck,
      title: t('landing.features.safeTitle'),
      desc: t('landing.features.safeDesc'),
    },
  ];

  const handlePrimaryCta = () => {
    if (firebaseUser) {
      navigate(profile?.onboardingCompleted ? '/home' : '/onboarding');
    } else {
      setModalMode('login');
    }
  };

  return (
    <LavenderBackdrop>
      <div className="min-h-screen flex flex-col justify-between max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-4">
        <header className="flex items-center justify-between gap-4">
          <HealthMateLogo />
          <LanguageDropdownPill />
        </header>

        <main className="my-8 md:my-10 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6 space-y-5"
            >
              <div className="space-y-2">
                <p className="font-display text-2xl sm:text-3xl font-semibold text-primary-dark">
                  {t('landing.welcomePrefix')}
                </p>
                <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-primary-dark via-primary to-primary-light bg-clip-text text-transparent">
                  {t('brand.name')}
                </h1>
                <p className="text-lg sm:text-xl font-medium text-slate-700">
                  {t('landing.subtitle')}
                </p>
              </div>

              <div className="h-px w-24 bg-gradient-to-r from-primary/60 to-transparent" />

              <p className="text-base font-medium text-primary-dark/80">
                {t('brand.subline')}
              </p>

              <div className="space-y-3 pt-2 max-w-md">
                <button
                  type="button"
                  onClick={handlePrimaryCta}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-primary-light px-6 py-4 text-base font-semibold text-white shadow-lg hover:shadow-xl hover:opacity-95 transition"
                >
                  <span>
                    {firebaseUser ? 'Continue to Home Dashboard' : t('landing.loginBtn')}
                  </span>
                  <ArrowRight className="h-5 w-5" />
                </button>

                {!firebaseUser && (
                  <button
                    type="button"
                    onClick={() => setModalMode('signup')}
                    className="w-full inline-flex items-center justify-center rounded-full border-2 border-primary/40 bg-white/75 px-6 py-3.5 text-base font-semibold text-primary-dark hover:border-primary hover:bg-white transition"
                  >
                    {t('landing.createAccountBtn')}
                  </button>
                )}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-6 relative flex items-center justify-center min-h-[280px] sm:min-h-[340px]"
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <HeroHospitalBackdrop />
              </div>
              <div className="relative z-10 mt-4">
                <AiraMascot size="lg" mood="happy" />
              </div>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="hm-glass-card rounded-card p-5 flex items-center gap-4 hover:shadow-lg transition"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-soft to-lavender-200 text-primary">
                    <Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-semibold text-primary-dark">
                      {feat.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600">{feat.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </main>

        <footer className="text-center space-y-2 pt-2">
          <p className="text-sm font-medium text-primary-dark/75">{t('landing.trusted')}</p>
          <FooterHospitalBanner />
          <p className="text-xs text-slate-500 max-w-2xl mx-auto">{t('disclaimer')}</p>
        </footer>
      </div>

      {modalMode && (
        <AuthModal
          mode={modalMode}
          onClose={() => setModalMode(null)}
          onSwitchMode={(next) => setModalMode(next)}
        />
      )}
    </LavenderBackdrop>
  );
}
