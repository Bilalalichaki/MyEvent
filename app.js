import { firebaseConfig } from './firebase-config.js';

/* ================= basics ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const Plug = n => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[n]) || null;
if (NATIVE) document.documentElement.classList.add('native');
const lsGet = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const lsDel = k => { try { localStorage.removeItem(k); } catch { /* ignore */ } };
const jget = (k, d) => { try { return JSON.parse(lsGet(k, 'null')) ?? d; } catch { return d; } };

const IC = {
  cal: 'M17 12h-5v5h5v-5zM16 1v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-1V1h-2zm3 18H5V8h14v11z',
  calm: 'M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zM9 14H7v-2h2v2zm4 0h-2v-2h2v2zm4 0h-2v-2h2v2zm-8 4H7v-2h2v2zm4 0h-2v-2h2v2zm4 0h-2v-2h2v2z',
  home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  swap: 'M6.99 11 3 15l3.99 4v-3H14v-2H6.99v-3zM21 9l-3.99-4v3H10v2h7.01v3L21 9z',
  camera: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2 7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z',
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  clock: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
  pin: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
  person: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  bell: 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
  chev: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
  left: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z',
  right: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
  inn: 'M5 15h2V8.41L18.59 20 20 18.59 8.41 7H15V5H5v10z',
  out: 'M9 5v2h6.59L4 18.59 5.41 20 17 8.41V15h2V5z',
  call: 'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z',
  chat: 'M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 9h12v2H6V9zm8 5H6v-2h8v2zm4-6H6V6h12v2z',
  share: 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z',
  search: 'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  money: 'M19 14V6c0-1.1-.9-2-2-2H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zm-9 1c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm13-6v11c0 1.1-.9 2-2 2H4v-2h17V9h2z',
  rocket: 'M12 2.5s4.5 2 4.5 8.5c0 1.6-.4 3-.9 4.2l2.4 2.3V21l-3.5-1.5c-.8.4-1.6.6-2.5.6s-1.7-.2-2.5-.6L6 21v-3.5l2.4-2.3C7.9 14 7.5 12.6 7.5 11 7.5 4.5 12 2.5 12 2.5zm0 5a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6z',
  download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  wallet: 'M21 18v1c0 1.1-.9 2-2 2H5c-1.11 0-2-.9-2-2V5c0-1.1.89-2 2-2h14c1.1 0 2 .9 2 2v1h-9c-1.11 0-2 .9-2 2v8c0 1.1.89 2 2 2h9zm-9-2h10V8H12v8zm4-2.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
  hold: 'M9 16h2V8H9v8zm3-14C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm1-4h2V8h-2v8z'
};
const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
const hydrate = () => document.querySelectorAll('i[data-ic]').forEach(el => { el.outerHTML = ic(el.dataset.ic); });

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TYPES = ['Nikah', 'Mehndi', 'Barat', 'Walima', 'Pre-wedding shoot', 'Engagement', 'Bridal portrait', 'Dosra event'];
const CHECKS = ['Camera + lenses', 'Extra batteries', 'Memory cards', 'Flash / lights', 'Drone', 'Gimbal / video', 'Shot list (couple, family)', 'Ring aur dress details', 'Advance / payment', 'Backup storage'];
const KINDS = {
  personal: { label: 'My Event', sub: 'Mera apna event (client ka kaam)', icon: 'camera' },
  received: { label: 'Crossing (mujhe mili)', sub: 'Kisi studio ne mujhe ye event diya hai', icon: 'inn' },
  given: { label: 'Crossing (maine di)', sub: 'Mera event kisi studio ko dena hai', icon: 'out' }
};

let store, me = null, studios = [], events = [], allEv = [], trash = [], team = [], evSig = '', pastShown = false, notifs = [], view = 'dash', crossF = 'in', calMonth = new Date(), calSel = null, editing = null, formKind = 'personal';
let themePref = lsGet('me_theme', 'auto');
const qs = { cross: '', mine: '', khata: '' };

/* ================= theme ================= */
const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
function applyTheme() {
  const dark = themePref === 'dark' || (themePref === 'auto' && mq && mq.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', dark ? '#131314' : '#ffffff');
  try { const sb = Plug('StatusBar'); if (sb) sb.setStyle({ style: dark ? 'DARK' : 'LIGHT' }); } catch { /* ignore */ }
}
if (mq && mq.addEventListener) mq.addEventListener('change', applyTheme);

/* ================= helpers ================= */
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => ymd(new Date());
const fmtDate = d => { const x = new Date(d + 'T00:00'); return `${DAYS[x.getDay()]}, ${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}`; };
const shortDate = d => { const x = new Date(d + 'T00:00'); return `${x.getDate()} ${MS[x.getMonth()]}`; };
const t12 = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; };
const fmtStamp = iso => { const x = new Date(iso); if (isNaN(x)) return ''; return `${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}, ${t12(`${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`)}`; };
const dayDiff = e => Math.round((new Date(e.date + 'T00:00') - new Date(today() + 'T00:00')) / 864e5);
const nameOf = e => e.ownerEmail === me.email ? 'Aap' : (e.ownerName || e.ownerEmail);
const titleOf = e => e.title || e.type || 'Event';
const num = v => Math.max(0, parseInt(String(v || '').replace(/[^\d]/g, ''), 10) || 0);
const rs = n => 'Rs ' + Number(n).toLocaleString('en-US');
const normPhone = s => String(s || '').replace(/\D/g, '').slice(-10);
const telNum = s => String(s || '').replace(/[^\d+]/g, '');
const intl = s => { let d = String(s || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); else if (d.startsWith('0')) d = '92' + d.slice(1); return d; };
const findNum = s => ((/(\+?\d[\d\s\-()]{8,}\d)/.exec(s || '')) || [])[1] || '';
const validEmail = s => /^\S+@\S+\.\S+$/.test(s);
const hiresOf = e => (e.hires && e.hires.length) ? e.hires : (e.hiredName ? [{ name: e.hiredName, phone: e.hiredPhone || '', fee: e.hiredFee || 0, paid: !!e.hiredPaid }] : []);
const norm = e => ({ ...e, kind: e.kind === 'crossing' ? 'given' : (e.kind || 'personal'), phase: e.phase || 'confirmed', watchers: e.watchers || [], total: e.total || 0, advance: e.advance || 0, paid: !!e.paid, crossFee: e.crossFee || 0, feePaid: !!e.feePaid, studio: e.studio || '',
  hires: hiresOf(e).map(h => ({ name: h.name || '', phone: h.phone || '', fee: Number(h.fee) || 0, paid: !!h.paid })), programs: e.programs || [], services: e.services || {}, gender: e.gender || {}, clientPhone: e.clientPhone || '', happened: e.happened === true || !!e.paid, deletedAt: e.deletedAt || '' });
const crewOf = e => [...hiresOf(e).map(h => h.name).filter(Boolean), ...(e.assigned ? [e.assigned] : [])];
const svcOf = e => { const L = e.kind === 'personal' ? (e.programs || []) : [e.services || {}]; const f = k => L.some(p => p[k]); return [f('photo') && 'Photo', f('video') && 'Video', f('drone') && 'Drone', f('male') && 'Male', f('female') && 'Female'].filter(Boolean); };

const phaseOf = e => e.phase || 'confirmed';
const studioOf = e => ((e.kind === 'received' ? e.fromName : e.studio) || '').trim();
const isTeam = e => !isMine(e) && !isIn(e);
const VERB = { personal: 'ne dali', received: 'ne li', given: 'ne di' };
const whoLbl = e => isMine(e) ? 'Aap' : nameOf(e);
const studioTag = e => { const st = (e.kind === 'given' && !studioOf(e)) ? (e.assigned || '') : studioOf(e); if (!st) return ''; return `<div class="stu">${ic('wallet', 's')}<b>${esc(st)}</b><span>(${esc(whoLbl(e))} ${VERB[e.kind] || VERB.personal})</span></div>`; };
const payOK = e => !e.date || (e.date < today() && !!e.happened);
const isPaid = e => isMine(e) ? !!e.paid : !!(e.paidBy && e.paidBy[me.email]);
const got = e => isPaid(e) ? Math.max(e.total, e.advance) : e.advance;
const due = e => Math.max(0, e.total - got(e));
const live = e => phaseOf(e) !== 'cancelled' && !(e.status === 'declined' && (e.kind !== 'personal' || !isMine(e)));
const isMine = e => e.ownerEmail === me.email;
const isIn = e => e.kind === 'received' ? isMine(e) : (e.inviteeEmail === me.email && !isMine(e));
const isOut = e => isMine(e) && e.kind === 'given';
const isPersonal = e => isMine(e) && e.kind === 'personal';
const pendingIn = e => isIn(e) && !isMine(e) && live(e) && (!e.status || e.status === 'pending');
const attending = e => isPersonal(e) || (isIn(e) && (isMine(e) || e.status === 'accepted'));
const canPhase = e => isMine(e) || (isIn(e) && e.status === 'accepted');
const isUp = e => !e.date || e.date >= today();
const key = e => e.date ? e.date + ' ' + (e.start || '00:00') : '9999';
const sortUp = l => [...l].sort((a, b) => key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
const sortDesc = l => [...l].sort((a, b) => key(a) < key(b) ? 1 : key(a) > key(b) ? -1 : 0);
const split = l => ({ up: sortUp(l.filter(e => live(e) && isUp(e))), past: sortDesc(l.filter(e => live(e) && !isUp(e))), off: sortDesc(l.filter(e => !live(e))) });
const hay = e => [e.title, e.type, e.venue, e.client, e.clientPhone, e.assigned, e.fromName, e.ownerName, (e.programs || []).map(p => p.name).join(' '), hiresOf(e).map(h => h.name).join(' ')].join(' ').toLowerCase();

function countdown(e) {
  if (!e.date) return '';
  const n = dayDiff(e);
  if (n < 0) return 'Guzar gaya';
  if (n === 0) {
    if (e.start) { const ms = new Date(`${e.date}T${e.start}`) - Date.now(); if (ms > 0) { const h = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4); return h ? `${h} ghante ${m} minute baqi` : `${m} minute baqi`; } }
    return 'Aaj';
  }
  return n === 1 ? 'Kal' : `${n} din baqi`;
}

let toastT = 0;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 3000); }

function ask(text, ok = 'Haan', cancel = 'Nahi') {
  return new Promise(res => {
    const d = $('#dlg');
    d.innerHTML = `<div class="dlg pop"><p>${text}</p><div class="dlg-b"><button class="btn-text" data-d="0">${cancel}</button><button class="btn-text strong" data-d="1">${ok}</button></div></div>`;
    d.classList.remove('hidden');
    d.onclick = ev => { const b = ev.target.closest('[data-d]'); if (!b) return; d.classList.add('hidden'); d.onclick = null; res(b.dataset.d === '1'); };
  });
}

/* ================= stores ================= */
function localStore() {
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  let authCb = () => {}, evCb = () => {}, nCb = () => {}, sCb = () => {};
  const skey = () => 'me_studios_' + (localStorage.getItem('me_session') || '');
  const emitS = () => sCb(get(skey(), []));
  const emit = () => evCb(get('me_events', []));
  const emitN = () => nCb(get('me_notifs', []));
  addEventListener('storage', () => { emit(); emitN(); });
  return {
    mode: 'demo',
    onAuth(cb) { authCb = cb; const s = get('me_session', null); const u = s && get('me_users', {})[s]; cb(u ? { email: s, name: u.name } : null); },
    async signUp(name, email, pass, username, studio) {
      const u = get('me_users', {}); if (u[email]) throw new Error('Ye email pehle se mojood hai');
      if (username && Object.keys(u).some(k => u[k].username === username)) throw new Error('Ye username kisi aur ne le liya hai');
      u[email] = { name, pass, username: username || '', studio: studio || '' }; set('me_users', u); set('me_session', email); authCb({ email, name });
    },
    async signIn(email, pass) {
      const all = get('me_users', {});
      if (!email.includes('@')) { const k = Object.keys(all).find(x => all[x].username === email.replace(/^@/, '')); if (k) email = k; }
      const u = all[email]; if (!u || u.pass !== pass) throw new Error('Email / username ya password ghalat hai');
      set('me_session', email); authCb({ email, name: u.name });
    },
    async signOut() { localStorage.removeItem('me_session'); authCb(null); },
    async createMember({ name, username, pass, studio, admin }) {
      const u = get('me_users', {}), email = username + '@member.myevent.app';
      if (u[email] || Object.keys(u).some(k => u[k].username === username)) throw new Error('Ye username kisi aur ne le liya hai');
      u[email] = { name, pass, username, studio: studio || '', role: 'member', team: [admin] }; set('me_users', u); return { email, name, username };
    },
    async setToken() { /* demo mein push nahi */ },
    async idToken() { return null; },
    onEvents(cb) { evCb = cb; emit(); return () => {}; },
    async save(ev) { const a = get('me_events', []); const i = a.findIndex(x => x.id === ev.id); if (i >= 0) a[i] = ev; else a.push(ev); set('me_events', a); emit(); },
    async remove(id) { set('me_events', get('me_events', []).filter(x => x.id !== id)); emit(); },
    onStudios(cb) { sCb = cb; emitS(); return () => {}; },
    async saveStudio(x) { const a = get(skey(), []); const i = a.findIndex(y => y.id === x.id); if (i >= 0) a[i] = x; else a.push(x); set(skey(), a); emitS(); },
    async delStudio(id) { set(skey(), get(skey(), []).filter(y => y.id !== id)); emitS(); },
    onNotifs(cb) { nCb = cb; emitN(); return () => {}; },
    async notify(n) { const a = get('me_notifs', []); a.push(n); set('me_notifs', a); emitN(); },
    async markRead(ids) { const a = get('me_notifs', []); a.forEach(n => { if (ids.includes(n.id)) n.read = true; }); set('me_notifs', a); emitN(); },
    async saveProfile(p) { const u = get('me_users', {}); if (u[p.email]) { ['phone', 'studio', 'team'].forEach(k => { if (p[k] !== undefined) u[p.email][k] = p[k]; }); set('me_users', u); } },
    async getProfile(email) { const x = get('me_users', {})[email]; return x ? { email, name: x.name, phone: x.phone || '', studio: x.studio || '', team: x.team || [], username: x.username || '', role: x.role || '' } : null; },
    async claimUsername(email, name) {
      const u = get('me_users', {}); if (Object.keys(u).some(k => k !== email && u[k].username === name)) throw new Error('Ye username kisi aur ne le liya hai');
      if (u[email]) { u[email].username = name; set('me_users', u); }
    },
    async findUser({ email, phone, username }) {
      const u = get('me_users', {});
      if (username) { const k = Object.keys(u).find(x => u[x].username === username); return k ? { email: k, name: u[k].name, username } : null; }
      if (email && u[email]) return { email, name: u[email].name, username: u[email].username || '' };
      if (phone) { const k = Object.keys(u).find(x => phone.length >= 7 && normPhone(u[x].phone) === phone); if (k) return { email: k, name: u[k].name, username: u[k].username || '' }; }
      return null;
    }
  };
}

async function firebaseStore() {
  let app, A, F;
  try {
    const m = await import('./fb.js'); app = m.app; A = m.auth; F = m.firestore;   // APK mein local copy (tez)
  } catch {
    const base = 'https://www.gstatic.com/firebasejs/10.12.2/';
    const [a, b, c] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]);
    app = a; A = b; F = c;
  }
  const fapp = app.initializeApp(firebaseConfig), auth = A.getAuth(fapp);
  let db;
  try { db = F.initializeFirestore(fapp, { localCache: F.persistentLocalCache() }); } catch { db = F.getFirestore(fapp); }
  const mail = () => auth.currentUser.email.toLowerCase();
  let pendingName = '';
  return {
    mode: 'online',
    onAuth(cb) { A.onAuthStateChanged(auth, u => cb(u ? { email: u.email.toLowerCase(), name: u.displayName || pendingName || u.email.split('@')[0] } : null)); },
    async signUp(name, email, pass, username, studio) {
      if (username) { let t = null; try { t = await F.getDoc(F.doc(db, 'usernames', username)); } catch { /* rules abhi publish nahi hui: account phir bhi banega */ } if (t && t.exists()) throw new Error('Ye username kisi aur ne le liya hai'); }
      pendingName = name; const c = await A.createUserWithEmailAndPassword(auth, email, pass); await A.updateProfile(c.user, { displayName: name });
      try { await this.saveProfile({ email, name, studio: studio || '' }); } catch { /* baad mein dobara */ }
      if (username) { try { await this.claimUsername(email, username); } catch { /* baad mein Account se le sakte hain */ } }
    },
    async claimUsername(email, name) {
      const r = F.doc(db, 'usernames', name), t = await F.getDoc(r);
      if (t.exists() && t.data().email !== email) throw new Error('Ye username kisi aur ne le liya hai');
      await F.setDoc(r, { email });
      await F.setDoc(F.doc(db, 'users', email), { email, name: (auth.currentUser && auth.currentUser.displayName) || '', username: name }, { merge: true });
    },
    async signIn(email, pass) {
      if (!email.includes('@')) {
        const t = await F.getDoc(F.doc(db, 'usernames', email.replace(/^@/, '')));
        if (!t.exists()) { const er = new Error('Ye username nahi mila'); er.code = 'auth/user-not-found'; throw er; }
        email = t.data().email;
      }
      await A.signInWithEmailAndPassword(auth, email, pass);
    },
    async signOut() { await A.signOut(auth); },
    async createMember({ name, username, pass, studio, admin }) {
      const t = await F.getDoc(F.doc(db, 'usernames', username)); if (t.exists()) throw new Error('Ye username kisi aur ne le liya hai');
      const email = username + '@member.myevent.app', sapp = app.initializeApp(firebaseConfig, 'm' + Date.now()), sauth = A.getAuth(sapp), sdb = F.getFirestore(sapp);
      try {
        const c = await A.createUserWithEmailAndPassword(sauth, email, pass); await A.updateProfile(c.user, { displayName: name });
        await F.setDoc(F.doc(sdb, 'users', email), { email, name, username, studio: studio || '', role: 'member', team: [admin] }, { merge: true });
        await F.setDoc(F.doc(sdb, 'usernames', username), { email });
        await A.signOut(sauth);
      } finally { try { await app.deleteApp(sapp); } catch { /* ignore */ } }
      return { email, name, username };
    },
    onEvents(cb, errCb) {
      const q = F.query(F.collection(db, 'events'), F.where('members', 'array-contains', mail()));
      return F.onSnapshot(q, s => cb(s.docs.map(d => d.data())), er => errCb && errCb(er));
    },
    onStudios(cb, errCb) {
      const q = F.query(F.collection(db, 'studios'), F.where('owner', '==', mail()));
      return F.onSnapshot(q, s => cb(s.docs.map(d => d.data())), er => errCb && errCb(er));
    },
    async saveStudio(x) { await F.setDoc(F.doc(db, 'studios', x.id), x); },
    async delStudio(id) { await F.deleteDoc(F.doc(db, 'studios', id)); },
    async save(ev) { await F.setDoc(F.doc(db, 'events', ev.id), ev); },
    async remove(id) { await F.deleteDoc(F.doc(db, 'events', id)); },
    onNotifs(cb, errCb) {
      const q = F.query(F.collection(db, 'notifs'), F.where('to', '==', mail()));
      return F.onSnapshot(q, s => cb(s.docs.map(d => d.data())), er => errCb && errCb(er));
    },
    async notify(n) { await F.setDoc(F.doc(db, 'notifs', n.id), n); },
    async markRead(ids) { await Promise.all(ids.map(id => F.updateDoc(F.doc(db, 'notifs', id), { read: true }))); },
    async saveProfile(p) { const d = { email: p.email }; ['name', 'phone', 'studio', 'team'].forEach(k => { if (p[k] !== undefined) d[k] = p[k]; }); await F.setDoc(F.doc(db, 'users', p.email), d, { merge: true }); },
    async idToken() { return auth.currentUser ? auth.currentUser.getIdToken() : null; },
    async setToken(email, key, tok) { await F.setDoc(F.doc(db, 'users', email), { fcm: { [key]: tok === null ? F.deleteField() : tok } }, { merge: true }); },
    async getProfile(email) { const x = await F.getDoc(F.doc(db, 'users', email)); return x.exists() ? x.data() : null; },
    async findUser({ email, phone, username }) {
      if (username) { const t = await F.getDoc(F.doc(db, 'usernames', username)); if (t.exists()) { const s = await F.getDoc(F.doc(db, 'users', t.data().email)); return s.exists() ? s.data() : { email: t.data().email, name: username, username }; } return null; }
      if (email) { const s = await F.getDoc(F.doc(db, 'users', email)); if (s.exists()) return s.data(); }
      if (phone) { const s = await F.getDocs(F.query(F.collection(db, 'users'), F.where('phone', '==', phone))); if (!s.empty) return s.docs[0].data(); }
      return null;
    }
  };
}

