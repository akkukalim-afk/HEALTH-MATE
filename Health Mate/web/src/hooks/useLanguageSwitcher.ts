import { useTranslation } from 'react-i18next';
import { getLanguageMeta } from '@/i18n/languages';

export function useLanguageSwitcher() {
  const { i18n } = useTranslation();

  const changeLanguage = (code: string) => {
    window.localStorage.setItem('hm_language', code);
    const meta = getLanguageMeta(code);
    document.documentElement.dir = meta.rtl ? 'rtl' : 'ltr';
    document.documentElement.lang = code;
    void i18n.changeLanguage(code);
  };

  return {
    currentCode: i18n.language || 'en',
    currentMeta: getLanguageMeta(i18n.language || 'en'),
    changeLanguage,
  };
}
