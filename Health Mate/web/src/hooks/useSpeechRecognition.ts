import { useCallback, useEffect, useRef, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/lib/firebase';
import {
  getSpeechRecognitionConstructor,
  type SpeechRecognitionLike,
} from '@/services/voiceAdapters';

interface UseSpeechRecognitionOptions {
  speechLang: string;
  languageCode?: string;
  onFinalTranscript: (text: string) => void;
  onBeforeStart?: () => void;
  onFallbackNeeded?: () => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read audio recording.'));
    reader.readAsDataURL(blob);
  });
}

export function useSpeechRecognition({
  speechLang,
  languageCode = 'en',
  onFinalTranscript,
  onBeforeStart,
  onFallbackNeeded,
}: UseSpeechRecognitionOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [audioLevel, setAudioLevel] = useState(0.35);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [mode, setMode] = useState<'webspeech' | 'recorder'>('webspeech');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const latestTranscriptRef = useRef('');
  const submittedRef = useRef(false);
  const pulseTimerRef = useRef<number | null>(null);

  // MediaRecorder fallback refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;
  const onFallbackRef = useRef(onFallbackNeeded);
  onFallbackRef.current = onFallbackNeeded;

  const isWebSpeechAvailable = getSpeechRecognitionConstructor() !== null;
  const isMediaRecorderAvailable =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);
  const isSupported = isWebSpeechAvailable || isMediaRecorderAvailable;

  const stopPulse = useCallback(() => {
    if (pulseTimerRef.current !== null) {
      window.clearInterval(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    setAudioLevel(0.35);
  }, []);

  const cleanupRecorder = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    chunksRef.current = [];
  }, []);

  const stop = useCallback(() => {
    stopPulse();

    if (recognitionRef.current) {
      try {
        // Use stop() so Web Speech delivers final/interim transcript via onend
        recognitionRef.current.stop();
      } catch {
        setIsListening(false);
        setInterimTranscript('');
        recognitionRef.current = null;
      }
      return;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        cleanupRecorder();
        setIsListening(false);
      }
      return;
    }

    setIsListening(false);
    setInterimTranscript('');
  }, [cleanupRecorder, stopPulse]);

  const startRecorderFallback = useCallback(async () => {
    if (!isMediaRecorderAvailable) {
      setVoiceError('Microphone recording is unavailable in this browser. Please type below.');
      onFallbackRef.current?.();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stopPulse();
        setIsListening(false);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        cleanupRecorder();
        if (blob.size < 400) return;

        setIsTranscribing(true);
        setInterimTranscript('Transcribing audio...');
        try {
          const audioBase64 = await blobToBase64(blob);
          const fn = httpsCallable<
            { audioBase64: string; mimeType: string; language: string },
            { transcript?: string; error?: string }
          >(functions, 'transcribeAudio');
          const res = await fn({
            audioBase64,
            mimeType: blob.type || 'audio/webm',
            language: languageCode,
          });
          if (res.data.transcript?.trim()) {
            onFinalRef.current(res.data.transcript.trim());
          } else {
            setVoiceError(
              res.data.error ||
                'Cloud speech transcription requires GEMINI_API_KEY in Functions. Please type below or use Chrome/Edge.',
            );
            onFallbackRef.current?.();
          }
        } catch {
          setVoiceError('Voice transcription failed. Please type your message below.');
          onFallbackRef.current?.();
        } finally {
          setIsTranscribing(false);
          setInterimTranscript('');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setMode('recorder');
      setIsListening(true);
      setInterimTranscript('Recording... tap Stop when finished');
      pulseTimerRef.current = window.setInterval(() => {
        setAudioLevel(0.45 + Math.random() * 0.45);
      }, 180);
    } catch {
      cleanupRecorder();
      setIsListening(false);
      setVoiceError('Microphone permission denied. Please allow mic access or type below.');
      onFallbackRef.current?.();
    }
  }, [cleanupRecorder, isMediaRecorderAvailable, languageCode, stopPulse]);

  const start = useCallback(() => {
    setVoiceError(null);
    onBeforeStart?.();

    const SpeechRec = getSpeechRecognitionConstructor();
    if (!SpeechRec) {
      void startRecorderFallback();
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = speechLang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let finalText = '';
    latestTranscriptRef.current = '';
    submittedRef.current = false;

    const finalizeAndSubmit = () => {
      if (submittedRef.current) return;
      const toSend = (finalText.trim() || latestTranscriptRef.current).trim();
      if (toSend) {
        submittedRef.current = true;
        onFinalRef.current(toSend);
      }
    };

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const alt = res?.[0];
        if (!res || !alt) continue;
        if (res.isFinal) {
          finalText += `${alt.transcript} `;
        } else {
          interim += alt.transcript;
        }
      }
      const combined = (finalText + interim).trim();
      latestTranscriptRef.current = combined;
      setInterimTranscript(combined);
      setAudioLevel(0.75 + Math.random() * 0.25);
    };

    const recWithEvents = recognition as SpeechRecognitionLike & {
      onspeechstart?: () => void;
      onspeechend?: () => void;
    };

    recWithEvents.onspeechstart = () => {
      setAudioLevel(0.8);
    };

    recWithEvents.onspeechend = () => {
      // Auto-stop shortly after the user finishes speaking a sentence
      window.setTimeout(() => {
        if (recognitionRef.current === recognition) {
          try {
            recognition.stop();
          } catch {
            // ignore
          }
        }
      }, 650);
    };

    recognition.onerror = (event) => {
      const code = event.error || '';
      stopPulse();
      recognitionRef.current = null;
      setIsListening(false);

      if (code === 'network' || code === 'service-not-allowed') {
        setVoiceError(
          'Browser speech service is blocked on this network/browser. Use Chrome/Edge or type below.',
        );
        onFallbackRef.current?.();
      } else if (code === 'not-allowed') {
        setVoiceError('Microphone access was blocked. Please allow mic permission or type below.');
        onFallbackRef.current?.();
      } else if (code === 'audio-capture') {
        setVoiceError('No working microphone was detected. Check your mic settings or type below.');
        onFallbackRef.current?.();
      } else if (code === 'no-speech') {
        setVoiceError("I didn't hear anything — tap the mic and speak, or type below.");
      } else if (code !== 'aborted') {
        setVoiceError("I didn't catch that, could you say it again?");
      }
    };

    recognition.onend = () => {
      stopPulse();
      setIsListening(false);
      setInterimTranscript('');
      recognitionRef.current = null;
      finalizeAndSubmit();
    };

    try {
      recognitionRef.current = recognition;
      recognition.start();
      setMode('webspeech');
      setIsListening(true);
      pulseTimerRef.current = window.setInterval(() => {
        setAudioLevel((prev) => (prev > 0.55 ? 0.45 : 0.65));
      }, 250);
    } catch {
      recognitionRef.current = null;
      setVoiceError("Couldn't start speech recognition. Please use the text input below.");
      onFallbackRef.current?.();
    }
  }, [onBeforeStart, speechLang, startRecorderFallback, stopPulse]);

  const toggle = useCallback(() => {
    if (isListening) {
      stop();
    } else {
      start();
    }
  }, [isListening, start, stop]);

  useEffect(() => {
    return () => {
      stopPulse();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      cleanupRecorder();
    };
  }, [cleanupRecorder, stopPulse]);

  return {
    isSupported,
    mode,
    isListening,
    isTranscribing,
    interimTranscript,
    audioLevel,
    voiceError,
    clearVoiceError: () => setVoiceError(null),
    start,
    stop,
    toggle,
  };
}