/* ================= render: lists ================= */
const sec = (t, r = '') => `<div class="sec"><span>${t}</span>${r}</div>`;
const empty = (icon, text) => `<div class="empty">${ic(icon, 'big')}<div>${text}</div></div>`;

function evItem(e, i = 0, acts = false, past = false) {
  const d = e.date ? new Date(e.date + 'T00:00') : null;
  const ph = phaseOf(e), off = !live(e), st = e.status;
  const lead = d ? `<b>${d.getDate()}</b><small>${MS[d.getMonth()]}</small>` : ic('cal');
  const incoming = isIn(e) && !isMine(e);
  const meta = [];
  if (e.start) meta.push(`<span class="mi">${ic('clock', 's')}${t12(e.start)}${e.end ? ' – ' + t12(e.end) : ''}</span>`);
  if (e.venue) meta.push(`<span class="mi">${ic('pin', 's')}${esc(e.venue)}</span>`);
  const chips = [];
  if (ph === 'hold') chips.push(`<span class="chip warn">${ic('hold', 's')}Hold${e.holdUntil ? ' · ' + shortDate(e.holdUntil) + ' tak' : ''}</span>`);
  if (ph === 'cancelled') chips.push('<span class="chip bad">Cancel / Reject hua</span>');
  const pn = (e.programs || []).map(p => p.name).filter(Boolean);
  if (pn.length) pn.slice(0, 3).forEach(n => chips.push(`<span class="chip pri">${esc(n)}</span>`)); else if (e.title && e.type) chips.push(`<span class="chip pri">${esc(e.type)}</span>`);
  const sv = svcOf(e); if (sv.length) chips.push(`<span class="chip">${ic('camera', 's')}${sv.join(' · ')}</span>`);
  if (!e.date) chips.push('<span class="chip">Tareekh nahi</span>');
  if (incoming) chips.push(`<span class="chip">${ic('inn', 's')}${esc(nameOf(e))} ki taraf se</span>`);
  if (e.kind === 'received' && isMine(e) && e.fromName) chips.push(`<span class="chip">${ic('inn', 's')}${esc(e.fromName)} ki taraf se</span>`);
  const crew = crewOf(e); if (crew.length && !incoming) chips.push(`<span class="chip">${ic('person', 's')}${esc(crew.join(', '))}</span>`);
  if (isOut(e) && e.inviteeEmail) chips.push(`<span class="chip">${esc(e.inviteeEmail)}</span>`);
  if (isTeam(e) && !studioOf(e)) chips.push(`<span class="chip">${ic('person', 's')}${esc(nameOf(e))} ${VERB[e.kind] || VERB.personal}</span>`);
  if (incoming) chips.push(st === 'accepted' ? '<span class="chip ok">Qubool</span>' : st === 'declined' ? '<span class="chip bad">Radd</span>' : '<span class="chip warn">Jawab ka intezar</span>');
  else if (isOut(e) && e.inviteeEmail) chips.push(st === 'accepted' ? '<span class="chip ok">Unhon ne qubool ki</span>' : st === 'declined' ? '<span class="chip bad">Unhon ne radd ki</span>' : '<span class="chip warn">Jawab ka intezar</span>');
  if (e.total || isPaid(e)) { const bal = due(e); chips.push(bal > 0 ? `<span class="chip warn">${ic('money', 's')}Baqi ${rs(bal)}</span>` : `<span class="chip ok">${ic('money', 's')}Payment mil gayi</span>`); }
  const done = Object.values(e.checks || {}).filter(Boolean).length;
  if (done) chips.push(`<span class="chip">${ic('check', 's')}${done}/${CHECKS.length}</span>`);
  const btn = [];
  if (acts) {
    if (incoming && st !== 'accepted') btn.push(`<button class="btn-s fill" data-ans="accepted" data-id="${e.id}">Qubool</button>`);
    if (incoming && st !== 'declined' && !(ph === 'hold' && st === 'accepted')) btn.push(`<button class="btn-s tonal" data-ans="declined" data-id="${e.id}">Radd</button>`);
    if (ph === 'hold' && canPhase(e)) btn.push(`<button class="btn-s fill" data-ph="confirmed" data-id="${e.id}">Done</button>`, `<button class="btn-s tonal" data-ph="cancelled" data-id="${e.id}">Reject</button>`);
  }
  return `<div class="item k-${e.kind}${past || off ? ' past' : ''}${ph === 'hold' ? ' hold' : ''}" style="--i:${Math.min(i, 8)}" data-open="${e.id}">
    <div class="lead">${lead}</div>
    <div class="ibody">
      <div class="t">${esc(titleOf(e))}</div>
      ${studioTag(e)}
      ${meta.length ? `<div class="m">${meta.join('')}</div>` : ''}
      ${chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}
      ${e.createdAt ? `<div class="stamp">Bana: ${fmtStamp(e.createdAt)}</div>` : ''}
      ${btn.length ? `<div class="acts">${btn.join('')}</div>` : ''}
    </div>
    <span class="chev">${ic('chev')}</span></div>`;
}

const list = (l, acts = true) => l.map((e, i) => evItem(e, i, acts)).join('');
const searchBar = v => `<div class="search">${ic('search')}<input id="qIn" type="search" placeholder="Naam, jagah ya client dhoondein" value="${esc(v)}"></div>`;

const hhmm = t => { const x = t12(t).split(' '); return `<b>${x[0]}</b><small>${x[1]}</small>`; };
function roleLine(e) {
  const b = [], crew = crewOf(e);
  if (isTeam(e)) b.push(`<span class="mi">${ic('person', 's')}${esc(nameOf(e))} ${e.kind === 'given' ? 'ne crossing di' : e.kind === 'received' ? 'ne crossing li' : 'ne ye event dala'}</span>`);
  else if (isOut(e)) b.push(`<span class="mi">${ic('out', 's')}${esc(e.assigned || e.inviteeEmail || 'Kisi ko')} ko di</span>`);
  else if (isPersonal(e)) b.push(`<span class="mi">${ic('person', 's')}${crew.length ? esc(crew.join(', ')) + ' ko bhejna hai' : 'Abhi kisi ko nahi diya'}</span>`);
  else { const f = e.fromName || (!isMine(e) ? nameOf(e) : ''); b.push(`<span class="mi">${ic('inn', 's')}Mujhe jana hai${f ? ' · ' + esc(f) + ' ki taraf se' : ''}</span>`); if (crew.length && isMine(e)) b.push(`<span class="mi">${ic('person', 's')}${esc(crew.join(', '))} ko karwaya</span>`); }
  return b.join('');
}
function agendaRow(e, i) {
  const ph = phaseOf(e), ph1 = isMine(e) ? (e.assignedPhone || (hiresOf(e)[0] || {}).phone || '') : '';
  return `<div class="item k-${e.kind}${ph === 'hold' ? ' hold' : ''}" style="--i:${Math.min(i, 8)}" data-open="${e.id}">
    <div class="lead">${e.start ? hhmm(e.start) : ic('cal')}</div>
    <div class="ibody"><div class="t">${esc(titleOf(e))}</div>
      ${studioTag(e)}
      <div class="m">${roleLine(e)}</div>
      ${e.venue ? `<div class="m"><span class="mi">${ic('pin', 's')}${esc(e.venue)}</span></div>` : ''}
      ${(() => { const c = []; if (ph === 'hold') c.push(`<span class="chip warn">${ic('hold', 's')}Hold${e.holdUntil ? ' · ' + shortDate(e.holdUntil) + ' tak' : ''}</span>`); const sv = svcOf(e); if (sv.length) c.push(`<span class="chip">${sv.join(' · ')}</span>`); if (isIn(e) && !isMine(e)) c.push(e.status === 'accepted' ? '<span class="chip ok">Qubool</span>' : '<span class="chip warn">Jawab ka intezar</span>'); return c.length ? `<div class="chips">${c.join('')}</div>` : ''; })()}
      ${isIn(e) && !isMine(e) && pendingIn(e) ? `<div class="acts"><button class="btn-s fill" data-ans="accepted" data-id="${e.id}">Qubool</button><button class="btn-s tonal" data-ans="declined" data-id="${e.id}">Radd</button></div>` : ''}
      ${ph1 ? `<div class="acts"><a class="btn-s tonal" href="tel:${telNum(ph1)}">${ic('call', 's')}Call</a><a class="btn-s tonal" href="https://wa.me/${intl(ph1)}">${ic('chat', 's')}WhatsApp</a></div>` : ''}
    </div><span class="chev">${ic('chev')}</span></div>`;
}
const byTime = l => [...l].sort((a, b) => (a.start || '99') < (b.start || '99') ? -1 : 1);
function agendaHtml() {
  const t = today(), all = events.filter(e => live(e) && e.date);
  const td = byTime(all.filter(e => e.date === t));
  const end = ymd(new Date(Date.now() + 7 * 864e5)), nx = all.filter(e => e.date > t && e.date <= end).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  let n = 0, h = sec('Aaj ka schedule (kis ko kahan bhejna / jana hai)', `<span class="muted">${td.length}</span>`) + (td.length ? td.map(e => agendaRow(e, n++)).join('') : empty('check', 'Aaj koi event nahi'));
  if (nx.length) {
    const g = {}; nx.forEach(e => (g[e.date] = g[e.date] || []).push(e));
    h += sec('Agle 7 din') + Object.keys(g).map(d => `<div class="dayhd">${fmtDate(d)}</div>` + byTime(g[d]).map(e => agendaRow(e, n++)).join('')).join('');
  }
  return h;
}

const agendaSet = () => events.filter(e => live(e) && (attending(e) || pendingIn(e) || isTeam(e)));
function statItems(k) {
  const t = today(), wk = ymd(new Date(Date.now() + 6 * 864e5)), ag = agendaSet();
  if (k === 'today') return [ 'Aaj ke events', sortUp(ag.filter(e => e.date === t && phaseOf(e) !== 'hold')) ];
  if (k === 'week') return [ 'Is hafte ke events', sortUp(ag.filter(e => e.date && e.date >= t && e.date <= wk && phaseOf(e) !== 'hold')) ];
  if (k === 'cross') return [ 'Meri crossing', sortUp(events.filter(e => isIn(e) && live(e) && phaseOf(e) !== 'hold' && isUp(e))) ];
  return [ 'Hold par dates', sortUp(events.filter(e => live(e) && phaseOf(e) === 'hold' && isUp(e))) ];
}
function showStat(k) {
  const [title, l] = statItems(k);
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">${title} (${l.length})</div></div><div class="sh-body">${l.length ? l.map((e, i) => evItem(e, i, true)).join('') : empty('check', 'Abhi kuch nahi')}</div>`, 'tall');
}

function payDue() {
  const L = events.filter(e => isMine(e) && e.kind !== 'given' && live(e) && phaseOf(e) !== 'hold' && payOK(e) && !isPaid(e) && due(e) > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!L.length) return '';
  return `<div class="payd"><div class="pdh">${ic('money', 's')}<b>Payment nahi mili</b><span>${rs(L.reduce((x, e) => x + due(e), 0))}</span></div>${L.slice(0, 4).map(e => `<div class="pdr"><div><b>${esc(titleOf(e))}</b><small>${esc(studioOf(e) || e.client || '')} · ${fmtDate(e.date)}</small></div><span class="pa">${rs(due(e))}</span><button class="btn-s fill" data-gotpay="${e.id}">Mil gayi</button></div>`).join('')}${L.length > 4 ? `<div class="pdm">+${L.length - 4} aur · Khata mein dekhein</div>` : ''}</div>`;
}
function rDash() {
  const t = today(), agenda = agendaSet();
  const wk = ymd(new Date(Date.now() + 6 * 864e5)), ym = t.slice(0, 7);
  const inc = sortUp(events.filter(e => isIn(e) && live(e) && phaseOf(e) !== 'hold' && isUp(e)));
  const holds = sortUp(events.filter(e => live(e) && phaseOf(e) === 'hold' && isUp(e)));
  const pend = events.filter(pendingIn);
  const mineUp = sortUp(events.filter(e => isPersonal(e) && live(e) && phaseOf(e) !== 'hold' && isUp(e)));
  const nx = sortUp(agenda.filter(e => isUp(e) && phaseOf(e) !== 'hold')).find(e => e.date);
  const mm = agenda.filter(e => phaseOf(e) !== 'hold' && e.date && e.date.slice(0, 7) === ym);
  const tot = mm.reduce((s, e) => s + e.total, 0), adv = mm.reduce((s, e) => s + got(e), 0);
  const stat = (n, l, c, i, k) => `<div class="stat tap s${i}" data-stat="${k}" style="--i:${i}"><b style="color:${c}" data-n="${n}">${n}</b><span>${l}</span></div>`;
  const past = pastQ().length;
  return `<div class="stats">
      ${stat(agenda.filter(e => e.date === t && phaseOf(e) !== 'hold').length, 'Aaj ke events', 'var(--primary)', 0, 'today')}
      ${stat(agenda.filter(e => e.date && e.date >= t && e.date <= wk && phaseOf(e) !== 'hold').length, 'Is hafte ke events', 'var(--ink)', 1, 'week')}
      ${stat(inc.length, 'Meri crossing', 'var(--out)', 2, 'cross')}
      ${stat(holds.length, 'Hold par dates', 'var(--warn)', 3, 'hold')}
    </div>
    ${past ? `<button class="alert" data-act="pastask">${ic('check')}<span>${past} event guzar gaye: hua ya cancel? Jawab dein</span>${ic('chev')}</button>` : ''}
    ${pend.length ? `<button class="alert" data-v="cross">${ic('bell')}<span>${pend.length} crossing ka jawab dena baqi hai</span>${ic('chev')}</button>` : ''}
    ${payDue()}
    ${nx ? `<div class="hero" data-open="${nx.id}"><small>AGLA EVENT</small><div class="h-t">${esc(titleOf(nx))}</div>
      <div class="h-m">${fmtDate(nx.date)}${nx.start ? ' · ' + t12(nx.start) : ''}</div><div class="h-c">${ic('clock', 's')}${countdown(nx)}</div></div>` : ''}
    ${agendaHtml()}
    ${tot ? `<div class="money"><div class="mh">${ic('money', 's')}Is mahine (${MONTHS[new Date().getMonth()]}) ka hisab</div><div class="mg"><div><b>${rs(tot)}</b><span>Kul package</span></div><div><b style="color:var(--ok)">${rs(adv)}</b><span>Advance mila</span></div><div><b style="color:var(--warn)">${rs(Math.max(0, tot - adv))}</b><span>Baqi</span></div></div></div>` : ''}
    ${holds.length ? sec('Hold par dates (advance ka intezar)', holds.length > 3 ? '<button class="link" data-v="cross" data-cf="hold">Sab dekho</button>' : '') + list(holds.slice(0, 3)) : ''}
    ${sec('Meri crossing (jahan mujhe jana hai)', inc.length > 4 ? '<button class="link" data-v="cross">Sab dekho</button>' : '')}
    ${inc.length ? list(inc.slice(0, 4)) : empty('swap', 'Abhi koi crossing nahi aayi')}`;
}

function crossList() {
  const q = qs.cross.trim().toLowerCase(), f = e => !q || hay(e).includes(q);
  const base = crossF === 'in' ? events.filter(isIn) : crossF === 'out' ? events.filter(isOut) : events.filter(e => phaseOf(e) === 'hold');
  const { up, past, off } = split(base.filter(f));
  const msg = crossF === 'in' ? 'Koi crossing nahi mili' : crossF === 'out' ? 'Aap ne abhi kisi ko crossing nahi di' : 'Koi date hold par nahi hai';
  return `${up.length ? list(up) : empty(crossF === 'in' ? 'inn' : crossF === 'out' ? 'out' : 'hold', q ? 'Koi nateeja nahi mila' : msg)}
    ${past.length ? sec('Guzre hue') + past.map((e, i) => evItem(e, i, false, true)).join('') : ''}
    ${off.length ? sec('Cancel / Radd hue') + list(off) : ''}`;
}
function rCross() {
  const inn = events.filter(e => isIn(e) && live(e)).length, out = events.filter(e => isOut(e) && live(e)).length, hd = events.filter(e => phaseOf(e) === 'hold' && live(e) && isUp(e)).length;
  const b = (k, l, n) => `<button data-cf="${k}" class="${crossF === k ? 'on' : ''}">${l} (${n})</button>`;
  return `<div class="seg">${b('in', 'Mujhe mili', inn)}${b('out', 'Maine di', out)}${b('hold', 'Hold', hd)}</div>${searchBar(qs.cross)}<div id="lst">${crossList()}</div>`;
}

function mineList() {
  const q = qs.mine.trim().toLowerCase();
  const { up, past, off } = split(events.filter(e => isPersonal(e) && (!q || hay(e).includes(q))));
  const by = {}; up.forEach(e => { const k = crewOf(e).join(', ') || 'Abhi kisi ko nahi diya'; (by[k] = by[k] || []).push(e); });
  let n = 0;
  return `${up.length ? Object.entries(by).map(([k, arr]) => sec(`${esc(k)} (${arr.length})`) + arr.map(e => evItem(e, n++, true)).join('')).join('') : '<div style="height:12px"></div>' + empty('camera', q ? 'Koi nateeja nahi mila' : 'Abhi koi event nahi')}
    ${past.length ? sec('Guzre hue') + past.map((e, i) => evItem(e, i, false, true)).join('') : ''}
    ${off.length ? sec('Cancel hue') + list(off) : ''}`;
}
const rMine = () => `${searchBar(qs.mine)}<div class="muted" style="margin:0 4px;font-size:13px">Har event mein kis ko bhejna hai, naam ke hisab se.</div><div id="lst">${mineList()}</div>`;

