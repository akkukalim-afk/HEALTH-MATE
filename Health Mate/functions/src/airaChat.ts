import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions/v2';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { createLlmProvider, DeterministicOrchestratorProvider } from './llm/provider';
import { createHandoffTool, getNearestEmergencyHospital } from './tools/hospitalTools';
import { evaluateRedFlags, getEmergencyReply } from './triage/redFlags';
import { enforceRateLimit, redactPii } from './utils/rateLimit';

const AiraChatInputSchema = z.object({
  message: z.string().trim().min(1).max(1500),
  language: z.string().trim().min(2).max(10).default('en'),
  conversationId: z.string().trim().min(1).optional(),
  channel: z.enum(['web', 'telephony', 'whatsapp']).default('web'),
});

async function bumpDailyAnalytics(params: {
  language: string;
  isEmergency: boolean;
  isHandoff: boolean;
  escalationReason?: string;
}) {
  const db = getFirestore();
  const dateKey = new Date().toISOString().slice(0, 10);
  const hourKey = String(new Date().getUTCHours()).padStart(2, '0');
  const ref = db.collection('analytics').doc('daily').collection('days').doc(dateKey);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() || {} : {};
    const languages = (data.languages as Record<string, number>) || {};
    const peakHours = (data.peakHours as Record<string, number>) || {};
    const escalationReasons = (data.escalationReasons as Record<string, number>) || {};

    languages[params.language] = (languages[params.language] || 0) + 1;
    peakHours[hourKey] = (peakHours[hourKey] || 0) + 1;
    if (params.escalationReason) {
      escalationReasons[params.escalationReason] =
        (escalationReasons[params.escalationReason] || 0) + 1;
    }

    tx.set(
      ref,
      {
        date: dateKey,
        totalConversations: Number(data.totalConversations || 0) + 1,
        emergencyCount: Number(data.emergencyCount || 0) + (params.isEmergency ? 1 : 0),
        escalationCount: Number(data.escalationCount || 0) + (params.isHandoff ? 1 : 0),
        languages,
        peakHours,
        escalationReasons,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
  });
}

