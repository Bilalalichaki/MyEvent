import { firebaseConfig } from './firebase-config.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MONTHS = ['Janwari','Farwari','March','April','May','June','July','August','Sitambar','Aktoobar','Novambar','Disambar'];
const DAYS = ['Itwar','Peer','Mangal','Budh','Jumerat','Juma','Hafta'];
const TYPES = ['Nikah','Mehndi','Barat','Walima','Pre-wedding shoot','Engagement','Bridal portrait','Dosra event'];
const CHECKS = ['Camera + lenses','Extra batteries','Memory cards','Flash / lights','Drone','Gimbal / video','Shot list (couple, family)','Ring aur dress details','Advance / payment','Backup storage'];

let store, me = null, events = [], view = 'dash', calMonth = new Date(), calSel = null, editing = null;

/* ---------------- STORES ---------------- */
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
    async save(ev) { const a = get('me_events', []); const i = a.findIndex(x => x.id === ev.id); i >= 0 ? a[i] = ev : a.push(ev); set('me_events', a); emit(); },
    async remove(id) { set('me_events', get('me_events', []).filter(x => x.id !== id)); emit(); }
  };
}

async function firebaseStore() {
  const V = '10.12.2', base = `https://www.gstatic.com/firebasejs/${V}/`;
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]);
  const app = initializeApp(firebaseConfig), auth = A.getAuth(app), db = F.getFirestore(app);
  let pendingName = '';
  return {
    mode: 'online',
    onAuth(cb) { A.onAuthStateChanged(auth, u => cb(u ? { email: u.email.toLowerCase(), name: u.displayName || pendingName || u.email.split('@')[0] } : null)); },
    async signUp(name, email, pass) { pendingName = name; const c = await A.createUserWithEmailAndPassword(auth, email, pass); await A.updateProfile(c.user, { displayName: name }); },
    async signIn(email, pass) { await A.signInWithEmailAndPassword(auth, email, pass); },
    async signOut() { await A.signOut(auth); },
    onEvents(cb) {
      const q = F.query(F.collection(db, 'events'), F.where('members', 'array-contains', auth.currentUser.email.toLowerCase()));
      return F.onSnapshot(q, s => cb(s.docs.map(d => d.data())));
    },
    async save(ev) { await F.setDoc(F.doc(db, 'events', ev.id), ev); },
    async remove(id) { await F.deleteDoc(F.doc(db, 'events', id)); }
  };
}

/* ---------------- HELPERS ---------------- */
const when = e => new Date(`${e.date}T${e.start || '09:00'}`);
const mine = () => events.filter(e => e.ownerEmail === me.email);
const crossings = () => events.filter(e => e.inviteeEmail === me.email && e.ownerEmail !== me.email);
const fmtDate = d => { const x = new Date(d + 'T00:00'); return `${DAYS[x.getDay()]}, ${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}`; };
const fmtStamp = iso => { const x = new Date(iso); return `${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}, ${String(x.getHours()).padStart(2,'0')}:${String(x.getMinutes()).padStart(2,'0')}`; };
const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 2600); };
const upcoming = list => list.filter(e => when(e) >= new Date(Date.now() - 3600e3)).sort((a, b) => when(a) - when(b));
const nameOf = e => e.ownerEmail === me.email ? 'Aap' : (e.ownerName || e.ownerEmail);

function countdown(e) {
  const ms = when(e) - Date.now(); if (ms < 0) return 'Chal raha hai / guzar gaya';
  const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4);
  return d ? `${d} din ${h} ghante baqi` : h ? `${h} ghante ${m} minute baqi` : `${m} minute baqi`;
}

