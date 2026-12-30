// Firestore rules guard: app jo event bhejta hai (norm()) wo rules se pass hona chahiye.
// Rules badlo ya event mein naya field jodo to ye test pehle pakad leta hai
// (jaise "Missing or insufficient permissions" / 1000 expression limit).
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, getDoc } from 'firebase/firestore';

globalThis.window = globalThis.window || {};
globalThis.document = globalThis.document || { documentElement: { classList: { add() {} } }, querySelector() { return null; } };
globalThis.localStorage = globalThis.localStorage || { getItem() { return null; }, setItem() {}, removeItem() {} };
const { norm } = await import('../js/model.js');

const ADMIN = 'bilalalichaki@gmail.com', USER = 'user@example.com', TEAM = 'crew@example.com';
let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'myevent-rules-test', firestore: { rules: fs.readFileSync('../firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'users', USER), { email: USER, name: 'U', status: 'approved', plan: 'paid', paidUntil: Date.now() + 864e5 });
    await setDoc(doc(db, 'users', TEAM), { email: TEAM, name: 'T', status: 'approved', plan: 'paid', paidUntil: Date.now() + 864e5 });
  });
});
after(async () => { await env.cleanup(); });

// Sab fields bhara hua event (worst case: sab se zyada expressions)
const full = (owner, extra = {}) => norm({
  id: 'e' + Math.random().toString(36).slice(2, 8), title: 'Test Event', type: 'Barat', date: '2026-12-31', start: '10:00', end: '14:00',
  venue: 'Hall Karachi', venueMap: 'https://maps.app.goo.gl/x', groom: 'A', bride: 'B', client: 'C', clientPhone: '0300', kind: 'received',
  ownerEmail: owner, ownerName: 'Owner', fromName: 'Studio', fromContact: '0301', status: 'accepted', notes: 'n', checks: { a: true },
  total: 1000, advance: 100, crossFee: 500, payments: [{ amt: 1 }], programs: [{ name: 'Barat' }], services: { photo: true }, gender: { male: true },
  hires: [{ name: 'H', phone: '1', fee: 5, advance: 1 }], phase: 'confirmed', studio: 'S', lastBy: owner, lastByName: 'O', createdBy: owner, createdByName: 'O',
  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), teamEmails: [owner, TEAM, 'x@x.com'], members: [owner, TEAM, 'x@x.com'], ...extra
});

for (const who of [ADMIN, USER]) {
  test('create full event: ' + who, async () => {
    const db = env.authenticatedContext('u_' + who, { email: who }).firestore();
    const ev = full(who);
    await assertSucceeds(setDoc(doc(db, 'events', ev.id), ev));
  });
  test('patch (updateDoc) own event: ' + who, async () => {
    const db = env.authenticatedContext('u_' + who, { email: who }).firestore();
    const ev = full(who);
    await assertSucceeds(setDoc(doc(db, 'events', ev.id), ev));
    await assertSucceeds(updateDoc(doc(db, 'events', ev.id), { notes: 'x', updatedAt: new Date().toISOString() }));
    await assertSucceeds(setDoc(doc(db, 'events', ev.id), { ...ev, title: 'Edited' }));
  });
}

test('doosre ke naam par create band', async () => {
  const db = env.authenticatedContext('u1', { email: USER }).firestore();
  await assertFails(setDoc(doc(db, 'events', 'zz1'), full('someone@else.com', { members: [USER] })));
});
test('extra/unknown key band', async () => {
  const db = env.authenticatedContext('u1', { email: USER }).firestore();
  const ev = { ...full(USER), hack: 1 };
  await assertFails(setDoc(doc(db, 'events', 'zz2'), ev));
});
test('non-member event read nahi kar sakta', async () => {
  const a = env.authenticatedContext('u1', { email: USER }).firestore();
  const ev = full(USER, { members: [USER], teamEmails: [] });
  await assertSucceeds(setDoc(doc(a, 'events', ev.id), ev));
  const b = env.authenticatedContext('u2', { email: 'stranger@x.com' }).firestore();
  await assertFails(getDoc(doc(b, 'events', ev.id)));
});

test('owner patch lastBy/lastByName ke sath chalta hai', async () => {
  const db = env.authenticatedContext('u1', { email: USER }).firestore();
  const ev = full(USER);
  await assertSucceeds(setDoc(doc(db, 'events', ev.id), ev));
  await assertSucceeds(updateDoc(doc(db, 'events', ev.id), { paid: true, updatedAt: new Date().toISOString(), lastBy: USER, lastByName: 'U' }));
});
test('team member patch lastBy ke sath chalta hai', async () => {
  const a = env.authenticatedContext('u1', { email: USER }).firestore();
  const ev = full(USER);
  await assertSucceeds(setDoc(doc(a, 'events', ev.id), ev));
  const t = env.authenticatedContext('u3', { email: TEAM }).firestore();
  await assertSucceeds(updateDoc(doc(t, 'events', ev.id), { phase: 'hold', updatedAt: new Date().toISOString(), lastBy: TEAM, lastByName: 'T' }));
});
