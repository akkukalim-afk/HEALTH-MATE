import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RULES_PATH = path.resolve(__dirname, '../../firebase/firestore.rules');

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-health-mate-rules-test',
    firestore: {
      rules: readFileSync(RULES_PATH, 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('Firestore Security Rules', () => {
  it('enforces patient isolation and prevents role self-escalation', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'users', 'alice'), {
        uid: 'alice',
        fullName: 'Alice',
        role: 'patient',
      });
      await setDoc(doc(db, 'users', 'bob'), {
        uid: 'bob',
        fullName: 'Bob',
        role: 'patient',
      });
    });

    const unauthDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(unauthDb, 'users', 'alice')));

    const aliceDb = testEnv.authenticatedContext('alice', { role: 'patient' }).firestore();
    await assertSucceeds(getDoc(doc(aliceDb, 'users', 'alice')));
    await assertFails(getDoc(doc(aliceDb, 'users', 'bob')));

    // Alice cannot escalate her own role to admin
    await assertFails(updateDoc(doc(aliceDb, 'users', 'alice'), { role: 'admin' }));
    // Alice can update her own non-role fields
    await assertSucceeds(updateDoc(doc(aliceDb, 'users', 'alice'), { city: 'Bengaluru' }));
  });

  it('blocks client writes to hospitals, doctors, open slots, other patients appointments/billing, and analytics', async () => {
    const aliceDb = testEnv.authenticatedContext('alice', { role: 'patient' }).firestore();

    await assertFails(setDoc(doc(aliceDb, 'hospitals', 'h1'), { name: 'Fake' }));
    await assertFails(setDoc(doc(aliceDb, 'doctors', 'd1'), { name: 'Fake' }));
    await assertFails(setDoc(doc(aliceDb, 'doctors/d1/slots', 's1'), { status: 'open' }));
    await assertFails(setDoc(doc(aliceDb, 'appointments', 'a1'), { patientId: 'bob' }));
    await assertFails(setDoc(doc(aliceDb, 'billing', 'b1'), { patientId: 'bob', status: 'paid' }));
    await assertFails(getDoc(doc(aliceDb, 'analytics/daily/days', '2026-12-11')));
  });

  it('allows staff and admin access only to authorized collections', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'handoffs', 'h1'), { patientId: 'alice', status: 'open' });
      await setDoc(doc(db, 'analytics/daily/days', '2026-12-11'), { totalConversations: 4 });
      await setDoc(doc(db, 'auditLogs', 'log1'), { actorUid: 'staff1', action: 'handoff_reply' });
    });

    const staffDb = testEnv.authenticatedContext('staff1', { role: 'staff' }).firestore();
    await assertSucceeds(getDoc(doc(staffDb, 'handoffs', 'h1')));
    await assertFails(getDoc(doc(staffDb, 'auditLogs', 'log1')));

    const adminDb = testEnv.authenticatedContext('admin1', { role: 'admin' }).firestore();
    await assertSucceeds(getDoc(doc(adminDb, 'analytics/daily/days', '2026-12-11')));
    await assertSucceeds(getDoc(doc(adminDb, 'auditLogs', 'log1')));
  });
});