export const airaChat = onCall(
  {
    region: 'asia-south1',
    cors: true,
    timeoutSeconds: 30,
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Please sign in to talk with AIRA.');
    }

    const parsed = AiraChatInputSchema.safeParse(request.data);
    if (!parsed.success) {
      throw new HttpsError('invalid-argument', 'Invalid chat request payload.');
    }

    const uid = request.auth.uid;
    const allowed = await enforceRateLimit(uid, 'airaChat', 30);
    if (!allowed) {
      throw new HttpsError('resource-exhausted', 'Too many messages. Please wait a moment.');
    }

    const { message, language, channel } = parsed.data;
    const db = getFirestore();
    const nowMs = Date.now();
    const userTs = new Date(nowMs).toISOString();

    // Load patient profile
    const userRef = db.collection('users').doc(uid);
    const userSnap = await userRef.get();
    const userData = userSnap.exists ? userSnap.data() || {} : {};
    const patientName = String(userData.fullName || 'Patient');
    const city = String(userData.city || 'Bengaluru');
    const contextSummary = String(userData.contextSummary || '');

    // Ensure conversation document exists
    let conversationId = parsed.data.conversationId;
    if (!conversationId) {
      const convRef = await db.collection('conversations').add({
        patientId: uid,
        language,
        channel,
        startedAt: userTs,
        updatedAt: userTs,
        outcome: 'active',
      });
      conversationId = convRef.id;
    }

    const convRef = db.collection('conversations').doc(conversationId);
    const msgsSnap = await convRef.collection('messages').orderBy('ts', 'desc').limit(10).get();
    const recentTurns = msgsSnap.docs
      .reverse()
      .map((d) => ({
        role: String(d.data().role || 'user'),
        text: String(d.data().text || ''),
        intent: d.data().intent ? String(d.data().intent) : undefined,
      }));

    // 1. Rules-first safety triage (skips LLM immediately on red flags)
    const redFlag = evaluateRedFlags(message);
    if (redFlag.isEmergency) {
      const nearestHospital = await getNearestEmergencyHospital(city);
      const handoffId = await createHandoffTool({
        patientId: uid,
        patientName,
        reason: redFlag.reason || 'Red-flag emergency symptoms detected',
        priority: 'urgent',
        summary: `URGENT TRIAGE (${redFlag.category}): Patient reported "${redactPii(message)}"`,
      });

      const assistantTs = new Date(Math.max(Date.now(), nowMs + 1)).toISOString();

      await db.collection('escalations').add({
        patientId: uid,
        conversationId,
        handoffId,
        category: redFlag.category,
        reason: redFlag.reason,
        isSelfHarm: redFlag.isSelfHarm,
        transcriptSnippet: redactPii(message),
        ts: assistantTs,
      });

      const emergencyReply = getEmergencyReply(language, redFlag.isSelfHarm);
      const escalation = {
        isEmergency: true,
        isSelfHarm: redFlag.isSelfHarm,
        reason: redFlag.reason || 'Emergency symptoms detected',
        helpline: redFlag.isSelfHarm ? '14416' : '112',
        nearestHospital,
        handoffId,
      };

      await convRef.collection('messages').add({
        role: 'user',
        text: message,
        language,
        ts: userTs,
      });
      await convRef.collection('messages').add({
        role: 'assistant',
        text: emergencyReply,
        language,
        intent: 'emergency',
        escalation,
        ts: assistantTs,
      });

      await convRef.set({ updatedAt: assistantTs, outcome: 'emergency_escalated' }, { merge: true });
      await bumpDailyAnalytics({
        language,
        isEmergency: true,
        isHandoff: true,
        escalationReason: redFlag.category || 'emergency',
      });

      logger.warn('Emergency triage triggered', { uid, category: redFlag.category, handoffId });

      return {
        conversationId,
        reply: emergencyReply,
        intent: 'emergency',
        entities: { category: redFlag.category },
        quickReplies: [],
        uiHints: [{ type: 'emergency', payload: escalation }],
        escalation,
      };
    }

    // 2. LLM / Deterministic Orchestrator
    const provider = createLlmProvider();
    const orchestratorInput = {
      patientId: uid,
      patientName,
      city,
      language,
      contextSummary,
      recentTurns,
      userMessage: message,
    };
    let result;
    try {
      result = await provider.generateResponse(orchestratorInput);
    } catch (err) {
      logger.error('Primary AIRA provider failed, falling back to deterministic orchestrator', {
        err: (err as Error)?.message,
      });
      result = await new DeterministicOrchestratorProvider().generateResponse(orchestratorInput);
    }

    const assistantTs = new Date(Math.max(Date.now(), nowMs + 1)).toISOString();

    await convRef.collection('messages').add({
      role: 'user',
      text: message,
      language,
      ts: userTs,
    });
    await convRef.collection('messages').add({
      role: 'assistant',
      text: result.reply,
      language,
      intent: result.intent,
      entities: result.entities || {},
      quickReplies: result.quickReplies || [],
      doctors: result.doctors || [],
      uiHints: result.uiHints || [],
      ts: assistantTs,
    });

    await convRef.set({ updatedAt: assistantTs, language }, { merge: true });
    await userRef.set(
      { contextSummary: (result.updatedSummary || '').slice(-600), updatedAt: assistantTs },
      { merge: true },
    );

    await bumpDailyAnalytics({
      language,
      isEmergency: false,
      isHandoff: Boolean(result.handoffId),
      escalationReason: result.handoffId ? result.intent : undefined,
    });

    logger.info('airaChat turn completed', {
      uid,
      provider: provider.name,
      intent: result.intent,
      doctorsCount: result.doctors?.length || 0,
    });

    return {
      conversationId,
      reply: result.reply,
      intent: result.intent,
      entities: result.entities,
      quickReplies: result.quickReplies,
      doctors: result.doctors || [],
      uiHints: result.uiHints,
      handoffId: result.handoffId,
    };
  },
);
