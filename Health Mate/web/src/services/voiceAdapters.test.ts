import { describe, expect, it } from 'vitest';
import { getLanguageMeta, SUPPORTED_LANGUAGES } from '@/i18n/languages';
import { CloudFallbackSTTAdapter } from '@/services/voiceAdapters';

describe('Multilingual voice configuration', () => {
  it('supports all 11 required languages with Indian speech codes', () => {
    const codes = SUPPORTED_LANGUAGES.map((l) => l.code);
    expect(codes).toEqual(['en', 'hi', 'kn', 'ta', 'te', 'mr', 'bn', 'ml', 'gu', 'pa', 'ur']);

    expect(getLanguageMeta('en').speechCode).toBe('en-IN');
    expect(getLanguageMeta('hi').speechCode).toBe('hi-IN');
    expect(getLanguageMeta('kn').speechCode).toBe('kn-IN');
    expect(getLanguageMeta('ta').speechCode).toBe('ta-IN');
    expect(getLanguageMeta('te').speechCode).toBe('te-IN');
    expect(getLanguageMeta('ur').rtl).toBe(true);
  });

  it('provides fallback adapter interface for Cloud STT', () => {
    const fallback = new CloudFallbackSTTAdapter();
    expect(fallback.name).toBe('google-cloud-stt-fallback');
    expect(fallback.isAvailable()).toBe(false);
  });
});
