import { getFirestore } from 'firebase-admin/firestore';

export function redactPii(text: string): string {
  return text
    .replace(/\+?\d[\d\s-]{7,}\d/g, '[REDACTED_PHONE]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]');
}

export async function enforceRateLimit(
  uid: string,
  action: string,
  maxPerMinute = 30,
): Promise<boolean> {
  const db = getFirestore();
  const bucket = Math.floor(Date.now() / 60_000);
  const ref = db.collection('rateLimits').doc(`${uid}_${action}_${bucket}`);

  const allowed = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const count = snap.exists ? Number(snap.data()?.count || 0) : 0;
    if (count >= maxPerMinute) {
      return false;
    }
    tx.set(
      ref,
      {
        uid,
        action,
        count: count + 1,
        expiresAt: new Date((bucket + 2) * 60_000).toISOString(),
      },
      { merge: true },
    );
    return true;
  });

  return allowed;
}
