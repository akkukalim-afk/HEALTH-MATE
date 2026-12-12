import { useTranslation } from 'react-i18next';

interface HealthMateLogoProps {
  variant?: 'dark' | 'light';
  showTagline?: boolean;
  compact?: boolean;
}

export function HealthMateLogo({
  variant = 'dark',
  showTagline = true,
  compact = false,
}: HealthMateLogoProps) {
  const { t } = useTranslation();
  const titleColor = variant === 'light' ? 'text-white' : 'text-primary-dark';
  const taglineColor = variant === 'light' ? 'text-lavender-200/85' : 'text-slate-500';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-light to-primary-dark shadow-md">
        <svg viewBox="0 0 40 40" className="h-7 w-7" fill="none" aria-hidden="true">
          <path
            d="M20 33.5S8.5 26.3 5.2 19.8C2.9 15.2 5.1 9 10.8 8.3c3.4-.4 6.5 1.4 9.2 4.5 2.7-3.1 5.8-4.9 9.2-4.5 5.7.7 7.9 6.9 5.6 11.5C31.5 26.3 20 33.5 20 33.5Z"
            fill="#FFFFFF"
          />
          <path d="M18.2 14.5h3.6v4.2H26v3.6h-4.2v4.2h-3.6v-4.2H14v-3.6h4.2v-4.2Z" fill="#5B5BF0" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className={`font-display text-lg font-bold tracking-tight ${titleColor}`}>
            {t('brand.name')}
          </div>
          {showTagline && (
            <div className={`text-xs font-medium tracking-wide ${taglineColor}`}>
              {t('brand.tagline')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
