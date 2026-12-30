// Firestore rules guard: app jo event bhejta hai (norm()) wo rules se pass hona chahiye.
// Rules badlo ya event mein naya field jodo to ye test pehle pakad leta hai
// (jaise "Missing or insufficient permissions" / 1000 expression limit).
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, getDoc, deleteDoc } from 'firebase/firestore';

const step = (label, p) => Promise.resolve(p).catch(e => { e.message = '[' + label + '] ' + e.message; throw e; });
globalThis.window = globalThis.window || {};
globalThis.document = globalThis.document || { documentElement: { classList: { add() {} } }, querySelector() { return null; } };
globalThis.localStorage = globalThis.localStorage || { getItem() { return null; }, setItem() {}, removeItem() {} };
const { norm } = await import('../js/model.js');

const ADMIN = 'bilalalichaki@gmail.com', USER = 'user@example.com', TEAM = 'crew@example.com';
const OUTSIDER = 'stranger@x.com';
let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'myevent-rules-test', firestore: { rules: fs.readFileSync('../firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'users', USER), { email: USER, name: 'U', status: 'approved', plan: 'paid', paidUntil: Date.now() + 864e5 });
    await setDoc(doc(db, 'users', TEAM), { email: TEAM, name: 'T', status: 'approved', plan: 'paid', paidUntil: Date.now() + 864e5 });
    await setDoc(doc(db, 'users', OUTSIDER), { email: OUTSIDER, name: 'O', status: 'approved', plan: 'paid', paidUntil: Date.now() + 864e5 });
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
  const ev = { ...full(USER), ownerEmail: 'someone@else.com' };
  await assertFails(setDoc(doc(db, 'events', ev.id), ev));
});
test('extra/unknown key band', async () => {
  const db = env.authenticatedContext('u1', { email: USER }).firestore();
  const ev = { ...full(USER), hack: 1 };
  await assertFails(setDoc(doc(db, 'events', ev.id), ev));
});
test('approved non-member cannot read or edit event', async () => {
  const a = env.authenticatedContext('u1', { email: USER }).firestore();
  const ev = full(USER, { members: [USER], teamEmails: [] });
  await assertSucceeds(setDoc(doc(a, 'events', ev.id), ev));
  const b = env.authenticatedContext('u2', { email: OUTSIDER }).firestore();
  const ref = doc(b, 'events', ev.id);
  await assertFails(getDoc(ref));
  await assertFails(updateDoc(ref, { title: 'Outsider edit' }));
  // control: wahi edit owner ke liye chalti hai
  await assertSucceeds(updateDoc(doc(a, 'events', ev.id), { title: 'Owner edit' }));
});

test('owner patch lastBy/lastByName ke sath chalta hai', async () => {
  const db = env.authenticatedContext('u1', { email: USER }).firestore();
  const ev = full(USER);
  await assertSucceeds(setDoc(doc(db, 'events', ev.id), ev));
  await assertSucceeds(updateDoc(doc(db, 'events', ev.id), { paid: true, updatedAt: new Date().toISOString(), lastBy: USER, lastByName: 'U' }));
});
test('owner can edit, change sharing, and delete event', async () => {
  const db = env.authenticatedContext('u1', { email: USER }).firestore();
  const ev = full(USER);
  const ref = doc(db, 'events', ev.id);
  await assertSucceeds(setDoc(ref, ev));
  await assertSucceeds(updateDoc(ref, { title: 'Owner edit' }));
  await assertSucceeds(updateDoc(ref, { teamEmails: [USER], members: [USER] }));
  await assertSucceeds(deleteDoc(ref));
});
test('team member can edit but cannot change sharing or delete event', async () => {
  const a = env.authenticatedContext('u1', { email: USER }).firestore();
  const ev = full(USER);
  await assertSucceeds(setDoc(doc(a, 'events', ev.id), ev));
  const t = env.authenticatedContext('u3', { email: TEAM }).firestore();
  const ref = doc(t, 'events', ev.id);
  await step('team edit', assertSucceeds(updateDoc(ref, { title: 'Team edit', phase: 'hold', updatedAt: new Date().toISOString(), lastBy: TEAM, lastByName: 'T' })));
  for (const patch of [
    { teamEmails: [USER, TEAM, OUTSIDER] },
    { members: [USER, TEAM, OUTSIDER] },
    { watchers: [OUTSIDER] },
    { inviteeEmail: OUTSIDER },
    { deletedAt: new Date().toISOString() },
    { deletedBy: TEAM }
  ]) {
    await step('team denied ' + Object.keys(patch)[0], assertFails(updateDoc(ref, patch)));
    // control: wahi patch owner ke liye valid hai, yani teammate ka fail hona sharing rule ki wajah se hai
    const own = full(USER);
    await step('control create ' + Object.keys(patch)[0], assertSucceeds(setDoc(doc(a, 'events', own.id), own)));
    await step('control owner ' + Object.keys(patch)[0], assertSucceeds(updateDoc(doc(a, 'events', own.id), patch)));
  }
  await assertFails(deleteDoc(ref));
});
