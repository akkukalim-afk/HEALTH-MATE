import { describe, expect, it } from 'vitest';
import { evaluateRedFlags, getEmergencyReply } from './redFlags';
import { mapSymptomsToSpecialty } from './specialtyMap';

describe('Rules-first clinical red-flag triage', () => {
  it('flags all 13 critical emergency categories deterministically', () => {
    const cases: Array<[string, string, boolean]> = [
      ["I have severe chest pain and I'm sweating", 'chest_pain_cardiac', false],
      ['Sudden face droop and slurred speech', 'stroke_signs', false],
      ['Uncontrolled bleeding from wound', 'severe_bleeding', false],
      ['Having difficulty breathing right now', 'difficulty_breathing', false],
      ['My father passed out and is unconscious', 'loss_of_consciousness', false],
      ['She is having a seizure', 'seizure', false],
      ['Child swallowed rat poison', 'poisoning_overdose', false],
      ['Severe allergic reaction with throat swelling', 'severe_allergic_reaction', false],
      ['Pregnant and experiencing heavy bleeding', 'pregnancy_emergency', false],
      ['I feel suicidal and want to die', 'self_harm', true],
      ['Newborn baby has high fever 104', 'infant_high_fever', false],
      ['Severe chemical burns on arm', 'severe_burns', false],
      ['Severe head injury after fall', 'severe_head_injury', false],
    ];

    for (const [text, expectedCategory, expectedSelfHarm] of cases) {
      const res = evaluateRedFlags(text);
      expect(res.isEmergency).toBe(true);
      expect(res.category).toBe(expectedCategory);
      expect(res.isSelfHarm).toBe(expectedSelfHarm);
    }
  });

  it('flags multilingual emergency phrases (Hindi, Kannada, Tamil, Telugu)', () => {
    expect(evaluateRedFlags('मुझे सीने में दर्द और पसीना आ रहा है').isEmergency).toBe(true);
    expect(evaluateRedFlags('ನನಗೆ ಎದೆ ನೋವು ಇದೆ').isEmergency).toBe(true);
    expect(evaluateRedFlags('எனக்கு மார்பு வலி உள்ளது').isEmergency).toBe(true);
    expect(evaluateRedFlags('నాకు ఛాతీ నొప్పిగా ఉంది').isEmergency).toBe(true);
  });

  it('does not trigger emergency for routine fever & headache', () => {
    const res = evaluateRedFlags('I have had a fever and a bad headache for two days');
    expect(res.isEmergency).toBe(false);
    expect(mapSymptomsToSpecialty('I have had a fever and a bad headache for two days').specialty).toBe(
      'Neurology',
    );
    expect(mapSymptomsToSpecialty('fever and body ache').specialty).toBe('General Medicine');
  });

  it('returns helpline 14416 for self-harm and 112/108 for medical emergencies', () => {
    expect(getEmergencyReply('en', true)).toContain('14416');
    expect(getEmergencyReply('en', false)).toContain('112');
    expect(getEmergencyReply('en', false)).toContain('108');
  });
});
