import { useEffect, useState } from 'react';
import { Keyboard, Loader2, Mic, Send, Square, Volume2, VolumeX, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';

interface MicWaveformBarProps {
  isListening: boolean;
  isTranscribing?: boolean;
  isSpeaking?: boolean;
  voiceEnabled?: boolean;
  onToggleVoiceEnabled?: () => void;
  autoExpandText?: boolean;
  transcript?: string;
  onToggleMic: () => void;
  onSendText: (text: string) => void;
  audioLevel?: number;
}

const BAR_HEIGHTS = [16, 28, 40, 22, 34, 18, 30];

export function MicWaveformBar({
  isListening,
  isTranscribing = false,
  isSpeaking = false,
  voiceEnabled = true,
  onToggleVoiceEnabled,
  autoExpandText = false,
  transcript,
  onToggleMic,
  onSendText,
  audioLevel = 0.6,
}: MicWaveformBarProps) {
  const { t } = useTranslation();
  const [textOpen, setTextOpen] = useState(false);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (autoExpandText) {
      setTextOpen(true);
    }
  }, [autoExpandText]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendText(trimmed);
    setDraft('');
  };

  const statusText = isTranscribing
    ? 'Transcribing audio...'
    : isListening
      ? t('home.listening')
      : isSpeaking
        ? 'AIRA is speaking... (tap mic to interrupt)'
        : t('home.tapToSpeak');

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {(isListening || isTranscribing) && transcript && (
        <div
          aria-live="polite"
          className="max-w-lg rounded-2xl bg-white/95 border border-primary/30 px-4 py-2.5 text-sm font-medium text-primary-dark shadow-sm"
        >
          {transcript}
        </div>
      )}

      {/* Mic Button + Bilateral Waveform Bars */}
      <div className="flex items-center justify-center gap-4 md:gap-6">
        <div className="flex items-center gap-1.5 h-12" aria-hidden="true">
          {BAR_HEIGHTS.map((baseH, idx) => (
            <motion.span
              key={`l-${idx}`}
              className={`w-1.5 rounded-full ${
                isListening ? 'bg-rose-500' : isSpeaking ? 'bg-emerald-500' : 'bg-primary/45'
              }`}
              animate={{
                height:
                  isListening || isSpeaking
                    ? [
                        Math.max(10, baseH * 0.4),
                        Math.min(46, baseH * (0.8 + audioLevel * 0.6)),
                        Math.max(12, baseH * 0.5),
                      ]
                    : [
                        Math.max(8, baseH * 0.35),
                        Math.max(12, baseH * 0.55),
                        Math.max(8, baseH * 0.35),
                      ],
              }}
              transition={{
                duration: isListening || isSpeaking ? 0.5 : 1.8,
                repeat: Infinity,
                delay: idx * 0.08,
                ease: 'easeInOut',
              }}
            />
          ))}
        </div>

        <div className="relative flex items-center justify-center">
          <span
            className={`absolute inset-0 rounded-full ${
              isListening
                ? 'bg-rose-500/30 animate-ping'
                : isSpeaking
                  ? 'bg-emerald-500/25 animate-pulse-ring'
                  : 'bg-primary/25 animate-pulse-ring'
            }`}
          />
          <button
            type="button"
            data-mic-button="true"
            disabled={isTranscribing}
            onClick={onToggleMic}
            aria-label={isListening ? t('home.listening') : t('home.tapToSpeak')}
            className={`relative z-10 flex h-16 w-16 md:h-20 md:w-20 items-center justify-center rounded-full text-white shadow-glow transition-transform active:scale-95 disabled:opacity-70 ${
              isListening
                ? 'bg-gradient-to-br from-rose-500 to-primary'
                : 'bg-gradient-to-br from-primary-light to-primary'
            }`}
          >
            {isTranscribing ? (
              <Loader2 className="h-7 w-7 animate-spin" />
            ) : isListening ? (
              <Square className="h-6 w-6 fill-white" />
            ) : (
              <Mic className="h-8 w-8" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-1.5 h-12" aria-hidden="true">
          {[...BAR_HEIGHTS].reverse().map((baseH, idx) => (
            <motion.span
              key={`r-${idx}`}
              className={`w-1.5 rounded-full ${
                isListening ? 'bg-rose-500' : isSpeaking ? 'bg-emerald-500' : 'bg-primary/45'
              }`}
              animate={{
                height:
                  isListening || isSpeaking
                    ? [
                        Math.max(10, baseH * 0.4),
                        Math.min(46, baseH * (0.8 + audioLevel * 0.6)),
                        Math.max(12, baseH * 0.5),
                      ]
                    : [
                        Math.max(8, baseH * 0.35),
                        Math.max(12, baseH * 0.55),
                        Math.max(8, baseH * 0.35),
                      ],
              }}
              transition={{
                duration: isListening || isSpeaking ? 0.5 : 1.8,
                repeat: Infinity,
                delay: idx * 0.08,
                ease: 'easeInOut',
              }}
            />
          ))}
        </div>
      </div>

      {/* Caption, Voice Toggle & Type Toggle */}
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <span className="text-sm font-medium text-primary-dark">{statusText}</span>

        {onToggleVoiceEnabled && (
          <button
            type="button"
            onClick={onToggleVoiceEnabled}
            aria-label={voiceEnabled ? 'Mute AIRA voice' : 'Enable AIRA voice'}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition ${
              voiceEnabled
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-300 bg-white/80 text-slate-500'
            }`}
          >
            {voiceEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span>{voiceEnabled ? 'Voice On' : 'Muted'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setTextOpen((o) => !o)}
          aria-expanded={textOpen}
          aria-label="Toggle text input"
          className="inline-flex items-center gap-1.5 rounded-full border border-lavender-300 bg-white/80 px-3 py-1 text-xs font-medium text-primary-dark hover:border-primary hover:bg-white transition"
        >
          {textOpen ? <X className="h-3.5 w-3.5" /> : <Keyboard className="h-3.5 w-3.5" />}
          <span>{textOpen ? 'Hide' : 'Type'}</span>
        </button>
      </div>

      {textOpen && (
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-xl flex items-center gap-2 rounded-full border border-lavender-300 bg-white/95 p-1.5 pl-4 shadow-soft"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t('home.typePlaceholder')}
            className="flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Send message"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-r from-primary to-primary-light text-white shadow hover:opacity-95 transition"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      )}
    </div>
  );
}
