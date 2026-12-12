import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarPlus,
  CreditCard,
  PhoneCall,
  Pill,
  Route as RouteIcon,
  Stethoscope,
  Volume2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { AiraMascot } from '@/components/brand/AiraMascot';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LanguageChipPanel } from '@/components/layout/LanguageSelector';
import { MicWaveformBar } from '@/components/voice/MicWaveformBar';
import { ChatView } from '@/components/chat/ChatView';
import { EmergencyBanner } from '@/components/emergency/EmergencyBanner';
import {
  MessageDoctorModal,
  type MessageDoctorTarget,
} from '@/components/doctors/MessageDoctorModal';
import { useLanguageSwitcher } from '@/hooks/useLanguageSwitcher';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis';
import { useAuthStore } from '@/stores/authStore';
import { callAiraChat } from '@/services/airaClient';
import {
  appendConversationMessage,
  createNewConversation,
  forgetConversation,
  getOrCreateActiveConversation,
  setMessageFeedback,
  subscribeConversationMessages,
} from '@/services/conversations';
import type { ChatMessage, DoctorSummary, EscalationPayload } from '@/types/chat';

export function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { firebaseUser, profile } = useAuthStore();
  const { currentCode, currentMeta } = useLanguageSwitcher();

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [showChat, setShowChat] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [satisfaction, setSatisfaction] = useState<'up' | 'down' | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(profile?.voiceEnabled ?? true);
  const [autoExpandText, setAutoExpandText] = useState(false);
  const [greetedOnce, setGreetedOnce] = useState(false);
  const [messageTarget, setMessageTarget] = useState<MessageDoctorTarget | null>(null);
  const [activeEmergency, setActiveEmergency] = useState<{
    escalation: EscalationPayload;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (profile?.voiceEnabled !== undefined) {
      setVoiceEnabled(profile.voiceEnabled);
    }
  }, [profile?.voiceEnabled]);

  const tts = useSpeechSynthesis({
    enabled: voiceEnabled,
    rate: profile?.voiceSpeed ?? 1,
    pitch: profile?.voicePitch ?? 1.12,
    preferredVoiceName: profile?.preferredVoiceName,
  });

  // Auto-speak greeting on first user gesture (satisfies browser autoplay policy)
  useEffect(() => {
    if (greetedOnce || !voiceEnabled) return;
    const handleFirstGesture = (e: PointerEvent) => {
      setGreetedOnce(true);
      const target = e.target as HTMLElement | null;
      if (target?.closest('button[data-mic-button="true"]')) return;
      tts.speak(t('home.greeting'), currentMeta.speechCode);
    };
    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    return () => window.removeEventListener('pointerdown', handleFirstGesture);
  }, [currentMeta.speechCode, greetedOnce, t, tts, voiceEnabled]);

  useEffect(() => {
    if (!firebaseUser || conversationId) return;
    let cancelled = false;
    void getOrCreateActiveConversation(firebaseUser.uid, currentCode).then((id) => {
      if (!cancelled) setConversationId((prev) => prev || id);
    });
    return () => {
      cancelled = true;
    };
  }, [firebaseUser, conversationId, currentCode]);

  useEffect(() => {
    if (!conversationId) return;
    const unsub = subscribeConversationMessages(conversationId, (items) => {
      setMessages(items);
      if (items.length > 0) {
        setShowChat(true);
      }
    });
    return () => unsub();
  }, [conversationId]);

  const handleSendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || !firebaseUser) return;

      const lower = text.toLowerCase();
      if (lower.includes('forget my last conversation')) {
        if (conversationId) {
          await forgetConversation(conversationId);
          const freshId = await createNewConversation(firebaseUser.uid, currentCode);
          setConversationId(freshId);
          setMessages([]);
          setShowChat(false);
        }
        return;
      }

      if (lower.includes('delete my data')) {
        navigate('/settings');
        return;
      }

      let activeId = conversationId;
      if (!activeId) {
        activeId = await createNewConversation(firebaseUser.uid, currentCode);
        setConversationId(activeId);
      }

      setShowChat(true);
      setIsThinking(true);
      try {
        const result = await callAiraChat(
          {
            message: text,
            language: currentCode,
            conversationId: activeId,
            channel: 'web',
          },
          {
            name: profile?.fullName,
            city: profile?.city,
            uid: firebaseUser.uid,
          },
        );

        if (result.conversationId !== activeId) {
          setConversationId(result.conversationId);
        }

        if (result.escalation?.isEmergency) {
          setActiveEmergency({
            escalation: result.escalation,
            message: result.reply,
          });
        }

        tts.speak(result.reply, currentMeta.speechCode);
      } catch {
        // Fallback friendly error bubble if callable is unreachable
        await appendConversationMessage(activeId, {
          role: 'user',
          text,
          language: currentCode,
        });
        await appendConversationMessage(activeId, {
          role: 'assistant',
          text: "I'm having trouble connecting to AIRA right now. Please try again in a moment or call 112 for emergencies.",
          language: currentCode,
        });
      } finally {
        setIsThinking(false);
      }
    },
    [conversationId, currentCode, currentMeta.speechCode, firebaseUser, navigate, profile?.city, profile?.fullName, tts],
  );

  const stt = useSpeechRecognition({
    speechLang: currentMeta.speechCode,
    languageCode: currentCode,
    onBeforeStart: () => {
      setGreetedOnce(true);
      tts.stop();
    },
    onFallbackNeeded: () => {
      setAutoExpandText(true);
    },
    onFinalTranscript: (transcript) => {
      void handleSendMessage(transcript);
    },
  });

  const handleForgetConversation = async () => {
    if (!firebaseUser || !conversationId) return;
    tts.stop();
    await forgetConversation(conversationId);
    const nextId = await createNewConversation(firebaseUser.uid, currentCode);
    setConversationId(nextId);
    setMessages([]);
    setShowChat(false);
  };

  const handleSelectDoctor = (doctor: DoctorSummary) => {
    navigate(`/appointments?doctorId=${doctor.id}`);
  };

  const quickActions = [
    {
      id: 'book',
      label: t('home.quickActions.book'),
      icon: CalendarPlus,
      onClick: () => void handleSendMessage(t('home.quickActions.book')),
    },
    {
      id: 'find-doctor',
      label: t('home.quickActions.findDoctor'),
      icon: Stethoscope,
      onClick: () => void handleSendMessage(t('home.quickActions.findDoctor')),
    },
    {
      id: 'journey',
      label: t('home.quickActions.journey'),
      icon: RouteIcon,
      onClick: () => navigate('/journey'),
    },
    {
      id: 'billing',
      label: t('home.quickActions.billing'),
      icon: CreditCard,
      onClick: () => void handleSendMessage(t('home.quickActions.billing')),
    },
    {
      id: 'medicine',
      label: t('home.quickActions.medicine'),
      icon: Pill,
      onClick: () => void handleSendMessage(t('home.quickActions.medicine')),
    },
    {
      id: 'talk-doctor',
      label: t('home.quickActions.talkDoctor'),
      icon: PhoneCall,
      onClick: () => void handleSendMessage(t('home.quickActions.talkDoctor')),
    },
  ];

  return (
    <DashboardLayout>
      {activeEmergency && (
        <EmergencyBanner
          escalation={activeEmergency.escalation}
          message={activeEmergency.message}
          onDismiss={() => setActiveEmergency(null)}
        />
      )}

      <div className="space-y-6">
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6"
        >
          <AiraMascot
            size="md"
            mood={activeEmergency ? 'alert' : stt.isListening ? 'listening' : 'happy'}
            className="shrink-0"
          />

          <div className="relative flex-1 hm-glass-card rounded-card-lg p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-dark">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>AIRA • Online</span>
              </div>

              <button
                type="button"
                onClick={() => tts.speak(t('home.greeting'), currentMeta.speechCode)}
                aria-label="Hear AIRA greeting"
                className="inline-flex items-center gap-1.5 rounded-full border border-lavender-300 bg-white px-3 py-1 text-xs font-medium text-primary-dark hover:border-primary transition"
              >
                <Volume2 className="h-3.5 w-3.5 text-primary" />
                <span>Speak greeting</span>
              </button>
            </div>

            <p className="font-display text-lg sm:text-xl font-semibold text-primary-dark leading-relaxed">
              {t('home.greeting')}
            </p>
          </div>
        </motion.section>

        <LanguageChipPanel />

        {showChat && messages.length > 0 ? (
          <ChatView
            messages={messages}
            isThinking={isThinking}
            isSpeaking={tts.isSpeaking}
            onReplayVoice={(text, lang) => {
              const speechCode = lang === currentCode ? currentMeta.speechCode : `${lang}-IN`;
              tts.speak(text, speechCode);
            }}
            onStopVoice={tts.stop}
            onQuickReply={(reply) => {
              const lower = reply.toLowerCase();
              if (lower.includes('view appointments')) {
                navigate('/appointments');
              } else if (lower === 'know my journey' || lower === 'view my journey') {
                navigate('/journey');
              } else if (lower === 'get billing details') {
                navigate('/billing');
              } else if (lower === 'back to home') {
                setShowChat(false);
              } else {
                void handleSendMessage(reply);
              }
            }}
            onSelectDoctor={handleSelectDoctor}
            onMessageDoctor={(doc) =>
              setMessageTarget({
                id: doc.id,
                name: doc.name,
                specialty: doc.specialty,
                hospitalId: doc.hospitalId,
                hospitalName: doc.hospitalName,
              })
            }
            onNavigate={(path) => navigate(path)}
            onFeedback={(rating) => {
              setSatisfaction(rating);
              if (conversationId) void setMessageFeedback(conversationId, rating);
            }}
            onForgetConversation={() => void handleForgetConversation()}
            onBackToCards={() => setShowChat(false)}
            satisfaction={satisfaction}
          />
        ) : (
          <section className="hm-glass-card rounded-card-lg p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-semibold text-primary-dark">
                {t('home.youCanSayOrType')}
              </h2>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowChat(true)}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Resume chat ({messages.length})
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.id}
                    type="button"
                    onClick={action.onClick}
                    className="group flex items-center gap-3.5 rounded-2xl border border-lavender-200 bg-white/85 p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary group-hover:bg-primary group-hover:text-white transition">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-medium text-sm sm:text-base text-primary-dark">
                      {action.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-lavender-200/70">
              <span className="text-[11px] font-semibold text-slate-500">Try asking:</span>
              {[
                'Cardiologist near Koramangala',
                'Book with Dr. Ananya',
                'Show my appointments',
                'Hospital mini map',
                'Info on Paracetamol',
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void handleSendMessage(prompt)}
                  className="rounded-full border border-primary/25 bg-lavender-50 px-3 py-1 text-xs font-medium text-primary-dark hover:bg-primary hover:text-white transition"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </section>
        )}

        {stt.voiceError && (
          <div className="max-w-xl mx-auto rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-800">
            {stt.voiceError}
          </div>
        )}

        <section className="pt-2 pb-4">
          <MicWaveformBar
            isListening={stt.isListening}
            isTranscribing={stt.isTranscribing}
            isSpeaking={tts.isSpeaking}
            voiceEnabled={voiceEnabled}
            onToggleVoiceEnabled={() => {
              if (voiceEnabled) tts.stop();
              setVoiceEnabled((v) => !v);
            }}
            autoExpandText={autoExpandText}
            transcript={stt.interimTranscript || (stt.isListening ? 'Listening — speak now...' : undefined)}
            audioLevel={stt.audioLevel}
            onToggleMic={stt.toggle}
            onSendText={(text) => void handleSendMessage(text)}
          />
        </section>
      </div>
      {messageTarget && (
        <MessageDoctorModal doctor={messageTarget} onClose={() => setMessageTarget(null)} />
      )}
    </DashboardLayout>
  );
}
