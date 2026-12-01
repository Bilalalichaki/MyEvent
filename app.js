import { firebaseConfig } from './firebase-config.js';

/* ================= basics ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const Plug = n => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[n]) || null;
if (NATIVE) document.documentElement.classList.add('native');
const lsGet = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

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
  out: 'M9 5v2h6.59L4 18.59 5.41 20 17 8.41V15h2V5z'
};
const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
const hydrate = () => document.querySelectorAll('i[data-ic]').forEach(el => { el.outerHTML = ic(el.dataset.ic); });

const MONTHS = ['Janwari', 'Farwari', 'March', 'April', 'May', 'June', 'July', 'August', 'Sitambar', 'Aktoobar', 'Novambar', 'Disambar'];
const MS = ['Jan', 'Far', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sit', 'Akt', 'Nov', 'Dis'];
const DAYS = ['Itwar', 'Peer', 'Mangal', 'Budh', 'Jumerat', 'Juma', 'Hafta'];
const TYPES = ['Nikah', 'Mehndi', 'Barat', 'Walima', 'Pre-wedding shoot', 'Engagement', 'Bridal portrait', 'Dosra event'];
const CHECKS = ['Camera + lenses', 'Extra batteries', 'Memory cards', 'Flash / lights', 'Drone', 'Gimbal / video', 'Shot list (couple, family)', 'Ring aur dress details', 'Advance / payment', 'Backup storage'];
const KINDS = {
  personal: { label: 'Mera apna event', sub: 'Ye event mere paas hai', icon: 'camera' },
  received: { label: 'Mujhe crossing mili hai', sub: 'Kisi ne mujhe ye event diya hai', icon: 'inn' },
  given: { label: 'Crossing dena hai', sub: 'Mera event kisi aur ko bhejna hai', icon: 'out' }
};

let store, me = null, events = [], view = 'dash', crossF = 'in', calMonth = new Date(), calSel = null, editing = null, formKind = 'personal', themePref = lsGet('me_theme', 'auto');

/* ================= theme ================= */
const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
function applyTheme() {
  const dark = themePref === 'dark' || (themePref === 'auto' && mq && mq.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', dark ? '#131314' : '#ffffff');
  try { const sb = Plug('StatusBar'); if (sb) sb.setStyle({ style: dark ? 'DARK' : 'LIGHT' }); } catch { /* ignore */ }
}
if (mq && mq.addEventListener) mq.addEventListener('change', applyTheme);

/* ================= stores ================= */
function localStore() {
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  let authCb = () => {}, evCb = () => {};
  const emit = () => evCb(get('me_events', []));
  addEventListener('storage', emit);
  return {
    mode: 'demo',
    onAuth(cb) { authCb = cb; const s = get('me_session', null); const u = s && get('me_users', {})[s]; cb(u ? { email: s, name: u.name } : null); },
    async signUp(name, email, pass) {
      const u = get('me_users', {}); if (u[email]) throw new Error('Ye email pehle se mojood hai');
      u[email] = { name, pass }; set('me_users', u); set('me_session', email); authCb({ email, name });
    },
    async signIn(email, pass) {
      const u = get('me_users', {})[email]; if (!u || u.pass !== pass) throw new Error('Email ya password ghalat hai');
      set('me_session', email); authCb({ email, name: u.name });
    },
    async signOut() { localStorage.removeItem('me_session'); authCb(null); },
    onEvents(cb) { evCb = cb; emit(); return () => {}; },
    async save(ev) { const a = get('me_events', []); const i = a.findIndex(x => x.id === ev.id); if (i >= 0) a[i] = ev; else a.push(ev); set('me_events', a); emit(); },
    async remove(id) { set('me_events', get('me_events', []).filter(x => x.id !== id)); emit(); }
  };
}

async function firebaseStore() {
  const V = '10.12.2', base = `https://www.gstatic.com/firebasejs/${V}/`;
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]);
  const app = initializeApp(firebaseConfig), auth = A.getAuth(app);
  let db;
  try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache() }); } catch { db = F.getFirestore(app); }
  let pendingName = '';
  return {
    mode: 'online',
    onAuth(cb) { A.onAuthStateChanged(auth, u => cb(u ? { email: u.email.toLowerCase(), name: u.displayName || pendingName || u.email.split('@')[0] } : null)); },
    async signUp(name, email, pass) { pendingName = name; const c = await A.createUserWithEmailAndPassword(auth, email, pass); await A.updateProfile(c.user, { displayName: name }); },
    async signIn(email, pass) { await A.signInWithEmailAndPassword(auth, email, pass); },
    async signOut() { await A.signOut(auth); },
    onEvents(cb, errCb) {
      const q = F.query(F.collection(db, 'events'), F.where('members', 'array-contains', auth.currentUser.email.toLowerCase()));
      return F.onSnapshot(q, s => cb(s.docs.map(d => d.data())), er => errCb && errCb(er));
    },
    async save(ev) { await F.setDoc(F.doc(db, 'events', ev.id), ev); },
    async remove(id) { await F.deleteDoc(F.doc(db, 'events', id)); }
  };
}