function rCal() {
  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  const first = (new Date(y, m, 1).getDay() + 6) % 7, total = new Date(y, m + 1, 0).getDate(), t = today();
  let cells = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="dn">${d}</div>`).join('') + '<div class="day out"></div>'.repeat(first);
  for (let d = 1; d <= total; d++) {
    const k = ymd(new Date(y, m, d)), l = events.filter(e => e.date === k && live(e));
    const mix = l.some(e => !isMine(e) || phaseOf(e) === 'hold');
    cells += `<button class="day${l.length ? ' busy' : ''}${mix ? ' mix' : ''}${k === t ? ' today' : ''}${k === calSel ? ' sel' : ''}" data-day="${k}">${d}</button>`;
  }
  const sel = calSel ? sortUp(events.filter(e => e.date === calSel && live(e))) : [];
  const ym = ymd(new Date(y, m, 1)).slice(0, 7), mon = sortUp(events.filter(e => e.date && e.date.slice(0, 7) === ym && live(e)));
  let n = 0, last = '';
  const monHtml = mon.length ? mon.map(e => { const hd = e.date !== last ? `<div class="dayhd">${fmtDate(e.date)}</div>` : ''; last = e.date; return hd + evItem(e, n++, false); }).join('') : empty('calm', 'Is mahine koi event ya crossing nahi');
  return `<div class="cal"><div class="cal-h"><button class="icon-btn" data-nav="-1" aria-label="Pichla mahina">${ic('left')}</button><span>${MONTHS[m]} ${y}</span><button class="icon-btn" data-nav="1" aria-label="Agla mahina">${ic('right')}</button></div>
    <div class="grid">${cells}</div>
    <div class="legend"><span><i style="background:var(--primary)"></i>Pakki booking</span><span><i style="background:var(--warn)"></i>Hold / kisi aur ki date</span></div>
    <div class="swipehint">Mahina badalne ke liye left / right swipe karein</div></div>
    ${calSel ? sec(fmtDate(calSel)) + (sel.length ? list(sel, false) : `<div class="empty">${ic('check', 'big')}<div>Ye tareekh khali hai, koi booking ya hold nahi</div></div>`) : ''}
    ${sec(`${MONTHS[m]} ${y} ke sab events (${mon.length})`)}${monHtml}`;
}


/* ================= khata (studio / log ka hisab) ================= */
const KROLE = { from: 'Studio / se mili', to: 'Ko di', hired: 'Hire kiya', client: 'Client' };
const khKey = n => String(n).trim().toLowerCase();
function khataData() {
  const map = new Map();
  for (const x of studios) { const k = khKey(x.name); if (k && !map.has(k)) map.set(k, { key: k, name: x.name, phone: x.phone || '', roles: new Set(), items: [], sid: x.id }); }
  const add = (name, phone, role, e, idx) => {
    name = String(name || '').trim(); if (!name) return;
    const k = khKey(name); let o = map.get(k);
    if (!o) { o = { key: k, name, phone: '', roles: new Set(), items: [] }; map.set(k, o); }
    if (phone && !o.phone) o.phone = phone; o.roles.add(role); o.items.push({ e, role, idx });
  };
  for (const e of events) {
    if (isMine(e)) {
      const st = studioOf(e); if (st) add(st, e.kind === 'received' ? findNum(e.fromContact || '') : '', 'from', e);
      if (e.kind === 'personal' && e.client) add(e.client, e.clientPhone, 'client', e);
      if (e.kind !== 'received' && e.assigned) add(e.assigned, e.assignedPhone, 'to', e);
      hiresOf(e).forEach((h, i) => add(h.name, h.phone, 'hired', e, i));
    } else if (isIn(e)) add(e.ownerName || e.ownerEmail, '', 'from', e);
  }
  const L = [...map.values()];
  L.forEach(o => { o.items.sort((a, b) => (b.e.date || '') < (a.e.date || '') ? -1 : 1); o.st = khStat(o); });
  return L.sort((a, b) => (b.st.owe + b.st.recv) - (a.st.owe + a.st.recv) || a.name.localeCompare(b.name));
}
const crossRecv = e => e.kind === 'received' && e.crossFee > 0;
function khStat(o) {
  const st = { live: 0, cancel: 0, recv: 0, owe: 0, pend: 0, up: 0 };
  o.items.forEach(({ e, role, idx }) => {
    if (!live(e)) { st.cancel++; return; }
    st.live++;
    const future = !payOK(e);
    if (future) return;
    if (role === 'hired') { const h = hiresOf(e)[idx] || {}; if (!h.paid) st.owe += h.fee || 0; return; }
    if (role === 'to') { const o2 = Math.max(0, (e.crossFee || 0) - (e.advance || 0)); if (o2 && !e.feePaid) st.owe += o2; return; }
    if (phaseOf(e) === 'hold' || isPaid(e)) return;
    const amt = e.total ? due(e) : (crossRecv(e) ? e.crossFee : 0);
    if (amt) st.recv += amt; else if (!future) st.pend++;
  });
  return st;
}
function khAmt(st) {
  const p = [];
  if (st.recv) p.push(`<span class="chip warn">${ic('money', 's')}Milna baqi ${rs(st.recv)}</span>`);
  if (st.pend) p.push(`<span class="chip warn">${st.pend} ki payment baqi</span>`);
  if (st.owe) p.push(`<span class="chip bad">${ic('money', 's')}Dena baqi ${rs(st.owe)}</span>`);
  if (st.up) p.push(`<span class="chip">Aane wala ${rs(st.up)}</span>`);
  if (!st.recv && !st.pend && !st.owe && !st.up) p.push('<span class="chip ok">Hisab saaf</span>');
  return p.join('');
}
function khRight(st) {
  const p = [];
  if (st.recv) p.push(`<span class="kl">Milna baqi</span><b class="warn">${rs(st.recv)}</b>`);
  if (st.owe) p.push(`<span class="kl">Dena baqi</span><b class="bad">${rs(st.owe)}</b>`);
  if (!p.length) p.push(st.pend ? `<span class="kl">Payment</span><b class="warn">${st.pend} baqi</b>` : `<span class="kl">Hisab</span><b class="ok">Saaf</b>`);
  return p.join('');
}
const curKt = () => { const v = lsGet('me_ktab', 'studio'); return v === 'hire' || v === 'client' ? v : 'studio'; };
const KTAB = [['studio', 'Studios'], ['hire', 'Hire'], ['client', 'Clients']];
const KGRP = { studio: ['from', 'to'], hire: ['hired'], client: ['client'] };
const khCat = k => { const g = KGRP[k], out = []; for (const o of khataData()) { const items = o.items.filter(x => g.includes(x.role)); if (!items.length && !(k === 'studio' && o.sid && !o.items.length)) continue; out.push({ ...o, items, st: khStat({ items }) }); } return out.sort((a, b) => (b.st.owe + b.st.recv) - (a.st.owe + a.st.recv) || a.name.localeCompare(b.name)); };
const khBadge = k => khCat(k).filter(o => o.st.recv > 0 || o.st.owe > 0).length;
const khMini = st => [st.pend && (st.recv || st.owe) ? `<span class="chip warn">${st.pend} ki payment baqi</span>` : '', st.up && (st.recv || st.owe || st.pend) ? `<span class="chip">Aane wala ${rs(st.up)}</span>` : ''].join('');
const ktabsHtml = () => KTAB.map(([k, l]) => { const n = khBadge(k); return `<button data-ktab="${k}" class="${curKt() === k ? 'on' : ''}">${l}${n ? `<b class="kn">${n}</b>` : ''}</button>`; }).join('');
function khataList() {
  const q = qs.khata.trim().toLowerCase(), kt = curKt();
  const L = khCat(kt).filter(o => !q || o.name.toLowerCase().includes(q));
  if (!L.length) return empty('wallet', q ? 'Koi nateeja nahi mila' : kt === 'studio' ? 'Abhi koi studio nahi. Upar "Naya khata" se banayen, ya crossing mein studio ka naam likhein.' : kt === 'hire' ? 'Abhi kisi ko hire nahi kiya. Event mein "Hire" mein naam likhein.' : 'Abhi koi client nahi.');
  return L.map((o, i) => `<button class="kcard" style="--i:${Math.min(i, 8)}" data-kh="${esc(o.key)}"><span class="avatar sm">${esc(o.name.charAt(0).toUpperCase())}</span>
    <div class="kb"><b>${esc(o.name)}</b><small>${o.st.live} event${o.st.cancel ? ' · ' + o.st.cancel + ' cancel' : ''}</small></div><div class="kr">${khRight(o.st)}</div></button>`).join('');
}
const ACCP = [['month', 'Is mahine'], ['prev', 'Pichla mahina'], ['year', 'Is saal'], ['all', 'Sab']];
const ymOf = (back = 0) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - back); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
function acct(inP) {
  const r = { earn: 0, got: 0, cost: 0, paid: 0, n: 0, due: 0 };
  events.filter(e => isMine(e) && live(e) && phaseOf(e) !== 'hold' && inP(e)).forEach(e => {
    r.n++;
    if (e.kind === 'given') { const c = e.crossFee || 0; r.cost += c; r.paid += e.feePaid ? c : Math.min(e.advance || 0, c); }
    else { const inc = e.total || e.crossFee || 0; r.earn += inc; r.got += Math.min(inc, got(e)); if (payOK(e)) r.due += Math.max(0, inc - got(e)); }
    hiresOf(e).forEach(h => { r.cost += h.fee || 0; if (h.paid) r.paid += h.fee || 0; });
  });
  return r;
}
function showSummary() {
  const t = today(), wk = ymd(new Date(Date.now() - 6 * 864e5)), yr = t.slice(0, 4);
  const row = (l, inP) => { const a = acct(inP), pr = a.earn - a.cost; return `<div class="sumr"><div class="sh"><b>${esc(l)}</b><small>${a.n} event</small></div><div class="sg"><span>Kamai<b>${rs(a.earn)}</b></span><span>Kharcha<b>${rs(a.cost)}</b></span><span>Munafa<b style="color:${pr < 0 ? 'var(--bad,#d93025)' : 'var(--ok)'}">${pr < 0 ? '-' : ''}${rs(Math.abs(pr))}</b></span><span>Mil chuka<b>${rs(a.got)}</b></span><span>Baqi milna<b>${rs(Math.max(0, a.earn - a.got))}</b></span><span>Maine diya<b>${rs(a.paid)}</b></span></div></div>`; };
  const ms = [0, 1, 2, 3, 4, 5].map(b => { const k = ymOf(b); return row(MONTHS[Number(k.slice(5)) - 1] + ' ' + k.slice(0, 4), e => !!e.date && e.date.slice(0, 7) === k); }).join('');
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Summary</div></div><div class="sh-body">
    ${row('Aaj', e => e.date === t)}${row('Pichle 7 din', e => !!e.date && e.date >= wk && e.date <= t)}${row('Is saal (' + yr + ')', e => !!e.date && e.date.slice(0, 4) === yr)}${row('Ab tak sab', () => true)}
    ${sec('Pichle 6 mahine')}${ms}</div>`, 'tall');
}
function rKhata() {
  const L = khataData(), tr = L.reduce((x, o) => x + o.st.recv, 0), to = L.reduce((x, o) => x + o.st.owe, 0);
  const p = lsGet('me_accp', 'month'), t = today(), ym = ymOf(0), pm = ymOf(1), yr = t.slice(0, 4);
  const inP = e => p === 'all' || (!!e.date && (p === 'month' ? e.date.slice(0, 7) === ym : p === 'prev' ? e.date.slice(0, 7) === pm : e.date.slice(0, 4) === yr));
  const a = acct(inP), profit = a.earn - a.cost, cash = a.got - a.paid;
  const lbl = (ACCP.find(x => x[0] === p) || ACCP[0])[1];
  return `<div class="acc-p">${ACCP.map(([k, l]) => `<button data-accp="${k}" class="${p === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="big"><small>MUNAFA (${esc(lbl).toUpperCase()})</small><b>${profit < 0 ? '-' : ''}${rs(Math.abs(profit))}</b><div class="bm"><span>Kamai <b>${rs(a.earn)}</b></span><span>Kharcha <b>${rs(a.cost)}</b></span><span>${a.n} event</span></div></div>
    <div class="stats s3" style="margin-top:10px">
      <div class="stat"><b class="sm" style="color:var(--ok)">${rs(a.got)}</b><span>Mil chuka</span></div>
      <div class="stat"><b class="sm" style="color:var(--warn)">${rs(a.due)}</b><span>Is muddat ka baqi milna</span></div>
      <div class="stat"><b class="sm" style="color:var(--bad,#d93025)">${rs(a.paid)}</b><span>Maine diya (hire / crossing)</span></div>
      <div class="stat"><b class="sm">${cash < 0 ? '-' : ''}${rs(Math.abs(cash))}</b><span>Haath mein (mila - diya)</span></div>
    </div>
    ${sec('Sab khaton ka baqi')}
    <div class="stats"><div class="stat"><b style="color:var(--warn)">${rs(tr)}</b><span>Mujhe milna baqi</span></div><div class="stat"><b style="color:var(--bad,#d93025)">${rs(to)}</b><span>Mujhe dena baqi</span></div></div>
    <button class="btn-tonal" data-act="newst" style="margin-top:14px">${ic('add', 's')}Naya khata (studio)</button>
    <div class="ktabs" id="ktabs">${ktabsHtml()}</div>
    ${searchBar(qs.khata)}<div id="lst">${khataList()}</div>`;
}
function showStudioForm(id) {
  const x = id ? studios.find(y => y.id === id) : null;
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">${x ? 'Khata theek karo' : 'Naya khata'}</div><button class="btn-text strong" data-act="savest" data-id="${x ? x.id : ''}">Save</button></div><div class="sh-body">
    ${person({ name: 'stName', nameLabel: 'Studio / banday ka naam', phone: 'stPhone', hint: 'hSt', vName: x ? x.name : '', vPhone: x ? x.phone : '', ph: 'Maslan: Star Studio' }, true)}
    ${x ? `<button class="btn-tonal bad" data-act="delst" data-id="${x.id}">Ye khata hatao</button><p class="hint">Sirf khata hatta hai, events wahin rehte hain.</p>` : '<p class="hint">Is ke baad naya event banate waqt studio ka naam ek tap se chun sakte hain, aur us ki crossing ka rate us ke khata mein chadh jaye ga.</p>'}
  </div>`, 'tall');
}
async function saveStudio(id) {
  const name = ($('#stName').value || '').trim(); if (!name) return toast('Naam likhein');
  const old = id ? studios.find(y => y.id === id) : null;
  if (!old && studios.some(y => khKey(y.name) === khKey(name))) return toast('Is naam ka khata pehle se hai');
  const x = { id: old ? old.id : 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), owner: me.email, name, phone: ($('#stPhone').value || '').trim(), createdAt: old ? old.createdAt : new Date().toISOString() };
  try { await store.saveStudio(x); studios = [...studios.filter(y => y.id !== x.id), x]; closeSheet(); toast('Khata ban gaya'); if (view === 'khata') render(); }
  catch (er) { toast(/permission/i.test(String((er && er.code) || (er && er.message) || '')) ? 'Firebase Rules dobara publish karein (studios)' : 'Save nahi hua'); }
}
let khCur = '';
function khBody(o) {
  const st = o.st, r = o.items.map(({ e, role, idx }) => {
    const off = !live(e), ph = phaseOf(e), d = e.date ? new Date(e.date + 'T00:00') : null, hired = role === 'hired', hh = hired ? (hiresOf(e)[idx] || {}) : null;
    const chips = [`<span class="chip">${KROLE[role]}</span>`];
    if (off) chips.push(`<span class="chip bad">${ph === 'cancelled' ? 'Cancel hua' + (e.cancelledAt ? ' · ' + shortDate(e.cancelledAt.slice(0, 10)) : '') : 'Radd hua'}</span>`);
    else chips.push(ph === 'hold' ? '<span class="chip warn">Hold</span>' : '<span class="chip pri">Pakki</span>');
    const done = hired ? hh.paid : role === 'to' ? e.feePaid : isPaid(e);
    if (!off) chips.push(hired ? (hh.fee ? `<span class="chip">Dena ${rs(hh.fee)}</span>` : '') : role === 'to' ? (e.crossFee ? `<span class="chip">Crossing Dena ${rs(e.crossFee)}${e.advance ? ' · Advance diya ' + rs(e.advance) : ''}</span>` : '') : crossRecv(e) ? `<span class="chip">Crossing ${rs(e.crossFee)}${!done && due(e) ? ' · Baqi ' + rs(due(e)) : ''}</span>` : (e.total ? `<span class="chip">Package ${rs(e.total)}${!done && due(e) ? ' · Baqi ' + rs(due(e)) : ''}</span>` : ''));
    const ck = off ? '' : `<label class="ck"><input type="checkbox" data-pay="${e.id}|${role}|${idx ?? ''}" ${done ? 'checked' : ''} ${payOK(e) ? '' : 'disabled'}><span>${hired || role === 'to' ? 'Maine payment de di' : 'Payment mil gayi'}${payOK(e) ? '' : ' (event ke baad, "hua" chunne par)'}</span></label>`;
    return `<div class="krow${off ? ' off' : ''}"><div class="kd">${d ? `<b>${d.getDate()}</b><small>${MS[d.getMonth()]}</small>` : ic('cal')}</div><div class="kb2"><div class="t">${esc(titleOf(e))}</div><div class="chips">${chips.join('')}</div>${ck}</div></div>`;
  }).join('');
  return `<div class="chips" style="margin:4px 0 10px">${khAmt(st)}</div>
    <div class="muted" style="font-size:13px;margin:0 2px 8px">${st.live} chalu event · ${st.cancel} cancel / radd</div>${r}`;
}
function showKhata(key) {
  const o = khataData().find(x => x.key === key); if (!o) return;
  khCur = key;
  const call = o.phone ? `<div class="qrow"><a class="btn-s tonal" href="tel:${telNum(o.phone)}">${ic('call', 's')}Call</a><a class="btn-s tonal" href="https://wa.me/${intl(o.phone)}">${ic('chat', 's')}WhatsApp</a></div>` : '';
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">${esc(o.name)}</div>${o.sid ? `<button class="btn-text strong" data-act="editst" data-id="${o.sid}">Badlo</button>` : ''}</div><div class="sh-body">${call}<div id="khb">${khBody(o)}</div></div>`, 'tall');
}
async function setPay(id, role, on, idx) {
  const e = events.find(x => x.id === id); if (!e) return;
  const ev = role === 'hired' ? { ...e, hires: hiresOf(e).map((h, i) => i === Number(idx) ? { ...h, paid: on } : h), hiredName: '', hiredPhone: '', hiredFee: 0, hiredPaid: false } : role === 'to' ? { ...e, feePaid: on } : isMine(e) ? { ...e, paid: on } : { ...e, paidBy: { ...(e.paidBy || {}), [me.email]: on } };
  ev.updatedAt = new Date().toISOString();
  events = events.map(x => x.id === id ? ev : x);
  const o = khataData().find(x => x.key === khCur), b = $('#khb'); if (o && b) b.innerHTML = khBody(o);
  render();
  try { await store.save(ev); } catch (er) { toast('Save nahi hua: ' + (er.message || er)); }
}

const TITLES = { dash: null, cross: 'Crossing', mine: 'Mere events', cal: 'Calendar', khata: 'Khata' };
let rotI = 0, countNext = true;
function rotTick() {
  if (!me || view !== 'dash') return;
  const el = $('#abSub'), h = `<span class="rot"><i class="live"></i>${esc(me.name)}</span>`;
  if (el && el.dataset.k !== h) { el.dataset.k = h; el.innerHTML = h; }
}
function setBar() {
  if (!me) return;
  $('#abTitle').textContent = view === 'dash' ? (me.studio || me.name || 'MyEvent') : TITLES[view];
  if (view === 'dash') rotTick(true); else { const el = $('#abSub'); el.dataset.k = ''; el.textContent = me.studio || ''; }
  const ini = (me.name || '?').trim().charAt(0).toUpperCase(); $('#btnAvatar').textContent = ini; const pa = $('#navAv'); if (pa) pa.textContent = ini;
  updateBell();
}
function updateBell() {
  const n = notifs.filter(x => !x.read).length, b = $('#bellN');
  b.textContent = n > 9 ? '9+' : n; b.classList.toggle('hidden', !n);
}

function render() {
  if (!me) return;
  const fn = { dash: rDash, cross: rCross, mine: rMine, cal: rCal, khata: rKhata }[view];
  const h = fn(), key = view + '|' + h;
  if (key === render.k && !render.force) { setBar(); return; }
  render.k = key; $('#view').innerHTML = h;
  if (view === 'dash' && countNext) { countNext = false; countUp(); }
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
  setBar();
}
function countUp() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('.stat b[data-n]').forEach(el => {
    const to = +el.dataset.n || 0; if (!to) return; const t0 = performance.now();
    const f = t => { const p = Math.min(1, (t - t0) / 650); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); };
    el.textContent = '0'; requestAnimationFrame(f);
  });
}
function setView(v) {
  view = v; render.k = '';
  countNext = true; const el = $('#view'); el.classList.add('enter'); render(); el.scrollTop = 0; fabShow();
  clearTimeout(setView.t); setView.t = setTimeout(() => el.classList.remove('enter'), 700);
}

