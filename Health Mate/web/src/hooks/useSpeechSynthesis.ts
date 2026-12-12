import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isWebSpeechTTSSupported } from '@/services/voiceAdapters';

interface UseSpeechSynthesisOptions {
  enabled?: boolean;
  rate?: number;
  pitch?: number;
  preferredVoiceName?: string;
}

const FEMALE_VOICE_HINTS = [
  'isha',
  'veena',
  'sangeeta',
  'lekha',
  'neerja',
  'swara',
  'heera',
  'kalpana',
  'priya',
  'vani',
  'kavya',
  'shruti',
  'aditi',
  'raveena',
  'kajal',
  'ananya',
  'samantha',
  'serena',
  'karen',
  'moira',
  'tessa',
  'kate',
  'ava',
  'allison',
  'zoe',
  'aria',
  'jenny',
  'sonia',
  'libby',
  'natasha',
  'female',
  'woman',
  'girl',
  'google uk english female',
  'google हिन्दी',
  'google தமிழ்',
  'google తెలుగు',
  'google ಕನ್ನಡ',
];

const MALE_VOICE_HINTS = [
  'rishi',
  'prabhat',
  'madhur',
  'hemant',
  'ravi',
  'alex',
  'daniel',
  'fred',
  'tom',
  'oliver',
  'arthur',
  'ryan',
  'guy',
  'christopher',
  'eric',
  'albert',
  'bruce',
  'junior',
  'ralph',
  'male',
  'google uk english male',
];

const SMOOTH_QUALITY_HINTS = ['natural', 'neural', 'enhanced', 'premium', 'online', 'google'];

export function scoreVoiceForSmoothFemale(
  voice: Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>,
  speechLang: string,
): number {
  const name = voice.name.toLowerCase();
  const vLang = voice.lang.toLowerCase();
  const targetLang = speechLang.toLowerCase();
  const targetPrefix = targetLang.split('-')[0] ?? 'en';

  let score = 0;

  if (vLang === targetLang) {
    score += 40;
  } else if (vLang.startsWith(targetPrefix)) {
    score += 25;
  } else {
    score -= 100;
  }

  if (FEMALE_VOICE_HINTS.some((hint) => name.includes(hint))) {
    score += 50;
  }
  if (MALE_VOICE_HINTS.some((hint) => new RegExp(`\\b${hint}\\b`, 'i').test(name))) {
    score -= 60;
  }
  if (SMOOTH_QUALITY_HINTS.some((hint) => name.includes(hint))) {
    score += 20;
  }
  if (!voice.localService) {
    // Cloud/neural browser voices are generally smoother than legacy local voices
    score += 10;
  }

  return score;
}

export function selectSmoothFemaleVoice(
  voices: SpeechSynthesisVoice[],
  speechLang: string,
  preferredVoiceName?: string,
): SpeechSynthesisVoice | undefined {
  if (voices.length === 0) return undefined;

  if (preferredVoiceName) {
    const exact = voices.find((v) => v.name === preferredVoiceName);
    if (exact) return exact;
  }

  const targetPrefix = speechLang.split('-')[0]?.toLowerCase() ?? 'en';
  const sameLangPool = voices.filter((v) => v.lang.toLowerCase().startsWith(targetPrefix));
  const pool = sameLangPool.length > 0 ? sameLangPool : voices;

  return [...pool].sort(
    (a, b) => scoreVoiceForSmoothFemale(b, speechLang) - scoreVoiceForSmoothFemale(a, speechLang),
  )[0];
}

function sanitizeForSpeech(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\*\*/g, '')
    .replace(/\s*•\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitIntoSmoothPhrases(text: string): string[] {
  const raw = text.match(/[^.!?।]+[.!?।]*/g) || [text];
  return raw.map((s) => s.trim()).filter(Boolean);
}

export function useSpeechSynthesis({
  enabled = true,
  rate = 1,
  pitch = 1.12,
  preferredVoiceName,
}: UseSpeechSynthesisOptions = {}) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const timerRef = useRef<number | null>(null);
  const speakSessionRef = useRef(0);
  const supported = isWebSpeechTTSSupported();

  useEffect(() => {
    if (!supported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) {
        voicesRef.current = list;
        setAvailableVoices(list);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      speakSessionRef.current += 1;
      window.speechSynthesis.cancel();
    };
  }, [supported]);

  const stop = useCallback(() => {
    speakSessionRef.current += 1;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (!supported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (rawText: string, speechLang: string) => {
      const cleanText = sanitizeForSpeech(rawText);
      if (!enabled || !supported || !cleanText) return;

      speakSessionRef.current += 1;
      const sessionId = speakSessionRef.current;

      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      const phrases = splitIntoSmoothPhrases(cleanText);
      const voices =
        voicesRef.current.length > 0 ? voicesRef.current : window.speechSynthesis.getVoices();
      const chosenVoice = selectSmoothFemaleVoice(voices, speechLang, preferredVoiceName);

      const speakPhraseAt = (index: number) => {
        if (sessionId !== speakSessionRef.current) return;
        const phrase = phrases[index];
        if (!phrase) {
          setIsSpeaking(false);
          return;
        }

        try {
          const utterance = new SpeechSynthesisUtterance(phrase);
          utterance.lang = chosenVoice?.lang || speechLang;
          // Slightly gentler pace and warmer feminine pitch for natural reception tone
          utterance.rate = Math.min(1.4, Math.max(0.75, rate * 0.96));
          utterance.pitch = Math.min(1.3, Math.max(0.95, pitch));
          utterance.volume = 1;
          if (chosenVoice) {
            utterance.voice = chosenVoice;
          }

          utterance.onstart = () => {
            if (sessionId === speakSessionRef.current) setIsSpeaking(true);
          };
          utterance.onend = () => {
            if (sessionId !== speakSessionRef.current) return;
            if (index + 1 < phrases.length) {
              timerRef.current = window.setTimeout(() => speakPhraseAt(index + 1), 110);
            } else {
              setIsSpeaking(false);
            }
          };
          utterance.onerror = () => {
            if (sessionId === speakSessionRef.current) setIsSpeaking(false);
          };

          window.speechSynthesis.speak(utterance);
          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
        } catch {
          setIsSpeaking(false);
        }
      };

      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
        timerRef.current = window.setTimeout(() => speakPhraseAt(0), 60);
      } else {
        speakPhraseAt(0);
      }
    },
    [enabled, pitch, preferredVoiceName, rate, supported],
  );

  return useMemo(
    () => ({
      supported,
      isSpeaking,
      availableVoices,
      speak,
      stop,
    }),
    [availableVoices, isSpeaking, speak, stop, supported],
  );
}