/* ---------------- RENDER ---------------- */
function evCard(e, i = 0, acts = false) {
  const d = new Date(e.date + 'T00:00');
  const st = e.status === 'accepted' ? '<span class="tag ok">Qubool</span>' : e.status === 'declined' ? '<span class="tag bad">Radd</span>' : e.kind === 'crossing' ? '<span class="tag warn">Jawab ka intezar</span>' : '';
  const done = Object.values(e.checks || {}).filter(Boolean).length;
  const isIn = e.inviteeEmail === me.email && e.ownerEmail !== me.email;
  return `<div class="ev" style="animation-delay:${i * .06}s" data-open="${e.id}">
    <div class="date"><b>${d.getDate()}</b><small>${MONTHS[d.getMonth()].slice(0, 3)}</small></div>
    <div style="flex:1;min-width:0">
      <div class="t">${esc(e.title)}</div>
      <div class="m">🕒 ${esc(e.start || '--')}${e.end ? ' - ' + esc(e.end) : ''} · 📍 ${esc(e.venue || 'Jagah nahi likhi')}</div>
      <div><span class="tag">${esc(e.type)}</span>${st}
        ${isIn ? `<span class="tag">Bhejne wala: ${esc(nameOf(e))}</span>` : e.inviteeEmail ? `<span class="tag">Bheji: ${esc(e.inviteeEmail)}</span>` : ''}
        ${e.assigned ? `<span class="tag">👤 ${esc(e.assigned)}</span>` : ''}
        <span class="tag">✅ ${done}/${CHECKS.length}</span></div>
      <div class="m">Bana: ${fmtStamp(e.createdAt)}</div>
      ${acts && isIn && e.status !== 'accepted' ? `<div class="acts"><button data-ans="accepted" data-id="${e.id}">Qubool</button><button class="no" data-ans="declined" data-id="${e.id}">Radd</button></div>` : ''}
    </div></div>`;
}

function renderDash() {
  const up = upcoming(mine().concat(crossings().filter(e => e.status === 'accepted')));
  const today = ymd(new Date()), wk = Date.now() + 7 * 864e5;
  const pend = crossings().filter(e => e.status === 'pending' || !e.status);
  const cr = upcoming(crossings());
  const n = up[0];
  return `<div class="stats">
    <div class="stat"><b data-count="${up.filter(e => e.date === today).length}">0</b><span>Aaj ke events</span></div>
    <div class="stat"><b data-count="${up.filter(e => when(e) < wk).length}">0</b><span>Is hafte ke events</span></div>
    <div class="stat"><b data-count="${cr.length}">0</b><span>Meri crossing</span></div>
    <div class="stat"><b data-count="${pend.length}">0</b><span>Jawab ka intezar</span></div>
  </div>
  ${n ? `<div class="next"><small>Agla event</small><div class="big">${esc(n.title)}</div><div>${fmtDate(n.date)} · ${esc(n.start || '')}</div><small>⏳ ${countdown(n)}</small></div>` : ''}
  <h3>🔀 Meri crossing (jahan mujhe jana hai)</h3>
  ${cr.length ? cr.slice(0, 5).map((e, i) => evCard(e, i, true)).join('') : '<div class="empty">Abhi koi crossing nahi aayi 🌸</div>'}
  <h3>🎬 Mere agle events</h3>
  ${upcoming(mine()).slice(0, 3).map((e, i) => evCard(e, i)).join('') || '<div class="empty">＋ dabaa kar naya event banao</div>'}`;
}

function renderCross() {
  const l = crossings().sort((a, b) => when(a) - when(b));
  return `<h3>🔀 Meri crossing</h3><div class="muted" style="margin:0 4px 10px">Ye wo events hain jo kisi ne mujhe bheje hain.</div>` +
    (l.length ? l.map((e, i) => evCard(e, i, true)).join('') : '<div class="empty">Koi crossing nahi mili</div>');
}

function renderMine() {
  const l = mine().sort((a, b) => when(a) - when(b));
  const by = {};
  l.forEach(e => { const k = e.assigned || 'Abhi kisi ko nahi diya'; (by[k] = by[k] || []).push(e); });
  return `<h3>🎬 Mere personal events</h3><div class="muted" style="margin:0 4px 10px">Har event mein kis ko baithana / bhejna hai, naam ke hisab se.</div>` +
    (l.length ? Object.entries(by).map(([k, arr]) => `<h3>👤 ${esc(k)}</h3>${arr.map((e, i) => evCard(e, i)).join('')}`).join('') : '<div class="empty">Abhi koi event nahi. ＋ dabao</div>');
}

