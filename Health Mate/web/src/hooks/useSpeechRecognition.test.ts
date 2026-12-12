import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSpeechRecognition } from './useSpeechRecognition';

describe('useSpeechRecognition hook', () => {
  afterEach(() => {
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  });

  it('captures speech recognition interim/final transcript and submits on end without mic contention', () => {
    let instance: {
      lang: string;
      start: () => void;
      stop: () => void;
      onresult?: (e: unknown) => void;
      onend?: () => void;
    } | null = null;

    class MockSpeechRecognition {
      lang = 'en-IN';
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      onresult?: (e: unknown) => void;
      onerror?: (e: unknown) => void;
      onend?: () => void;

      constructor() {
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        instance = this;
      }
      start = vi.fn();
      stop = vi.fn(() => {
        this.onend?.();
      });
      abort = vi.fn();
    }

    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = MockSpeechRecognition;
    const onFinal = vi.fn();
    const onBeforeStart = vi.fn();

    const { result } = renderHook(() =>
      useSpeechRecognition({
        speechLang: 'en-IN',
        onFinalTranscript: onFinal,
        onBeforeStart,
      }),
    );

    act(() => {
      result.current.start();
    });

    expect(onBeforeStart).toHaveBeenCalledTimes(1);
    expect(result.current.isListening).toBe(true);

    act(() => {
      instance?.onresult?.({
        resultIndex: 0,
        results: {
          length: 1,
          0: {
            isFinal: false,
            length: 1,
            0: { transcript: 'I have fever and headache', confidence: 0.95 },
          },
        },
      });
    });

    expect(result.current.interimTranscript).toBe('I have fever and headache');

    act(() => {
      result.current.stop();
    });

    expect(onFinal).toHaveBeenCalledWith('I have fever and headache');
    expect(result.current.isListening).toBe(false);
  });

  it('triggers fallback callback on network/service-not-allowed errors', () => {
    let instance: { onerror?: (e: { error: string }) => void } | null = null;

    class MockSpeechRecognition {
      lang = 'en-IN';
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      onerror?: (e: { error: string }) => void;
      constructor() {
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        instance = this;
      }
      start = vi.fn();
      stop = vi.fn();
      abort = vi.fn();
    }

    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = MockSpeechRecognition;
    const onFallback = vi.fn();

    const { result } = renderHook(() =>
      useSpeechRecognition({
        speechLang: 'en-IN',
        onFinalTranscript: vi.fn(),
        onFallbackNeeded: onFallback,
      }),
    );

    act(() => {
      result.current.start();
    });

    act(() => {
      instance?.onerror?.({ error: 'network' });
    });

    expect(onFallback).toHaveBeenCalledTimes(1);
    expect(result.current.voiceError).toContain('speech service is blocked');
  });
});
