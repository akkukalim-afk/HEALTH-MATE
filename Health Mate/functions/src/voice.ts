import { GoogleGenAI } from '@google/genai';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';

const TranscribeSchema = z.object({
  audioBase64: z.string().min(10).max(5_000_000),
  mimeType: z.string().min(3).max(100).default('audio/webm'),
  language: z.string().min(2).max(10).default('en'),
});

export const transcribeAudio = onCall(
  { region: 'asia-south1', cors: true, timeoutSeconds: 30 },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Please sign in to transcribe audio.');
    }

    const parsed = TranscribeSchema.safeParse(request.data);
    if (!parsed.success) {
      throw new HttpsError('invalid-argument', 'Invalid audio payload.');
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.trim().length < 10) {
      return {
        transcript: '',
        error:
          'Cloud audio transcription requires GEMINI_API_KEY. Use Chrome/Edge Web Speech or type your message.',
      };
    }

    try {
      const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          {
            inlineData: {
              mimeType: parsed.data.mimeType,
              data: parsed.data.audioBase64,
            },
          },
          {
            text: `Transcribe the spoken audio accurately in language code "${parsed.data.language}". Return ONLY the plain transcript text without quotes or commentary.`,
          },
        ],
      });
      return { transcript: (response.text || '').trim() };
    } catch {
      return {
        transcript: '',
        error: 'Unable to transcribe audio right now. Please try speaking again or typing.',
      };
    }
  },
);
