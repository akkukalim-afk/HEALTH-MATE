import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { ChatMessage, ConversationDoc } from '@/types/chat';

export async function getOrCreateActiveConversation(
  patientId: string,
  language: string,
): Promise<string> {
  const existingQ = query(
    collection(db, 'conversations'),
    where('patientId', '==', patientId),
    limit(10),
  );
  const snap = await getDocs(existingQ);

  if (!snap.empty) {
    const sorted = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ConversationDoc, 'id'>) }))
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    const latest = sorted[0];
    if (latest && latest.outcome !== 'cleared') {
      return latest.id;
    }
  }

  return createNewConversation(patientId, language);
}

export async function createNewConversation(patientId: string, language: string): Promise<string> {
  const now = new Date().toISOString();
  const ref = await addDoc(collection(db, 'conversations'), {
    patientId,
    language,
    channel: 'web',
    startedAt: now,
    updatedAt: now,
    outcome: 'active',
  });
  return ref.id;
}

export async function appendConversationMessage(
  conversationId: string,
  msg: Omit<ChatMessage, 'id' | 'ts'>,
): Promise<string> {
  const now = new Date().toISOString();
  const msgRef = await addDoc(collection(db, 'conversations', conversationId, 'messages'), {
    ...msg,
    ts: now,
  });

  await setDoc(
    doc(db, 'conversations', conversationId),
    {
      updatedAt: now,
      language: msg.language,
    },
    { merge: true },
  );

  return msgRef.id;
}

export function subscribeConversationMessages(
  conversationId: string,
  onMessages: (messages: ChatMessage[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    orderBy('ts', 'asc'),
  );
  return onSnapshot(q, (snap) => {
    const items: ChatMessage[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ChatMessage, 'id'>),
    }));
    onMessages(items);
  });
}

export async function setMessageFeedback(
  conversationId: string,
  feedback: 'up' | 'down',
): Promise<void> {
  await updateDoc(doc(db, 'conversations', conversationId), {
    satisfaction: feedback,
    updatedAt: new Date().toISOString(),
  });
}

export async function forgetConversation(conversationId: string): Promise<void> {
  await deleteDoc(doc(db, 'conversations', conversationId));
}
