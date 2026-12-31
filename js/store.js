import { firebaseConfig } from '../firebase-config.js';
import { normPhone } from './utils.js';
import { ADMIN_EMAIL } from './i18n.js';
import { sanitizeEvent } from './model.js';

/* Offline demo accounts: passwords are stored only as salted PBKDF2 hashes, never as text */
const hexOf = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function hashPw(pass, salt = hexOf(crypto.getRandomValues(new Uint8Array(16)))) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 120000, hash: 'SHA-256' }, k, 256);
  return 'pbkdf2$' + salt + '$' + hexOf(bits);
}
async function checkPw(pass, stored) {
  if (typeof stored !== 'string') return false;
  if (!stored.startsWith('pbkdf2$')) return pass === stored; /* old plain entry: accepted once, then upgraded */
  return (await hashPw(pass, stored.split('$')[1])) === stored;
}

export function localStore() {
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  let authCb = () => {}, evCb = () => {}, nCb = () => {}, sCb = () => {}, pCb = () => {}, vCb = () => {};
  const skey = () => 'me_studios_shared';
  const emitS = () => sCb(get(skey(), []));
  const emit = () => evCb(get('me_events', []));
  const emitN = () => nCb(get('me_notifs', []));
  addEventListener('storage', () => { emit(); emitN(); emitS(); });
  return {
    mode: 'demo',
    onAuth(cb) {
      authCb = cb;
      const s = get('me_session', null), u = s && get('me_users', {})[s];
      cb(u ? { email: s, name: u.name, created: Date.parse(u.createdAt || '') || 0 } : null);
    },
    async signUp(name, email, pass, username, studio, lang = 'ur') {
      const u = get('me_users', {});
      if (u[email]) throw new Error('Ye email pehle se mojood hai');
      if (username && Object.keys(u).some(k => u[k].username === username)) throw new Error('Ye username kisi aur ne le liya hai');
      const status = email === ADMIN_EMAIL ? 'approved' : 'pending';
      u[email] = { name, pass: await hashPw(pass), username: username || '', studio: studio || '', lang, status, createdAt: new Date().toISOString() };
      set('me_users', u); set('me_session', email);
      authCb({ email, name });
    },
    async signIn(email, pass) {
      const all = get('me_users', {});
      if (!email.includes('@')) {
        const k = Object.keys(all).find(x => all[x].username === email.replace(/^@/, ''));
        if (k) email = k;
      }
      const u = all[email];
      if (!u || !(await checkPw(pass, u.pass))) throw new Error('Email / username ya password ghalat hai');
      if (!String(u.pass).startsWith('pbkdf2$')) { u.pass = await hashPw(pass); set('me_users', all); }
      set('me_session', email);
      authCb({ email, name: u.name });
      return email;
    },
    async resetPassword() { throw new Error('Password reset sirf online app mein chalta hai'); },
    async signOut() { localStorage.removeItem('me_session'); authCb(null); },
    async signInGoogle() { throw new Error('Google login sirf online app mein chalta hai'); },
    async deleteAccount() {
      const s = get('me_session', null), u = get('me_users', {});
      if (s) { delete u[s]; set('me_users', u); }
      localStorage.removeItem('me_session'); authCb(null);
    },
    async resetMemberPassword() { throw new Error('Password reset sirf online app mein chalta hai'); },
    async createMember({ name, username, pass, studio, admin }) {
      const u = get('me_users', {}), email = username + '@member.myevent.app';
      if (u[email] || Object.keys(u).some(k => u[k].username === username)) throw new Error('Ye username kisi aur ne le liya hai');
      u[email] = { name, pass: await hashPw(pass), username, studio: studio || '', role: 'member', status: 'approved', team: [admin] };
      set('me_users', u);
      return { email, name, username };
    },
    async setToken() {},
    async idToken() { return null; },
    onEvents(cb) { evCb = cb; emit(); return () => {}; },
    async save(ev) {
      const a = get('me_events', []);
      const s = sanitizeEvent(ev);
      const i = a.findIndex(x => x.id === s.id);
      if (i >= 0) a[i] = s; else a.push(s);
      set('me_events', a); emit();
    },
    async patchEvent(id, patch) {
      const a = get('me_events', []);
      const i = a.findIndex(x => x.id === id);
      if (i >= 0) { a[i] = sanitizeEvent({ ...a[i], ...patch }); set('me_events', a); emit(); }
    },
    async remove(id) { set('me_events', get('me_events', []).filter(x => x.id !== id)); emit(); },
    onStudios(cb) { sCb = cb; emitS(); return () => {}; },
    async saveStudio(x) {
      const a = get(skey(), []);
      const i = a.findIndex(y => y.id === x.id);
      if (i >= 0) a[i] = x; else a.push(x);
      set(skey(), a); emitS();
    },
    async delStudio(id) { set(skey(), get(skey(), []).filter(y => y.id !== id)); emitS(); },
    onNotifs(cb, errCb, opts = {}) {
      const only = opts.onlyMonitor;
      nCb = only ? (a => cb(a.filter(n => n.type === 'monitor'))) : cb;
      emitN(); return () => {};
    },
    async notify(n) { const a = get('me_notifs', []); a.push(n); set('me_notifs', a); emitN(); },
    /* ===== Roles + monitor schedule projection (demo mode) ===== */
    async getRole(member) { return get('me_roles', {})[member] || null; },
    async setRole(member, role, owner) {
      const r = get('me_roles', {});
      r[member] = { owner, role, updatedAt: new Date().toISOString(), by: owner };
      set('me_roles', r);
    },
    async delRole(member) { const r = get('me_roles', {}); delete r[member]; set('me_roles', r); },
    onRole(email, cb) { cb(get('me_roles', {})[email] || null, false); return () => {}; },
    async saveView(v) {
      const a = get('me_evview', []), i = a.findIndex(x => x.id === v.id);
      if (i >= 0) a[i] = v; else a.push(v);
      set('me_evview', a); vCb();
    },
    async patchView(id, patch) {
      const a = get('me_evview', []), i = a.findIndex(x => x.id === id);
      if (i >= 0) { a[i] = { ...a[i], ...patch }; set('me_evview', a); vCb(); }
    },
    async delView(id) { set('me_evview', get('me_evview', []).filter(x => x.id !== id)); vCb(); },
    onViews(kind, email, cb) {
      const pick = a => a.filter(v => kind === 'owner' ? v.owner === email : (v[kind === 'admin' ? 'admins' : 'viewers'] || []).includes(email));
      vCb = () => cb(pick(get('me_evview', [])));
      vCb(); return () => { vCb = () => {}; };
    },
    async markRead(ids) { const a = get('me_notifs', []); a.forEach(n => { if (ids.includes(n.id)) n.read = true; }); set('me_notifs', a); emitN(); },
    async saveProfile(p) {
      const u = get('me_users', {});
      if (u[p.email]) {
        ['phone', 'studio', 'team', 'lang', 'status', 'driveEmail', 'settings'].forEach(k => { if (p[k] !== undefined) u[p.email][k] = p[k]; });
        set('me_users', u);
      }
    },
    async getProfile(email) {
      const x = get('me_users', {})[email];
      return x ? { email, name: x.name, phone: x.phone || '', studio: x.studio || '', team: x.team || [], username: x.username || '', role: x.role || '', status: x.status || 'approved', lang: x.lang || '', plan: x.plan || '', trialEnd: x.trialEnd || 0, paidUntil: x.paidUntil || 0, createdAt: x.createdAt || '', driveEmail: x.driveEmail || '', settings: x.settings || null } : null;
    },
    onProfile(email, cb) {
      pCb = cb;
      this.getProfile(email).then(p => p && cb(p));
      return () => { pCb = () => {}; };
    },
    async startTrial(email) {
      const u = get('me_users', {});
      if (u[email] && !u[email].plan) { u[email].plan = 'trial'; u[email].trialEnd = Date.now() + 7 * 86400000; u[email].status = 'approved'; set('me_users', u); }
    },
    async grantPlan(email, adminEmail) {
      const u = get('me_users', {});
      if (!u[email]) return;
      const base = Math.max(Date.now(), u[email].plan === 'paid' ? Number(u[email].paidUntil) || 0 : 0);
      u[email].plan = 'paid'; u[email].paidUntil = base + 365 * 86400000; u[email].status = 'approved';
      set('me_users', u);
      if (pCb) pCb({ email, ...u[email] });
    },
    async removeUser(email) { const u = get('me_users', {}); delete u[email]; set('me_users', u); },
    async listUsers() {
      const u = get('me_users', {});
      return Object.entries(u).map(([email, x]) => ({ email, ...x }));
    },
    async listPendingUsers() {
      const u = get('me_users', {});
      return Object.entries(u).filter(([, x]) => x.status === 'pending').map(([email, x]) => ({ email, ...x }));
    },
    async setUserStatus(email, status) {
      const u = get('me_users', {});
      if (u[email]) { u[email].status = status; set('me_users', u); }
      if (pCb) pCb({ email, ...u[email] });
    },
    async usernameFree(name) {
      const u = get('me_users', {});
      return !Object.keys(u).some(k => u[k].username === name);
    },
    async claimUsername(email, name) {
      const u = get('me_users', {});
      if (Object.keys(u).some(k => k !== email && u[k].username === name)) throw new Error('Ye username kisi aur ne le liya hai');
      if (u[email]) { u[email].username = name; set('me_users', u); }
    },
    async findUser({ email, phone, username }) {
      const u = get('me_users', {});
      if (username) { const k = Object.keys(u).find(x => u[x].username === username); return k ? { email: k, name: u[k].name, username } : null; }
      if (email && u[email]) return { email, name: u[email].name, username: u[email].username || '' };
      if (phone) { const k = Object.keys(u).find(x => phone.length >= 7 && normPhone(u[x].phone) === phone); if (k) return { email: k, name: u[k].name, username: u[k].username || '' }; }
      return null;
    },
    async saveBackup(id, data) { set('me_backup_' + id, data); },
    async loadBackup(id) { return get('me_backup_' + id, null); },
    async getAppConfig() { return get('me_app_config', { minBuild: 0 }); },
    async saveAppConfig(cfg) { set('me_app_config', cfg); },
    async sendVerifyEmail() {},
    isEmailVerified() { return true; },
    async reportError(item) { const a = get('me_err_logs', []); a.unshift(item); set('me_err_logs', a.slice(0, 60)); },
    async listErrors() { return get('me_err_logs', []); },
    async removeError(id) { set('me_err_logs', get('me_err_logs', []).filter(x => x.id !== id)); },
    async clearErrors() { set('me_err_logs', []); }
  };
}