/* ================= sheets ================= */
let shTimer = 0;
function openSheet(html, cls = '') {
  clearTimeout(shTimer);
  const s = $('#sheet'), b = $('#sheetBody');
  b.className = 'sheet ' + cls; b.innerHTML = html;
  s.classList.remove('hidden'); void s.offsetWidth; s.classList.add('show');
}
function closeSheet() {
  const s = $('#sheet'); s.classList.remove('show'); editing = null;
  clearTimeout(shTimer); shTimer = setTimeout(() => { s.classList.add('hidden'); $('#sheetBody').innerHTML = ''; }, 230);
}
const sheetOpen = () => !$('#sheet').classList.contains('hidden') && $('#sheet').classList.contains('show');
const closeBtn = `<button class="icon-btn" data-act="close" aria-label="Band karo">${ic('close')}</button>`;

const fld = (id, label, val, attrs = '') => `<label class="f"><span>${label}</span><input id="${id}" value="${esc(val)}" ${attrs}></label>`;

const stuChips = (nameId, phoneId) => `<div class="stchips" data-sug="${nameId}|${phoneId}"></div>`;
function showSug(inp) {
  const box = document.querySelector(`.stchips[data-sug^="${inp.id}|"]`); if (!box) return;
  const q = inp.value.trim().toLowerCase(), pid = box.dataset.sug.split('|')[1];
  if (!q) { box.innerHTML = ''; return; }
  const L = khataData().filter(o => o.name.toLowerCase().includes(q) && o.name.toLowerCase() !== q).slice(0, 6);
  box.innerHTML = L.map(x => `<button type="button" class="chip pri" data-stfill="${inp.id}|${pid}" data-n="${esc(x.name)}" data-p="${esc(x.phone || '')}">${esc(x.name)}</button>`).join('');
}
function person(o, own) {
  const A = own ? '' : 'disabled';
  const W = own ? `data-who="${o.email || ''}|${o.phone}|${o.hint}"` : '';
  return `${fld(o.name, o.nameLabel, o.vName, `placeholder="${o.ph || ''}" ${A}`)}
    ${own && o.chips ? stuChips(o.name, o.phone) : ''}
    ${own ? `<button class="btn-tonal pick" data-pick="${o.name}|${o.phone}|${o.email || ''}|${o.hint}">${ic('person', 's')}Phone ke contacts se chunein</button>` : ''}
    ${fld(o.phone, 'Phone number', o.vPhone, `type="tel" inputmode="tel" placeholder="03xx xxxxxxx" ${A} ${W}`)}
    ${o.email ? fld(o.email, 'Username, email ya phone (agar us ke paas MyEvent app hai)', o.vEmail, `type="text" inputmode="email" autocapitalize="none" placeholder="@behan, behan@email.com ya 0300..." ${A} ${W}`) : ''}
    <div class="who hidden" id="who_${o.hint}"></div>
    <p class="hint" id="${o.hint}"></p>`;
}

function quickActs(e) {
  const rows = [];
  const msg = `Assalam o Alaikum, ${e.date ? fmtDate(e.date) : 'tareekh baad mein'} ko ${titleOf(e)}${e.start ? ' (' + t12(e.start) + ')' : ''}${e.venue ? ', ' + e.venue : ''} ka event hai. Kya aap crossing ke liye free hain?`;
  const addP = (label, n, withMsg) => { if (!n) return; rows.push(`<div class="qrow"><span>${esc(label)}</span><a class="btn-s tonal" href="tel:${telNum(n)}">${ic('call', 's')}Call</a><a class="btn-s tonal" href="https://wa.me/${intl(n)}${withMsg ? '?text=' + encodeURIComponent(msg) : ''}">${ic('chat', 's')}WhatsApp</a></div>`); };
  addP('Client' + (e.client ? ': ' + e.client.replace(findNum(e.client), '').trim() : ''), e.clientPhone || findNum(e.client), false);
  addP(e.assigned || 'Crossing wala', e.assignedPhone, true);
  addP(e.fromName ? e.fromName + ' (jis ne di)' : 'Jis ne di', findNum(e.fromContact || ''), false);
  addP(e.watchName ? e.watchName + ' (date ki khabar)' : 'Date ki khabar', e.watchPhone, false);
  hiresOf(e).forEach(h => addP(h.name ? h.name + ' (hire kiya)' : 'Hire kiya', h.phone, true));
  const extra = [];
  if (e.venue) extra.push(`<a class="btn-s tonal" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.venue)}">${ic('pin', 's')}Map</a>`);
  extra.push(`<button class="btn-s tonal" data-act="share">${ic('share', 's')}Details bhejein</button>`);
  return `<div class="qbox">${rows.join('')}<div class="qrow">${extra.join('')}</div></div>`;
}

function phaseBar(e) {
  const ph = phaseOf(e);
  if (!canPhase(e) && !(isMine(e) && ph === 'cancelled')) return ph === 'hold' ? `<div class="phase hold">${ic('hold')}<div><b>Ye date hold par hai</b><small>${e.holdUntil ? shortDate(e.holdUntil) + ' tak. ' : ''}Is din koi aur event na lein.</small></div></div>` : '';
  if (ph === 'hold') return `<div class="phase hold">${ic('hold')}<div><b>Date hold par hai</b><small>Client ka advance aane ka intezar${e.holdUntil ? ' (' + shortDate(e.holdUntil) + ' tak)' : ''}</small><div class="acts"><button class="btn-s fill" data-ph="confirmed" data-id="${e.id}">Done (pakka)</button><button class="btn-s tonal" data-ph="cancelled" data-id="${e.id}">Reject</button></div></div></div>`;
  if (ph === 'cancelled') return `<div class="phase off">${ic('close')}<div><b>Ye event cancel / reject ho chuka hai</b><small>Is tareekh par ab booking nahi.</small>${isMine(e) ? `<div class="acts"><button class="btn-s tonal" data-ph="confirmed" data-id="${e.id}">Dobara chalu karo</button></div>` : ''}</div></div>`;
  return `<div class="phase ok">${ic('check')}<div><b>Pakki booking</b><div class="acts"><button class="btn-s tonal" data-ph="cancelled" data-id="${e.id}">Cancel karo</button></div></div></div>`;
}

/* ---------- form state: programs & hires ---------- */
let FS = { programs: [], hires: [] };
const SVC = [['photo', 'Photo'], ['video', 'Video'], ['drone', 'Drone']], GEN = [['male', 'Male'], ['female', 'Female']];
const ckb = (attrs, label, on) => `<label class="ck sm"><input type="checkbox" ${attrs} ${on ? 'checked' : ''}><span>${label}</span></label>`;
const val = (id, d = '') => { const el = $('#' + id); return el ? el.value.trim() : d; };
const progHtml = () => FS.programs.map((p, i) => `<div class="prog pop"><div class="ph"><b>${esc(p.name)}</b><button type="button" class="icon-btn x" data-act="rmprog" data-i="${i}" aria-label="Hatao">${ic('close')}</button></div>
    <div class="pl">Kya kya chahiye</div><div class="pck">${SVC.map(([k, l]) => ckb(`data-pf="${i}|${k}"`, l, p[k])).join('')}</div>
    <div class="pl">Photographer</div><div class="pck">${GEN.map(([k, l]) => ckb(`data-pf="${i}|${k}"`, l, p[k])).join('')}</div></div>`).join('') || '<p class="hint">Neeche se program chunein ya naam likh kar Add dabayen. Har program ke liye Photo / Video / Drone aur Male / Female ka option khul jaye ga.</p>';
function readProgs() { FS.programs = FS.programs.map((p, i) => { const o = { name: p.name }; [...SVC, ...GEN].forEach(([k]) => { const el = document.querySelector(`[data-pf="${i}|${k}"]`); o[k] = el ? el.checked : !!p[k]; }); return o; }); }
const drawProgs = () => { const b = $('#progs'); if (b) b.innerHTML = progHtml(); };
function addProg(name) {
  name = String(name || '').trim(); if (!name) return;
  readProgs(); if (FS.programs.some(p => p.name.toLowerCase() === name.toLowerCase())) return toast('Ye program pehle se hai');
  FS.programs.push({ name, photo: true, video: false, drone: false, male: false, female: false }); drawProgs();
  const i = $('#fProgIn'); if (i) i.value = '';
}
const hireHtml = () => FS.hires.map((h, i) => `<div class="hire pop"><div class="ph"><b>Banda ${i + 1}</b><button type="button" class="icon-btn x" data-act="rmhire" data-i="${i}" aria-label="Hatao">${ic('close')}</button></div>
    ${fld('hn' + i, 'Naam', h.name, 'placeholder="Maslan: Ahmed"')}
    ${fld('hp' + i, 'Phone number', h.phone, 'type="tel" inputmode="tel" placeholder="03xx xxxxxxx"')}
    <button type="button" class="btn-tonal pick" data-pick="hn${i}|hp${i}||hh${i}">${ic('person', 's')}Contacts se chunein</button><p class="hint" id="hh${i}"></p>
    ${fld('hf' + i, 'Kitna dena hai (Rs)', h.fee || '', 'inputmode="numeric" placeholder="0"')}
    ${ckb(`id="hd${i}"`, 'Maine un ko payment de di', h.paid)}</div>`).join('') || '<p class="hint">Jis jis ko is event ke liye hire kiya unka naam aur number yahan add karein. Khata mein un ka hisab rahe ga.</p>';
function readHires() { FS.hires = FS.hires.map((h, i) => ({ name: val('hn' + i, h.name), phone: val('hp' + i, h.phone), fee: num(val('hf' + i, h.fee)), paid: $('#hd' + i) ? $('#hd' + i).checked : !!h.paid })); }
const drawHires = () => { const b = $('#hires'); if (b) b.innerHTML = hireHtml(); const c = $('#hireCnt'); if (c) c.textContent = FS.hires.length ? FS.hires.length + ' banday' : 'zaroori nahi'; };
function calcRem() {
  const t = num(val('fTotal')), a = num(val('fAdvance')), el = $('#fRem'); if (!el) return;
  el.value = t || a ? rs(Math.max(0, t - a)) : '';
}
function setXK(k) {
  formKind = k;
  document.querySelectorAll('[data-xk]').forEach(b => b.classList.toggle('on', b.dataset.xk === k));
  const lab = (id, t) => { const el = $('#' + id); const sp = el && el.closest('label') && el.closest('label').querySelector('span'); if (sp) sp.textContent = t; };
  lab('fCName', k === 'given' ? 'Studio / banda jis ko di (naam)' : 'Studio jis ne crossing di (naam)');
  lab('fTotal', k === 'given' ? 'Crossing payment jo dena hai (Rs)' : 'Crossing payment jo milni hai (Rs)');
  lab('fAdvance', k === 'given' ? 'Advance jo maine diya (Rs)' : 'Advance mila (Rs)');
  const t = $('#fPaidT'); if (t) t.textContent = k === 'given' ? 'Maine payment de di' : 'Payment mil gayi';
}
let vT = 0, vReq = 0;
function venueSearch(q) {
  clearTimeout(vT); const box = $('#vSug'); if (!box) return;
  const ml = $('#mapLink'); if (ml) ml.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  if (q.trim().length < 3) { box.innerHTML = ''; return; }
  vT = setTimeout(async () => {
    const my = ++vReq;
    try {
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=en&q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' } });
      const j = await r.json(); const b = $('#vSug'); if (my !== vReq || !b) return;
      b.innerHTML = j.map(x => { const full = String(x.display_name || '').split(',').slice(0, 4).join(',').trim(); return `<button type="button" class="chip pri" data-vfill="${esc(full)}">${ic('pin', 's')}${esc(full.split(',').slice(0, 3).join(','))}</button>`; }).join('');
    } catch { const b = $('#vSug'); if (b) b.innerHTML = ''; }
  }, 600);
}

function showPicker() {
  editing = null;
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Naya event</div></div>
    <div class="sh-body"><p class="lead-q">Kya likhna hai?</p>
    <button class="opt" data-kind="personal"><span class="oi k-personal">${ic('camera')}</span><span class="ot"><b>My Event</b><small>Mera apna event, client ka kaam</small></span>${ic('chev')}</button>
    <button class="opt" data-kind="cross"><span class="oi k-received">${ic('swap')}</span><span class="ot"><b>Crossing</b><small>Jo mujhe mili ho ya mujhe deni ho</small></span>${ic('chev')}</button>
    </div>`);
}

function showDetail(e) {
  editing = e; formKind = e.kind;
  const incoming = isIn(e) && !isMine(e), K = KINDS[e.kind] || KINDS.personal;
  const row = (l, v) => v ? `<div class="drow"><span>${l}</span><b>${v}</b></div>` : '';
  const pg = (e.programs || []).map(p => `<div class="drow"><span>${esc(p.name)}</span><b>${[p.photo && 'Photo', p.video && 'Video', p.drone && 'Drone', p.male && 'Male', p.female && 'Female'].filter(Boolean).join(' · ') || '-'}</b></div>`).join('');
  const sv = e.kind !== 'personal' ? svcOf(e).join(' · ') : '';
  const hs = hiresOf(e).map(h => `${esc(h.name)}${h.phone ? ' (' + esc(h.phone) + ')' : ''}`).join('<br>');
  const bal = e.total ? due(e) : 0;
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Event ki tafseel</div></div><div class="sh-body">
    <div class="kindbar k-${e.kind}">${ic(K.icon)}<span>${K.label}</span></div>
    <div class="byline">${ic('person', 's')}<span><b>${esc(nameOf(e))}</b> ${VERB[e.kind] || VERB.personal}${e.createdAt ? ' &middot; ' + fmtStamp(e.createdAt) : ''}</span></div>
    ${phaseBar(e)}${quickActs(e)}
    <div class="dcard"><div class="t">${esc(titleOf(e))}</div>
    ${row('Studio', esc(e.kind === 'given' ? (studioOf(e) || e.assigned || '') : studioOf(e)))}
    ${row('Tareekh', e.date ? fmtDate(e.date) : '')}${row('Waqt', e.start ? t12(e.start) + (e.end ? ' – ' + t12(e.end) : '') : '')}
    ${row('Jagah', esc(e.venue || ''))}${row('Client', esc((e.client || '') + (e.clientPhone ? ' ' + e.clientPhone : '')))}
    ${pg}${row('Kya chahiye', sv)}
    ${e.total ? row(e.kind === 'personal' ? 'Package' : 'Crossing payment', rs(e.total)) : ''}${e.advance ? row('Advance', rs(e.advance)) : ''}${e.total ? row('Baqi', bal ? rs(bal) : 'Payment mil gayi') : ''}
    ${row('Hire kiye', hs)}${row('Notes', esc(e.notes || ''))}</div>
    ${incoming ? `<label class="ck pay"><input type="checkbox" data-paidin="1" ${isPaid(e) ? 'checked' : ''} ${payOK(e) ? '' : 'disabled'}><span>Payment mil gayi</span></label>` : ''}
    ${incoming && pendingIn(e) ? `<div class="acts" style="margin-top:18px"><button class="btn-s fill" data-ans="accepted" data-id="${e.id}">Qubool karo</button><button class="btn-s tonal" data-ans="declined" data-id="${e.id}">Radd karo</button></div>` : ''}
  </div>`, 'tall');
}

function showForm(e, kind) {
  if (e && !isMine(e)) return showDetail(e);
  editing = e || null; formKind = e ? e.kind : kind;
  const v = (x, d = '') => e ? (e[x] ?? d) : d, X = formKind !== 'personal';
  const hold = e ? phaseOf(e) === 'hold' : false, K = KINDS[formKind];
  FS = { programs: (v('programs', []) || []).map(p => ({ ...p })), hires: hiresOf(e || {}).map(h => ({ ...h })) };
  if (e && !X && !FS.programs.length && e.type) FS.programs = [{ name: e.type, photo: true, video: false, drone: false, male: false, female: false }];
  const checks = v('checks', {}) || {}, doneN = Object.values(checks).filter(Boolean).length;
  const payHint = e && payOK(e) ? '' : (e && e.date && e.date < today() ? 'Pehle upar "Event hua?" mein Haan chunein, phir ye tick lagay ga.' : 'Ye tick event ki tareekh guzarne aur "hua" chunne ke baad hi lagta hai.');
  const sv = v('services', {}) || {}, gn = v('gender', {}) || {};
  const given = formKind === 'given';
  const cName = given ? v('assigned') : v('fromName'), cPhone = given ? v('assignedPhone') : v('fromContact');
  const top = !X
    ? `${fld('fClient', 'Client ka naam', v('client'), 'placeholder="Maslan: Ali &amp; Sara"')}
    <div class="sub">Kya kya programs hain?</div>
    <div id="progs">${progHtml()}</div>
    <div class="progadd"><input id="fProgIn" placeholder="Program likhein: Nikah, Mehndi, Barat..." autocomplete="off"><button type="button" class="btn-s fill" data-act="addprog">Add</button></div>
    <div class="stchips">${TYPES.map(t => `<button type="button" class="chip pri" data-padd="${t}">${t}</button>`).join('')}</div>`
    : `${e ? '' : `<div class="seg" style="margin:8px 0 0"><button type="button" data-xk="received" class="${given ? '' : 'on'}">Mujhe mili</button><button type="button" data-xk="given" class="${given ? 'on' : ''}">Maine di</button></div>`}
    ${person({ name: 'fCName', nameLabel: given ? 'Studio / banda jis ko di (naam)' : 'Studio jis ne crossing di (naam)', phone: 'fCPhone', hint: 'hC', chips: true, vName: cName, vPhone: cPhone, ph: 'Maslan: Star Studio' }, true)}
    ${fld('fTitle', 'Event (zaroori nahi)', e ? v('title') : '', 'placeholder="Maslan: Ali &amp; Sara ki Barat"')}
    <div class="sub">Kya kya chahiye?</div>
    <div class="pcard"><div class="pck">${SVC.map(([k, l]) => ckb(`id="x${l}"`, l, sv[k])).join('')}</div><div class="pl">Photographer</div><div class="pck">${GEN.map(([k, l]) => ckb(`id="x${l}"`, l, gn[k])).join('')}</div></div>`;
  const body = `
    <div class="kindbar k-${formKind}">${ic(K.icon)}<span>${K.label}</span>${!e ? '<button class="link" data-act="picker">Badlo</button>' : ''}</div>
    ${e ? phaseBar(e) : ''}${e ? happenedBar(e) : ''}
    ${e ? quickActs(e) : ''}
    ${top}
    ${fld('fDate', 'Tareekh', e ? v('date') : today(), 'type="date"')}
    <div class="two">${fld('fStart', 'Shuru (time)', v('start'), 'type="time"')}${fld('fEnd', 'Khatam (time)', v('end'), 'type="time"')}</div>
    ${fld('fVenue', 'Jagah / Location (likhte hi search hoga)', v('venue'), 'placeholder="Hall, area ya shehar" autocomplete="off"')}
    <div class="stchips" id="vSug"></div>
    <a class="link maplink" id="mapLink" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v('venue'))}">${ic('pin', 's')}Google Maps mein dekhein</a>
    ${!X ? `${fld('fClientNo', 'Client ka number', v('clientPhone') || findNum(v('client')), 'type="tel" inputmode="tel" placeholder="03xx xxxxxxx"')}
    <button type="button" class="btn-tonal pick" data-pick="fClient|fClientNo||hCl">${ic('person', 's')}Client ko contacts se chunein</button><p class="hint" id="hCl"></p>` : ''}
    <div class="sub">Payment</div>
    <div class="two">${fld('fTotal', !X ? 'Full payment / package (Rs)' : given ? 'Crossing payment jo dena hai (Rs)' : 'Crossing payment jo milni hai (Rs)', v('total', '') || (X ? v('crossFee', '') : '') || '', 'inputmode="numeric" placeholder="0"')}${fld('fAdvance', given ? 'Advance jo maine diya (Rs)' : 'Advance mila (Rs)', v('advance', '') || '', 'inputmode="numeric" placeholder="0"')}</div>
    <label class="f"><span>Baqi payment (khud hisab)</span><input id="fRem" readonly tabindex="-1"></label>
    <label class="ck pay"><input type="checkbox" id="fPaid" ${(e && (given ? e.feePaid : isPaid(e))) ? 'checked' : ''} ${e && payOK(e) ? '' : 'disabled'}><span id="fPaidT">${given ? 'Maine payment de di' : 'Payment mil gayi'}</span></label><p class="hint" id="fPaidH" ${e && payOK(e) ? 'hidden' : ''}>${payHint}</p>
    <details class="acc" ${!X || FS.hires.length ? 'open' : ''}><summary>Kis kis ko hire kiya <span class="cnt" id="hireCnt">${FS.hires.length ? FS.hires.length + ' banday' : 'zaroori nahi'}</span></summary><div class="accb"><div id="hires">${hireHtml()}</div><button type="button" class="btn-tonal" data-act="addhire">${ic('add', 's')}Banda add karo</button></div></details>
    <div class="row-sw"><div class="tx"><b>Date hold par hai</b><small>Client ka advance aana baqi hai</small></div><label class="sw"><input type="checkbox" id="fHold" ${hold ? 'checked' : ''}><i></i></label></div>
    <div id="holdBox" class="${hold ? '' : 'hidden'}">
      ${fld('fHoldUntil', 'Hold kab tak (aakhri tareekh)', v('holdUntil'), 'type="date"')}
      <p class="hint">Is tareekh ki subah 9 baje yaad-dehani aaye gi ke Done ya Reject karein.</p>
    </div>
    <label class="f"><span>Note</span><textarea id="fNotes" rows="3" placeholder="Khaas hidayat, package, kuch bhi...">${esc(v('notes'))}</textarea></label>
    ${!X ? `<details class="acc"><summary>Photography checklist <span class="cnt" id="ckCnt">${doneN}/${CHECKS.length}</span></summary><div class="cks">${CHECKS.map((c, i) => `<label class="ck"><input type="checkbox" data-ck="${i}" ${checks[c] ? 'checked' : ''}><span>${c}</span></label>`).join('')}</div></details>` : ''}
    <div class="row-sw"><div class="tx"><b>Reminder</b><small>Settings mein jo waqt chune hain, us hisab se yaad-dehani aaye gi</small></div><label class="sw"><input type="checkbox" id="fRemind" ${e && e.remind === false ? '' : 'checked'}><i></i></label></div>
    <div class="hint" style="margin-top:14px">${team.length ? 'Save karte hi teammates ko notification jaye gi aur ye event un ko bhi nazar aaye ga.' : 'Teammates add karein (Dashboard par Team) to naya event unhen bhi nazar aaye ga aur notification jaye gi.'}</div>
    ${e ? '<button class="btn-del" data-act="del">Dustbin mein daalo</button>' : ''}`;
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">${e ? 'Event theek karo' : (X ? 'Nayi crossing' : 'Naya event')}</div><button class="btn-text strong" data-act="save">Save</button></div><div class="sh-body">${body}</div>`, 'tall');
  calcRem(); setTimeout(whoAll, 60);
}

