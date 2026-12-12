export interface SupportedLanguage {
  code: string;
  speechCode: string;
  name: string;
  nativeName: string;
  isPrimaryChip?: boolean;
  rtl?: boolean;
}

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  { code: 'en', speechCode: 'en-IN', name: 'English', nativeName: 'English', isPrimaryChip: true },
  { code: 'hi', speechCode: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी', isPrimaryChip: true },
  { code: 'kn', speechCode: 'kn-IN', name: 'Kannada', nativeName: 'ಕನ್ನಡ', isPrimaryChip: true },
  { code: 'ta', speechCode: 'ta-IN', name: 'Tamil', nativeName: 'தமிழ்', isPrimaryChip: true },
  { code: 'te', speechCode: 'te-IN', name: 'Telugu', nativeName: 'తెలుగు', isPrimaryChip: true },
  { code: 'mr', speechCode: 'mr-IN', name: 'Marathi', nativeName: 'मराठी' },
  { code: 'bn', speechCode: 'bn-IN', name: 'Bengali', nativeName: 'বাংলা' },
  { code: 'ml', speechCode: 'ml-IN', name: 'Malayalam', nativeName: 'മലയാളം' },
  { code: 'gu', speechCode: 'gu-IN', name: 'Gujarati', nativeName: 'ગુજરાતી' },
  { code: 'pa', speechCode: 'pa-IN', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ' },
  { code: 'ur', speechCode: 'ur-IN', name: 'Urdu', nativeName: 'اردو', rtl: true },
];

export const PRIMARY_LANGUAGE_CHIPS = SUPPORTED_LANGUAGES.filter((l) => l.isPrimaryChip);
export const MORE_LANGUAGES = SUPPORTED_LANGUAGES.filter((l) => !l.isPrimaryChip);

export function getLanguageMeta(code: string): SupportedLanguage {
  return (
    SUPPORTED_LANGUAGES.find((lang) => lang.code === code) ?? {
      code: 'en',
      speechCode: 'en-IN',
      name: 'English',
      nativeName: 'English',
      isPrimaryChip: true,
    }
  );
}