function renderCal() {
  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  const first = new Date(y, m, 1).getDay(), total = new Date(y, m + 1, 0).getDate();
  let cells = ['It','Pe','Ma','Bu','Ju','Jm','Ha'].map(d => `<div class="dn">${d}</div>`).join('') + '<div class="day out"></div>'.repeat(first);
  for (let d = 1; d <= total; d++) {
    const key = ymd(new Date(y, m, d)), list = events.filter(e => e.date === key && e.status !== 'declined');
    const mix = list.some(e => e.ownerEmail !== me.email);
    cells += `<div class="day ${list.length ? 'busy' : ''} ${mix ? 'mix' : ''} ${key === ymd(new Date()) ? 'today' : ''} ${key === calSel ? 'sel' : ''}" data-day="${key}">${d}</div>`;
  }
  const sel = calSel && events.filter(e => e.date === calSel && e.status !== 'declined');
  return `<div class="card"><div class="cal-h"><button class="chip" data-nav="-1">◀</button><b>${MONTHS[m]} ${y}</b><button class="chip" data-nav="1">▶</button></div>
    <div class="grid">${cells}</div>
    <div class="muted" style="margin-top:10px">🔴 meri booking · 🟠 kisi aur ki booking bhi hai</div></div>
    ${calSel ? `<h3>${fmtDate(calSel)}</h3>${sel.length ? sel.map((e, i) => `<div class="ev" data-open="${e.id}"><div style="flex:1"><div class="t">${esc(e.title)}</div><div class="m">🕒 ${esc(e.start || '--')} · Booking: ${esc(nameOf(e))}</div></div><span class="tag bad">Booked</span></div>`).join('') : '<div class="empty">Ye tareekh khali hai ✅</div>'}` : '<div class="empty">Tareekh dabao taake dekho khali hai ya booked</div>'}`;
}

function render() {
  if (!me) return;
  const v = { dash: renderDash, cross: renderCross, mine: renderMine, cal: renderCal }[view];
  $('#view').innerHTML = v();
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
  document.querySelectorAll('[data-count]').forEach(el => {
    const to = +el.dataset.count; let n = 0;
    const iv = setInterval(() => { n++; el.textContent = n; if (n >= to) clearInterval(iv); }, 60);
    if (!to) el.textContent = 0;
  });
  banner();
}

function banner() {
  const b = $('#banner'), t = ymd(new Date()), tm = ymd(new Date(Date.now() + 864e5));
  const rel = events.filter(e => (e.ownerEmail === me.email || e.status === 'accepted') && (e.date === t || e.date === tm));
  const pend = crossings().filter(e => !e.status || e.status === 'pending').length;
  const parts = [];
  rel.forEach(e => parts.push(`${e.date === t ? 'Aaj' : 'Kal'}: ${e.title} (${e.start || ''})`));
  if (pend) parts.push(`${pend} crossing ka jawab dena hai`);
  b.classList.toggle('hidden', !parts.length);
  b.innerHTML = '🔔 ' + parts.map(esc).join(' • ');
}