/* ---------- "event hua ya cancel?" ---------- */
const pastQ = () => events.filter(e => isMine(e) && live(e) && phaseOf(e) === 'confirmed' && e.date && e.date < today() && !e.happened);
function happenedBar(e) {
  if (!pastQ().some(x => x.id === e.id)) return '';
  return `<div class="phase hold">${ic('check')}<div><b>Ye event ho gaya?</b><small>Haan chunne par payment khata mein "milna baqi" mein aa jaye gi. Nahi to ye cancel ho jaye ga.</small><div class="acts"><button class="btn-s fill" data-hap="yes" data-id="${e.id}">Haan, hua</button><button class="btn-s tonal" data-hap="no" data-id="${e.id}">Nahi, cancel</button></div></div></div>`;
}
function showPast() {
  const L = sortDesc(pastQ());
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Kya ye events hue?</div></div><div class="sh-body">
    <p class="hint" style="margin-top:0">Haan chunne par payment khata mein aa jaye gi aur tick lag sake ga. Nahi chunne par event cancel / reject ho jaye ga.</p>
    ${L.length ? L.map((e, i) => `<div class="item pop" style="--i:${Math.min(i, 8)}"><div class="lead">${e.date ? `<b>${new Date(e.date + 'T00:00').getDate()}</b><small>${MS[new Date(e.date + 'T00:00').getMonth()]}</small>` : ic('cal')}</div><div class="ibody"><div class="t">${esc(titleOf(e))}</div>${studioTag(e)}<div class="m"><span class="mi">${e.date ? fmtDate(e.date) : ''}</span></div>
      <div class="acts"><button class="btn-s fill" data-hap="yes" data-id="${e.id}">Haan, hua</button><button class="btn-s tonal" data-hap="no" data-id="${e.id}">Nahi, cancel</button></div></div></div>`).join('') : empty('check', 'Sab ka jawab de diya')}</div>`, 'tall');
}
async function answerHappened(id, yes) {
  const e = events.find(x => x.id === id); if (!e) return;
  const now = new Date().toISOString();
  if (yes) {
    const ev = { ...e, happened: true, updatedAt: now }; events = events.map(x => x.id === id ? ev : x);
    try { await store.save(ev); toast('Theek hai, payment ab khata mein aa gayi'); } catch (er) { toast('Nahi hua: ' + (er.message || er)); }
  } else {
    events = events.map(x => x.id === id ? { ...x, phase: 'cancelled' } : x);
    await setPhase(e, 'cancelled', true);
  }
  if ($('#sheetBody .phase') && editing && editing.id === id) { closeSheet(); return render(); }
  if (sheetOpen() && /Kya ye events hue/.test($('#sheetBody').textContent)) { if (pastQ().length) showPast(); else { closeSheet(); } }
  render();
}

function overlap(a, b) {
  if (!a.start || !b.start) return true;
  const e1 = a.end || '23:59', e2 = b.end || '23:59';
  return a.start < e2 && b.start < e1;
}

/* ================= notifications (bell) ================= */
/* Cloudflare Worker: notification likhne ke baad phone par push bhejne ko kehta hai (app band ho tab bhi) */
const PUSH_URL = 'https://myevent-push.bilalalichaki.workers.dev/';
async function pushPing(ids) {
  if (!PUSH_URL || !store || !store.idToken) return;
  try {
    const t = await store.idToken(); if (!t) return;
    await Promise.all(ids.map(notifId => fetch(PUSH_URL, { method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify({ notifId }), keepalive: true }).catch(() => {})));
  } catch { /* push na gayi to bhi bell mein notification rahe gi */ }
}
const others = ev => (ev.members || []).filter(m => m !== me.email);
async function sendNotif(to, type, text, ev) {
  if (!to.length) return;
  try {
    const ids = [];
    await Promise.all(to.map(x => { const id = 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); ids.push(id); return store.notify({ id, to: x, from: me.email, fromName: me.name, type, eventId: ev ? ev.id : '', title: ev ? titleOf(ev) : (me.studio || ''), date: (ev && ev.date) || '', text, createdAt: new Date().toISOString(), read: false }); }));
    pushPing(ids);
  } catch { /* notification na bheji ja saki, baqi kaam save rahe ga */ }
}
async function notify(ev, type, to) {
  if (!to.length) return;
  const t = titleOf(ev), d = ev.date ? fmtDate(ev.date) : 'tareekh nahi', hd = phaseOf(ev) === 'hold' ? ' (date hold par hai)' : '';
  const nv = ev.kind === 'received' ? `ne ${studioOf(ev) ? studioOf(ev) + ' se ' : ''}crossing li` : ev.kind === 'given' ? `ne ${ev.assigned ? ev.assigned + ' ko ' : ''}crossing di` : 'ne nayi date dali';
  const T = {
    newev: `${me.name} ${nv}: ${t}, ${d}${ev.start ? ', ' + t12(ev.start) : ''}${hd}`,
    invite: `${me.name} ne aap ko ${studioOf(ev) ? studioOf(ev) + ' ka kaam (crossing) diya' : 'crossing di'}: ${t}, ${d}${hd}`,
    watch: `${me.name} ki ${d} ki date ${phaseOf(ev) === 'hold' ? 'hold hai' : 'booked hai'} (${t}). Is din event na lein.`,
    accepted: `${me.name} ne aap ki crossing qubool kar li: ${t}`,
    declined: `${me.name} ne aap ki crossing radd kar di: ${t}`,
    done: `${me.name} ne ${t} pakka kar diya (Done), ${d}`,
    reject: `${me.name} ne ${t} reject kar diya. ${d} khali ho gayi`,
    cancel: `${me.name} ne ${t} cancel kar diya. ${d} khali ho gayi`,
    deleted: `${me.name} ne ${t} dustbin mein daal diya. ${d} khali ho gayi`,
    restored: `${me.name} ne ${t} wapas laga diya, ${d}`,
    update: `${me.name} ne ${t} mein tabdeeli ki: ${d}${ev.start ? ', ' + t12(ev.start) : ''}${ev.venue ? ', ' + ev.venue : ''}`
  }[type];
  await sendNotif(to, type, T, ev);
}

const NIC = { newev: 'add', invite: 'inn', watch: 'hold', accepted: 'check', done: 'check', declined: 'close', reject: 'close', cancel: 'close', deleted: 'close', restored: 'check', update: 'cal', team_add: 'person', team_rm: 'person' };
function showNotifs() {
  const unread = notifs.filter(n => !n.read).length;
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Notifications</div>${unread ? '<button class="btn-text" data-act="readall">Sab parh liye</button>' : ''}</div>
    <div class="sh-body">${notifs.length ? notifs.map(n => `<button class="nitem${n.read ? '' : ' un'}" data-nopen="${n.id}"><span class="ni t-${n.type}">${ic(NIC[n.type] || 'bell')}</span><span class="nt"><b>${esc(n.text)}</b><small>${fmtStamp(n.createdAt)}</small></span>${n.read ? '' : '<i class="dot"></i>'}</button>`).join('') : empty('bell', 'Abhi koi notification nahi')}</div>`, 'tall');
}

function pushLocal(title, body, id, eventId) {
  const LN = Plug('LocalNotifications');
  if (LN) LN.schedule({ notifications: [{ id: hash(id) % 2000000000, title, body, schedule: { at: new Date(Date.now() + 1500), allowWhileIdle: true }, channelId: 'events', ...(eventId ? { actionTypeId: 'INVITE', extra: { eventId } } : {}) }] }).catch(() => {});
  else toast(body);
}
function alertNew() {
  const shown = new Set(jget('me_nshown', []));
  const fresh = notifs.filter(n => !n.read && !shown.has(n.id));
  if (!fresh.length) return;
  fresh.forEach(n => shown.add(n.id)); lsSet('me_nshown', JSON.stringify([...shown].slice(-200)));
  /* push chal rahi ho to jo notification app band / background mein aayi wo FCM pehle hi dikha chuka, dobara nahi */
  const viaPush = lsGet('me_push_ok') === '1', stale = n => viaPush && (document.visibilityState !== 'visible' || Date.now() - new Date(n.createdAt).getTime() > 90000);
  fresh.filter(n => !stale(n)).slice(0, 5).forEach(n => { const ev = n.type === 'invite' && events.find(x => x.id === n.eventId); pushLocal(n.fromName || 'MyEvent', n.text, n.id, ev && pendingIn(ev) ? n.eventId : ''); });
}

async function answerInvite(id, ans) {
  const e = events.find(x => x.id === id); if (!e) return false;
  try { await store.save({ ...e, status: ans }); if (sheetOpen()) closeSheet(); toast(ans === 'accepted' ? 'Crossing qubool kar li' : 'Crossing radd kar di'); await notify({ ...e, status: ans }, ans, others(e)); return true; }
  catch (er) { toast('Nahi hua: ' + (er.message || er)); return false; }
}

/* ================= save / phase ================= */
const membersFor = e => [...new Set([e.ownerEmail, ...team.map(t => t.email), ...(e.inviteeEmail ? [e.inviteeEmail] : []), ...(e.watchers || [])])];
let saving = false;
async function saveForm() {
  if (saving) return;
  if (editing && !isMine(editing)) return;
  const g = id => (($('#' + id) || {}).value || '').trim(), on = id => !!($('#' + id) && $('#' + id).checked);
  const kind = formKind, old = editing, X = kind !== 'personal';
  readProgs(); readHires();
  const hold = on('fHold'), date = g('fDate');
  const checks = {}; CHECKS.forEach((c, i) => { const el = document.querySelector(`[data-ck="${i}"]`); checks[c] = !!(el && el.checked); });
  const hires = FS.hires.filter(h => h.name || h.phone || h.fee).map(h => ({ name: h.name, phone: h.phone, fee: num(h.fee), paid: !!h.paid }));
  const programs = X ? [] : FS.programs, cname = g('fCName'), client = g('fClient'), total = num(g('fTotal'));
  const paidTick = on('fPaid') && !!(old && old.date === date && payOK(old));
  const title = X ? (g('fTitle') || (cname ? cname + (kind === 'given' ? ' ko crossing' : ' ki crossing') : 'Crossing')) : (client || programs.map(p => p.name).join(' + ') || 'Event');
  const ev = {
    id: old ? old.id : 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title, type: X ? '' : (programs[0] ? programs[0].name : ''), date, start: g('fStart'), end: g('fEnd'), venue: g('fVenue'),
    client: X ? (old ? old.client || '' : '') : client, clientPhone: X ? (old ? old.clientPhone || '' : '') : g('fClientNo'), kind,
    ownerEmail: old ? old.ownerEmail : me.email, ownerName: old ? old.ownerName : me.name,
    assigned: kind === 'given' ? cname : (old ? old.assigned || '' : ''), assignedPhone: kind === 'given' ? g('fCPhone') : (old ? old.assignedPhone || '' : ''),
    fromName: kind === 'received' ? cname : (old ? old.fromName || '' : ''), fromContact: kind === 'received' ? g('fCPhone') : (old ? old.fromContact || '' : ''),
    inviteeEmail: old ? old.inviteeEmail || '' : '', status: old ? old.status || '' : (kind === 'received' ? 'accepted' : ''),
    notes: g('fNotes'), checks: X ? (old ? old.checks || {} : {}) : checks, remind: $('#fRemind') ? $('#fRemind').checked : true,
    total: kind === 'given' ? 0 : total, advance: num(g('fAdvance')), crossFee: X ? total : (old ? old.crossFee || 0 : 0),
    programs, services: X ? { photo: on('xPhoto'), video: on('xVideo'), drone: on('xDrone') } : {}, gender: X ? { male: on('xMale'), female: on('xFemale') } : {}, hires,
    hiredName: '', hiredPhone: '', hiredFee: 0, hiredPaid: false,
    phase: hold ? 'hold' : (old && phaseOf(old) === 'cancelled' ? 'cancelled' : 'confirmed'),
    holdUntil: hold ? g('fHoldUntil') : '', watchers: old ? old.watchers || [] : [], watchName: old ? old.watchName || '' : '', watchPhone: old ? old.watchPhone || '' : '',
    studio: old ? old.studio || '' : '',
    paid: kind === 'given' ? (old ? !!old.paid : false) : paidTick, feePaid: kind === 'given' ? paidTick : (old ? !!old.feePaid : false),
    paidBy: old ? old.paidBy || {} : {}, cancelledAt: old ? old.cancelledAt || '' : '',
    happened: !!(old && old.date === date && old.happened), deletedAt: '', deletedBy: '',
    createdAt: old ? old.createdAt : new Date().toISOString(), updatedAt: new Date().toISOString()
  };
  ev.members = membersFor(ev);
  if (kind !== 'given' && ev.date && phaseOf(ev) !== 'cancelled') {
    const clash = events.filter(o => o.id !== ev.id && o.date === ev.date && live(o) && overlap(o, ev));
    if (clash.length) {
      const l = clash.map(c => `&bull; ${esc(titleOf(c))}${phaseOf(c) === 'hold' ? ' [HOLD]' : ''} (${esc(nameOf(c))}${c.start ? ', ' + t12(c.start) : ''})`).join('<br>');
      if (!(await ask(`Is tareekh / waqt par pehle se booking ya hold hai:<br>${l}<br><br>Phir bhi save karun?`, 'Save karo', 'Wapas'))) return;
    }
  }
  saving = true;
  try {
    await store.save(ev);
    closeSheet(); toast('Save ho gaya' + (!old && ev.members.length > 1 ? ', teammates ko bata diya' : ''));
    afterSave(old, ev);
  } catch (er) { toast('Save nahi hua: ' + (er.message || er)); }
  saving = false;
}
async function afterSave(old, ev) {
  const oldM = old ? old.members || [] : [];
  const fresh = ev.members.filter(m => m !== me.email && !oldM.includes(m));
  if (fresh.length) await notify(ev, 'newev', fresh);
  if (old) {
    const keep = ev.members.filter(m => m !== me.email && oldM.includes(m));
    const changed = ['date', 'start', 'end', 'venue', 'title'].some(k => (old[k] || '') !== (ev[k] || '')) || phaseOf(old) !== phaseOf(ev);
    if (keep.length && changed) await notify(ev, 'update', keep);
  }
}

async function setPhase(e, ph, quiet) {
  const was = phaseOf(e);
  const text = ph === 'cancelled' ? (was === 'hold' ? 'Ye hold reject kar dun? Date khali ho jaye gi aur sab ko khabar jaye gi.' : 'Ye event cancel kar dun? Date khali ho jaye gi aur sab ko khabar jaye gi.') : '';
  if (!quiet && text && !(await ask(text, ph === 'cancelled' && was === 'hold' ? 'Reject karo' : 'Cancel karo', 'Nahi'))) return;
  const ev = { ...e, phase: ph, updatedAt: new Date().toISOString(), cancelledAt: ph === 'cancelled' ? new Date().toISOString() : '' };
  try {
    await store.save(ev);
    if (!quiet && sheetOpen()) closeSheet();
    toast(ph === 'confirmed' ? (was === 'hold' ? 'Done! Date pakki ho gayi' : 'Event dobara chalu') : (quiet ? 'Event cancel kar diya' : was === 'hold' ? 'Hold reject, date khali' : 'Event cancel, date khali'));
    await notify(ev, ph === 'confirmed' ? (was === 'hold' ? 'done' : 'update') : (was === 'hold' ? 'reject' : 'cancel'), others(ev));
  } catch (er) { toast('Nahi hua: ' + (er.message || er)); }
}