/* ================= helpers ================= */
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => ymd(new Date());
const fmtDate = d => { const x = new Date(d + 'T00:00'); return `${DAYS[x.getDay()]}, ${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}`; };
const fmtStamp = iso => { const x = new Date(iso); if (isNaN(x)) return ''; return `${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}, ${t12(`${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`)}`; };
const t12 = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; };
const dayDiff = e => Math.round((new Date(e.date + 'T00:00') - new Date(today() + 'T00:00')) / 864e5);
const nameOf = e => e.ownerEmail === me.email ? 'Aap' : (e.ownerName || e.ownerEmail);
const titleOf = e => e.title || e.type || 'Event';
const norm = e => ({ ...e, kind: e.kind === 'crossing' ? 'given' : (e.kind || 'personal') });

const isMine = e => e.ownerEmail === me.email;
const isIn = e => e.kind === 'received' ? isMine(e) : (e.inviteeEmail === me.email && !isMine(e));
const isOut = e => isMine(e) && e.kind === 'given';
const isPersonal = e => isMine(e) && e.kind === 'personal';
const pendingIn = e => isIn(e) && !isMine(e) && (!e.status || e.status === 'pending');
const attending = e => isPersonal(e) || (isIn(e) && (isMine(e) || e.status === 'accepted'));
const isUp = e => !e.date || e.date >= today();
const key = e => e.date ? e.date + ' ' + (e.start || '00:00') : '9999';
const sortUp = l => [...l].sort((a, b) => key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
const sortDesc = l => [...l].sort((a, b) => key(a) < key(b) ? 1 : key(a) > key(b) ? -1 : 0);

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
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 2800); }

function ask(text, ok = 'Haan', cancel = 'Nahi') {
  return new Promise(res => {
    const d = $('#dlg');
    d.innerHTML = `<div class="dlg pop"><p>${text}</p><div class="dlg-b"><button class="btn-text" data-d="0">${cancel}</button><button class="btn-text strong" data-d="1">${ok}</button></div></div>`;
    d.classList.remove('hidden');
    d.onclick = ev => { const b = ev.target.closest('[data-d]'); if (!b) return; d.classList.add('hidden'); d.onclick = null; res(b.dataset.d === '1'); };
  });
}

/* ================= render: lists ================= */
const sec = (t, r = '') => `<div class="sec"><span>${t}</span>${r}</div>`;
const empty = (icon, text) => `<div class="empty">${ic(icon, 'big')}<div>${text}</div></div>`;

function evItem(e, i = 0, acts = false, past = false) {
  const d = e.date ? new Date(e.date + 'T00:00') : null;
  const lead = d ? `<b>${d.getDate()}</b><small>${MS[d.getMonth()]}</small>` : ic('cal');
  const incoming = isIn(e) && !isMine(e);
  const meta = [];
  if (e.start) meta.push(`<span class="mi">${ic('clock', 's')}${t12(e.start)}${e.end ? ' – ' + t12(e.end) : ''}</span>`);
  if (e.venue) meta.push(`<span class="mi">${ic('pin', 's')}${esc(e.venue)}</span>`);
  const chips = [];
  if (e.title && e.type) chips.push(`<span class="chip pri">${esc(e.type)}</span>`);
  if (!e.date) chips.push('<span class="chip">Tareekh nahi</span>');
  if (incoming) chips.push(`<span class="chip">${ic('inn', 's')}${esc(nameOf(e))} ki taraf se</span>`);
  if (e.kind === 'received' && isMine(e) && e.fromName) chips.push(`<span class="chip">${ic('inn', 's')}${esc(e.fromName)} ki taraf se</span>`);
  if (e.assigned && !incoming) chips.push(`<span class="chip">${ic('person', 's')}${esc(e.assigned)}</span>`);
  if (isOut(e) && e.inviteeEmail) chips.push(`<span class="chip">${esc(e.inviteeEmail)}</span>`);
  const st = e.status;
  if (incoming) chips.push(st === 'accepted' ? '<span class="chip ok">Qubool</span>' : st === 'declined' ? '<span class="chip bad">Radd</span>' : '<span class="chip warn">Jawab ka intezar</span>');
  else if (isOut(e) && e.inviteeEmail) chips.push(st === 'accepted' ? '<span class="chip ok">Unhon ne qubool ki</span>' : st === 'declined' ? '<span class="chip bad">Unhon ne radd ki</span>' : '<span class="chip warn">Jawab ka intezar</span>');
  const done = Object.values(e.checks || {}).filter(Boolean).length;
  if (done) chips.push(`<span class="chip">${ic('check', 's')}${done}/${CHECKS.length}</span>`);
  let a = '';
  if (acts && incoming) {
    if (st !== 'accepted') a += `<button class="btn-s fill" data-ans="accepted" data-id="${e.id}">Qubool</button>`;
    if (st !== 'declined') a += `<button class="btn-s tonal" data-ans="declined" data-id="${e.id}">Radd</button>`;
    a = `<div class="acts">${a}</div>`;
  }
  return `<div class="item k-${e.kind}${past ? ' past' : ''}" style="--i:${Math.min(i, 8)}" data-open="${e.id}">
    <div class="lead">${lead}</div>
    <div class="ibody">
      <div class="t">${esc(titleOf(e))}</div>
      ${meta.length ? `<div class="m">${meta.join('')}</div>` : ''}
      ${chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}
      ${e.createdAt ? `<div class="stamp">Bana: ${fmtStamp(e.createdAt)}</div>` : ''}
      ${a}
    </div>
    <span class="chev">${ic('chev')}</span></div>`;
}

