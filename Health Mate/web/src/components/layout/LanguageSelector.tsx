import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  MORE_LANGUAGES,
  PRIMARY_LANGUAGE_CHIPS,
  SUPPORTED_LANGUAGES,
} from '@/i18n/languages';
import { useLanguageSwitcher } from '@/hooks/useLanguageSwitcher';

export function LanguageDropdownPill() {
  const { currentCode, currentMeta, changeLanguage } = useLanguageSwitcher();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Select language"
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full border border-lavender-300 bg-white/85 px-4 py-2 text-sm font-medium text-primary-dark shadow-sm transition hover:border-primary hover:bg-white"
      >
        <Globe className="h-4 w-4 text-primary" />
        <span>{currentMeta.nativeName}</span>
        <ChevronDown className="h-4 w-4 text-slate-500" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-lavender-200 bg-white p-1.5 shadow-xl z-50">
          {SUPPORTED_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => {
                changeLanguage(lang.code);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                currentCode === lang.code
                  ? 'bg-primary text-white font-semibold'
                  : 'text-slate-700 hover:bg-lavender-50'
              }`}
            >
              <span>{lang.nativeName}</span>
              <span className={`text-xs ${currentCode === lang.code ? 'text-lavender-100' : 'text-slate-400'}`}>
                {lang.name}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function LanguageChipPanel() {
  const { t } = useTranslation();
  const { currentCode, currentMeta, changeLanguage } = useLanguageSwitcher();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const isMoreSelected = MORE_LANGUAGES.some((l) => l.code === currentCode);

  return (
    <div className="hm-glass-card rounded-card p-4 md:p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-primary-dark">
          <Globe className="h-4 w-4 text-primary" />
          <span>{t('home.chooseLanguage')}</span>
        </div>
        <span className="text-xs font-medium text-slate-500">{currentMeta.name}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {PRIMARY_LANGUAGE_CHIPS.map((lang) => (
          <button
            key={lang.code}
            type="button"
            onClick={() => changeLanguage(lang.code)}
            className={currentCode === lang.code ? 'hm-chip-active' : 'hm-chip'}
          >
            {lang.nativeName}
          </button>
        ))}

        <div className="relative" ref={moreRef}>
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            className={`inline-flex items-center gap-1 ${isMoreSelected ? 'hm-chip-active' : 'hm-chip'}`}
          >
            <span>{isMoreSelected ? currentMeta.nativeName : t('home.moreLanguages')}</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>

          {moreOpen && (
            <div className="absolute left-0 mt-2 w-48 rounded-2xl border border-lavender-200 bg-white p-1.5 shadow-xl z-40">
              {MORE_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    changeLanguage(lang.code);
                    setMoreOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                    currentCode === lang.code
                      ? 'bg-primary text-white font-semibold'
                      : 'text-slate-700 hover:bg-lavender-50'
                  }`}
                >
                  <span>{lang.nativeName}</span>
                  <span className={`text-xs ${currentCode === lang.code ? 'text-lavender-100' : 'text-slate-400'}`}>
                    {lang.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