/* ================= dustbin (30 din) ================= */
const DAY30 = 30 * 864e5;
const trashMine = () => trash.filter(isMine).sort((a, b) => a.deletedAt < b.deletedAt ? 1 : -1);
const daysLeft = e => Math.max(0, Math.ceil((new Date(e.deletedAt).getTime() + DAY30 - Date.now()) / 864e5));
function showTrash() {
  const L = trashMine();
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Dustbin (${L.length})</div></div><div class="sh-body">
    <p class="hint" style="margin-top:0">Delete kiye hue events yahan 30 din tak mehfooz rehte hain, phir khud hat jate hain.</p>
    ${L.length ? L.map((e, i) => `<div class="item past pop" style="--i:${Math.min(i, 8)}"><div class="lead">${e.date ? `<b>${new Date(e.date + 'T00:00').getDate()}</b><small>${MS[new Date(e.date + 'T00:00').getMonth()]}</small>` : ic('cal')}</div><div class="ibody"><div class="t">${esc(titleOf(e))}</div>${studioTag(e)}
      <div class="chips"><span class="chip bad">${daysLeft(e)} din baqi</span>${e.deletedAt ? `<span class="chip">Hata: ${shortDate(e.deletedAt.slice(0, 10))}</span>` : ''}</div>
      <div class="acts"><button class="btn-s fill" data-act="restore" data-id="${e.id}">Wapas lao</button><button class="btn-s tonal" data-act="purge" data-id="${e.id}">Hamesha ke liye hatao</button></div></div></div>`).join('') : empty('check', 'Dustbin khali hai')}</div>`, 'tall');
}
async function softDelete(e) {
  const ev = { ...e, deletedAt: new Date().toISOString(), deletedBy: me.email, updatedAt: new Date().toISOString() };
  try { await store.save(ev); closeSheet(); toast('Dustbin mein chala gaya, 30 din tak wapas aa sakta hai'); await notify(ev, 'deleted', others(ev)); }
  catch (er) { toast('Delete nahi hua: ' + (er.message || er)); }
}
async function restoreEv(id) {
  const e = trash.find(x => x.id === id); if (!e) return;
  const ev = { ...e, deletedAt: '', deletedBy: '', updatedAt: new Date().toISOString(), members: membersFor(e) };
  try { await store.save(ev); trash = trash.filter(x => x.id !== id); events = [...events, ev]; toast('Event wapas aa gaya'); await notify(ev, 'restored', others(ev)); showTrash(); render(); }
  catch (er) { toast('Nahi hua: ' + (er.message || er)); }
}
async function purgeEv(id) {
  if (!(await ask('Ye event hamesha ke liye hata dun? Wapas nahi aaye ga.', 'Hatao', 'Nahi'))) return;
  try { await store.remove(id); trash = trash.filter(x => x.id !== id); showTrash(); } catch (er) { toast('Nahi hua: ' + (er.message || er)); }
}

/* ================= studio aur team ================= */
function askStudio() {
  const d = $('#dlg');
  d.innerHTML = `<div class="dlg pop"><p><b>Apne studio ka naam likhein</b><br><span class="muted">Ye dashboard par aap ke naam ke sath nazar aaye ga.</span></p><input id="stIn" placeholder="Maslan: Star Studio" autocapitalize="words" autocomplete="off"><div class="dlg-b" style="margin-top:12px"><button class="btn-text strong" data-sn="1">Save</button></div></div>`;
  d.classList.remove('hidden');
  d.onclick = async ev => { if (!ev.target.closest('[data-sn]')) return; const n = ($('#stIn').value || '').trim(); if (n.length < 2) return toast('Studio ka naam likhein'); d.classList.add('hidden'); d.onclick = null; await setStudio(n); };
}
async function setStudio(n) {
  me.studio = n; lsSet('me_studio_' + me.email, n);
  try { await store.saveProfile({ email: me.email, name: me.name, studio: n }); } catch { /* baad mein */ }
  setBar(); if (view === 'dash') render();
}
const avatarOf = n => `<span class="avatar sm">${esc(String(n || '?').trim().charAt(0).toUpperCase())}</span>`;
const teamStrip = () => `<div class="team"><div class="avs">${[{ name: me.name }, ...team].slice(0, 5).map(t => avatarOf(t.name)).join('')}</div><div class="tt"><b>${esc(me.studio || 'Mera studio')}</b><small>${team.length ? team.length + ' teammate' + (team.length > 1 ? 's' : '') + ' · sab ko notification jati hai' : 'Teammates add karein'}</small></div><button class="btn-s tonal" data-act="team">${ic('add', 's')}Team</button></div>`;
function saveTeam() {
  lsSet('me_team_' + me.email, JSON.stringify(team));
  try { store.saveProfile({ email: me.email, name: me.name, team }).catch(() => {}); } catch { /* ignore */ }
}
async function syncMembers() {
  const L = events.filter(e => isMine(e) && (!e.date || e.date >= today()));
  for (const e of L) {
    const want = membersFor(e);
    if (want.length === (e.members || []).length && want.every(m => (e.members || []).includes(m))) continue;
    const ev = { ...e, members: want, updatedAt: new Date().toISOString() };
    try { await store.save(ev); } catch { /* ignore */ }
  }
}
function showTeam() {
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Team (${esc(me.studio || 'studio')})</div></div><div class="sh-body">
    <p class="hint" style="margin-top:0">Jo bhi team ka banda event ya crossing dale ga, baqi sab ko notification jaye gi aur event sab ko nazar aaye ga. Sirf wahi banda usay badal sakta hai jis ne dala.</p>
    ${team.length ? team.map(t => `<div class="tmrow">${avatarOf(t.name)}<div><b>${esc(t.name)}</b><small>${t.username ? '@' + esc(t.username) + ' &middot; ' : ''}${esc(t.email)}</small></div><button class="btn-s tonal" data-act="rmteam" data-id="${esc(t.email)}">Hatao</button></div>`).join('') : empty('person', 'Abhi koi teammate nahi')}
    ${sec('Naye member ka login banayen')}
    <p class="hint" style="margin-top:0">Apne banday ka username aur password yahan se banayen. Wo apni app mein isi se login kare ga aur seedha aap ki team mein hoga.</p>
    ${fld('mbName', 'Member ka naam', '', 'autocapitalize="words" autocomplete="off"')}
    ${fld('mbUser', 'Username (a-z, 0-9, . _)', '', 'autocapitalize="none" autocomplete="off" placeholder="maslan: waqas"')}
    ${fld('mbPass', 'Password (kam az kam 6)', '', 'autocapitalize="none" autocomplete="off"')}
    <button class="btn-tonal" data-act="mkmember" style="background:var(--primary);color:var(--on-primary)">${ic('add', 's')}Member ka account banao</button>
    ${sec('Pehle se MyEvent wala teammate')}
    ${fld('tmIn', 'Username, email ya phone (jis ke paas MyEvent hai)', '', 'autocapitalize="none" placeholder="@behan, behan@email.com ya 0300..." data-who="tmIn|tmPh|hTeam"')}
    <input type="hidden" id="tmPh">
    <div class="who hidden" id="who_hTeam"></div><p class="hint" id="hTeam"></p>
    <button class="btn-tonal pick" data-pick="tmNm|tmPh|tmIn|hTeam">${ic('person', 's')}Phone ke contacts se chunein</button>
    <button class="btn-tonal" data-act="addteam" style="background:var(--primary);color:var(--on-primary)">${ic('add', 's')} Team mein add karo</button>
  </div>`, 'tall');
  setTimeout(whoAll, 60);
}
async function makeMember() {
  const name = val('mbName').trim(), user = cleanUser(val('mbUser')), pass = val('mbPass');
  if (!name) return toast('Member ka naam likhein');
  if (!user) return toast('Username 3-20 harf ka ho: a-z, 0-9, . ya _');
  if (pass.length < 6) return toast('Password kam az kam 6 harf ka rakhein');
  if (!me.studio) return toast('Pehle Settings mein studio ka naam likhein');
  const b = document.querySelector('[data-act=mkmember]'); if (b) { b.disabled = true; b.textContent = 'Account ban raha hai...'; }
  try {
    const m = await store.createMember({ name, username: user, pass, studio: me.studio, admin: { email: me.email, name: me.name, username: lsGet('me_username', '') } });
    team = [...team, { email: m.email, name: m.name, username: m.username }]; saveTeam();
    await sendNotif([m.email], 'team_add', `${me.name} ne aap ko ${me.studio} ki team mein add kiya.`, null);
    syncMembers(); showTeam(); render();
    ask(`<b>${esc(name)} ka account ban gaya.</b><br>Username: <b>${esc(user)}</b><br>Password: <b>${esc(pass)}</b><br><span class="muted">Ye dono us ko de dein. Wo MyEvent mein isi se login kare ga.</span>`, 'Theek hai', 'Band karo');
  } catch (er) {
    if (b) { b.disabled = false; b.textContent = 'Member ka account banao'; }
    const c = String((er && er.code) || ''), msg = String((er && er.message) || '');
    toast(/permission/i.test(c + msg) ? 'Firebase Rules publish karein' : c === 'auth/weak-password' ? 'Password kamzor hai' : msg.length < 80 ? msg : 'Account nahi ban saka');
  }
}
async function addTeam() {
  const raw = val('tmIn') || val('tmPh'); if (!raw) return toast('Username, email ya number likhein');
  const f = await whoFind(raw);
  if (!f) return toast('Is ka MyEvent account nahi mila. Pehle us se account banwayen');
  if (f.self) return toast('Ye aap khud hain');
  if (team.some(t => t.email === f.email)) return toast('Ye pehle se team mein hain');
  team = [...team, { email: f.email, name: f.name || f.username || f.email, username: f.username || '' }];
  saveTeam(); toast((f.name || f.username || 'Teammate') + ' team mein add ho gaye');
  await sendNotif([f.email], 'team_add', `${me.name} ne aap ko ${me.studio ? me.studio + ' ki ' : 'apni '}team mein add kiya. Ab ek doosre ke events nazar aayen ge.`, null);
  syncMembers(); showTeam(); render();
}
async function rmTeam(email) {
  const t = team.find(x => x.email === email); if (!t) return;
  if (!(await ask(`${esc(t.name)} ko team se hata dun? Naye events un ko nazar nahi aayen ge.`, 'Hatao', 'Nahi'))) return;
  team = team.filter(x => x.email !== email); saveTeam();
  await sendNotif([email], 'team_rm', `${me.name} ne aap ko apni team se hata diya.`, null);
  syncMembers(); showTeam(); render();
}
function processTeamNotifs() {
  const done = new Set(jget('me_tdone', [])); let ch = false;
  notifs.filter(n => (n.type === 'team_add' || n.type === 'team_rm') && !done.has(n.id)).sort((a, b) => a.createdAt < b.createdAt ? -1 : 1).forEach(n => {
    done.add(n.id);
    if (n.type === 'team_add' && !team.some(t => t.email === n.from)) { team = [...team, { email: n.from, name: n.fromName || n.from, username: '' }]; ch = true; }
    if (n.type === 'team_rm' && team.some(t => t.email === n.from)) { team = team.filter(t => t.email !== n.from); ch = true; }
  });
  lsSet('me_tdone', JSON.stringify([...done].slice(-100)));
  if (ch) { saveTeam(); syncMembers(); render(); }
}

async function shareEv(e) {
  const text = `${titleOf(e)}${phaseOf(e) === 'hold' ? ' (HOLD)' : ''}\n${e.date ? fmtDate(e.date) : ''}${e.start ? ', ' + t12(e.start) + (e.end ? ' - ' + t12(e.end) : '') : ''}\n${e.venue ? 'Jagah: ' + e.venue + '\n' : ''}${e.client ? 'Client: ' + e.client + '\n' : ''}${e.notes ? 'Note: ' + e.notes : ''}`.trim();
  try { if (navigator.share) { await navigator.share({ text }); return; } } catch { return; }
  location.href = 'https://wa.me/?text=' + encodeURIComponent(text);
}

/* ================= kisi ko dhoondna (username / email / phone) ================= */
const whoCache = new Map();
async function whoFind(raw) {
  let v = String(raw || '').trim().toLowerCase().replace(/^@/, ''); if (!v) return null;
  if (whoCache.has(v)) return whoCache.get(v);
  let f = null;
  try {
    if (v.includes('@')) f = await store.findUser({ email: v });
    else if (/^\+?[\d\s-]{7,}$/.test(v)) f = await store.findUser({ phone: normPhone(v) });
    else f = await store.findUser({ username: v });
  } catch { f = null; }
  if (f && f.email === me.email) f = { ...f, self: true };
  whoCache.set(v, f); setTimeout(() => whoCache.delete(v), 60000);
  return f;
}
async function whoRefresh(hint) {
  const box = $('#who_' + hint); if (!box) return;
  const inp = document.querySelector(`[data-who$="|${hint}"]`); if (!inp) return;
  const [eid, pid] = inp.dataset.who.split('|');
  const ev = (eid && ($('#' + eid) || {}).value || '').trim(), pv = (($('#' + pid) || {}).value || '').trim();
  const q = ev || (normPhone(pv).length >= 7 ? pv : '');
  if (!q) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  const f = await whoFind(q);
  const cur = (eid && ($('#' + eid) || {}).value || '').trim() || (($('#' + pid) || {}).value || '').trim();
  if (cur !== q && cur) return;
  box.classList.remove('hidden');
  if (f && f.self) { box.className = 'who off'; box.innerHTML = '<span class="avatar sm off">?</span><div><b>Ye aap khud hain</b></div>'; return; }
  if (f) {
    const nm = f.name || f.username || f.email;
    box.className = 'who on';
    box.innerHTML = `<span class="avatar sm">${esc(nm.trim().charAt(0).toUpperCase())}</span><div><b>${esc(nm)}</b><small>${f.username ? '@' + esc(f.username) + ' &middot; ' : ''}${esc(f.email)}</small></div><span class="tag">App mein hain</span>`;
  } else {
    box.className = 'who off';
    box.innerHTML = `<span class="avatar sm off">${ic('person', 's')}</span><div><b>App mein nahi mila</b><small>Sirf contact save hoga, call ya WhatsApp se bata dein</small></div>`;
  }
}
let whoT = 0;
document.addEventListener('input', ev => { if (ev.target.id && ev.target.closest('#sheetBody')) showSug(ev.target);
   const w = ev.target.dataset && ev.target.dataset.who; if (!w) return; clearTimeout(whoT); whoT = setTimeout(() => whoRefresh(w.split('|')[2]), 450); });
const whoAll = () => document.querySelectorAll('#sheetBody [data-who]').forEach(el => whoRefresh(el.dataset.who.split('|')[2]));

/* ================= contacts ================= */
async function pickContact(spec) {
  const [nameId, phoneId, emailId, hintId] = spec.split('|');
  const C = Plug('Contacts'), hint = $('#' + hintId), set = (id, v) => { const el = id && $('#' + id); if (el && v) el.value = v; };
  if (!C) return toast('Contacts sirf phone wale app mein chalte hain. Naam aur number khud likh dein.');
  try {
    let p = await C.checkPermissions();
    if (p.contacts !== 'granted' && p.contacts !== 'limited') p = await C.requestPermissions();
    if (p.contacts !== 'granted' && p.contacts !== 'limited') return toast('Contacts ki ijazat nahi mili. Phone Settings mein MyEvent ko Contacts ki ijazat dein.');
    let c = null;
    try { const r = await C.pickContact({ projection: { name: true, phones: true, emails: true } }); c = (r && r.contact) || null; }
    catch (er0) { if (/cancel/i.test(String((er0 && er0.message) || er0))) return; c = await listPick(C, spec); }
    if (c) await applyContact(c, spec);
  } catch (er) {
    const m = String((er && er.message) || er || '');
    if (!/cancel/i.test(m)) toast('Contact nahi mil saka: ' + m.slice(0, 80));
  }
}

async function applyContact(c, spec) {
  const [nameId, phoneId, emailId, hintId] = spec.split('|'), hint = $('#' + hintId), set = (id, v) => { const el = id && $('#' + id); if (el && v) el.value = v; };
  const name = (c.name && (c.name.display || c.name.given)) || '';
  const phones = (c.phones || []).map(x => x.number).filter(Boolean), emails = (c.emails || []).map(x => (x.address || '').toLowerCase()).filter(Boolean);
  set(nameId, name); set(phoneId, phones[0]);
  let found = null;
  try {
    for (const em of emails) { found = await store.findUser({ email: em }); if (found) break; }
    if (!found) for (const ph of phones) { found = await store.findUser({ phone: normPhone(ph) }); if (found) break; }
  } catch { found = null; }
  if (found && found.email === me.email) found = null;
  if (found) {
    if (emailId) set(emailId, found.email);
    if (hint) { hint.className = 'hint okh'; hint.textContent = `${found.name || name} MyEvent app mein hain. Invite app mein jaye ga aur notification aaye gi.`; }
  } else if (hint) {
    hint.className = 'hint warnh'; hint.textContent = `${name || 'Ye contact'} abhi app mein nahi hain. Sirf contact save hoga. Save ke baad event kholkar Call ya WhatsApp se bata dein.`;
  }
  whoRefresh(hintId);
}

// Phone ka picker na chale to app apni list dikhati hai
async function listPick(C, spec) {
  const r = await C.getContacts({ projection: { name: true, phones: true, emails: true } });
  const all = ((r && r.contacts) || []).filter(x => (x.phones || []).length || (x.emails || []).length)
    .sort((a, b) => String((a.name && a.name.display) || '').localeCompare(String((b.name && b.name.display) || '')));
  if (!all.length) { toast('Phone mein koi contact nahi mila'); return null; }
  return new Promise(res => {
    const old = $('#cpanel'); if (old) old.remove();
    const btn = document.querySelector(`[data-pick="${spec}"]`);
    const box = document.createElement('div'); box.id = 'cpanel'; box.className = 'cpanel';
    box.innerHTML = '<input class="search" id="cpq" placeholder="Naam ya number dhoondein"><div id="cpl"></div>';
    btn.after(box);
    const draw = q => {
      q = q.toLowerCase();
      const L = all.filter(c => !q || (((c.name && c.name.display) || '') + ' ' + (c.phones || []).map(p => p.number).join(' ')).toLowerCase().includes(q)).slice(0, 40);
      $('#cpl').innerHTML = L.map(c => `<button type="button" class="nitem" data-ci="${all.indexOf(c)}"><b>${esc((c.name && c.name.display) || 'Bagair naam')}</b><small>${esc(((c.phones || [])[0] || {}).number || '')}</small></button>`).join('') || '<p class="hint">Kuch nahi mila</p>';
    };
    draw('');
    $('#cpq').addEventListener('input', e => draw(e.target.value));
    $('#cpl').addEventListener('click', e => { const b = e.target.closest('[data-ci]'); if (!b) return; box.remove(); res(all[+b.dataset.ci]); });
  });
}