export async function firebaseStore() {
  let app, A, F, FN = null;
  try {
    let m;
    try { m = await import('./fb.js'); } catch { m = await import('../fb.js'); }
    app = m.app; A = m.auth; F = m.firestore; FN = m.functions || null;
  } catch {
    const base = 'https://www.gstatic.com/firebasejs/10.12.2/';
    const [a, b, c] = await Promise.all([
      import(base + 'firebase-app.js'),
      import(base + 'firebase-auth.js'),
      import(base + 'firebase-firestore.js')
    ]);
    app = a; A = b; F = c;
  }
  const fapp = app.initializeApp(firebaseConfig), auth = A.getAuth(fapp);
  let db;
  try { db = F.initializeFirestore(fapp, { localCache: F.persistentLocalCache() }); }
  catch { db = F.getFirestore(fapp); }
  const mail = () => auth.currentUser.email.toLowerCase();
  let pendingName = '';
  return {
    mode: 'online',
    onAuth(cb) {
      A.onAuthStateChanged(auth, u => cb(u ? { email: u.email.toLowerCase(), name: u.displayName || pendingName || u.email.split('@')[0], created: Date.parse((u.metadata && u.metadata.creationTime) || '') || 0, google: (u.providerData || []).some(p => p.providerId === 'google.com') } : null));
    },
    async signUp(name, email, pass, username, studio, lang = 'ur') {
      if (username) {
        let t = null;
        try { t = await F.getDoc(F.doc(db, 'usernames', username)); } catch { /* rules */ }
        if (t && t.exists()) throw new Error('Ye username kisi aur ne le liya hai');
      }
      pendingName = name;
      const c = await A.createUserWithEmailAndPassword(auth, email, pass);
      await A.updateProfile(c.user, { displayName: name });
      const status = email === ADMIN_EMAIL ? 'approved' : 'pending';
      try {
        await F.setDoc(F.doc(db, 'users', email), {
          email, name, studio: studio || '', lang, status,
          createdAt: new Date().toISOString()
        }, { merge: true });
      } catch { /* retry later */ }
      if (username) { try { await this.claimUsername(email, username); } catch { /* retry later */ } }
    },
    async usernameFree(name) { const t = await F.getDoc(F.doc(db, 'usernames', name)); return !t.exists(); },
    async claimUsername(email, name) {
      const r = F.doc(db, 'usernames', name), t = await F.getDoc(r);
      if (t.exists() && t.data().email !== email) throw new Error('Ye username kisi aur ne le liya hai');
      await F.setDoc(r, { email });
      const patch = { email, username: name };
      if (auth.currentUser && auth.currentUser.displayName) patch.name = auth.currentUser.displayName;
      await F.setDoc(F.doc(db, 'users', email), patch, { merge: true });
    },
    async signIn(email, pass) {
      if (!email.includes('@')) {
        const t = await F.getDoc(F.doc(db, 'usernames', email.replace(/^@/, '')));
        if (!t.exists()) { const er = new Error('Ye username nahi mila'); er.code = 'auth/user-not-found'; throw er; }
        email = t.data().email;
      }
      await A.signInWithEmailAndPassword(auth, email, pass);
      return mail() || email.toLowerCase();
    },
    async resetPassword(email) {
      if (!email.includes('@')) {
        const t = await F.getDoc(F.doc(db, 'usernames', email.replace(/^@/, '')));
        if (t.exists()) email = t.data().email; else return;
      }
      if (/@member\.myevent\.app$/i.test(email)) { const er = new Error('member'); er.code = 'member'; throw er; }
      try { await A.sendPasswordResetEmail(auth, email); } catch (er) { if (er.code !== 'auth/user-not-found') throw er; }
    },
    async signOut() { await A.signOut(auth); },
    async signInGoogle(idToken) {
      await A.signInWithCredential(auth, A.GoogleAuthProvider.credential(idToken));
      return mail();
    },
    async deleteAccount() {
      const u = auth.currentUser, em = mail();
      let prof = null, un = '';
      try { const d = await F.getDoc(F.doc(db, 'users', em)); if (d.exists()) { prof = d.data(); un = prof.username || ''; } } catch { /* ignore */ }
      try { await F.deleteDoc(F.doc(db, 'backups', em)); } catch { /* ignore */ }
      try {
        const ns = await F.getDocs(F.query(F.collection(db, 'notifs'), F.where('to', '==', em)));
        await Promise.all(ns.docs.map(d => F.deleteDoc(d.ref)));
      } catch { /* ignore */ }
      try {
        const ss = await F.getDocs(F.query(F.collection(db, 'studios'), F.where('owner', '==', em)));
        await Promise.all(ss.docs.map(d => F.deleteDoc(d.ref)));
      } catch { /* ignore */ }
      try {
        const es = await F.getDocs(F.query(F.collection(db, 'events'), F.where('members', 'array-contains', em)));
        await Promise.all(es.docs.filter(d => (d.data().ownerEmail || '').toLowerCase() === em).map(d => F.deleteDoc(d.ref)));
      } catch { /* ignore */ }
      try { await F.deleteDoc(F.doc(db, 'users', em)); } catch { /* ignore */ }
      if (un) { try { await F.deleteDoc(F.doc(db, 'usernames', un)); } catch { /* ignore */ } }
      try {
        await A.deleteUser(u);
      } catch (er) {
        if (prof) { try { await F.setDoc(F.doc(db, 'users', em), prof); } catch { /* ignore */ } }
        if (un) { try { await F.setDoc(F.doc(db, 'usernames', un), { email: em }); } catch { /* ignore */ } }
        throw er;
      }
    },
    /* Server functions (Cloud Functions). Only used when the Admin flag "Server Backend" is ON. */
    async backend(name, data) {
      if (!FN) FN = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js');
      const call = FN.httpsCallable(FN.getFunctions(fapp, 'us-central1'), name);
      try { return (await call(data)).data; }
      catch (er) { throw new Error((er && er.message && !/^internal$/i.test(er.message)) ? er.message : 'Server se kaam nahi hua. Dobara koshish karein'); }
    },
    async resetMemberPassword(email, pass) { return this.backend('resetMemberPassword', { email, pass }); },
    async createMember({ name, username, pass, studio, admin, viaBackend }) {
      if (viaBackend) return this.backend('createMember', { name, username, pass });
      const t = await F.getDoc(F.doc(db, 'usernames', username));
      if (t.exists()) throw new Error('Ye username kisi aur ne le liya hai');
      const email = username + '@member.myevent.app';
      const sapp = app.initializeApp(firebaseConfig, 'm' + Date.now()), sauth = A.getAuth(sapp), sdb = F.getFirestore(sapp);
      try {
        const c = await A.createUserWithEmailAndPassword(sauth, email, pass);
        await A.updateProfile(c.user, { displayName: name });
        await F.setDoc(F.doc(sdb, 'users', email), { email, name, username, studio: studio || '', role: 'member', status: 'approved', team: [admin] }, { merge: true });
        await F.setDoc(F.doc(sdb, 'usernames', username), { email });
        await A.signOut(sauth);
      } finally {
        try { await app.deleteApp(sapp); } catch { /* ignore */ }
      }
      return { email, name, username };
    },
    onEvents(cb, errCb) {
      const q = F.query(F.collection(db, 'events'), F.where('members', 'array-contains', mail()));
      return F.onSnapshot(q, s => cb(s.docs.map(d => d.data())), er => errCb && errCb(er));
    },
    /* Sync studios across BOTH owner AND studio teammates */
    onStudios(cb, errCb) {
      const ownMap = new Map(), teamMap = new Map();
      const emitMerged = () => {
        const merged = new Map([...ownMap, ...teamMap]);
        cb([...merged.values()]);
      };
      const q1 = F.query(F.collection(db, 'studios'), F.where('owner', '==', mail()));
      const q2 = F.query(F.collection(db, 'studios'), F.where('teamEmails', 'array-contains', mail()));
      const u1 = F.onSnapshot(q1, s => { ownMap.clear(); s.docs.forEach(d => ownMap.set(d.id, d.data())); emitMerged(); }, er => errCb && errCb(er));
      const u2 = F.onSnapshot(q2, s => { teamMap.clear(); s.docs.forEach(d => teamMap.set(d.id, d.data())); emitMerged(); }, () => {});
      return () => { try { u1(); } catch {} try { u2(); } catch {} };
    },
    async saveStudio(x) { await F.setDoc(F.doc(db, 'studios', x.id), x); },
    async delStudio(id) { await F.deleteDoc(F.doc(db, 'studios', id)); },
    async save(ev) { await F.setDoc(F.doc(db, 'events', ev.id), sanitizeEvent(ev)); },
    async patchEvent(id, patch) { await F.updateDoc(F.doc(db, 'events', id), patch); },
    async remove(id) { await F.deleteDoc(F.doc(db, 'events', id)); },
    onNotifs(cb, errCb, opts = {}) {
      /* Monitor accounts may only read type == 'monitor' notifications (rules enforce it) */
      const q = opts.onlyMonitor
        ? F.query(F.collection(db, 'notifs'), F.where('to', '==', mail()), F.where('type', '==', 'monitor'))
        : F.query(F.collection(db, 'notifs'), F.where('to', '==', mail()));
      return F.onSnapshot(q, s => cb(s.docs.map(d => d.data())), er => errCb && errCb(er));
    },
    /* ===== Roles + monitor schedule projection ===== */
    async getRole(member) {
      const x = await F.getDoc(F.doc(db, 'roles', member));
      return x.exists() ? x.data() : null;
    },
    async setRole(member, role, owner) {
      await F.setDoc(F.doc(db, 'roles', member), { owner, role, updatedAt: new Date().toISOString(), by: owner });
    },
    async delRole(member) { await F.deleteDoc(F.doc(db, 'roles', member)); },
    /* null = no role doc; a read error is NOT reported as "no role" (keeps previous state) */
    onRole(email, cb, errCb) {
      return F.onSnapshot(F.doc(db, 'roles', email), s => cb(s.exists() ? s.data() : null, !!(s.metadata && s.metadata.fromCache)), er => errCb && errCb(er));
    },
    async saveView(v) { await F.setDoc(F.doc(db, 'evView', v.id), v); },
    async patchView(id, patch) { await F.updateDoc(F.doc(db, 'evView', id), patch); },
    async delView(id) { await F.deleteDoc(F.doc(db, 'evView', id)); },
    onViews(kind, email, cb, errCb) {
      const f = kind === 'owner' ? F.where('owner', '==', email)
        : F.where(kind === 'admin' ? 'admins' : 'viewers', 'array-contains', email);
      return F.onSnapshot(F.query(F.collection(db, 'evView'), f), s => cb(s.docs.map(d => d.data())), er => errCb && errCb(er));
    },
    async notify(n) { await F.setDoc(F.doc(db, 'notifs', n.id), n); },
    async markRead(ids) { await Promise.all(ids.map(id => F.updateDoc(F.doc(db, 'notifs', id), { read: true }))); },
    async saveProfile(p) {
      const d = { email: p.email };
      ['name', 'phone', 'studio', 'team', 'lang', 'status', 'driveEmail', 'settings'].forEach(k => { if (p[k] !== undefined) d[k] = p[k]; });
      await F.setDoc(F.doc(db, 'users', p.email), d, { merge: true });
    },
    async idToken() { return auth.currentUser ? auth.currentUser.getIdToken() : null; },
    async setToken(email, key, tok) {
      await F.setDoc(F.doc(db, 'users', email), { fcm: { [key]: tok === null ? F.deleteField() : tok } }, { merge: true });
    },
    async getProfile(email) {
      const x = await F.getDoc(F.doc(db, 'users', email));
      return x.exists() ? x.data() : null;
    },
    onProfile(email, cb) {
      return F.onSnapshot(F.doc(db, 'users', email), s => { if (s.exists()) cb(s.data()); }, () => {});
    },
    async startTrial(email) {
      await F.setDoc(F.doc(db, 'users', email), { status: 'approved', plan: 'trial', trialEnd: Date.now() + 7 * 86400000 }, { merge: true });
    },
    async grantPlan(email, adminEmail) {
      const x = await F.getDoc(F.doc(db, 'users', email));
      const d = x.exists() ? x.data() : {};
      const base = Math.max(Date.now(), d.plan === 'paid' ? Number(d.paidUntil) || 0 : 0);
      await F.setDoc(F.doc(db, 'users', email), { status: 'approved', plan: 'paid', paidUntil: base + 365 * 86400000, approvedBy: adminEmail, approvedAt: new Date().toISOString() }, { merge: true });
    },
    async removeUser(email) {
      let un = '';
      try { const d = await F.getDoc(F.doc(db, 'users', email)); if (d.exists()) un = d.data().username || ''; } catch { /* ignore */ }
      await F.deleteDoc(F.doc(db, 'users', email));
      if (un) { try { await F.deleteDoc(F.doc(db, 'usernames', un)); } catch { /* ignore */ } }
    },
    async listUsers() {
      const s = await F.getDocs(F.collection(db, 'users'));
      return s.docs.map(d => d.data());
    },
    async listPendingUsers() {
      const s = await F.getDocs(F.query(F.collection(db, 'users'), F.where('status', '==', 'pending')));
      return s.docs.map(d => d.data());
    },
    async setUserStatus(email, status, adminEmail) {
      await F.setDoc(F.doc(db, 'users', email), { status, approvedBy: adminEmail, approvedAt: new Date().toISOString() }, { merge: true });
    },
    async findUser({ email, phone, username }) {
      if (username) {
        const t = await F.getDoc(F.doc(db, 'usernames', username));
        if (t.exists()) {
          const s = await F.getDoc(F.doc(db, 'users', t.data().email));
          return s.exists() ? s.data() : { email: t.data().email, name: username, username };
        }
        return null;
      }
      if (email) { const s = await F.getDoc(F.doc(db, 'users', email)); if (s.exists()) return s.data(); }
      if (phone) { const s = await F.getDocs(F.query(F.collection(db, 'users'), F.where('phone', '==', phone), F.limit(1))); if (!s.empty) return s.docs[0].data(); }
      return null;
    },
    async saveBackup(id, data) { await F.setDoc(F.doc(db, 'backups', id), data); },
    async loadBackup(id) { const x = await F.getDoc(F.doc(db, 'backups', id)); return x.exists() ? x.data() : null; },
    async getAppConfig() {
      const x = await F.getDoc(F.doc(db, 'config', 'app'));
      return x.exists() ? x.data() : { minBuild: 0 };
    },
    async saveAppConfig(cfg, adminEmail) {
      await F.setDoc(F.doc(db, 'config', 'app'), { ...cfg, updatedBy: adminEmail, updatedAt: new Date().toISOString() }, { merge: true });
    },
    async sendVerifyEmail() {
      if (auth.currentUser && !auth.currentUser.emailVerified && A.sendEmailVerification) {
        await A.sendEmailVerification(auth.currentUser);
      }
    },
    isEmailVerified() {
      const u = auth.currentUser;
      if (!u) return true;
      if (/@member\.myevent\.app$/i.test(u.email || '')) return true;
      return !!u.emailVerified || (u.providerData || []).some(p => p.providerId === 'google.com');
    },
    async reportError(item) {
      await F.setDoc(F.doc(db, 'errors', item.id), item);
    },
    async listErrors() {
      const s = await F.getDocs(F.query(F.collection(db, 'errors'), F.orderBy('ts', 'desc'), F.limit(60)));
      return s.docs.map(d => d.data());
    },
    async removeError(id) {
      await F.deleteDoc(F.doc(db, 'errors', id));
    },
    async clearErrors() {
      const s = await F.getDocs(F.query(F.collection(db, 'errors'), F.limit(100)));
      await Promise.all(s.docs.map(d => F.deleteDoc(d.ref)));
    }
  };
}