function rDash() {
  const t = today(), agenda = events.filter(e => attending(e) && e.status !== 'declined');
  const wk = ymd(new Date(Date.now() + 6 * 864e5));
  const inc = sortUp(events.filter(e => isIn(e) && e.status !== 'declined' && isUp(e)));
  const pend = events.filter(pendingIn);
  const mineUp = sortUp(events.filter(e => isPersonal(e) && isUp(e)));
  const nx = sortUp(agenda.filter(isUp)).find(e => e.date);
  const stat = (n, l, c) => `<div class="stat" style="--i:${l.length % 4}"><b style="color:${c}">${n}</b><span>${l}</span></div>`;
  return `<div class="stats">
      ${stat(agenda.filter(e => e.date === t).length, 'Aaj ke events', 'var(--primary)')}
      ${stat(agenda.filter(e => e.date && e.date >= t && e.date <= wk).length, 'Is hafte ke events', 'var(--ink)')}
      ${stat(inc.length, 'Meri crossing', 'var(--out)')}
      ${stat(pend.length, 'Jawab ka intezar', 'var(--warn)')}
    </div>
    ${pend.length ? `<button class="alert" data-v="cross">${ic('bell')}<span>${pend.length} crossing ka jawab dena baqi hai</span>${ic('chev')}</button>` : ''}
    ${nx ? `<div class="hero" data-open="${nx.id}"><small>AGLA EVENT</small><div class="h-t">${esc(titleOf(nx))}</div>
      <div class="h-m">${fmtDate(nx.date)}${nx.start ? ' · ' + t12(nx.start) : ''}</div><div class="h-c">${ic('clock', 's')}${countdown(nx)}</div></div>` : ''}
    ${sec('Meri crossing (jahan mujhe jana hai)', inc.length > 4 ? '<button class="link" data-v="cross">Sab dekho</button>' : '')}
    ${inc.length ? inc.slice(0, 4).map((e, i) => evItem(e, i, true)).join('') : empty('swap', 'Abhi koi crossing nahi aayi')}
    ${sec('Mere events', mineUp.length > 4 ? '<button class="link" data-v="mine">Sab dekho</button>' : '')}
    ${mineUp.length ? mineUp.slice(0, 4).map((e, i) => evItem(e, i)).join('') : empty('camera', 'Naya event banane ke liye neeche &ldquo;Naya event&rdquo; dabayein')}`;
}

function rCross() {
  const inn = events.filter(isIn), out = events.filter(isOut);
  const list = crossF === 'in' ? inn : out;
  const up = sortUp(list.filter(isUp)), past = sortDesc(list.filter(e => !isUp(e)));
  return `<div class="seg"><button data-cf="in" class="${crossF === 'in' ? 'on' : ''}">Mujhe mili (${inn.length})</button><button data-cf="out" class="${crossF === 'out' ? 'on' : ''}">Maine di (${out.length})</button></div>
    ${up.length ? up.map((e, i) => evItem(e, i, true)).join('') : empty(crossF === 'in' ? 'inn' : 'out', crossF === 'in' ? 'Koi crossing nahi mili' : 'Aap ne abhi kisi ko crossing nahi di')}
    ${past.length ? sec('Guzre hue') + past.map((e, i) => evItem(e, i, false, true)).join('') : ''}`;
}

