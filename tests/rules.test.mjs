// Firestore rules guard: app jo event bhejta hai (norm()) wo rules se pass hona chahiye.
// Rules badlo ya event mein naya field jodo to ye test pehle pakad leta hai
// (jaise "Missing or insufficient permissions" / 1000 expression limit).
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, getDoc, getDocs, deleteDoc, query, where, collection } from 'firebase/firestore';

const step = (label, p) => Promise.resolve(p).catch(e => { e.message = '[' + label + '] ' + e.message; throw e; });
globalThis.window = globalThis.window || {};
globalThis.document = globalThis.document || { documentElement: { classList: { add() {} } }, querySelector() { return null; } };
globalThis.localStorage = globalThis.localStorage || { getItem() { return null; }, setItem() {}, removeItem() {} };
const { norm } = await import('../js/model.js');

const ADMIN = 'bilalalichaki@gmail.com', USER = 'user@example.com', TEAM = 'crew@example.com';
const OUTSIDER = 'stranger@x.com';
const OWNER2 = 'owner2@example.com';
const ADM = 'adm1@member.myevent.app', MON = 'mon1@member.myevent.app', MON2 = 'mon2@member.myevent.app', ADM2 = 'adm2@member.myevent.app';
let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'myevent-rules-test', firestore: { rules: fs.readFileSync('../firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'users', USER), { email: USER, name: 'U', status: 'approved', plan: 'paid', paidUntil: Date.now() + 864e5 });
    await setDoc(doc(db, 'users', TEAM), { email: TEAM, name: 'T', status: 'approved', plan: 'paid', paidUntil: Date.now() + 864e5 });
    await setDoc(doc(db, 'users', OUTSIDER), { email: OUTSIDER, name: 'O', status: 'approved', plan: 'paid', paidUntil: Date.now() + 864e5 });
    // Studio 1 (USER) ke member accounts + Studio 2 (OWNER2) ka apna member
    await setDoc(doc(db, 'users', OWNER2), { email: OWNER2, name: 'O2', status: 'approved', plan: 'paid', paidUntil: Date.now() + 864e5 });
    for (const [em, own] of [[ADM, USER], [MON, USER], [MON2, OWNER2], [ADM2, OWNER2]]) {
      await setDoc(doc(db, 'users', em), { email: em, name: em.split('@')[0], role: 'member', status: 'approved', team: [{ email: own, name: 'Owner' }] });
    }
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


// ============================================================
// Admin / Monitor roles
// ============================================================
const as = (em) => env.authenticatedContext('c_' + em, { email: em }).firestore();
const seed = fn => env.withSecurityRulesDisabled(async c => fn(c.firestore()));
const setRole = (member, role, owner = USER) => seed(db => role
  ? setDoc(doc(db, 'roles', member), { owner, role, updatedAt: new Date().toISOString(), by: owner })
  : deleteDoc(doc(db, 'roles', member)));
const seedEvent = (ev) => seed(db => setDoc(doc(db, 'events', ev.id), ev));
const nowIso = () => new Date().toISOString();
const view = (owner, extra = {}) => ({
  id: 'v' + Math.random().toString(36).slice(2, 8), owner, admins: [ADM], viewers: [MON], title: 'Barat', type: 'Barat', kind: 'personal',
  date: '2026-12-31', start: '10:00', end: '14:00', venue: 'Hall', venueMap: 'https://maps.app.goo.gl/x', phase: 'confirmed',
  programs: ['Barat', 'Walima'], updatedAt: nowIso(), ...extra
});
const lab = (label, p) => step(label, p);

test('role: owner apne member ko role de sakta hai, doosre studio ka member nahi', async () => {
  await setRole(ADM, null); await setRole(MON2, null);
  const ok = { owner: USER, role: 'admin', updatedAt: nowIso(), by: USER };
  await lab('foreign member denied', assertFails(setDoc(doc(as(USER), 'roles', MON2), { ...ok, role: 'monitor' })));
  await lab('control: foreign owner can role own member', assertSucceeds(setDoc(doc(as(OWNER2), 'roles', MON2), { ...ok, owner: OWNER2, role: 'monitor', by: OWNER2 })));
  await lab('own member ok', assertSucceeds(setDoc(doc(as(USER), 'roles', ADM), ok)));
  await setRole(MON2, null);
});
test('role: admin/monitor/outsider apna ya kisi ka role nahi likh sakte (self-promotion)', async () => {
  await setRole(ADM, 'admin'); await setRole(MON, 'monitor');
  const mk = (role, by) => ({ owner: USER, role, updatedAt: nowIso(), by });
  await lab('admin->promote monitor denied', assertFails(setDoc(doc(as(ADM), 'roles', MON), mk('admin', ADM))));
  await lab('admin forges himself owner', assertFails(setDoc(doc(as(ADM), 'roles', ADM), { owner: ADM, role: 'admin', updatedAt: nowIso(), by: ADM })));
  await lab('monitor self-promote denied', assertFails(updateDoc(doc(as(MON), 'roles', MON), { role: 'admin' })));
  await lab('outsider denied', assertFails(setDoc(doc(as(OUTSIDER), 'roles', MON), mk('admin', OUTSIDER))));
  await lab('control: owner can promote', assertSucceeds(setDoc(doc(as(USER), 'roles', MON), mk('admin', USER))));
  await lab('unknown role value denied', assertFails(setDoc(doc(as(USER), 'roles', MON), mk('superadmin', USER))));
  await setRole(MON, 'monitor');
});
test('role: member apna role padh sakta hai, outsider nahi; owner revoke kar sakta hai', async () => {
  await setRole(MON, 'monitor');
  await lab('member reads own', assertSucceeds(getDoc(doc(as(MON), 'roles', MON))));
  await lab('owner reads', assertSucceeds(getDoc(doc(as(USER), 'roles', MON))));
  await lab('outsider read denied', assertFails(getDoc(doc(as(OUTSIDER), 'roles', MON))));
  await lab('monitor cannot delete own role', assertFails(deleteDoc(doc(as(MON), 'roles', MON))));
  await lab('owner revokes', assertSucceeds(deleteDoc(doc(as(USER), 'roles', MON))));
});

test('monitor: event read/create/update band; wohi operation bina role ke chalta hai (right-reason control)', async () => {
  await setRole(MON, null);
  const ev = full(USER, { members: [USER, MON], teamEmails: [USER, MON] });
  await seedEvent(ev);
  const own = full(MON);
  // role se pehle: member ki normal teammate access (control)
  await lab('control read', assertSucceeds(getDoc(doc(as(MON), 'events', ev.id))));
  await lab('control update', assertSucceeds(updateDoc(doc(as(MON), 'events', ev.id), { title: 'T1', updatedAt: nowIso(), lastBy: MON, lastByName: 'M' })));
  await lab('control create', assertSucceeds(setDoc(doc(as(MON), 'events', own.id), own)));
  // role lagne ke baad: wohi teeno denied
  await setRole(MON, 'monitor');
  const own2 = full(MON);
  await lab('monitor read denied', assertFails(getDoc(doc(as(MON), 'events', ev.id))));
  await lab('monitor query denied', assertFails(getDocs(query(collection(as(MON), 'events'), where('members', 'array-contains', MON)))));
  await lab('monitor update denied', assertFails(updateDoc(doc(as(MON), 'events', ev.id), { title: 'T2', updatedAt: nowIso(), lastBy: MON, lastByName: 'M' })));
  await lab('monitor create denied', assertFails(setDoc(doc(as(MON), 'events', own2.id), own2)));
  await lab('monitor delete denied', assertFails(deleteDoc(doc(as(MON), 'events', own.id))));
  await setRole(MON, null);
});
test('admin role: normal aur multi-field edit chalta hai (limit nahi lagti), sharing/delete band', async () => {
  await setRole(ADM, 'admin');
  const ev = full(USER, { members: [USER, ADM], teamEmails: [USER, ADM] });
  await seedEvent(ev);
  const ref = doc(as(ADM), 'events', ev.id);
  await lab('multi-field edit', assertSucceeds(updateDoc(ref, { title: 'A', notes: 'n2', total: 2000, advance: 200, payments: [{ amt: 5 }], hires: [{ name: 'H', phone: '2', fee: 9, advance: 1 }], phase: 'hold', updatedAt: nowIso(), lastBy: ADM, lastByName: 'A' })));
  await lab('admin cannot share', assertFails(updateDoc(ref, { teamEmails: [USER, ADM, OUTSIDER] })));
  await lab('control: owner can share', assertSucceeds(updateDoc(doc(as(USER), 'events', ev.id), { teamEmails: [USER, ADM, OUTSIDER] })));
  await lab('admin cannot delete', assertFails(deleteDoc(ref)));
  await lab('admin read ok', assertSucceeds(getDoc(ref)));
  await setRole(ADM, null);
});
test('downgrade/revocation: admin->monitor aur team se hatane ke baad wohi operation band', async () => {
  const ev = full(USER, { members: [USER, ADM], teamEmails: [USER, ADM] });
  await seedEvent(ev);
  const upd = () => updateDoc(doc(as(ADM), 'events', ev.id), { notes: 'x' + Math.random(), updatedAt: nowIso(), lastBy: ADM, lastByName: 'A' });
  await setRole(ADM, 'admin');
  await lab('admin edit ok', assertSucceeds(upd()));
  await setRole(ADM, 'monitor');
  await lab('downgraded edit denied', assertFails(upd()));
  await lab('downgraded read denied', assertFails(getDoc(doc(as(ADM), 'events', ev.id))));
  await setRole(ADM, 'admin');
  await lab('control: re-admin edit ok again', assertSucceeds(upd()));
  await lab('owner removes from team', assertSucceeds(updateDoc(doc(as(USER), 'events', ev.id), { teamEmails: [USER], members: [USER] })));
  await lab('revoked member edit denied', assertFails(upd()));
  await lab('revoked member read denied', assertFails(getDoc(doc(as(ADM), 'events', ev.id))));
  await setRole(ADM, null);
});

test('monitor: studio contacts aur backup read band, control ke saath', async () => {
  await seed(async db => {
    await setDoc(doc(db, 'studios', 'sx1'), { id: 'sx1', owner: USER, teamEmails: [USER, ADM, MON], name: 'Party', role: 'from', phone: '0300', createdAt: nowIso() });
    await setDoc(doc(db, 'backups', USER), { owner: USER, teamEmails: [USER, ADM, MON], studio: 'S', events: [] });
  });
  await setRole(ADM, 'admin'); await setRole(MON, 'monitor');
  await lab('admin reads studio', assertSucceeds(getDoc(doc(as(ADM), 'studios', 'sx1'))));
  await lab('monitor studio denied', assertFails(getDoc(doc(as(MON), 'studios', 'sx1'))));
  await lab('admin reads backup', assertSucceeds(getDoc(doc(as(ADM), 'backups', USER))));
  await lab('monitor backup denied', assertFails(getDoc(doc(as(MON), 'backups', USER))));
  await lab('monitor studio write denied', assertFails(setDoc(doc(as(MON), 'studios', 'sx2'), { id: 'sx2', owner: MON, name: 'X', role: 'from', phone: '1', createdAt: nowIso() })));
  await lab('control: admin studio write ok', assertSucceeds(setDoc(doc(as(ADM), 'studios', 'sx3'), { id: 'sx3', owner: ADM, name: 'X', role: 'from', phone: '1', createdAt: nowIso() })));
  await setRole(ADM, null); await setRole(MON, null);
});

test('evView: monitor sirf apna feed padhta hai, likh nahi sakta; allowlist se bahar field band', async () => {
  await setRole(ADM, 'admin'); await setRole(MON, 'monitor');
  const v = view(USER);
  await lab('owner creates', assertSucceeds(setDoc(doc(as(USER), 'evView', v.id), v)));
  await lab('monitor reads', assertSucceeds(getDoc(doc(as(MON), 'evView', v.id))));
  await lab('monitor feed query', assertSucceeds(getDocs(query(collection(as(MON), 'evView'), where('viewers', 'array-contains', MON)))));
  await lab('other studio monitor denied', assertFails(getDoc(doc(as(MON2), 'evView', v.id))));
  await lab('outsider denied', assertFails(getDoc(doc(as(OUTSIDER), 'evView', v.id))));
  await lab('monitor cannot update', assertFails(updateDoc(doc(as(MON), 'evView', v.id), { title: 'Hack' })));
  await lab('monitor cannot create', assertFails(setDoc(doc(as(MON), 'evView', 'zz'), view(MON, { id: 'zz', viewers: [MON] }))));
  await lab('monitor cannot delete', assertFails(deleteDoc(doc(as(MON), 'evView', v.id))));
  for (const bad of [{ clientPhone: '0300' }, { total: 100 }, { notes: 'secret' }, { payments: [1] }, { hires: [{ phone: '1' }] }, { fromContact: '0301' }]) {
    const b = view(USER, bad);
    await lab('forbidden field denied ' + Object.keys(bad)[0], assertFails(setDoc(doc(as(USER), 'evView', b.id), b)));
  }
  const rich = view(USER, { client: 'Ali', groom: 'Ali', bride: 'Sana', brideSide: true, groomSide: false, ownerName: 'Studio', createdByName: 'Zed', studioName: 'Nila Studio', crew: ['Bilal', 'Zed'], svc: ['Photo', 'Video'], status: 'accepted', holdUntil: '' });
  await lab('crossing/client-name fields allowed (no phone, no money)', assertSucceeds(setDoc(doc(as(USER), 'evView', rich.id), rich)));
  await lab('crew must be a list', assertFails(setDoc(doc(as(USER), 'evView', 'zc1'), view(USER, { id: 'zc1', crew: 'Bilal' }))));
  await lab('bad status denied', assertFails(setDoc(doc(as(USER), 'evView', 'zc2'), view(USER, { id: 'zc2', status: 'hacked' }))));
  const g = view(USER);
  await lab('control: same doc without extras ok', assertSucceeds(setDoc(doc(as(USER), 'evView', g.id), g)));
  await setRole(ADM, null); await setRole(MON, null);
});
test('evView: admin schedule fields badal sakta hai, viewers/admins nahi; doosre studio ka admin kuch nahi', async () => {
  await setRole(ADM, 'admin');
  const v = view(USER);
  await seed(db => setDoc(doc(db, 'evView', v.id), v));
  const ref = doc(as(ADM), 'evView', v.id);
  await lab('admin updates schedule', assertSucceeds(updateDoc(ref, { title: 'New', venue: 'V2', updatedAt: nowIso() })));
  await lab('admin cannot add viewer', assertFails(updateDoc(ref, { viewers: [MON, OUTSIDER] })));
  await lab('admin cannot change admins', assertFails(updateDoc(ref, { admins: [ADM, OUTSIDER] })));
  await lab('admin cannot change owner', assertFails(updateDoc(ref, { owner: ADM })));
  await lab('admin cannot delete', assertFails(deleteDoc(ref)));
  await lab('control: owner can add viewer', assertSucceeds(updateDoc(doc(as(USER), 'evView', v.id), { viewers: [MON, OUTSIDER] })));
  await lab('other studio admin cannot write', assertFails(updateDoc(doc(as(ADM2), 'evView', v.id), { title: 'x', updatedAt: nowIso() })));
  await lab('owner revokes (deletes) feed', assertSucceeds(deleteDoc(doc(as(USER), 'evView', v.id))));
  await lab('monitor read after revoke denied', assertFails(getDoc(doc(as(MON), 'evView', v.id))));
  await setRole(ADM, null);
});

test('notifs: monitor ko sirf type=monitor padhne ko milta hai, bhej nahi sakta', async () => {
  const mk = (id, type, text) => ({ id, to: MON, from: USER, fromName: 'O', type, eventId: '', title: 'T', date: '', text, createdAt: nowIso(), read: false });
  await seed(async db => {
    await setDoc(doc(db, 'notifs', 'n_pay'), mk('n_pay', 'payment', 'Rs 50000 payment'));
    await setDoc(doc(db, 'notifs', 'n_mon'), mk('n_mon', 'monitor', 'Event assign hua: Barat, 31 Dec'));
  });
  await setRole(MON, null);
  await lab('control: member reads payment notif', assertSucceeds(getDoc(doc(as(MON), 'notifs', 'n_pay'))));
  await setRole(MON, 'monitor');
  await lab('monitor payment notif denied', assertFails(getDoc(doc(as(MON), 'notifs', 'n_pay'))));
  await lab('monitor notif ok', assertSucceeds(getDoc(doc(as(MON), 'notifs', 'n_mon'))));
  await lab('monitor query type=monitor', assertSucceeds(getDocs(query(collection(as(MON), 'notifs'), where('to', '==', MON), where('type', '==', 'monitor')))));
  await lab('monitor unfiltered query denied', assertFails(getDocs(query(collection(as(MON), 'notifs'), where('to', '==', MON)))));
  const out = { id: 'n_out', to: USER, from: MON, fromName: 'M', type: 'update', eventId: '', title: 'T', date: '', text: 'hi', createdAt: nowIso(), read: false };
  await lab('monitor cannot send notif', assertFails(setDoc(doc(as(MON), 'notifs', out.id), out)));
  await lab('control: admin can send notif', assertSucceeds(setDoc(doc(as(ADM), 'notifs', 'n_out2'), { ...out, id: 'n_out2', from: ADM })));
  await setRole(MON, null);
});

test('client projection (js/roles.js buildView) rules se pass hota hai; admin ka poora patch bhi', async () => {
  const { buildView, splitPatch } = await import('../js/roles.js');
  await setRole(ADM, 'admin'); await setRole(MON, 'monitor');
  const ev = norm({ id: 'pv1', title: 'Ali weds Sana 0300-1234567', type: 'Shadi', kind: 'personal', date: '2027-01-05', start: '18:00', end: '22:00',
    venue: 'Hall Karachi', venueMap: 'https://maps.app.goo.gl/x', ownerEmail: USER, phase: 'confirmed', updatedAt: nowIso(),
    programs: [{ name: 'Barat', time: '19:00', notes: 'x' }, { name: 'Walima', start: '20:00', end: '21:00' }] });
  const v = buildView(ev, { admins: [ADM], viewers: [MON] });
  await step('owner creates client view', assertSucceeds(setDoc(doc(as(USER), 'evView', v.id), v)));
  await step('monitor reads it', assertSucceeds(getDoc(doc(as(MON), 'evView', v.id))));
  const want = buildView({ ...ev, title: 'Changed', venue: 'V2', phase: 'hold', updatedAt: nowIso() }, { admins: v.admins, viewers: v.viewers });
  const patch = {}; ['title', 'type', 'kind', 'date', 'start', 'end', 'venue', 'venueMap', 'phase', 'programs', 'updatedAt'].forEach(k => { patch[k] = want[k]; });
  await step('admin full 11-field view patch', assertSucceeds(updateDoc(doc(as(ADM), 'evView', v.id), patch)));
  if (splitPatch({ a: 1, updatedAt: 'x' }, 8).length !== 1) throw new Error('splitPatch should keep small patches whole');
  await setRole(ADM, null); await setRole(MON, null);
});

// Naap (sirf maloomat, fail nahi hota): member/owner ek edit mein kitni keys tak chal jata hai
test('capacity guard: member/owner ek update mein kam az kam itni keys badal sakein', async () => {
  await setRole(ADM, 'admin');
  const keys = [['title', 't'], ['notes', 'n'], ['venue', 'v'], ['client', 'c'], ['total', 1], ['advance', 2], ['groom', 'g'], ['bride', 'b'],
    ['crossFee', 3], ['clientTotal', 4], ['payments', [{ amt: 1 }]], ['hires', [{ name: 'H', phone: '1', fee: 1, advance: 0 }]], ['phase', 'hold']];
  const run = async who => {
    let best = 0;
    for (let n = 1; n <= keys.length; n++) {
      const ev = full(USER, { members: [USER, ADM], teamEmails: [USER, ADM] });
      await seedEvent(ev);
      const patch = { updatedAt: nowIso(), lastBy: who, lastByName: 'X' };
      keys.slice(0, n).forEach(([k, v]) => { patch[k] = typeof v === 'string' ? v + Math.random() : v; });
      try { await updateDoc(doc(as(who), 'events', ev.id), patch); best = n; } catch { break; }
    }
    return best;
  };
  const m = await run(ADM), o = await run(USER);
  console.log('CAPACITY member(admin) max keys + 3 audit =', m, '| owner =', o, '| of', keys.length);
  await setRole(ADM, null);
  // Guard: rules mein koi naya check ye hadd kam kare to CI yahin fail ho (1000-expression limit ka regression)
  const MIN_MEMBER = 9, MIN_OWNER = 12;
  if (m < MIN_MEMBER) throw new Error('member edit capacity ' + m + ' < ' + MIN_MEMBER + ': rule ne 1000-expression budget kha liya');
  if (o < MIN_OWNER) throw new Error('owner edit capacity ' + o + ' < ' + MIN_OWNER + ': rule ne 1000-expression budget kha liya');
});

// ===== Invite-based members (real email) =====
const NEWM = 'newmember@example.com';
const memberDoc = owner => ({ email: NEWM, name: 'New', username: 'newm', role: 'member', status: 'approved', team: [{ email: owner, name: 'Owner' }] });

test('member: invite ke baghair real-email member ban nahi sakta', async () => {
  await assertFails(setDoc(doc(env.authenticatedContext('m1', { email: NEWM }).firestore(), 'users', NEWM), memberDoc(USER)));
});
test('member: owner ka invite ho to member ban sakta hai, doosre owner ka invite kaam nahi aata', async () => {
  const o = env.authenticatedContext('uo', { email: USER }).firestore();
  await assertSucceeds(setDoc(doc(o, 'invites', NEWM), { owner: USER, name: 'New', username: 'newm', createdAt: 'x' }));
  const m = env.authenticatedContext('m2', { email: NEWM }).firestore();
  await assertFails(setDoc(doc(m, 'users', NEWM), memberDoc(OWNER2)));
  await assertSucceeds(setDoc(doc(m, 'users', NEWM), memberDoc(USER)));
  await assertSucceeds(deleteDoc(doc(o, 'invites', NEWM)));
});
test('invite: koi aur owner ke naam se invite nahi likh sakta', async () => {
  const x = env.authenticatedContext('ux', { email: OUTSIDER }).firestore();
  await assertFails(setDoc(doc(x, 'invites', 'victim@example.com'), { owner: USER, name: 'V', username: 'victim', createdAt: 'x' }));
});
test('createdBy: sirf apni email; baad mein badla nahi ja sakta', async () => {
  const db = env.authenticatedContext('uc', { email: USER }).firestore();
  await assertFails(setDoc(doc(db, 'events', 'cb1'), full(USER, { id: 'cb1', createdBy: TEAM })));
  const ev = full(USER, { id: 'cb2', createdBy: USER });
  await assertSucceeds(setDoc(doc(db, 'events', 'cb2'), ev));
  await assertFails(updateDoc(doc(db, 'events', 'cb2'), { createdBy: TEAM }));
});
