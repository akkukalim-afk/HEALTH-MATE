import { describe, expect, it } from 'vitest';
import { SUPPORTED_LANGUAGES } from '@/i18n/languages';
import {
  detectMultilingualIntent,
  getTemplatesForLanguage,
  inferMultilingualSpecialty,
} from '@/services/multilingualAira';
import { normalizePhoneNumber } from '@/utils/phone';

describe('Multilingual AIRA & phone OTP utilities', () => {
  it('provides localized templates for all 11 supported languages', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      const tpl = getTemplatesForLanguage(lang.code);
      expect(tpl.smalltalk('Priya').length).toBeGreaterThan(10);
      expect(tpl.triageRecommend('Priya', 'Cardiology', 3).length).toBeGreaterThan(20);
      expect(tpl.emergency).toMatch(/112|১১২/);
    }
  });

  it('detects multilingual intents and specialties accurately', () => {
    expect(detectMultilingualIntent('अपॉइंटमेंट बुक करें')).toBe('find_doctor');
    expect(detectMultilingualIntent('ಡಾಕ್ಟರ್‌ನೊಂದಿಗೆ ಮಾತನಾಡಿ')).toBe('symptom_triage');
    expect(detectMultilingualIntent('डॉक्टर से बात करें')).toBe('talk_to_human');
    expect(inferMultilingualSpecialty('मुझे बुखार है')).toBe('General Medicine');
    expect(inferMultilingualSpecialty('ತಲೆನೋವು ಇದೆ')).toBe('Neurology');
  });

  it('normalizes 10-digit Indian phone numbers to +91 E.164 format', () => {
    expect(normalizePhoneNumber('9876543210')).toBe('+919876543210');
    expect(normalizePhoneNumber('+91 98765 43210')).toBe('+919876543210');
    expect(normalizePhoneNumber('919876543210')).toBe('+919876543210');
  });
});