function rMine() {
  const l = events.filter(isPersonal), up = sortUp(l.filter(isUp)), past = sortDesc(l.filter(e => !isUp(e)));
  const by = {};
  up.forEach(e => { const k = e.assigned || 'Abhi kisi ko nahi diya'; (by[k] = by[k] || []).push(e); });
  let n = 0;
  return `<div class="muted" style="margin:4px 4px 0;font-size:13px">Har event mein kis ko baithana / bhejna hai, naam ke hisab se.</div>
    ${up.length ? Object.entries(by).map(([k, arr]) => sec(`${esc(k)} (${arr.length})`) + arr.map(e => evItem(e, n++)).join('')).join('') : '<div style="height:12px"></div>' + empty('camera', 'Abhi koi event nahi')}
    ${past.length ? sec('Guzre hue') + past.map((e, i) => evItem(e, i, false, true)).join('') : ''}`;
}

function rCal() {
  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  const first = new Date(y, m, 1).getDay(), total = new Date(y, m + 1, 0).getDate(), t = today();
  let cells = ['It', 'Pe', 'Ma', 'Bu', 'Ju', 'Jm', 'Ha'].map(d => `<div class="dn">${d}</div>`).join('') + '<div class="day out"></div>'.repeat(first);
  for (let d = 1; d <= total; d++) {
    const k = ymd(new Date(y, m, d)), l = events.filter(e => e.date === k && e.status !== 'declined');
    const mix = l.some(e => !isMine(e));
    cells += `<button class="day${l.length ? ' busy' : ''}${mix ? ' mix' : ''}${k === t ? ' today' : ''}${k === calSel ? ' sel' : ''}" data-day="${k}">${d}</button>`;
  }
  const sel = calSel ? sortUp(events.filter(e => e.date === calSel && e.status !== 'declined')) : [];
  return `<div class="cal"><div class="cal-h"><button class="icon-btn" data-nav="-1" aria-label="Pichla mahina">${ic('left')}</button><span>${MONTHS[m]} ${y}</span><button class="icon-btn" data-nav="1" aria-label="Agla mahina">${ic('right')}</button></div>
    <div class="grid">${cells}</div>
    <div class="legend"><span><i style="background:var(--primary)"></i>Meri booking</span><span><i style="background:var(--warn)"></i>Kisi aur ki booking bhi</span></div></div>
    ${calSel ? sec(fmtDate(calSel)) + (sel.length ? sel.map((e, i) => evItem(e, i)).join('') : `<div class="empty">${ic('check', 'big')}<div>Ye tareekh khali hai, koi booking nahi</div></div>`) : sec('Tareekh dabayein') + empty('calm', 'Kisi bhi tareekh par dabayein, pata chal jaye ga ke khali hai ya booked')}`;
}

const TITLES = { dash: null, cross: 'Crossing', mine: 'Mere events', cal: 'Calendar' };
function setBar() {
  if (!me) return;
  const first = (me.name || '').split(' ')[0];
  const n = new Date();
  $('#abSub').textContent = view === 'dash' ? `${DAYS[n.getDay()]}, ${n.getDate()} ${MONTHS[n.getMonth()]} ${n.getFullYear()}` : '';
  $('#abTitle').textContent = view === 'dash' ? `Assalam o Alaikum, ${first}` : TITLES[view];
  $('#btnAvatar').textContent = (me.name || '?').trim().charAt(0).toUpperCase();
}

function render() {
  if (!me) return;
  const fn = { dash: rDash, cross: rCross, mine: rMine, cal: rCal }[view];
  $('#view').innerHTML = fn();
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
  setBar();
}

