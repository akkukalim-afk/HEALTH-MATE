export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

export interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
}

export interface SpeechToTextAdapter {
  readonly name: string;
  isAvailable(): boolean;
}

export interface TextToSpeechAdapter {
  readonly name: string;
  isAvailable(): boolean;
  speak(text: string, langCode: string, rate?: number): Promise<void>;
  stop(): void;
}

export function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isWebSpeechSTTSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function isWebSpeechTTSSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * Fallback Cloud STT adapter interface for browsers without Web Speech API
 * (Safari/Firefox) or low-resource languages. Connects to a Cloud Function when configured.
 */
export class CloudFallbackSTTAdapter implements SpeechToTextAdapter {
  readonly name = 'google-cloud-stt-fallback';
  isAvailable(): boolean {
    return false;
  }
}

export class CloudFallbackTTSAdapter implements TextToSpeechAdapter {
  readonly name = 'google-cloud-tts-fallback';
  isAvailable(): boolean {
    return false;
  }
  async speak(): Promise<void> {
    // Cloud TTS callable fallback hook
  }
  stop(): void {
    // no-op
  }
}