/* ---------------- FORM ---------------- */
function openForm(e) {
  editing = e || null;
  const own = !e || e.ownerEmail === me.email;
  $('#mTitle').textContent = e ? (own ? 'Event theek karo' : 'Event ki tafseel') : 'Naya event';
  $('#fType').innerHTML = TYPES.map(t => `<option>${t}</option>`).join('');
  $('#fTitle').value = e?.title || ''; $('#fType').value = e?.type || TYPES[0];
  $('#fDate').value = e?.date || ymd(new Date()); $('#fStart').value = e?.start || ''; $('#fEnd').value = e?.end || '';
  $('#fVenue').value = e?.venue || ''; $('#fClient').value = e?.client || ''; $('#fKind').value = e?.kind || 'personal';
  $('#fInvite').value = e?.inviteeEmail || ''; $('#fAssigned').value = e?.assigned || ''; $('#fRem').value = e?.rem ?? '180'; $('#fNotes').value = e?.notes || '';
  $('#inviteBox').classList.toggle('hidden', $('#fKind').value !== 'crossing');
  $('#fChecks').innerHTML = CHECKS.map((c, i) => `<label><input type="checkbox" data-ck="${i}" ${e?.checks?.[c] ? 'checked' : ''}> ${c}</label>`).join('');
  document.querySelectorAll('#modal input:not([data-ck]),#modal select,#modal textarea').forEach(x => x.disabled = !own);
  $('#fSave').classList.toggle('hidden', !own); $('#fDel').classList.toggle('hidden', !(e && own));
  $('#fErr').textContent = ''; $('#modal').classList.remove('hidden');
}
const closeForm = () => $('#modal').classList.add('hidden');

function overlap(a, b) {
  if (!a.start || !b.start) return true;
  const s1 = a.start, e1 = a.end || '23:59', s2 = b.start, e2 = b.end || '23:59';
  return s1 < e2 && s2 < e1;
}

async function saveForm() {
  const title = $('#fTitle').value.trim(), date = $('#fDate').value, kind = $('#fKind').value;
  const invite = $('#fInvite').value.trim().toLowerCase();
  if (!title || !date) return $('#fErr').textContent = 'Naam aur tareekh zaroori hain';
  if (kind === 'crossing' && !/^\S+@\S+\.\S+$/.test(invite)) return $('#fErr').textContent = 'Crossing ke liye sahi email likho';
  if (kind === 'crossing' && invite === me.email) return $('#fErr').textContent = 'Apni hi email nahi likh sakte';
  const checks = {}; CHECKS.forEach((c, i) => checks[c] = !!document.querySelector(`[data-ck="${i}"]`).checked);
  const ev = {
    id: editing?.id || 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title, type: $('#fType').value, date, start: $('#fStart').value, end: $('#fEnd').value,
    venue: $('#fVenue').value.trim(), client: $('#fClient').value.trim(), kind,
    ownerEmail: editing?.ownerEmail || me.email, ownerName: editing?.ownerName || me.name,
    inviteeEmail: kind === 'crossing' ? invite : '', assigned: $('#fAssigned').value.trim(),
    rem: +$('#fRem').value, checks, notes: $('#fNotes').value.trim(),
    status: kind === 'crossing' ? (editing?.inviteeEmail === invite ? editing.status : 'pending') : '',
    createdAt: editing?.createdAt || new Date().toISOString()
  };
  ev.members = [ev.ownerEmail, ...(ev.inviteeEmail ? [ev.inviteeEmail] : [])];
  const clash = events.filter(o => o.id !== ev.id && o.date === ev.date && o.status !== 'declined' && overlap(o, ev));
  if (clash.length && !confirm(`⚠️ Is tareekh/waqt pe pehle se booking hai:\n${clash.map(c => `• ${c.title} (${nameOf(c)}, ${c.start || 'waqt nahi'})`).join('\n')}\n\nPhir bhi save karun?`)) return;
  try { await store.save(ev); closeForm(); toast('Save ho gaya ✅'); } catch (er) { $('#fErr').textContent = 'Save nahi hua: ' + er.message; }
}

/* ---------------- REMINDERS ---------------- */
function checkReminders() {
  if (!me) return;
  const done = JSON.parse(localStorage.getItem('me_notified') || '{}');
  events.forEach(e => {
    if (!e.rem || (e.ownerEmail !== me.email && e.status !== 'accepted')) return;
    const left = when(e) - Date.now(), key = e.id + ':' + e.rem + ':' + e.date + e.start;
    if (left > 0 && left <= e.rem * 6e4 && !done[key]) {
      done[key] = 1; localStorage.setItem('me_notified', JSON.stringify(done));
      const msg = `${e.title} — ${countdown(e)}`; toast('🔔 ' + msg);
      if ('Notification' in window && Notification.permission === 'granted') new Notification('MyEvent reminder', { body: msg });
    }
  });
}