function setView(v) {
  view = v;
  const el = $('#view'); el.classList.add('enter'); render(); el.scrollTop = 0;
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

function showPicker() {
  editing = null;
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Naya event</div></div>
    <div class="sh-body"><p class="lead-q">Ye kis qism ka event hai?</p>
    ${Object.entries(KINDS).map(([k, v]) => `<button class="opt" data-kind="${k}"><span class="oi k-${k}">${ic(v.icon)}</span><span class="ot"><b>${v.label}</b><small>${v.sub}</small></span>${ic('chev')}</button>`).join('')}
    </div>`);
}

const fld = (id, label, val, attrs = '') => `<label class="f"><span>${label}</span><input id="${id}" value="${esc(val)}" ${attrs}></label>`;

function showForm(e, kind) {
  editing = e || null; formKind = e ? e.kind : kind;
  const own = !e || isMine(e), incoming = e && !own;
  const A = own ? '' : 'disabled';
  const v = (x, d = '') => e ? (e[x] ?? d) : d;
  const K = incoming ? KINDS.received : KINDS[formKind];
  let extra = '';
  if (own) {
    if (formKind === 'personal') extra = fld('fAssigned', 'Kis ko baithana / bhejna hai (naam)', v('assigned'), 'placeholder="Maslan: Ahmed (second shooter)"');
    if (formKind === 'received') extra = fld('fFrom', 'Crossing kis ne di (naam)', v('fromName'), 'placeholder="Maslan: Behan"') + fld('fFromC', 'Us ka phone / email', v('fromContact'), 'placeholder="Zaroori nahi"');
    if (formKind === 'given') extra = fld('fAssigned', 'Kis ko di (naam)', v('assigned'), 'placeholder="Maslan: Behan"') + fld('fInvite', 'Us ki email (app mein bhejne ke liye)', v('inviteeEmail'), 'type="email" inputmode="email" placeholder="behan@email.com"') + '<p class="hint">Email likhne se ye event us ke MyEvent app mein crossing ban kar nazar aaye ga.</p>';
  } else {
    extra = `<div class="kindbar" style="margin-top:14px">${ic('person')}<span>Bhejne wala: ${esc(nameOf(e))}</span></div>`;
  }
  const cur = v('type', '');
  const checks = v('checks', {}) || {};
  const showChecks = formKind !== 'given' || !own;
  const showRem = own && formKind !== 'given';
  const doneN = Object.values(checks).filter(Boolean).length;
  const body = `
    <div class="kindbar k-${incoming ? 'received' : formKind}">${ic(K.icon)}<span>${K.label}</span>${!e ? '<button class="link" data-act="picker">Badlo</button>' : ''}</div>
    ${fld('fTitle', 'Event ka naam', v('title'), `placeholder="Maslan: Ali &amp; Sara ki Barat" ${A}`)}
    <label class="f"><span>Event ki qism</span><select id="fType" ${A}><option value=""${cur ? '' : ' selected'}>Chunein (zaroori nahi)</option>${TYPES.map(t => `<option${t === cur ? ' selected' : ''}>${t}</option>`).join('')}${!cur || TYPES.includes(cur) ? '' : `<option selected>${esc(cur)}</option>`}</select></label>
    ${fld('fDate', 'Tareekh', e ? v('date') : today(), `type="date" ${A}`)}
    <div class="two">${fld('fStart', 'Shuru', v('start'), `type="time" ${A}`)}${fld('fEnd', 'Khatam', v('end'), `type="time" ${A}`)}</div>
    ${fld('fVenue', 'Jagah / Venue', v('venue'), `placeholder="Hall ya address" ${A}`)}
    ${extra}
    ${fld('fClient', 'Client ka naam / number', v('client'), `placeholder="Zaroori nahi" ${A}`)}
    <label class="f"><span>Notes</span><textarea id="fNotes" rows="3" placeholder="Package, advance, khaas hidayat..." ${A}>${esc(v('notes'))}</textarea></label>
    ${showChecks ? `<details class="acc"><summary>Photography checklist <span class="cnt" id="ckCnt">${doneN}/${CHECKS.length}</span></summary><div class="cks">${CHECKS.map((c, i) => `<label class="ck"><input type="checkbox" data-ck="${i}" ${checks[c] ? 'checked' : ''}><span>${c}</span></label>`).join('')}</div></details>` : ''}
    ${showRem ? `<div class="row-sw"><div class="tx"><b>Reminder</b><small>1 din pehle subah 9 baje, phir event wale din raat 12, subah 9 aur dopahar 3 baje</small></div><label class="sw"><input type="checkbox" id="fRemind" ${e && e.remind === false ? '' : 'checked'}><i></i></label></div>` : ''}
    ${incoming ? `<div class="acts" style="margin-top:18px">${e.status !== 'accepted' ? `<button class="btn-s fill" data-ans="accepted" data-id="${e.id}">Qubool karo</button>` : ''}${e.status !== 'declined' ? `<button class="btn-s tonal" data-ans="declined" data-id="${e.id}">Radd karo</button>` : ''}</div>` : ''}
    ${own && e ? '<button class="btn-del" data-act="del">Event delete karo</button>' : ''}`;
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">${e ? (own ? 'Event theek karo' : 'Event ki tafseel') : 'Naya event'}</div>${own ? '<button class="btn-text strong" data-act="save">Save</button>' : ''}</div><div class="sh-body">${body}</div>`, 'tall');
}

