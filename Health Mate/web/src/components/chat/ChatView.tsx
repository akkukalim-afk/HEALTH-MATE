import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Map as MapIcon,
  MessageSquareText,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AiraMascot } from '@/components/brand/AiraMascot';
import { ChatUiHints } from '@/components/chat/ChatUiHints';
import { InlineBookingSlotPicker } from '@/components/chat/InlineBookingSlotPicker';
import { HospitalMiniMap } from '@/components/maps/HospitalMiniMap';
import type { ChatMessage, DoctorSummary } from '@/types/chat';

interface ChatViewProps {
  messages: ChatMessage[];
  isThinking: boolean;
  isSpeaking: boolean;
  onReplayVoice: (text: string, lang: string) => void;
  onStopVoice: () => void;
  onQuickReply: (reply: string) => void;
  onSelectDoctor?: (doctor: DoctorSummary) => void;
  onMessageDoctor?: (doctor: DoctorSummary) => void;
  onNavigate?: (path: string) => void;
  onFeedback: (rating: 'up' | 'down') => void;
  onForgetConversation: () => void;
  onBackToCards?: () => void;
  satisfaction?: 'up' | 'down' | null;
}

export function ChatView({
  messages,
  isThinking,
  isSpeaking,
  onReplayVoice,
  onStopVoice,
  onQuickReply,
  onSelectDoctor,
  onMessageDoctor,
  onNavigate,
  onFeedback,
  onForgetConversation,
  onBackToCards,
  satisfaction,
}: ChatViewProps) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [slotPickerKey, setSlotPickerKey] = useState<string | null>(null);
  const [docMapKey, setDocMapKey] = useState<string | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isThinking]);

  const lastAssistantIdx = [...messages].reverse().findIndex((m) => m.role === 'assistant');
  const lastAssistantId =
    lastAssistantIdx >= 0 ? messages[messages.length - 1 - lastAssistantIdx]?.id : null;

  return (
    <div className="hm-glass-card rounded-card-lg p-4 sm:p-6 space-y-4">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-lavender-200 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-primary-dark">
              Conversation with AIRA
            </h2>
            <p className="text-[11px] text-slate-500">
              Voice & text synced • Remembered across your hospital journey
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isSpeaking && (
            <button
              type="button"
              onClick={onStopVoice}
              className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
            >
              <VolumeX className="h-3.5 w-3.5" />
              <span>Stop voice</span>
            </button>
          )}
          <button
            type="button"
            onClick={onForgetConversation}
            title="Forget my last conversation"
            className="inline-flex items-center gap-1 rounded-full border border-lavender-300 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:border-rose-300 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Forget chat</span>
          </button>
          {onBackToCards && (
            <button
              type="button"
              onClick={onBackToCards}
              className="inline-flex items-center gap-1 rounded-full border border-lavender-300 bg-white px-3 py-1 text-xs font-medium text-primary-dark hover:border-primary"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Quick Actions</span>
            </button>
          )}
        </div>
      </div>

      {/* Message stream */}
      <div className="space-y-3.5 max-h-[480px] overflow-y-auto pr-1">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!isUser && (
                <div className="shrink-0 hidden sm:block">
                  <AiraMascot size="sm" className="!w-10 !h-10" />
                </div>
              )}

              <div
                className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                  isUser
                    ? 'bg-gradient-to-r from-primary to-primary-light text-white rounded-br-sm'
                    : 'bg-white border border-lavender-200 text-primary-dark rounded-bl-sm'
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.text}</p>

                <div className="mt-2 flex items-center justify-between gap-3">
                  <span className={`text-[10px] ${isUser ? 'text-lavender-100' : 'text-slate-400'}`}>
                    {new Date(msg.ts).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>

                  {!isUser && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onReplayVoice(msg.text, msg.language)}
                        aria-label="Play AIRA voice reply"
                        className="inline-flex items-center gap-1 rounded-full bg-lavender-100 px-2 py-0.5 text-[11px] font-medium text-primary-dark hover:bg-primary hover:text-white transition"
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>Listen</span>
                      </button>

                      {msg.id === lastAssistantId && (
                        <div className="flex items-center gap-1 ml-1">
                          <button
                            type="button"
                            onClick={() => onFeedback('up')}
                            aria-label="Helpful reply"
                            className={`rounded-full p-1 transition ${
                              satisfaction === 'up'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'text-slate-400 hover:text-emerald-600'
                            }`}
                          >
                            <ThumbsUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onFeedback('down')}
                            aria-label="Not helpful reply"
                            className={`rounded-full p-1 transition ${
                              satisfaction === 'down'
                                ? 'bg-rose-100 text-rose-700'
                                : 'text-slate-400 hover:text-rose-600'
                            }`}
                          >
                            <ThumbsDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Doctor suggestions inline cards */}
                {!isUser && msg.doctors && msg.doctors.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {msg.doctors.map((doc) => {
                      const key = `${msg.id}:${doc.id}`;
                      const hasAutoSlotPicker = Boolean(
                        msg.uiHints?.some(
                          (h) =>
                            h.type === 'slot_picker' &&
                            (h.payload as { doctor?: { id?: string } } | undefined)?.doctor?.id ===
                              doc.id,
                        ),
                      );
                      const isSlotOpen = slotPickerKey === key;
                      const isMapOpen = docMapKey === key;
                      return (
                        <div
                          key={doc.id}
                          className="rounded-2xl border border-lavender-200 bg-lavender-50/70 p-3 text-xs text-primary-dark space-y-2"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 font-bold text-sm">
                                <span>{doc.name}</span>
                                {doc.isDemo && (
                                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                    Demo data
                                  </span>
                                )}
                              </div>
                              <div className="text-slate-600">
                                {doc.specialty} • {doc.hospitalName} • {doc.experienceYears} yrs • ★{' '}
                                {doc.rating.toFixed(1)}
                                {doc.consultationFee ? ` • ₹${doc.consultationFee}` : ''}
                              </div>
                              {doc.reason && <div className="text-primary mt-0.5">{doc.reason}</div>}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setSlotPickerKey(isSlotOpen ? null : key)}
                                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                                  isSlotOpen
                                    ? 'bg-primary text-white'
                                    : 'border border-primary/40 bg-white text-primary-dark hover:border-primary'
                                }`}
                              >
                                <Calendar className="h-3.5 w-3.5" />
                                <span>{isSlotOpen ? 'Hide Slots' : 'Quick Book'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDocMapKey(isMapOpen ? null : key)}
                                className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-white px-2.5 py-1.5 text-xs font-semibold text-primary-dark hover:border-primary"
                              >
                                <MapIcon className="h-3.5 w-3.5 text-primary" />
                                <span>{isMapOpen ? 'Hide Map' : 'Map'}</span>
                              </button>
                              {onMessageDoctor && (
                                <button
                                  type="button"
                                  onClick={() => onMessageDoctor(doc)}
                                  className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-white px-3 py-1.5 text-xs font-semibold text-primary-dark hover:border-primary"
                                >
                                  <MessageSquareText className="h-3.5 w-3.5 text-primary" />
                                  <span>Message</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onSelectDoctor?.(doc)}
                                className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white hover:bg-primary-light"
                              >
                                Select
                              </button>
                            </div>
                          </div>

                          {isSlotOpen && !hasAutoSlotPicker && (
                            <InlineBookingSlotPicker
                              doctor={doc}
                              onNavigate={onNavigate}
                              onClose={() => setSlotPickerKey(null)}
                            />
                          )}

                          {isMapOpen && (
                            <HospitalMiniMap
                              hospitalName={doc.hospitalName}
                              address={doc.hospitalAddress}
                              lat={doc.hospitalLat}
                              lng={doc.hospitalLng}
                              heightClass="h-44"
                              onClose={() => setDocMapKey(null)}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Rich interactive UI hints (inline slot picker, mini map, appointments, journey, billing, medicine) */}
                {!isUser && msg.uiHints && msg.uiHints.length > 0 && (
                  <ChatUiHints hints={msg.uiHints} onNavigate={onNavigate} />
                )}

                {/* Quick-reply chips */}
                {!isUser && msg.quickReplies && msg.quickReplies.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {msg.quickReplies.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => onQuickReply(chip)}
                        className="rounded-full border border-primary/30 bg-lavender-50 px-3 py-1 text-xs font-medium text-primary-dark hover:bg-primary hover:text-white transition"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isThinking && (
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 pl-2">
            <span className="flex gap-1">
              <span className="h-2 w-2 rounded-full bg-primary animate-bounce" />
              <span className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:120ms]" />
              <span className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:240ms]" />
            </span>
            <span>AIRA is responding...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