/* ================= app update (GitHub Releases) ================= */
const REPO = 'Bilalalichaki/MyEvent';
let updShown = false, updLast = 0, updSkip = false;
const RELEASES = `https://github.com/${REPO}/releases/latest`, APK_URL = `https://github.com/${REPO}/releases/latest/download/MyEvent.apk`;
const mb = n => (n / 1048576).toFixed(1);
async function checkUpdate(manual) {
  if (!NATIVE && !manual) return;
  if (updShown) return;
  if (!manual && (updSkip || Date.now() - updLast < 90e3)) return;
  updLast = Date.now();
  const cur = Number(window.APP_BUILD || 0);
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest?t=${Date.now()}`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (!r.ok) throw new Error('x');
    const j = await r.json(), n = parseInt(String(j.tag_name || '').replace(/\D/g, ''), 10) || 0;
    if (n > cur) {
      let seen = 0; try { seen = Number(localStorage.getItem('me_upd_n') || 0); } catch { /* ignore */ }
      if (!manual && seen !== n) { try { localStorage.setItem('me_upd_n', String(n)); } catch { /* ignore */ } pushLocal('MyEvent ka naya update aa gaya', 'Update karne ke liye yahan tap karein', 'upd' + n); }
      showUpdate(cur, n, String(j.body || ''));
    }
    else if (manual) toast('Aap ke paas sab se naya version hai');
  } catch { if (manual) toast('Update check nahi ho saka. Internet check karein'); }
}
function showUpdate(cur, n, body) {
  updShown = true;
  const items = body.split(/\r?\n/).map(x => x.replace(/^\s*(?:[-*]|\d+[.)])\s+/, '').trim()).filter(Boolean);
  const o = document.createElement('div'); o.className = 'upd-scrim'; o.id = 'upd';
  o.innerHTML = `<div class="upd"><div class="upd-h"><span class="upd-ic">${ic('rocket')}</span><div><b>Naya update tayar hai</b><small>MyEvent</small></div></div>
    <div class="upd-v">build ${cur} <span>&rarr;</span> <b>build ${n}</b></div>
    <div class="upd-t">KYA NAYA HAI</div>
    <ol class="upd-n">${(items.length ? items : ['Behtari aur nayi cheezein']).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    <div id="updP" class="upd-p hidden"><div class="upd-l"><span id="updPt">Download ho raha hai...</span><b id="updPc">0%</b></div><div class="upd-bar"><i id="updBar"></i></div><div class="upd-mb" id="updMb"></div></div>
    <div class="upd-f"><button class="link" id="updGh">${ic('share', 's')}GitHub</button><button class="link" id="updLater">Baad mein</button><button class="btn-s fill" id="updGo">${ic('download', 's')}Update karo</button></div></div>`;
  document.body.appendChild(o);
  const close = () => { o.remove(); updShown = false; };
  $('#updLater').onclick = () => { updSkip = true; close(); };
  $('#updGh').onclick = () => { location.href = RELEASES; };
  const AU = Plug('ApkUpdater'); let busy = false;
  $('#updGo').onclick = async () => {
    if (!AU) { location.href = APK_URL; return; }
    if (busy) return;
    const go = $('#updGo'), set = (t, p, mbt) => { $('#updPt').textContent = t; $('#updPc').textContent = p; $('#updMb').textContent = mbt || ''; };
    try {
      if (go.dataset.ready) { const r = await AU.install(); if (r && r.needsPermission) toast('"Is app ko install karne dein" on karke wapas aayen, phir "Install karo" dabayen'); return; }
      busy = true; go.disabled = true; go.textContent = 'Download ho raha hai...'; $('#updP').classList.remove('hidden'); $('#updLater').classList.add('hidden');
      const h = await AU.addListener('progress', e => { const pc = e.total > 0 ? Math.min(100, Math.round(e.done * 100 / e.total)) : 0; $('#updBar').style.width = pc + '%'; set('Download ho raha hai...', e.total > 0 ? pc + '%' : '', e.total > 0 ? `${mb(e.done)} MB / ${mb(e.total)} MB` : `${mb(e.done)} MB`); });
      await AU.download({ url: APK_URL });
      try { h && h.remove && h.remove(); } catch { /* ignore */ }
      $('#updBar').style.width = '100%'; set('Download mukammal', '100%', 'Ab "Install" dabayen');
      go.disabled = false; go.dataset.ready = '1'; go.innerHTML = ic('download', 's') + 'Install karo'; busy = false;
      const r = await AU.install(); if (r && r.needsPermission) toast('"Is app ko install karne dein" on karke wapas aayen, phir "Install karo" dabayen');
    } catch (er) { busy = false; go.disabled = false; go.textContent = 'Dobara koshish karo'; $('#updLater').classList.remove('hidden'); toast(String((er && er.message) || 'Update nahi ho saka').slice(0, 90)); }
  };
}

/* ================= settings ================= */
const remChips = () => { const cur = remList(), all = [...new Set([...REM_PRE.map(x => x[0]), ...cur])].sort((a, b) => a - b); return all.map(m => `<button type="button" data-rem="${m}" class="${cur.includes(m) ? 'on' : ''}">${cur.includes(m) ? ic('check', 's') : ''}${remLbl(m)}</button>`).join(''); };
function remSave(list) { lsSet('me_rem', JSON.stringify(list)); const c = $('#remChips'); if (c) c.innerHTML = remChips(); schedSig = ''; queueSync(); }
function showSettings() {
  const ini = (me.name || '?').trim().charAt(0).toUpperCase();
  const tb = (k, l) => `<button data-th="${k}" class="${themePref === k ? 'on' : ''}">${l}</button>`;
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Settings</div></div>
    <div class="sh-body">
      <div class="prof"><div class="avatar big">${esc(ini)}</div><div><b>${esc(me.name)}</b><div class="muted">${esc(me.email)}</div></div></div>
      <button class="btn-tonal" data-act="team">${ic('person', 's')} Team members${team.length ? ': ' + team.length : ''}</button>
      ${sec('Studio')}
      ${fld('sStudio', 'Studio ka naam', me.studio || '', 'placeholder="Maslan: Star Studio" autocomplete="off"')}
      <button class="btn-tonal" data-act="savestudio">Studio ka naam save karo</button>
      <button class="btn-tonal" data-act="trash">${ic('close', 's')} Dustbin (${trashMine().length})</button>
      ${sec('Mera username')}
      ${fld('sUser', 'Username (doston ko mujhe dhoondne ke liye)', lsGet('me_username', ''), 'autocapitalize="none" placeholder="maslan: bilal.ali"')}
      <button class="btn-tonal" data-act="saveuser">Username save karo</button>
      ${sec('Mera number')}
      ${fld('sPhone', 'Phone number (doston ko mujhe dhoondne ke liye)', lsGet('me_phone', ''), 'type="tel" inputmode="tel" placeholder="03xx xxxxxxx"')}
      <button class="btn-tonal" data-act="savephone">Number save karo</button>
      ${sec('Battery aur calendar')}
      <button class="btn-tonal" data-act="batt">Battery restriction hatao (reminder pakke)</button>
      <button class="btn-tonal" data-act="calsync" style="margin-top:8px">Events phone ke (Google) Calendar mein save: ${lsGet('me_cal', '1') === '1' && lsGet('me_cal_ok') === '1' ? 'ON' : 'OFF (tap karke on karein)'}</button>
      ${sec('App update')}
      <button class="btn-tonal" data-act="upd">Update check karo</button>
      ${sec('Theme')}
      <div class="seg" id="thSeg" style="margin-top:0">${tb('auto', 'Auto')}${tb('light', 'Light')}${tb('dark', 'Dark')}</div>
      ${sec('Notification ka waqt')}
      <p class="hint" style="margin-top:0">Google Calendar ki tarah chunein ke event se kitna pehle yaad-dehani aaye. Jitne chahein chun lein.</p>
      <div class="remchips" id="remChips">${remChips()}</div>
      <div class="remadd"><input id="remN" type="number" inputmode="numeric" min="1" max="99" placeholder="30"><select id="remU"><option value="1">minute pehle</option><option value="60">ghante pehle</option><option value="1440">din pehle</option></select><button type="button" class="btn-s fill" data-act="remadd">Add</button></div>
      <p class="hint">Jis event mein start time nahi, us ka waqt subah 9 baje maana jata hai.</p>
      <button class="btn-tonal" data-act="testnote">Reminder test karo</button>
      <div class="made">Made by SHeBi-developer</div>
      <button class="btn-del" data-act="logout">Logout</button>
      <div class="ver muted">MyEvent 1.9 (build ${window.APP_BUILD || 0}) ${store && store.mode === 'demo' ? '(demo mode)' : ''}</div>
    </div>`);
}

/* ================= reminders ================= */
const REM_PRE = [[0, 'Event ke waqt'], [10, '10 minute pehle'], [30, '30 minute pehle'], [60, '1 ghanta pehle'], [120, '2 ghante pehle'], [180, '3 ghante pehle'], [720, '12 ghante pehle'], [1440, '1 din pehle'], [2880, '2 din pehle'], [10080, '1 hafta pehle']];
const remList = () => { try { const a = JSON.parse(lsGet('me_rem', '')); if (Array.isArray(a)) return [...new Set(a.map(Number).filter(n => n >= 0 && n <= 20160))].sort((x, y) => y - x).slice(0, 8); } catch { /* default */ } return [1440, 60]; };
const remLbl = m => m === 0 ? 'Event ke waqt' : m % 10080 === 0 ? `${m / 10080} hafta pehle` : m % 1440 === 0 ? `${m / 1440} din pehle` : m % 60 === 0 ? `${m / 60} ghanta pehle` : `${m} minute pehle`;
const remBody = m => m === 0 ? 'Abhi shuru hai' : m === 1440 ? 'Kal ka event' : m > 1440 ? `${Math.round(m / 1440)} din baad event` : `Event ${m % 60 === 0 ? m / 60 + ' ghante' : m + ' minute'} mein`;
function slots(e) {
  if (!e.date || e.remind === false) return [];
  const [y, m, d] = e.date.split('-').map(Number), [sh, sm] = (e.start || '09:00').split(':').map(Number);
  const base = new Date(y, m - 1, d, sh, sm || 0), hold = phaseOf(e) === 'hold';
  const when = e.start ? ` (${t12(e.start)})` : '', at = e.venue ? ` - ${e.venue}` : '', name = (hold ? 'HOLD: ' : '') + titleOf(e);
  const out = remList().map((min, i) => ({ k: i, at: new Date(base.getTime() - min * 60000), title: name, body: `${remBody(min)}${when}${at}` }));
  if (hold && e.holdUntil && canPhase(e)) { const [hy, hm, hd] = e.holdUntil.split('-').map(Number); out.push({ k: 9, at: new Date(hy, hm - 1, hd, 9, 0), title: `Hold ki muddat: ${titleOf(e)}`, body: 'Aaj hold ki aakhri tareekh hai. Done ya Reject karein.' }); }
  return out;
}
window.__slots = slots;
const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const nid = (id, k) => (hash(id) % 190000000) * 10 + k;

let schedSig = '';
async function syncNotifications() {
  const LN = Plug('LocalNotifications'); if (!LN || !me) return;
  const from = Date.now() + 10000, items = [];
  events.filter(e => attending(e) && live(e)).forEach(e => slots(e).forEach(s => {
    if (s.at.getTime() > from) items.push({ id: nid(e.id, s.k), title: s.title, body: s.body, schedule: { at: s.at, allowWhileIdle: true }, channelId: 'events', extra: { id: e.id } });
  }));
  items.sort((a, b) => a.schedule.at - b.schedule.at);
  const lst = items.slice(0, 120);
  const sig = JSON.stringify(lst.map(i => [i.id, +i.schedule.at, i.title, i.body]));
  if (sig === schedSig) return;
  try {
    const p = await LN.getPending();
    const old = ((p && p.notifications) || []).filter(n => !(n.schedule && n.schedule.at) || new Date(n.schedule.at).getTime() > Date.now() + 30000);
    if (old.length) await LN.cancel({ notifications: old.map(n => ({ id: n.id })) });
    if (lst.length) await LN.schedule({ notifications: lst });
    schedSig = sig;
  } catch { /* ignore */ }
}
let syncT = 0;
const queueSync = () => { clearTimeout(syncT); syncT = setTimeout(syncNotifications, 700); };

async function initNative() {
  const LN = Plug('LocalNotifications'); if (!LN) return;
  try {
    await LN.createChannel({ id: 'events', name: 'Event reminders', description: 'Event aur crossing ki yaad-dehani', importance: 4, visibility: 1, vibration: true });
    const p = await LN.checkPermissions();
    if (p.display !== 'granted') await LN.requestPermissions();
    await LN.registerActionTypes({ types: [{ id: 'INVITE', actions: [{ id: 'accept', title: 'Qubool' }, { id: 'decline', title: 'Radd' }] }] });
    LN.addListener('localNotificationActionPerformed', async ev => {
      const id = ev && ev.notification && ev.notification.extra && ev.notification.extra.eventId;
      if (!id || (ev.actionId !== 'accept' && ev.actionId !== 'decline')) return;
      for (let i = 0; i < 30 && !events.some(x => x.id === id); i++) await new Promise(r => setTimeout(r, 500));
      await answerInvite(id, ev.actionId === 'accept' ? 'accepted' : 'declined');
      try { await LN.cancel({ notifications: [{ id: ev.notification.id }] }); } catch { /* ignore */ }
    });
  } catch { /* ignore */ }
  pushSetup();
  setTimeout(batteryAsk, 6000);
}
/* ================= push (FCM): app band ho tab bhi notification ================= */
const tokKey = t => 'k' + hash(t).toString(36);
async function saveToken(on = true) {
  const t = lsGet('me_fcm'); if (!t || !me || !store || !store.setToken) return;
  try { await store.setToken(me.email, tokKey(t), on ? t : null); } catch { /* baad mein */ }
}
async function pushSetup() {
  const PN = Plug('PushNotifications'); if (!PN || !me) return;
  try {
    await PN.addListener('registration', t => { lsSet('me_fcm', t.value); lsSet('me_push_ok', '1'); saveToken(); });
    await PN.addListener('registrationError', () => lsSet('me_push_ok', '0'));
    await PN.addListener('pushNotificationActionPerformed', () => { if (me) showNotifs(); });
    const p = await PN.checkPermissions(); if (p.receive !== 'granted') await PN.requestPermissions();
    await PN.register();
  } catch { lsSet('me_push_ok', '0'); }
}
/* ================= battery ================= */
async function batteryAsk(force) {
  const AU = Plug('ApkUpdater'); if (!AU || !AU.isIgnoringBattery) return;
  try {
    const r = await AU.isIgnoringBattery(); if (r && r.ignoring) { if (force) toast('Battery pehle se Unrestricted hai'); return; }
    if (!force && lsGet('me_batt_asked')) return;
    lsSet('me_batt_asked', '1');
    if (await ask('Reminder aur notification pakke waqt par aane ke liye battery ko "Unrestricted" karna hota hai, warna Android app band kar deta hai. Abhi allow karein?', 'Haan, allow karo', 'Baad mein')) await AU.requestIgnoreBattery();
  } catch { /* ignore */ }
}
/* ================= mobile calendar ================= */
let calBusy = false, calT = 0;
const queueCal = () => { clearTimeout(calT); calT = setTimeout(syncDeviceCalendar, 2500); };
const calSig = e => ['v2', e.date, e.start, e.end, e.title, e.venue, studioOf(e), phaseOf(e)].join('|');
async function calEnable(ask1) {
  const CAL = Plug('CapacitorCalendar'); if (!CAL) return false;
  if (lsGet('me_cal_ok') === '1') return true;
  if (ask1 && lsGet('me_cal_ask')) return false;
  if (ask1) { lsSet('me_cal_ask', '1'); if (!(await ask('Aap ke events (aur teammates ke events) phone ke Google Calendar mein bhi save kar dun?', 'Haan, save karo', 'Nahi'))) return false; }
  try { await CAL.requestFullCalendarAccess(); lsSet('me_cal_ok', '1'); lsSet('me_cal', '1'); return true; }
  catch { lsSet('me_cal_ok', '0'); toast('Calendar ki ijazat nahi mili'); return false; }
}
async function syncDeviceCalendar() {
  const CAL = Plug('CapacitorCalendar'); if (!NATIVE || !CAL || !me || calBusy || lsGet('me_cal', '1') !== '1') return;
  const want = events.filter(e => e.date && phaseOf(e) !== 'cancelled');
  const map = jget('me_calmap', {});
  if (!want.length && !Object.keys(map).length) return;
  if (lsGet('me_cal_ok') !== '1' && !(await calEnable(true))) return;
  calBusy = true;
  try {
    const keep = new Set(want.map(e => e.id)), rm = Object.keys(map).filter(k => !keep.has(k) || map[k].sig !== calSig(events.find(x => x.id === k) || {}));
    for (const k of rm) { try { await CAL.deleteEventsById({ ids: [map[k].id] }); } catch { /* ignore */ } delete map[k]; }
    for (const e of want) {
      if (map[e.id]) continue;
      const d0 = new Date(e.date + 'T' + (e.start || '00:00')), d1 = e.start ? new Date(e.date + 'T' + (e.end || e.start)) : new Date(d0.getTime() + 12 * 3600e3);   // sara din: plugin ka end shamil (inclusive) hota hai, isliye usi din
      if (e.start && d1 <= d0) d1.setTime(d0.getTime() + 2 * 3600e3);
      const r = await CAL.createEvent({ title: (phaseOf(e) === 'hold' ? 'HOLD: ' : '') + (studioOf(e) ? studioOf(e) + ' - ' : '') + titleOf(e), location: e.venue || '', description: `MyEvent${isMine(e) ? '' : ' · ' + nameOf(e) + ' ' + (VERB[e.kind] || '')}${e.client ? '\nClient: ' + e.client + (e.clientPhone ? ' ' + e.clientPhone : '') : ''}${e.notes ? '\n' + e.notes : ''}`, startDate: d0.getTime(), endDate: d1.getTime(), isAllDay: !e.start });
      if (r && r.id) map[e.id] = { id: r.id, sig: calSig(e) };
    }
    lsSet('me_calmap', JSON.stringify(map));
  } catch (er) { if (/permission|denied/i.test(String((er && er.message) || er))) lsSet('me_cal_ok', '0'); }
  calBusy = false;
}

function webReminders() {
  if (NATIVE || !me) return;
  const done = jget('me_notified', {}), now = Date.now();
  events.filter(e => attending(e) && live(e)).forEach(e => slots(e).forEach(s => {
    const k = `${e.id}:${s.k}:${e.date}`, diff = now - s.at.getTime();
    if (diff >= 0 && diff < 180000 && !done[k]) {
      done[k] = 1; lsSet('me_notified', JSON.stringify(done));
      toast(`${s.title}: ${s.body}`);
      if ('Notification' in window && Notification.permission === 'granted') new Notification(s.title, { body: s.body });
    }
  }));
}

async function testNote() {
  const LN = Plug('LocalNotifications');
  if (LN) {
    try {
      await initNative();
      await LN.schedule({ notifications: [{ id: 7, title: 'MyEvent', body: 'Reminder theek chal raha hai', schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true }, channelId: 'events' }] });
      toast('5 second mein notification aaye gi');
    } catch (er) { toast('Notification ki ijazat dein: ' + (er.message || er)); }
  } else if ('Notification' in window) {
    const p = await Notification.requestPermission();
    if (p === 'granted') { new Notification('MyEvent', { body: 'Reminder theek chal raha hai' }); toast('Notification bhej di'); } else toast('Browser ne notification ki ijazat nahi di');
  } else toast('Is device par notification nahi chalti');
}