function overlap(a, b) {
  if (!a.start || !b.start) return true;
  const e1 = a.end || '23:59', e2 = b.end || '23:59';
  return a.start < e2 && b.start < e1;
}

let saving = false;
async function saveForm() {
  if (saving) return;
  if (editing && !isMine(editing)) return;
  const g = id => (($('#' + id) || {}).value || '').trim();
  const kind = formKind;
  let invite = kind === 'given' ? g('fInvite').toLowerCase() : '', warn = '';
  if (invite && !/^\S+@\S+\.\S+$/.test(invite)) { invite = ''; warn = 'Email sahi nahi thi, is liye crossing app mein nahi bheji.'; }
  else if (invite === me.email) { invite = ''; warn = 'Apni hi email nahi likh sakte.'; }
  const checks = {}; CHECKS.forEach((c, i) => { const el = document.querySelector(`[data-ck="${i}"]`); checks[c] = !!(el && el.checked); });
  const remEl = $('#fRemind');
  const ev = {
    id: editing ? editing.id : 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title: g('fTitle'), type: g('fType'), date: g('fDate'), start: g('fStart'), end: g('fEnd'),
    venue: g('fVenue'), client: g('fClient'), kind,
    ownerEmail: editing ? editing.ownerEmail : me.email, ownerName: editing ? editing.ownerName : me.name,
    assigned: kind === 'received' ? '' : g('fAssigned'), fromName: g('fFrom'), fromContact: g('fFromC'),
    inviteeEmail: invite, notes: g('fNotes'), checks, remind: remEl ? remEl.checked : true,
    status: kind === 'given' ? (invite ? (editing && editing.inviteeEmail === invite ? (editing.status || 'pending') : 'pending') : '') : (kind === 'received' ? 'accepted' : ''),
    createdAt: editing ? editing.createdAt : new Date().toISOString(), updatedAt: new Date().toISOString()
  };
  ev.members = [ev.ownerEmail, ...(invite ? [invite] : [])];
  if (kind !== 'given' && ev.date) {
    const clash = events.filter(o => o.id !== ev.id && o.date === ev.date && o.status !== 'declined' && overlap(o, ev));
    if (clash.length) {
      const list = clash.map(c => `&bull; ${esc(titleOf(c))} (${esc(nameOf(c))}${c.start ? ', ' + t12(c.start) : ''})`).join('<br>');
      if (!(await ask(`Is tareekh / waqt par pehle se booking hai:<br>${list}<br><br>Phir bhi save karun?`, 'Save karo', 'Wapas'))) return;
    }
  }
  saving = true;
  try { await store.save(ev); closeSheet(); toast(warn || 'Save ho gaya'); }
  catch (er) { toast('Save nahi hua: ' + (er.message || er)); }
  saving = false;
}