/* ---------------- WIRING ---------------- */
document.addEventListener('click', async ev => {
  const t = ev.target.closest('[data-open],[data-ans],[data-day],[data-nav],[data-v]'); if (!t) return;
  if (t.dataset.ans) { const e = events.find(x => x.id === t.dataset.id); e.status = t.dataset.ans; await store.save(e); toast(t.dataset.ans === 'accepted' ? 'Crossing qubool ✅' : 'Crossing radd kar di'); return; }
  if (t.dataset.open) return openForm(events.find(x => x.id === t.dataset.open));
  if (t.dataset.day) { calSel = t.dataset.day; return render(); }
  if (t.dataset.nav) { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + +t.dataset.nav, 1); return render(); }
  if (t.dataset.v) { view = t.dataset.v; render(); scrollTo({ top: 0, behavior: 'smooth' }); }
});
$('#fab').onclick = () => openForm(null);
$('#mClose').onclick = closeForm;
$('#fSave').onclick = saveForm;
$('#fKind').onchange = () => $('#inviteBox').classList.toggle('hidden', $('#fKind').value !== 'crossing');
$('#fDel').onclick = async () => { if (confirm('Pakka delete karna hai?')) { await store.remove(editing.id); closeForm(); toast('Delete ho gaya'); } };
$('#fChecks').addEventListener('change', async () => {
  if (!editing) return; const checks = {}; CHECKS.forEach((c, i) => checks[c] = document.querySelector(`[data-ck="${i}"]`).checked);
  editing = { ...editing, checks }; await store.save(editing);
});
$('#btnOut').onclick = () => store.signOut();

async function auth(kind) {
  const name = $('#aName').value.trim(), email = $('#aEmail').value.trim().toLowerCase(), pass = $('#aPass').value;
  $('#aErr').textContent = '';
  if (!email || pass.length < 6) return $('#aErr').textContent = 'Email aur 6 harf ka password likho';
  if (kind === 'up' && !name) return $('#aErr').textContent = 'Apna naam bhi likho';
  try { kind === 'up' ? await store.signUp(name, email, pass) : await store.signIn(email, pass); }
  catch (e) { $('#aErr').textContent = e.message.replace('Firebase: ', ''); }
}
$('#btnLogin').onclick = () => auth('in');
$('#btnSignup').onclick = () => auth('up');

let unsub = () => {};
function onUser(u) {
  me = u; unsub(); unsub = () => {};
  $('#auth').classList.toggle('hidden', !!u); $('#app').classList.toggle('hidden', !u); $('#fab').classList.toggle('hidden', !u);
  if (!u) { events = []; return; }
  $('#hi').textContent = `Assalam o Alaikum, ${u.name} 👋`;
  const n = new Date(); $('#todayStr').textContent = `${DAYS[n.getDay()]}, ${n.getDate()} ${MONTHS[n.getMonth()]} ${n.getFullYear()}`;
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  unsub = store.onEvents(list => { events = list.filter(e => (e.members || []).includes(u.email)); render(); checkReminders(); }) || (() => {});
}

(async () => {
  try { store = firebaseConfig ? await firebaseStore() : localStore(); }
  catch (e) { store = localStore(); toast('Firebase load nahi hua, demo mode chal raha hai'); }
  $('#modeNote').textContent = store.mode === 'demo'
    ? 'Demo mode: data sirf is device par hai. Do accounts alag device par chalane ke liye firebase-config.js bharo.' : '';
  $('#modeNote').classList.toggle('hidden', store.mode !== 'demo');
  store.onAuth(onUser);
  setInterval(checkReminders, 30000);
})();