/* ================= wiring ================= */
document.addEventListener('click', async ev => {
  if (ev.target.closest('a[href]')) return;   // tel:, WhatsApp, Map links
  const t = ev.target.closest('[data-act],[data-ans],[data-ph],[data-open],[data-nopen],[data-day],[data-nav],[data-v],[data-kind],[data-cf],[data-th],[data-pick],[data-kh],[data-stfill],[data-stat],[data-hap],[data-padd],[data-vfill],[data-xk],[data-rem],[data-accp],[data-ktab],[data-gotpay]'); if (!t) return;
  const d = t.dataset;
  if (!store) return toast('Thora ruken, app tayar ho rahi hai');
  if (d.ans) return answerInvite(d.id, d.ans);
  if (d.ph) { const e = events.find(x => x.id === d.id); if (e) await setPhase(e, d.ph); return; }
  if (d.hap) return answerHappened(d.id, d.hap === 'yes');
  if (d.padd) return addProg(d.padd);
  if (d.xk) return setXK(d.xk);
  if (d.rem !== undefined) { const m = Number(d.rem), cur = remList(); return remSave(cur.includes(m) ? cur.filter(x => x !== m) : [...cur, m].sort((a, b) => b - a)); }
  if (d.accp) { lsSet('me_accp', d.accp); return render(); }
  if (d.ktab) { lsSet('me_ktab', d.ktab); return render(); }
  if (d.gotpay) { toast('Payment mil gayi, shukriya'); return setPay(d.gotpay, 'from', true); }
  if (d.act === 'remadd') { const n = parseInt(val('remN'), 10), u = parseInt(($('#remU') || {}).value, 10) || 1, m = n * u; if (!(n > 0) || m > 20160) return toast('Sahi number likhein (zyada se zyada 2 hafte)'); const cur = remList(); if (cur.length >= 8 && !cur.includes(m)) return toast('Zyada se zyada 8 yaad-dehaniyan'); $('#remN').value = ''; return remSave([...new Set([...cur, m])].sort((a, b) => b - a)); }
  if (d.vfill) { const inp = $('#fVenue'); if (inp) { inp.value = d.vfill; const ml = $('#mapLink'); if (ml) ml.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(d.vfill); } const b = $('#vSug'); if (b) b.innerHTML = ''; return; }
  if (d.act === 'addprog') return addProg(val('fProgIn'));
  if (d.act === 'rmprog') { readProgs(); FS.programs.splice(+d.i, 1); return drawProgs(); }
  if (d.act === 'addhire') { readHires(); FS.hires.push({ name: '', phone: '', fee: 0, paid: false }); drawHires(); const x = $('#hn' + (FS.hires.length - 1)); if (x) x.focus(); return; }
  if (d.act === 'rmhire') { readHires(); FS.hires.splice(+d.i, 1); return drawHires(); }
  if (d.act === 'pastask') return showPast();
  if (d.act === 'trash') return showTrash();
  if (d.act === 'restore') return restoreEv(d.id);
  if (d.act === 'purge') return purgeEv(d.id);
  if (d.act === 'summary') return showSummary();
  if (d.act === 'profile') return showSettings();
  if (d.act === 'team') return showTeam();
  if (d.act === 'addteam') return addTeam();
  if (d.act === 'mkmember') return makeMember();
  if (d.act === 'rmteam') return rmTeam(d.id);
  if (d.act === 'savestudio') { const n = val('sStudio'); if (n.length < 2) return toast('Studio ka naam likhein'); await setStudio(n); return toast('Studio ka naam save ho gaya'); }
  if (d.act === 'close') return closeSheet();
  if (d.act === 'picker') return showPicker();
  if (d.act === 'save') return saveForm();
  if (d.act === 'share') return editing && shareEv(editing);
  if (d.act === 'readall') { const ids = notifs.filter(n => !n.read).map(n => n.id); if (ids.length) { try { await store.markRead(ids); } catch { /* ignore */ } } return showNotifs(); }
  if (d.act === 'newst') return showStudioForm();
  if (d.act === 'editst') return showStudioForm(d.id);
  if (d.act === 'savest') return saveStudio(d.id);
  if (d.act === 'delst') { if (await ask('Ye khata hata dun? Events wahin rahen ge.', 'Hatao', 'Nahi')) { try { await store.delStudio(d.id); studios = studios.filter(y => y.id !== d.id); closeSheet(); render(); } catch { toast('Nahi hua'); } } return; }
  if (d.act === 'batt') return batteryAsk(true);
  if (d.act === 'calsync') { if (lsGet('me_cal', '1') === '1' && lsGet('me_cal_ok') === '1') { lsSet('me_cal', '0'); lsSet('me_cal_ok', '0'); toast('Calendar sync band'); } else { lsSet('me_cal', '1'); lsSet('me_cal_ask', '1'); if (await calEnable(false)) { toast('Calendar sync on'); queueCal(); } } return; }
  if (d.act === 'upd') { toast('Check ho raha hai...'); return checkUpdate(true); }
  if (d.act === 'saveuser') {
    const n = cleanUser($('#sUser').value); if (!n) return toast('Username 3 se 20 harf: a-z, 0-9, . _');
    try { await store.claimUsername(me.email, n); lsSet('me_username', n); $('#sUser').value = n; toast('Username save ho gaya: @' + n); }
    catch (er) { const m = String((er && er.code) || (er && er.message) || ''); toast(/permission/i.test(m) ? 'Firebase Rules publish karein' : (er.message || 'Username save nahi hua')); }
    return;
  }
  if (d.act === 'savephone') { const p = ($('#sPhone').value || '').trim(); lsSet('me_phone', p); try { await store.saveProfile({ email: me.email, name: me.name, phone: normPhone(p) }); toast('Number save ho gaya'); } catch (er) { const m = String((er && er.code) || (er && er.message) || ''); toast(/permission/i.test(m) ? 'Number save nahi hua: Firebase Rules publish karein' : 'Number save nahi hua: ' + m.slice(0, 60)); } return; }
  if (d.act === 'del') {
    if (await ask('Ye event dustbin mein daal dun? 30 din tak wapas aa sakta hai.', 'Dustbin mein daalo', 'Nahi')) softDelete(editing);
    return;
  }
  if (d.act === 'logout') { closeSheet(); await saveToken(false); return store.signOut(); }
  if (d.act === 'testnote') return testNote();
  if (d.pick) return pickContact(d.pick);
  if (d.kind) return showForm(null, d.kind === 'cross' ? 'received' : d.kind);
  if (d.th) { themePref = d.th; lsSet('me_theme', d.th); applyTheme(); document.querySelectorAll('#thSeg button').forEach(b => b.classList.toggle('on', b.dataset.th === d.th)); return; }
  if (d.nopen) {
    const n = notifs.find(x => x.id === d.nopen); if (!n) return;
    if (!n.read) { try { await store.markRead([n.id]); } catch { /* ignore */ } n.read = true; updateBell(); }
    if (/^team_/.test(n.type)) return showTeam();
    const e = events.find(x => x.id === n.eventId);
    if (e) showForm(e); else toast('Ye event ab maujood nahi');
    return;
  }
  if (d.cf) { crossF = d.cf; if (d.v) view = 'cross'; return d.v ? setView('cross') : render(); }
  if (d.open) { const e = events.find(x => x.id === d.open); if (e) showForm(e); return; }
  if (d.stfill) { const [nid, pid] = d.stfill.split('|'), a = $('#' + nid), b = pid && $('#' + pid); if (a) a.value = d.n; if (b && d.p && !b.value) b.value = d.p; const bx = t.closest('.stchips'); if (bx) bx.innerHTML = ''; if (a) a.dispatchEvent(new Event('input', { bubbles: true })); return; }
  if (d.kh) return showKhata(d.kh);
  if (d.stat) return showStat(d.stat);
  if (d.day) { calSel = d.day; return render(); }
  if (d.nav) { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + +d.nav, 1); return render(); }
  if (d.v) return setView(d.v);
});

document.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.id === 'fHold') { $('#holdBox').classList.toggle('hidden', !t.checked); return; }
  if (t.id === 'fDate') { const pd = $('#fPaid'), ok = !t.value || !!(editing && payOK({ ...editing, date: t.value })); if (pd) { pd.disabled = !ok; if (!ok) pd.checked = false; const h = $('#fPaidH'); if (h) h.hidden = ok; } return; }
  if (t.dataset.pay) { const [id, role, ix] = t.dataset.pay.split('|'); return setPay(id, role, t.checked, ix); }
  if (t.dataset.paidin && editing) { const ev = { ...editing, paidBy: { ...(editing.paidBy || {}), [me.email]: t.checked }, updatedAt: new Date().toISOString() }; editing = ev; try { await store.save(ev); } catch { /* ignore */ } return; }
  if (t.dataset.ck === undefined || !editing) return;
  const checks = {}; CHECKS.forEach((c, i) => { const el = document.querySelector(`[data-ck="${i}"]`); checks[c] = !!(el && el.checked); });
  const n = Object.values(checks).filter(Boolean).length; const cnt = $('#ckCnt'); if (cnt) cnt.textContent = `${n}/${CHECKS.length}`;
  editing = { ...editing, checks };
  try { await store.save(editing); } catch { /* ignore */ }
});
document.addEventListener('input', ev => {
  const id = ev.target.id;
  if (id === 'fTotal' || id === 'fAdvance') calcRem();
  else if (id === 'fVenue') venueSearch(ev.target.value);
  if (id !== 'qIn') return;
  qs[view] = ev.target.value;
  const l = $('#lst'); if (l) l.innerHTML = view === 'cross' ? crossList() : view === 'khata' ? khataList() : mineList();
});

let tX = 0, tY = 0;
$('#view').addEventListener('touchstart', e => { tX = e.touches[0].clientX; tY = e.touches[0].clientY; }, { passive: true });
$('#view').addEventListener('touchend', e => {
  if (view === 'khata') { const dx = e.changedTouches[0].clientX - tX, dy = e.changedTouches[0].clientY - tY; if (Math.abs(dx) < 60 || Math.abs(dy) > 50) return; const ks = KTAB.map(x => x[0]), c = curKt(), n = ks[Math.max(0, Math.min(ks.length - 1, ks.indexOf(c) + (dx < 0 ? 1 : -1)))]; if (n !== c) { lsSet('me_ktab', n); render(); const l = $('#lst'); if (l) { l.classList.add(dx < 0 ? 'sl' : 'sr'); setTimeout(() => l.classList.remove('sl', 'sr'), 320); } } return; }
  if (view !== 'cal') return;
  const dx = e.changedTouches[0].clientX - tX, dy = e.changedTouches[0].clientY - tY;
  if (Math.abs(dx) < 70 || Math.abs(dy) > 60) return;
  calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + (dx < 0 ? 1 : -1), 1); calSel = null; render();
  const c = $('.cal'); if (c) { c.classList.add(dx < 0 ? 'sl' : 'sr'); setTimeout(() => c.classList.remove('sl', 'sr'), 320); }
}, { passive: true });

$('#fab').onclick = () => { if (store) showPicker(); };
let fabT = 0, fabTop = 0;
const fabShow = () => { const f = $('#fab'); f.classList.remove('mini'); clearTimeout(fabT); fabT = setTimeout(() => f.classList.add('mini'), 3200); };
fabShow();
$('#view').addEventListener('scroll', () => { const f = $('#fab'), t = $('#view').scrollTop; clearTimeout(fabT); if (t > fabTop + 8 && t > 60) f.classList.add('mini'); else if (t < fabTop - 8 || t < 20) f.classList.remove('mini'); fabTop = t; }, { passive: true });
$('#btnAvatar').onclick = () => { if (store) showSettings(); };
$('#btnBell').onclick = () => showNotifs();
setInterval(() => { if (!document.hidden) rotTick(); }, 5000);
$('#sheet').addEventListener('click', ev => { if (ev.target.id === 'sheet') closeSheet(); });
$('#view').addEventListener('scroll', () => $('#appbar').classList.toggle('scrolled', $('#view').scrollTop > 4), { passive: true });
if (NATIVE) document.addEventListener('contextmenu', e => e.preventDefault());

/* auth */
let authMode = 'in';
function setAuthMode(m) {
  authMode = m;
  $('#tabIn').classList.toggle('on', m === 'in'); $('#tabUp').classList.toggle('on', m === 'up');
  $('#aNameWrap').classList.toggle('hidden', m === 'in'); $('#aStudioWrap').classList.toggle('hidden', m === 'in'); $('#aUserWrap').classList.toggle('hidden', m === 'in');
  $('#btnAuth').textContent = m === 'in' ? 'Login' : 'Account banao';
  $('#aPass').autocomplete = m === 'in' ? 'current-password' : 'new-password';
  $('#aErr').textContent = '';
}
$('#tabIn').onclick = () => setAuthMode('in');
$('#tabUp').onclick = () => setAuthMode('up');
const cleanUser = v => { v = String(v || '').trim().toLowerCase().replace(/^@/, ''); return /^[a-z0-9._]{3,20}$/.test(v) ? v : ''; };
const AUTH_ERR = {
  'auth/invalid-credential': 'Email ya password ghalat hai', 'auth/wrong-password': 'Email ya password ghalat hai', 'auth/user-not-found': 'Ye account mojood nahi',
  'auth/email-already-in-use': 'Ye email pehle se mojood hai', 'auth/weak-password': 'Password kam az kam 6 harf ka rakhein', 'auth/invalid-email': 'Email sahi nahi hai',
  'auth/network-request-failed': 'Internet check karein', 'auth/too-many-requests': 'Bohat koshishen ho gayin, thori der baad try karein', 'auth/operation-not-allowed': 'Firebase mein Email/Password login on nahi hai'
};
$('#btnAuth').onclick = async () => {
  if (!store) return ($('#aErr').textContent = 'Thora ruken, app tayar ho rahi hai');
  const name = $('#aName').value.trim(), email = $('#aEmail').value.trim().toLowerCase(), pass = $('#aPass').value, b = $('#btnAuth');
  $('#aErr').textContent = '';
  if (!email || pass.length < 6) return ($('#aErr').textContent = 'Email ya username aur kam az kam 6 harf ka password likhein');
  if (authMode === 'up' && !email.includes('@')) return ($('#aErr').textContent = 'Sahi email likhein');
  if (authMode === 'up' && !name) return ($('#aErr').textContent = 'Apna naam bhi likhein');
  const studio = authMode === 'up' ? $('#aStudio').value.trim() : '';
  if (authMode === 'up' && studio.length < 2) return ($('#aErr').textContent = 'Studio ka naam likhein');
  const uname = authMode === 'up' ? cleanUser($('#aUser').value) : '';
  if (authMode === 'up' && !uname) return ($('#aErr').textContent = 'Username 3 se 20 harf ka ho: a-z, 0-9, . _');
  b.disabled = true;
  try { if (authMode === 'up') { lsSet('me_username', uname); lsSet('me_studio_' + email, studio); } authMode === 'up' ? await store.signUp(name, email, pass, uname, studio) : await store.signIn(email, pass); }
  catch (er) { $('#aErr').textContent = AUTH_ERR[er.code] || (er.message || 'Kuch masla hua').replace('Firebase: ', ''); }
  b.disabled = false;
};
['aName', 'aStudio', 'aUser', 'aEmail', 'aPass'].forEach(id => { const el = $('#' + id); if (el) el.addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnAuth').click(); }); });

/* user session (cached UI pehle, server baad mein: tez start) */
let unsubE = () => {}, unsubN = () => {}, unsubS = () => {}, nativeInit = false;
function showAuth() {
  me = null; events = []; allEv = []; trash = []; team = []; evSig = ''; pastShown = false; notifs = []; schedSig = '';
  try { unsubE(); } catch { /* ignore */ } try { unsubN(); } catch { /* ignore */ } try { unsubS(); } catch { /* ignore */ } unsubE = unsubN = unsubS = () => {}; studios = [];
  lsDel('me_user');
  $('#auth').classList.remove('hidden'); $('#app').classList.add('hidden'); closeSheet();
  const LN = Plug('LocalNotifications');
  if (LN) LN.getPending().then(p => p.notifications && p.notifications.length && LN.cancel({ notifications: p.notifications.map(n => ({ id: n.id })) })).catch(() => {});
}
function showUser(u) {
  const first = !me || me.email !== u.email;
  me = { ...u, studio: lsGet('me_studio_' + u.email, ''), role: lsGet('me_role_' + u.email, 'admin') };
  $('#auth').classList.add('hidden'); $('#app').classList.remove('hidden');
  if (first) {
    team = jget('me_team_' + u.email, []); evSig = '';
    allEv = jget('me_ev_' + u.email, []).map(norm).filter(e => (e.members || []).includes(u.email)); events = allEv.filter(e => !e.deletedAt); trash = allEv.filter(e => e.deletedAt);
    notifs = []; setView('dash');
  } else setBar();
}
let rq = 0;
const schedRender = () => { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; render(); }); };
function applyEvents(l, u) {
  const all = l.map(norm).filter(e => (e.members || []).includes(u.email)), sig = JSON.stringify(all);
  if (sig === evSig) return;
  evSig = sig; allEv = all; events = all.filter(e => !e.deletedAt); trash = all.filter(e => e.deletedAt);
  lsSet('me_ev_' + u.email, sig);
  all.filter(e => e.deletedAt && e.ownerEmail === u.email && Date.now() - new Date(e.deletedAt).getTime() > DAY30).forEach(e => { try { Promise.resolve(store.remove(e.id)).catch(() => {}); } catch { /* ignore */ } });
  schedRender(); queueSync(); webReminders(); queueCal();
  if (!pastShown && pastQ().length) { pastShown = true; setTimeout(() => { if (me && !sheetOpen() && $('#dlg').classList.contains('hidden') && pastQ().length) showPast(); }, 1800); }
}
async function loadProfile(u) {
  try {
    const p = await store.getProfile(u.email);
    if (p) {
      if (p.role && p.role !== me.role) { me.role = p.role; lsSet('me_role_' + u.email, p.role); }
      if (p.studio && p.studio !== me.studio) { me.studio = p.studio; lsSet('me_studio_' + u.email, p.studio); }
      if (Array.isArray(p.team) && JSON.stringify(p.team) !== JSON.stringify(team)) { team = p.team; lsSet('me_team_' + u.email, JSON.stringify(team)); }
      if (p.username) lsSet('me_username', p.username);
      if (p.phone && !lsGet('me_phone')) lsSet('me_phone', p.phone);
    }
  } catch { /* offline: purana data chalta rahe ga */ }
  if (!me || me.email !== u.email) return;
  setBar(); render();
  if (!me.studio) askStudio();
  const prof = { email: u.email, name: u.name }, ph = normPhone(lsGet('me_phone', ''));
  if (ph) prof.phone = ph; if (me.studio) prof.studio = me.studio;
  try { store.saveProfile(prof).catch(() => {}); } catch { /* ignore */ }
}
function connect(u) {
  try { unsubE(); } catch { /* ignore */ } try { unsubN(); } catch { /* ignore */ }
  lsSet('me_user', JSON.stringify({ email: u.email, name: u.name }));
  unsubE = store.onEvents(l => applyEvents(l, u), er => toast(er && er.code === 'permission-denied' ? 'Database ki ijazat nahi mili. Firestore Rules publish karein.' : 'Data load nahi hua')) || (() => {});
  try { studios = JSON.parse(lsGet('me_st_' + u.email, '[]')) || []; } catch { studios = []; }
  unsubS = (store.onStudios && store.onStudios(l => { studios = l; lsSet('me_st_' + u.email, JSON.stringify(l)); if (view === 'khata') render(); }, () => {})) || (() => {});
  unsubN = store.onNotifs(l => { notifs = l.filter(n => n.to === u.email).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1); updateBell(); alertNew(); processTeamNotifs(); }, () => {}) || (() => {});
  loadProfile(u);
  if (NATIVE && !nativeInit) { nativeInit = true; initNative(); }
  else if (NATIVE) saveToken();
  else if (!NATIVE && 'Notification' in window && Notification.permission === 'default') { try { Notification.requestPermission(); } catch { /* ignore */ } }
}
function onUser(u) {
  $('#boot').classList.add('hidden');
  if (!u) return showAuth();
  showUser(u); connect(u);
}

(async () => {
  applyTheme(); hydrate();
  const cu = firebaseConfig ? jget('me_user', null) : null;
  if (cu && cu.email) { showUser(cu); $('#boot').classList.add('hidden'); }   // pehle purana data foran dikhao
  try { store = firebaseConfig ? await firebaseStore() : localStore(); }
  catch { store = localStore(); toast('Firebase load nahi hua, demo mode chal raha hai'); }
  if (store.mode === 'demo') { const n = $('#modeNote'); n.textContent = 'Demo mode: data sirf isi device par rahe ga. Alag phones par chalane ke liye firebase-config.js bharein.'; n.classList.remove('hidden'); }
  store.onAuth(onUser);
  setTimeout(() => checkUpdate(false), 2500);
  setInterval(() => { webReminders(); if (me && view === 'dash' && !sheetOpen()) render(); }, 30000);
  const App = Plug('App');
  if (App && App.addListener) App.addListener('appStateChange', st => { if (st && st.isActive) setTimeout(() => checkUpdate(false), 1200); });
  if (App && App.addListener) App.addListener('backButton', () => {
    const dl = $('#dlg');
    if (!dl.classList.contains('hidden')) { const c = dl.querySelector('[data-d="0"]'); if (c) c.click(); return; }
    if (sheetOpen()) return closeSheet();
    if (me && view !== 'dash') return setView('dash');
    if (App.exitApp) App.exitApp();
  });
})();