function showSettings() {
  const ini = (me.name || '?').trim().charAt(0).toUpperCase();
  const tb = (k, l) => `<button data-th="${k}" class="${themePref === k ? 'on' : ''}">${l}</button>`;
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Account</div></div>
    <div class="sh-body">
      <div class="prof"><div class="avatar big">${esc(ini)}</div><div><b>${esc(me.name)}</b><div class="muted">${esc(me.email)}</div></div></div>
      ${sec('Theme')}
      <div class="seg" id="thSeg" style="margin-top:0">${tb('auto', 'Auto')}${tb('light', 'Light')}${tb('dark', 'Dark')}</div>
      ${sec('Reminder ka waqt')}
      <div class="rem"><div>${ic('bell', 's')}Event se 1 din pehle, subah 9 baje</div><div>${ic('bell', 's')}Event wale din, raat 12 baje</div><div>${ic('bell', 's')}Event wale din, subah 9 baje</div><div>${ic('bell', 's')}Event wale din, dopahar 3 baje</div></div>
      <button class="btn-tonal" data-act="testnote">Reminder test karo</button>
      <button class="btn-del" data-act="logout">Logout</button>
      <div class="ver muted">MyEvent 1.1 ${store && store.mode === 'demo' ? '(demo mode)' : ''}</div>
    </div>`);
}

/* ================= reminders ================= */
function slots(e) {
  if (!e.date || e.remind === false) return [];
  const [y, m, d] = e.date.split('-').map(Number);
  const when = e.start ? ` (${t12(e.start)})` : '', at = e.venue ? ` - ${e.venue}` : '';
  const name = titleOf(e);
  return [
    { k: 0, at: new Date(y, m - 1, d - 1, 9, 0), title: name, body: `Kal ka event${when}${at}` },
    { k: 1, at: new Date(y, m - 1, d, 0, 0), title: name, body: `Aaj ka event${when}${at}` },
    { k: 2, at: new Date(y, m - 1, d, 9, 0), title: name, body: `Aaj ka event${when}${at}` },
    { k: 3, at: new Date(y, m - 1, d, 15, 0), title: name, body: `Aaj ka event${when}${at}` }
  ];
}
window.__slots = slots;
const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const nid = (id, k) => (hash(id) % 500000000) * 4 + k;

let schedSig = '';
async function syncNotifications() {
  const LN = Plug('LocalNotifications'); if (!LN || !me) return;
  const from = Date.now() + 10000, items = [];
  events.filter(e => attending(e) && e.status !== 'declined').forEach(e => slots(e).forEach(s => {
    if (s.at.getTime() > from) items.push({ id: nid(e.id, s.k), title: s.title, body: s.body, schedule: { at: s.at, allowWhileIdle: true }, channelId: 'events', extra: { id: e.id } });
  }));
  items.sort((a, b) => a.schedule.at - b.schedule.at);
  const list = items.slice(0, 120);
  const sig = JSON.stringify(list.map(i => [i.id, +i.schedule.at, i.title, i.body]));
  if (sig === schedSig) return;
  try {
    const p = await LN.getPending();
    if (p && p.notifications && p.notifications.length) await LN.cancel({ notifications: p.notifications.map(n => ({ id: n.id })) });
    if (list.length) await LN.schedule({ notifications: list });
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
  } catch { /* ignore */ }
}

function webReminders() {
  if (NATIVE || !me) return;
  const done = (() => { try { return JSON.parse(lsGet('me_notified', '{}')); } catch { return {}; } })();
  const now = Date.now();
  events.filter(e => attending(e) && e.status !== 'declined').forEach(e => slots(e).forEach(s => {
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
  const t = ev.target.closest('[data-act],[data-ans],[data-open],[data-day],[data-nav],[data-v],[data-kind],[data-cf],[data-th]'); if (!t) return;
  const d = t.dataset;
  if (d.ans) {
    const e = events.find(x => x.id === d.id); if (!e) return;
    try { await store.save({ ...e, status: d.ans }); if (sheetOpen()) closeSheet(); toast(d.ans === 'accepted' ? 'Crossing qubool kar li' : 'Crossing radd kar di'); } catch (er) { toast('Nahi hua: ' + (er.message || er)); }
    return;
  }
  if (d.act === 'close') return closeSheet();
  if (d.act === 'picker') return showPicker();
  if (d.act === 'save') return saveForm();
  if (d.act === 'del') {
    if (await ask('Ye event delete kar dun? Wapas nahi aaye ga.', 'Delete karo', 'Nahi')) { try { await store.remove(editing.id); closeSheet(); toast('Delete ho gaya'); } catch (er) { toast('Delete nahi hua: ' + (er.message || er)); } }
    return;
  }
  if (d.act === 'logout') { closeSheet(); return store.signOut(); }
  if (d.act === 'testnote') return testNote();
  if (d.kind) return showForm(null, d.kind);
  if (d.th) { themePref = d.th; lsSet('me_theme', d.th); applyTheme(); document.querySelectorAll('#thSeg button').forEach(b => b.classList.toggle('on', b.dataset.th === d.th)); return; }
  if (d.cf) { crossF = d.cf; return render(); }
  if (d.open) { const e = events.find(x => x.id === d.open); if (e) showForm(e); return; }
  if (d.day) { calSel = d.day; return render(); }
  if (d.nav) { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + +d.nav, 1); return render(); }
  if (d.v) return setView(d.v);
});

document.addEventListener('change', async ev => {
  const t = ev.target; if (t.dataset.ck === undefined || !editing) return;
  const checks = {}; CHECKS.forEach((c, i) => { const el = document.querySelector(`[data-ck="${i}"]`); checks[c] = !!(el && el.checked); });
  const n = Object.values(checks).filter(Boolean).length; const cnt = $('#ckCnt'); if (cnt) cnt.textContent = `${n}/${CHECKS.length}`;
  editing = { ...editing, checks };
  try { await store.save(editing); } catch { /* ignore */ }
});

$('#fab').onclick = showPicker;
$('#btnAvatar').onclick = showSettings;
$('#sheet').addEventListener('click', ev => { if (ev.target.id === 'sheet') closeSheet(); });
$('#view').addEventListener('scroll', () => $('#appbar').classList.toggle('scrolled', $('#view').scrollTop > 4), { passive: true });
if (NATIVE) document.addEventListener('contextmenu', e => e.preventDefault());

/* auth */
let authMode = 'in';
function setAuthMode(m) {
  authMode = m;
  $('#tabIn').classList.toggle('on', m === 'in'); $('#tabUp').classList.toggle('on', m === 'up');
  $('#aNameWrap').classList.toggle('hidden', m === 'in');
  $('#btnAuth').textContent = m === 'in' ? 'Login' : 'Account banao';
  $('#aPass').autocomplete = m === 'in' ? 'current-password' : 'new-password';
  $('#aErr').textContent = '';
}
$('#tabIn').onclick = () => setAuthMode('in');
$('#tabUp').onclick = () => setAuthMode('up');
const AUTH_ERR = {
  'auth/invalid-credential': 'Email ya password ghalat hai', 'auth/wrong-password': 'Email ya password ghalat hai', 'auth/user-not-found': 'Ye account mojood nahi',
  'auth/email-already-in-use': 'Ye email pehle se mojood hai', 'auth/weak-password': 'Password kam az kam 6 harf ka rakhein', 'auth/invalid-email': 'Email sahi nahi hai',
  'auth/network-request-failed': 'Internet check karein', 'auth/too-many-requests': 'Bohat koshishen ho gayin, thori der baad try karein', 'auth/operation-not-allowed': 'Firebase mein Email/Password login on nahi hai'
};
$('#btnAuth').onclick = async () => {
  const name = $('#aName').value.trim(), email = $('#aEmail').value.trim().toLowerCase(), pass = $('#aPass').value, b = $('#btnAuth');
  $('#aErr').textContent = '';
  if (!email || pass.length < 6) return ($('#aErr').textContent = 'Email aur kam az kam 6 harf ka password likhein');
  if (authMode === 'up' && !name) return ($('#aErr').textContent = 'Apna naam bhi likhein');
  b.disabled = true;
  try { authMode === 'up' ? await store.signUp(name, email, pass) : await store.signIn(email, pass); }
  catch (er) { $('#aErr').textContent = AUTH_ERR[er.code] || (er.message || 'Kuch masla hua').replace('Firebase: ', ''); }
  b.disabled = false;
};
['aName', 'aEmail', 'aPass'].forEach(id => $('#' + id).addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnAuth').click(); }));

let unsub = () => {}, nativeInit = false;
function onUser(u) {
  $('#boot').classList.add('hidden');
  me = u; try { unsub(); } catch { /* ignore */ } unsub = () => {};
  $('#auth').classList.toggle('hidden', !!u); $('#app').classList.toggle('hidden', !u);
  if (!u) { events = []; schedSig = ''; closeSheet(); const LN = Plug('LocalNotifications'); if (LN) LN.getPending().then(p => p.notifications && p.notifications.length && LN.cancel({ notifications: p.notifications.map(n => ({ id: n.id })) })).catch(() => {}); return; }
  view = 'dash'; setView('dash');
  if (NATIVE && !nativeInit) { nativeInit = true; initNative(); }
  else if (!NATIVE && 'Notification' in window && Notification.permission === 'default') { try { Notification.requestPermission(); } catch { /* ignore */ } }
  unsub = store.onEvents(list => { events = list.map(norm).filter(e => (e.members || []).includes(u.email)); render(); queueSync(); webReminders(); }, er => toast(er && er.code === 'permission-denied' ? 'Database ki ijazat nahi mili. Firestore Rules publish karein.' : 'Data load nahi hua')) || (() => {});
}

(async () => {
  applyTheme(); hydrate();
  try { store = firebaseConfig ? await firebaseStore() : localStore(); }
  catch { store = localStore(); toast('Firebase load nahi hua, demo mode chal raha hai'); }
  if (store.mode === 'demo') { const n = $('#modeNote'); n.textContent = 'Demo mode: data sirf isi device par rahe ga. Alag phones par chalane ke liye firebase-config.js bharein.'; n.classList.remove('hidden'); }
  store.onAuth(onUser);
  setInterval(() => { webReminders(); if (me && view === 'dash') render(); }, 30000);
  const App = Plug('App');
  if (App && App.addListener) App.addListener('backButton', () => {
    const dl = $('#dlg');
    if (!dl.classList.contains('hidden')) { const c = dl.querySelector('[data-d="0"]'); if (c) c.click(); return; }
    if (sheetOpen()) return closeSheet();
    if (me && view !== 'dash') return setView('dash');
    if (App.exitApp) App.exitApp();
  });
})();
