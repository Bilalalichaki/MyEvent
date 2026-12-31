import { KHI_VENUES, overpassVenues, nominatimVenues, photonVenues, fuzzyPick } from './venues.js';
import { cleanRole, roleInfo, roleName } from './roles.js';
import {
  CHECKS, KINDS, NATIVE, PAY_METHODS, TYPES, ask, esc, findNum, fmtDate, fmtStamp,
  haptic, ic, intl, lsGet, mapUrl, normPhone, rs, shortDate, t12, telNum, today
} from './utils.js';
import { needsAction, planInfo, planLabel } from './plan.js';
import { getLockCfg } from './applock.js';
import { ADMIN_EMAIL, getLang, tr } from './i18n.js';
import { driveNative, driveStatus, isOwner } from './backup.js';
import {
  VERB, canDelete, canEdit, canPhase, clientPhoneOf, crewClashes, crossOutDue,
  crossOutPaid, crossOutTotal, hireDue, hirePaid, hiresOf, incomeDue, incomeGot,
  incomeTotal, isMine, isPaid, isStudioPartner, live, nameOf, overlap, payOK, payTx,
  pendingIn, phaseOf, sideLabel, sortDesc, studioOf, svcOf, titleOf
} from './model.js';
import {
  ACCP, KROLE, acct, formatKhataStatement, khataData, partySuggestions,
  recentVenues, sixMonthSeries, ymOf
} from './ledger.js';
import { DAY_REM, TONES, dayRemOn, getToneId, latestUpdate, remLbl, remList } from './native.js';
import { empty, evItem, sec } from './views.js';
import { attachPw } from './secure.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY30 = 30 * 864e5;
const SVC = [['photo', 'Photo'], ['video', 'Video'], ['drone', 'Drone']];
const GEN = [['male', 'Male'], ['female', 'Female']];

const $ = s => document.querySelector(s);
const val = (id, d = '') => { const el = $('#' + id); return el ? el.value.trim() : d; };
const num = v => Math.max(0, parseInt(String(v || '').replace(/[^\d]/g, ''), 10) || 0);
const fld = (id, label, v, attrs = '') => `<label class="f"><span>${label}</span><input id="${id}" value="${esc(v)}" ${attrs}></label>`;
const ckb = (attrs, label, on) => `<label class="ck sm"><input type="checkbox" ${attrs} ${on ? 'checked' : ''}><span>${label}</span></label>`;
export const closeBtn = `<button class="icon-btn" data-act="close" aria-label="Band karo">${ic('close')}</button>`;
const avatarOf = (n, cls = 'sm') => `<span class="avatar ${cls}">${esc(String(n || '?').trim().charAt(0).toUpperCase())}</span>`;

/* ================= Sheet Core ================= */
let shTimer = 0;
/* Back stack: detail -> edit/payment/contact kholne par peeche wali screen yaad rehti hai.
   Hardware back ek qadam peeche jata hai (sheetBack), X / scrim sab band kar deta hai. */
const NAV = [];
let cur = null, pend = null, popping = false;
const track = (key, fn) => { pend = { key, fn }; queueMicrotask(() => { pend = null; }); };
export function sheetBack(ctx) {
  if (!NAV.length) return false;
  const p = NAV.pop(), before = cur;
  popping = true;
  try { p.fn(); } finally { popping = false; }
  if (cur === before) closeSheet(ctx);
  return true;
}
export function openSheet(html, cls = '') {
  clearTimeout(shTimer);
  const was = !$('#sheet').classList.contains('hidden') && $('#sheet').classList.contains('show');
  if (pend) {
    const p = pend; pend = null;
    if (!popping) { if (was && cur && cur.key !== p.key) NAV.push(cur); else if (!was) NAV.length = 0; }
    cur = p;
  } else { cur = null; NAV.length = 0; }
  const s = $('#sheet'), b = $('#sheetBody');
  b.className = 'sheet ' + cls;
  b.innerHTML = `<div class="sh-handle"></div>` + html;
  s.classList.remove('hidden');
  void s.offsetWidth;
  s.classList.add('show');
}

export function closeSheet(ctx) {
  if (ctx && ctx.retSet && ctx.me) { ctx.retSet = false; return showSettings(ctx, ''); }
  const s = $('#sheet');
  NAV.length = 0; cur = null;
  s.classList.remove('show');
  if (ctx) { ctx.editing = null; ctx.khCur = ''; }
  clearTimeout(shTimer);
  shTimer = setTimeout(() => { s.classList.add('hidden'); $('#sheetBody').innerHTML = ''; }, 240);
}

export const sheetOpen = () => !$('#sheet').classList.contains('hidden') && $('#sheet').classList.contains('show');

/* ================= Autocomplete Engine ================= */
export function showAutocomplete(inp, ctx) {
  const box = document.querySelector(`.ac-drop[data-ac="${inp.id}"]`);
  /* Sirf isi field ki list khuli rahe; khali field par list nahi, type karte hi filter hoti hai */
  document.querySelectorAll('.ac-drop[data-ac]').forEach(d => { if (d !== box) { d.classList.add('hidden'); d.innerHTML = ''; } });
  if (!box) return;
  const q = inp.value.trim().toLowerCase();
  if (!q) { box.innerHTML = ''; box.classList.add('hidden'); return; }
  const qDigits = q.replace(/\D/g, '');
  const rolePref = box.dataset.role || '';
  const nid = box.dataset.nid || inp.id;
  const pid = box.dataset.pid || '';
  const fid = box.dataset.fid || '';
  const all = partySuggestions(ctx.events, ctx.studios, ctx.me, ctx.team);
  const matches = all
    .filter(p => !q || p.name.toLowerCase().includes(q) || (p.phone || '').toLowerCase().includes(q) || (qDigits.length >= 3 && (p.phone || '').replace(/\D/g, '').includes(qDigits)))
    .sort((a, b) => {
      const ar = a.roles.includes(rolePref) ? 0 : 1;
      const br = b.roles.includes(rolePref) ? 0 : 1;
      return ar - br || b.count - a.count || a.name.localeCompare(b.name);
    })
    .slice(0, 6);

  if (!matches.length || (matches.length === 1 && (matches[0].name.toLowerCase() === q || (qDigits.length >= 10 && (matches[0].phone || '').replace(/\D/g, '').endsWith(qDigits))))) {
    box.innerHTML = '';
    box.classList.add('hidden');
    return;
  }
  box.classList.remove('hidden');
  box.innerHTML = matches.map(x => {
    const tag = x.roles.includes('hired') ? 'Crew' : x.roles.includes('client') ? 'Client' : 'Studio';
    return `<button type="button" class="ac-opt" data-acpick="${nid}|${pid}|${fid}" data-n="${esc(x.name)}" data-p="${esc(x.phone || '')}" data-f="${x.lastFee || 0}">
      <div><b>${esc(x.name)}</b><small>${esc(x.phone || 'Number nahi')}${x.lastFee && rolePref === 'hired' ? ' · Rate ' + rs(x.lastFee) : ''}</small></div>
      <span class="chip">${tag}</span>
    </button>`;
  }).join('');
}

let vT = 0, vReq = 0;
export function venueSearch(q, ctx, immediate = false) {
  clearTimeout(vT);
  const box = $('#vSug'); if (!box) return;
  const ml = $('#mapLink');
  const pin = val('fVenueMap');
  if (ml) ml.href = mapUrl(q, pin);

  const ql = q.trim().toLowerCase();
  const recent = recentVenues(ctx.events).filter(v => !ql || v.toLowerCase().includes(ql)).slice(0, 3).map(full => {
    const prevEv = ctx.events.find(ev => ev.venue === full && ev.venueMap);
    const [la, ln] = prevEv && prevEv.venueMap ? prevEv.venueMap.split(',').map(Number) : [0, 0];
    return { full, lat: la || 0, lng: ln || 0, tag: prevEv && prevEv.venueMap ? 'Saved Pin' : 'Recent' };
  });
  const built = ql ? KHI_VENUES.filter(v => v.toLowerCase().includes(ql)).slice(0, 5).map(full => ({ full, lat: 0, lng: 0, tag: 'Karachi' })) : [];
  const similar = ql.length >= 3 ? fuzzyPick(q, [...recentVenues(ctx.events), ...KHI_VENUES]) : [];
  const renderList = (remote = []) => {
    const seen = new Set(); const merged = [];
    [...recent, ...built, ...remote, ...similar].forEach(x => {
      const k = x.full.split(',')[0].trim().toLowerCase();
      if (!seen.has(k)) { seen.add(k); merged.push(x); }
    });
    const list = merged.slice(0, 9);
    if (!list.length || (list.length === 1 && list[0].full.toLowerCase() === ql)) {
      box.innerHTML = ''; box.classList.add('hidden'); return;
    }
    box.classList.remove('hidden');
    box.innerHTML = list.map(x => {
      const hasPin = !!(x.lat && x.lng);
      return `<button type="button" class="ac-opt" data-vfill="${esc(x.full)}" data-lat="${x.lat || 0}" data-lng="${x.lng || 0}"><div><b>${esc(x.full.split(',')[0])}</b><small>${esc(x.full)}${hasPin ? ' · GPS Pin' : ''}</small></div><span class="pinic">${ic('pin', 's')}</span></button>`;
    }).join('');
  };

  renderList();
  if (ql.length < 3) return;
  vT = setTimeout(async () => {
    const my = ++vReq;
    const ac = new AbortController(); setTimeout(() => ac.abort(), 9000);
    const got = await Promise.allSettled([overpassVenues(q, ac.signal), nominatimVenues(q, ac.signal), photonVenues(q, ac.signal)]);
    if (my !== vReq) return;
    renderList(got.flatMap(g => g.status === 'fulfilled' ? g.value : []));
  }, immediate ? 100 : 420);
}

/* ================= Person / App Lookup ================= */
const whoCache = new Map();
export async function whoFind(raw, ctx) {
  let v = String(raw || '').trim().toLowerCase().replace(/^@/, '');
  if (!v) return null;
  if (whoCache.has(v)) return whoCache.get(v);
  let f = null;
  try {
    if (v.includes('@')) f = await ctx.store.findUser({ email: v });
    else if (/^\+?[\d\s-]{7,}$/.test(v)) f = await ctx.store.findUser({ phone: normPhone(v) });
    else f = await ctx.store.findUser({ username: v });
  } catch { f = null; }
  if (f && ctx.me && f.email === ctx.me.email) f = { ...f, self: true };
  whoCache.set(v, f);
  setTimeout(() => whoCache.delete(v), 60000);
  return f;
}

export async function whoRefresh(hint, ctx) {
  const box = $('#who_' + hint); if (!box) return;
  const inp = document.querySelector(`[data-who$="|${hint}"]`); if (!inp) return;
  const [eid, pid] = inp.dataset.who.split('|');
  const ev = (eid && ($('#' + eid) || {}).value || '').trim();
  const pv = (($('#' + pid) || {}).value || '').trim();
  const q = ev || (normPhone(pv).length >= 7 ? pv : '');
  if (!q) { delete box.dataset.email; box.classList.add('hidden'); box.innerHTML = ''; return; }
  const f = await whoFind(q, ctx);
  const cur = (eid && ($('#' + eid) || {}).value || '').trim() || (($('#' + pid) || {}).value || '').trim();
  if (cur !== q && cur) return;
  box.classList.remove('hidden');
  if (f && f.self) { delete box.dataset.email; box.className = 'who off'; box.innerHTML = '<span class="avatar sm off">?</span><div><b>Ye aap khud hain</b></div>'; return; }
  if (f) {
    box.dataset.email = f.email || '';
    const nm = f.name || f.username || f.email;
    box.className = 'who on';
    box.innerHTML = `<span class="avatar sm">${esc(nm.trim().charAt(0).toUpperCase())}</span><div><b>${esc(nm)}</b><small>${f.username ? '@' + esc(f.username) + ' · ' : ''}${esc(f.email)}</small></div><span class="tag">MyEvent User</span>`;
  } else {
    delete box.dataset.email;
    box.className = 'who off';
    box.innerHTML = `<span class="avatar sm off">${ic('person', 's')}</span><div><b>App account nahi mila</b><small>Contact khata mein save hoga — Call ya WhatsApp se share karein</small></div>`;
  }
}

export const whoAll = ctx => document.querySelectorAll('#sheetBody [data-who]').forEach(el => whoRefresh(el.dataset.who.split('|')[2], ctx));

/* ================= Form Helpers ================= */
export let FS = { programs: [], hires: [] };

export const progHtml = () => FS.programs.map((p, i) => `<div class="prog pop">
  <div class="ph"><b>${esc(p.name)}</b><button type="button" class="icon-btn x" data-act="rmprog" data-i="${i}" aria-label="Hatao">${ic('close')}</button></div>
  <div class="pl">Services</div><div class="pck">${SVC.map(([k, l]) => ckb(`data-pf="${i}|${k}"`, l, p[k])).join('')}</div>
  <div class="pl">Photographer</div><div class="pck">${GEN.map(([k, l]) => ckb(`data-pf="${i}|${k}"`, l, p[k])).join('')}</div>
</div>`).join('') || '';

export function readProgs() {
  FS.programs = FS.programs.map((p, i) => {
    const o = { name: p.name };
    [...SVC, ...GEN].forEach(([k]) => {
      const el = document.querySelector(`[data-pf="${i}|${k}"]`);
      o[k] = el ? el.checked : !!p[k];
    });
    return o;
  });
}

export const drawProgs = () => { const b = $('#progs'); if (b) b.innerHTML = progHtml(); };

export function addProg(name) {
  name = String(name || '').trim(); if (!name) return;
  readProgs();
  if (FS.programs.some(p => p.name.toLowerCase() === name.toLowerCase())) return;
  FS.programs.push({ name, photo: true, video: false, drone: false, male: false, female: false });
  drawProgs();
  const i = $('#fProgIn'); if (i) i.value = '';
}

export const HIRE_TYPES = [['photo', 'Photo'], ['video', 'Video'], ['drone', 'Drone']];
export const hireTypeLbl = k => (HIRE_TYPES.find(x => x[0] === k) || ['', ''])[1];
const hireTypesOf = h => Array.isArray(h.types) && h.types.length ? h.types : (h.type ? [h.type] : []);

export const hireHtml = () => FS.hires.map((h, i) => {
  const ts = new Set(hireTypesOf(h));
  return `<div class="hire pop">
  <div class="ph"><b>Crew / Hire ${i + 1}</b><button type="button" class="icon-btn x" data-act="rmhire" data-i="${i}" aria-label="Hatao">${ic('close')}</button></div>
  <div class="ac-wrap">
    ${fld('hn' + i, 'Naam', h.name, ` autocomplete="off" data-acinput="hn${i}"`)}
    <div class="ac-drop hidden" data-ac="hn${i}" data-pid="hp${i}" data-fid="hf${i}" data-role="hired"></div>
  </div>
  <div class="ac-wrap">
    ${fld('hp' + i, 'Phone number', h.phone, `type="tel" inputmode="tel" placeholder="03xx xxxxxxx" autocomplete="off" data-acinput="hp${i}"`)}
    <div class="ac-drop hidden" data-ac="hp${i}" data-nid="hn${i}" data-pid="hp${i}" data-fid="hf${i}" data-role="hired"></div>
  </div>
  <button type="button" class="btn-tonal pick" data-pick="hn${i}|hp${i}||hh${i}">${ic('person', 's')}Phone Contacts se chunein</button>
  <p class="hint" id="hh${i}"></p>
  <div class="pcard" style="margin-top:8px">
    <div class="pl" style="margin-top:2px">Services</div>
    <div class="pck">${HIRE_TYPES.map(([k, l]) => ckb(`data-htchk="${i}|${k}"`, l, ts.has(k))).join('')}</div>
    <div class="pl">Photographer</div>
    <div class="pck">${GEN.map(([k, l]) => ckb(`data-hgchk="${i}|${k}"`, l, !!h[k])).join('')}</div>
  </div>
  <p class="hint warnh hidden" id="hclash${i}"></p>
  <div class="two">
    ${fld('hf' + i, 'Agreed Rate / Fee (Rs)', h.fee || '', 'inputmode="numeric" placeholder="0"')}
    ${fld('ha' + i, 'Advance diya (Rs)', h.advance || '', 'inputmode="numeric" placeholder="0"')}
  </div>
  ${ckb(`id="hd${i}"`, 'Poori payment de di (Clear)', h.paid)}
</div>`;
}).join('') || '';

export function readHires() {
  FS.hires = FS.hires.map((h, i) => {
    const types = HIRE_TYPES.filter(([k]) => {
      const el = document.querySelector(`[data-htchk="${i}|${k}"]`);
      return el ? el.checked : hireTypesOf(h).includes(k);
    }).map(([k]) => k);
    const maleEl = document.querySelector(`[data-hgchk="${i}|male"]`);
    const femaleEl = document.querySelector(`[data-hgchk="${i}|female"]`);
    return {
      name: val('hn' + i, h.name),
      phone: val('hp' + i, h.phone),
      fee: num(val('hf' + i, h.fee)),
      advance: num(val('ha' + i, h.advance)),
      type: types[0] || '',
      types,
      male: maleEl ? maleEl.checked : !!h.male,
      female: femaleEl ? femaleEl.checked : !!h.female,
      paid: $('#hd' + i) ? $('#hd' + i).checked : !!h.paid,
      _oi: h._oi
    };
  });
}

export const drawHires = ctx => {
  const b = $('#hires'); if (b) b.innerHTML = hireHtml();
  const c = $('#hireCnt'); if (c) c.textContent = FS.hires.length ? FS.hires.length + ' hired' : 'zaroori nahi';
  if (ctx) checkAllHireClashes(ctx);
};

export function checkAllHireClashes(ctx) {
  const date = val('fDate'), start = val('fStart'), end = val('fEnd');
  const excl = ctx.editing ? ctx.editing.id : '';
  const warnEl = $('#evClashWarn');
  if (warnEl && date) {
    const evClashes = ctx.events.filter(o => o.id !== excl && o.date === date && live(o) && phaseOf(o) !== 'cancelled' && o.kind !== 'given' && overlap({ start, end }, o));
    if (evClashes.length) {
      warnEl.classList.remove('hidden');
      warnEl.innerHTML = `${ic('alert', 's')} Is waqt pehle se ${evClashes.length} event/hold hai: ${evClashes.slice(0, 2).map(x => esc(titleOf(x))).join(', ')}`;
    } else {
      warnEl.classList.add('hidden'); warnEl.textContent = '';
    }
  }
  FS.hires.forEach((h, i) => {
    const el = $('#hclash' + i); if (!el) return;
    const nm = val('hn' + i, h.name), ph = val('hp' + i, h.phone);
    const hits = crewClashes(ctx.events, date, start, end, excl, nm, ph);
    if (hits.length) {
      el.classList.remove('hidden');
      el.innerHTML = `${ic('alert', 's')} <b>${esc(nm)}</b> is tareekh par pehle se booked hai: ${hits.map(x => esc(titleOf(x))).join(', ')}`;
    } else {
      el.classList.add('hidden'); el.textContent = '';
    }
  });
}

export function calcRem(ctx) {
  const t = num(val('fTotal')), a = num(val('fAdvance')), el = $('#fRem');
  if (el) el.value = (t || a) ? rs(Math.max(0, t - a)) : '';
  if (ctx && ctx.formKind === 'given') {
    const ct = num(val('fClientTotal')), mel = $('#fMargin');
    if (mel) mel.value = ct ? rs(ct - t) : '';
  }
}

export function setXK(k, ctx) {
  ctx.formKind = k;
  document.querySelectorAll('[data-xk]').forEach(b => b.classList.toggle('on', b.dataset.xk === k));
  const lab = (id, t) => { const el = $('#' + id); const sp = el && el.closest('label') && el.closest('label').querySelector('span'); if (sp) sp.textContent = t; };
  lab('fCName', k === 'given' ? 'Third-Party Studio / Banda jis ko di (naam)' : 'Third-Party Studio jis ne crossing di (naam)');
  lab('fTotal', k === 'given' ? 'Crossing Rate jo dena hai (Rs)' : 'Crossing Rate jo milna hai (Rs)');
  lab('fAdvance', k === 'given' ? 'Advance jo maine diya (Rs)' : 'Advance mila (Rs)');
  const t = $('#fPaidT'); if (t) t.textContent = k === 'given' ? 'Maine poori payment de di' : 'Poori payment mil gayi';
  const invWrap = $('#inviteeWrap'); if (invWrap) invWrap.classList.toggle('hidden', k !== 'given');
  const outClientWrap = $('#outClientWrap'); if (outClientWrap) outClientWrap.classList.toggle('hidden', k !== 'given');
  calcRem(ctx);
}

/* ================= Picker & Event Detail / Form ================= */
export function showPicker(ctx, presetDate = '') {
  track('pick', () => showPicker(ctx, presetDate));
  ctx.editing = null;
  ctx.presetDate = presetDate;
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Naya Event${presetDate ? ' · ' + shortDate(presetDate) : ''}</div></div>
    <div class="sh-body"><p class="lead-q">Kis type ka event add karna hai?</p>
      <button class="opt" data-kind="personal"><span class="oi k-personal">${ic('camera')}</span><span class="ot"><b>Apna Event (Client)</b><small>Direct client booking, programs aur checklist</small></span>${ic('chev')}</button>
      <button class="opt" data-kind="received"><span class="oi k-received">${ic('inn')}</span><span class="ot"><b>Crossing Mili (Third-Party se)</b><small>Doosre studio se mila kaam aur payment hisab</small></span>${ic('chev')}</button>
      <button class="opt" data-kind="given"><span class="oi k-given">${ic('out')}</span><span class="ot"><b>Crossing (Maine Di)</b><small>Kisi studio ko diya event aur commission tracking</small></span>${ic('chev')}</button>
      <button class="opt" data-kind="block"><span class="oi k-block">${ic('hold')}</span><span class="ot"><b>Date Band (Family / Personal)</b><small>Busy / off date mark karein taake booking na ho</small></span>${ic('chev')}</button>
    </div>`);
}

export function showBlock(e, ctx, presetDate = '') {
  track('bl:' + (e ? e.id : ''), () => showBlock(e ? (ctx.events.find(x => x.id === e.id) || e) : e, ctx, presetDate));
  ctx.editing = e || null; ctx.formKind = 'personal';
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">${e ? 'Date Band' : 'Date Band Karo'}</div>${!e || canEdit(e, ctx.me, ctx.team) ? '<button class="btn-text strong" data-act="saveblock">Save</button>' : ''}</div>
    <div class="sh-body">
      
      ${fld('bDate', 'Tareekh', e ? e.date : (presetDate || today()), 'type="date"')}
      ${fld('bNote', 'Wajah', e ? (e.notes || '') : '', 'autocomplete="off"')}
      ${e && canDelete(e, ctx.me) ? `<button class="btn-del" data-act="del">Date khol do (Delete)</button>` : ''}
    </div>`, '');
}

export function waReminder(e, nm) {
  const isToday = e.date === today();
  const what = (e.programs || []).map(p => p.name).filter(Boolean).join(' + ') || e.type || titleOf(e);
  const lines = [`Assalam o Alaikum${nm ? ' ' + nm : ''},`, (isToday ? 'Aaj ka event: ' : 'Event: ') + what];
  if (!isToday && e.date) lines.push('Tareekh: ' + fmtDate(e.date));
  if (e.groom) lines.push('Dulha: ' + e.groom);
  if (e.bride) lines.push('Dulhan: ' + e.bride);
  const side = sideLabel(e);
  if (side) lines.push('Side: ' + side);
  lines.push('Waqt: ' + (e.start ? t12(e.start) + (e.end ? ' – ' + t12(e.end) : '') : 'Poora din'));
  if (e.venue) { lines.push('Jagah: ' + e.venue); lines.push('Map: ' + mapUrl(e.venue, e.venueMap)); }
  return lines.join('\n');
}

function quickActs(e) {
  const rows = [];
  const seen = new Set();
  const addP = (label, n, nm) => {
    if (!n) return;
    const dg = normPhone(n).slice(-10);
    if (dg.length >= 7) { if (seen.has(dg)) return; seen.add(dg); }
    rows.push(`<div class="qrow"><span>${esc(label)}</span><a class="btn-s tonal qi" aria-label="Call" href="tel:${telNum(n)}">${ic('call', 's')}</a><button type="button" class="btn-s tonal qi" aria-label="WhatsApp" data-wa="${esc(n)}" data-wn="${esc(nm || '')}">${ic('chat', 's')}</button></div>`);
  };
  addP('Client' + (e.client ? ': ' + e.client.replace(findNum(e.client), '').trim() : ''), clientPhoneOf(e), e.client ? e.client.replace(findNum(e.client), '').trim() : '');
  addP(e.assigned || 'Crossing Studio', e.assignedPhone, e.assigned);
  addP(e.fromName ? e.fromName + ' (Studio)' : 'Studio', findNum(e.fromContact || '') || e.fromContact, e.fromName);
  hiresOf(e).forEach(h => addP(h.name ? h.name + ' (Crew)' : 'Crew', h.phone, h.name));
  return rows.length ? `<div class="qbox">${rows.join('')}</div>` : '';
}

/* Neeche chipka hua action bar: Call / WhatsApp / Map / Share (scroll karte waqt bhi nazar aata hai) */
function detailBar(e) {
  const ph = [clientPhoneOf(e), e.assignedPhone, findNum(e.fromContact || '') || e.fromContact].find(x => normPhone(x).length >= 7) || '';
  const nm = e.client ? e.client.replace(findNum(e.client), '').trim() : (e.assigned || e.fromName || '');
  const b = [];
  if (ph) b.push(`<a class="dbtn" href="tel:${telNum(ph)}">${ic('call')}<span>Call</span></a>`, `<button type="button" class="dbtn" data-wa="${esc(ph)}" data-wn="${esc(nm)}">${ic('chat')}<span>WhatsApp</span></button>`);
  if (e.venue || e.venueMap) b.push(`<a class="dbtn" target="_blank" rel="noopener" href="${esc(mapUrl(e.venue, e.venueMap))}">${ic('pin')}<span>Map</span></a>`);
  b.push(`<button type="button" class="dbtn" data-act="share">${ic('share')}<span>Share</span></button>`);
  return `<div class="dbar">${b.join('')}</div>`;
}

function phaseBar(e, ctx) {
  const ph = phaseOf(e), eid = esc(e.id);
  if (!canPhase(e, ctx.me, ctx.team) && !(isStudioPartner(e, ctx.me, ctx.team) && ph === 'cancelled')) {
    return ph === 'hold' ? `<div class="phase hold">${ic('hold')}<div><b>Ye date HOLD par hai</b><small>${e.holdUntil ? shortDate(e.holdUntil) + ' tak. ' : ''}</small></div></div>` : '';
  }
  if (ph === 'hold') {
    return `<div class="phase hold">${ic('hold')}<div><b>Date HOLD par hai</b><small>Confirmation ka intezar${e.holdUntil ? ' (' + shortDate(e.holdUntil) + ' tak)' : ''}</small><div class="acts"><button class="btn-s fill" data-ph="confirmed" data-id="${eid}">Done (Pakka)</button><button class="btn-s tonal" data-ph="cancelled" data-id="${eid}">Reject</button></div></div></div>`;
  }
  if (ph === 'cancelled') {
    return `<div class="phase off">${ic('close')}<div><b>Ye event cancel / reject hai</b>${isStudioPartner(e, ctx.me, ctx.team) ? `<div class="acts"><button class="btn-s tonal" data-ph="confirmed" data-id="${eid}">Dobara Chalu Karo</button></div>` : ''}</div></div>`;
  }
  return `<div class="phase ok">${ic('check')}<div><b>Pakki Booking</b><div class="acts"><button class="btn-s tonal" data-ph="hold" data-id="${eid}">Hold par dalein</button><button class="btn-s tonal" data-ph="cancelled" data-id="${eid}">Cancel / Reject</button></div></div></div>`;
}

export function happenedBar(e, ctx) {
  if (!ctx.pastQ().some(x => x.id === e.id)) return '';
  const eid = esc(e.id);
  return `<div class="phase hold" id="happenedBar">${ic('check')}<div><b>Ye event ho gaya?</b><div class="acts"><button class="btn-s fill" data-hap="yes" data-id="${eid}">${tr('yes_happened')}</button><button class="btn-s tonal" data-hap="no" data-id="${eid}">${tr('no_reject')}</button></div></div></div>`;
}

function personBlock(o, own) {
  const A = own ? '' : 'disabled';
  const W = (own && o.email) ? `data-who="${o.email}|${o.phone}|${o.hint}"` : '';
  return `<div class="ac-wrap">
      ${fld(o.name, o.nameLabel, o.vName, `placeholder="${o.ph || ''}" autocomplete="off" ${own ? `data-acinput="${o.name}"` : ''} ${A}`)}
      ${own && o.rolePref ? `<div class="ac-drop hidden" data-ac="${o.name}" data-pid="${o.phone}" data-role="${o.rolePref}"></div>` : ''}
    </div>
    ${own ? `<button type="button" class="btn-tonal pick" data-pick="${o.name}|${o.phone}|${o.email || ''}|${o.hint}">${ic('person', 's')}Phone Contacts se chunein</button>` : ''}
    <div class="ac-wrap">
      ${fld(o.phone, 'Phone number', o.vPhone, `type="tel" inputmode="tel" placeholder="03xx xxxxxxx" autocomplete="off" ${own ? `data-acinput="${o.phone}"` : ''} ${A} ${W}`)}
      ${own && o.rolePref ? `<div class="ac-drop hidden" data-ac="${o.phone}" data-nid="${o.name}" data-pid="${o.phone}" data-role="${o.rolePref}"></div>` : ''}
    </div>
    ${own && o.email ? `<div id="inviteeWrap" class="${o.hideEmail ? 'hidden' : ''}">${fld(o.email, 'Partner ka MyEvent Email ya @username (zaroori nahi)', o.vEmail || '', `autocapitalize="none" autocomplete="off" placeholder="email ya @username" ${W}`)}<div class="who hidden" id="who_${o.hint}"></div></div>` : ''}
    <p class="hint" id="${o.hint}"></p>`;
}

export function showDetail(e, ctx) {
  track('d:' + e.id, () => showDetail(ctx.events.find(x => x.id === e.id) || e, ctx));
  ctx.editing = e; ctx.formKind = e.kind;
  const incoming = ctx.me && e.inviteeEmail === ctx.me.email && !isMine(e, ctx.me);
  const K = KINDS[e.kind] || KINDS.personal;
  const row = (l, v) => v ? `<div class="drow"><span>${l}</span><b>${v}</b></div>` : '';
  const pg = (e.programs || []).map(p => `<div class="drow"><span>${esc(p.name)}</span><b>${[p.photo && 'Photo', p.video && 'Video', p.drone && 'Drone', p.male && 'Male', p.female && 'Female'].filter(Boolean).join(' · ') || '-'}</b></div>`).join('');
  const sv = e.kind !== 'personal' ? svcOf(e).join(' · ') : '';
  const hs = hiresOf(e).map((h, i) => {
    const ts = hireTypesOf(h).map(hireTypeLbl).filter(Boolean);
    const gs = [h.male && 'Male', h.female && 'Female'].filter(Boolean);
    const tag = [...ts, ...gs].join(' · ');
    return `${esc(h.name)}${tag ? ' (' + esc(tag) + ')' : ''} (${rs(h.fee)} · Baqi ${rs(hireDue(e, i, h))})`;
  }).join('<br>');

  let moneyRows = '';
  if (e.kind === 'given') {
    moneyRows += row('Studio ko dena', e.crossFee ? rs(e.crossFee) : '');
    moneyRows += row('Studio ko ada', rs(crossOutPaid(e)));
    moneyRows += row('Studio baqi', rs(crossOutDue(e)));
    if (e.clientTotal > 0) {
      moneyRows += row('Client package', rs(e.clientTotal));
      moneyRows += row('Net Margin', rs(e.clientTotal - crossOutTotal(e)));
    }
  } else {
    const tot = incomeTotal(e);
    if (tot) {
      moneyRows += row(e.kind === 'personal' ? 'Package' : 'Crossing Rate', rs(tot));
      moneyRows += row('Mil chuka', rs(incomeGot(e, ctx.me, ctx.team)));
      moneyRows += row('Baqi milna', rs(incomeDue(e, ctx.me, ctx.team)));
    }
  }

  const canE = canEdit(e, ctx.me, ctx.team), canD = canDelete(e, ctx.me, ctx.team), eid = esc(e.id);
  const acts = `${canE ? `<button class="icon-btn" data-act="editev" aria-label="Edit">${ic('edit')}</button>` : ''}${canE && phaseOf(e) !== 'cancelled' ? `<button class="icon-btn" data-ph="cancelled" data-id="${eid}" aria-label="Event cancel karo">${ic('alert')}</button>` : ''}${canD ? `<button class="icon-btn bad" data-act="del" aria-label="Delete">${ic('trash')}</button>` : ''}${canD && !e.block && ctx.team.some(t => cleanRole(t.role) === 'monitor') ? `<button class="icon-btn" data-act="assignmon" aria-label="Monitor chunein">${ic('person')}</button>` : ''}`;
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Event Tafseel</div><div class="sh-acts">${acts}</div></div>
    <div class="sh-body">
      <div class="kindbar k-${esc(e.kind)}">${ic(K.icon)}<span>${K.label}</span></div>
      <div class="byline">${ic('person', 's')}<span><b>${esc(nameOf(e, ctx.me))}</b> ${VERB[e.kind] || VERB.personal}${e.createdAt ? ' · ' + (phaseOf(e) === 'hold' ? 'Hold ' : 'Booking ') + fmtStamp(e.createdAt) : ''}</span></div>
      ${phaseBar(e, ctx)}${happenedBar(e, ctx)}${quickActs(e)}
      <div class="dcard"><div class="t">${esc(titleOf(e))}</div>
        ${row('Studio', esc(e.kind === 'given' ? (e.assigned || studioOf(e)) : studioOf(e)))}
        ${row('Tareekh', e.date ? fmtDate(e.date) : '')}
        ${row('Waqt', e.start ? t12(e.start) + (e.end ? ' – ' + t12(e.end) : '') : '')}
        ${row('Jagah', esc(e.venue || ''))}
        ${row('Client', esc((e.client || '') + (e.clientPhone && !String(e.client || '').includes(e.clientPhone) ? ' ' + e.clientPhone : '')))}
        ${row('Dulha', esc(e.groom || ''))}${row('Dulhan', esc(e.bride || ''))}
        ${row('Side', esc(sideLabel(e)))}
        ${pg}${row('Services', sv)}${moneyRows}${row('Crew / Hires', hs)}${row('Notes', esc(e.notes || ''))}
      </div>
      ${incoming ? `<label class="ck pay"><input type="checkbox" data-paidin="1" ${isPaid(e, ctx.me, ctx.team) ? 'checked' : ''} ${payOK(e) ? '' : 'disabled'}><span>Payment mil gayi${payOK(e) ? '' : ' (event ke baad)'}</span></label>` : ''}
      ${incoming && pendingIn(e, ctx.me) ? `<div class="acts" style="margin-top:16px"><button class="btn-s fill" data-ans="accepted" data-id="${eid}">Qubool karo</button><button class="btn-s tonal" data-ans="declined" data-id="${eid}">Radd karo</button></div>` : ''}
      ${detailBar(e)}
    </div>`, 'tall');
}

export function showForm(e, kind, ctx, presetDate = '') {
  track('f:' + (e ? e.id : 'new' + kind), () => showForm(e ? (ctx.events.find(x => x.id === e.id) || e) : e, kind, ctx, presetDate));
  if (e && !canEdit(e, ctx.me, ctx.team)) return showDetail(e, ctx);
  ctx.editing = e || null;
  ctx.formKind = e ? e.kind : (kind || 'personal');
  const v = (x, d = '') => e ? (e[x] ?? d) : d;
  const X = ctx.formKind !== 'personal';
  const hold = e ? phaseOf(e) === 'hold' : false;
  const K = KINDS[ctx.formKind] || KINDS.personal;
  const given = ctx.formKind === 'given';

  FS = {
    programs: (v('programs', []) || []).map(p => ({ ...p })),
    hires: hiresOf(e || {}).map((h, i) => ({ ...h, _oi: i }))
  };
  if (e && !X && !FS.programs.length && e.type) {
    FS.programs = [{ name: e.type, photo: true, video: false, drone: false, male: false, female: false }];
  }

  const checks = v('checks', {}) || {}, doneN = Object.values(checks).filter(Boolean).length;
  const sv = v('services', {}) || {}, gn = v('gender', {}) || {};
  const cName = given ? v('assigned') : v('fromName');
  const cPhone = given ? v('assignedPhone') : v('fromContact');

  const top = !X
    ? `<div class="ac-wrap">
        ${fld('fClient', 'Client ka naam', v('client'), ' autocomplete="off" data-acinput="fClient"')}
        <div class="ac-drop hidden" data-ac="fClient" data-pid="fClientNo" data-role="client"></div>
      </div>
      <div class="two">${fld('fGroom', 'Dulha ka naam', v('groom'), 'placeholder="Dulha" autocomplete="off"')}${fld('fBride', 'Dulhan ka naam', v('bride'), 'placeholder="Dulhan" autocomplete="off"')}</div>
      <div class="pcard" style="margin-top:8px"><div class="pl" style="margin-top:2px">Coverage Side</div><div class="pck">${ckb('id="fBrideSide"', 'Bride Side (Dulhan)', v('brideSide'))}${ckb('id="fGroomSide"', 'Groom Side (Dulha)', v('groomSide'))}</div></div>
      <div class="sub">Kya kya programs hain?</div>
      <div id="progs">${progHtml()}</div>
      <div class="progadd"><input id="fProgIn" placeholder="Program" autocomplete="off"><button type="button" class="btn-s fill" data-act="addprog">Add</button></div>
      <div class="stchips">${TYPES.map(t => `<button type="button" class="chip pri" data-padd="${t}">${t}</button>`).join('')}</div>`
    : `${e ? `<div class="seg" style="margin:8px 0 0"><button type="button" data-xk="received" class="${given ? '' : 'on'}">Mujhe Mili</button><button type="button" data-xk="given" class="${given ? 'on' : ''}">Maine Di</button></div>` : ''}
      ${personBlock({
        name: 'fCName',
        nameLabel: given ? 'Third-Party Studio / Banda jis ko di (naam)' : 'Third-Party Studio jis ne crossing di (naam)',
        phone: 'fCPhone',
        email: (!e || isMine(e, ctx.me)) ? 'fCEmail' : '',
        hideEmail: !given,
        hint: 'hC',
        rolePref: given ? 'to' : 'from',
        vName: cName,
        vPhone: cPhone,
        vEmail: v('inviteeEmail'),
        ph: ''
      }, true)}
      ${fld('fTitle', 'Event title', e ? v('title') : '', '')}
      <div class="two">${fld('fGroom', 'Dulha ka naam', v('groom'), 'placeholder="Dulha" autocomplete="off"')}${fld('fBride', 'Dulhan ka naam', v('bride'), 'placeholder="Dulhan" autocomplete="off"')}</div>
      <div class="pcard" style="margin-top:8px"><div class="pl" style="margin-top:2px">Coverage Side</div><div class="pck">${ckb('id="fBrideSide"', 'Bride Side (Dulhan)', v('brideSide'))}${ckb('id="fGroomSide"', 'Groom Side (Dulha)', v('groomSide'))}</div></div>
      <div class="sub">Kya kya services hain?</div>
      <div class="pcard"><div class="pck">${SVC.map(([k, l]) => ckb(`id="x${l}"`, l, sv[k])).join('')}</div><div class="pl">Photographer</div><div class="pck">${GEN.map(([k, l]) => ckb(`id="x${l}"`, l, gn[k])).join('')}</div></div>`;

  const outClientBlock = X ? `<details id="outClientWrap" class="acc ${given ? '' : 'hidden'}" ${v('clientTotal') || (given && v('client')) ? 'open' : ''}>
    <summary>Client Hisab (agar apni booking cross ki) <span class="cnt">optional</span></summary>
    <div class="accb">
      
      <div class="ac-wrap">
        ${fld('fOutClient', 'Client ka naam', given ? v('client') : '', 'autocomplete="off" data-acinput="fOutClient"')}
        <div class="ac-drop hidden" data-ac="fOutClient" data-pid="fOutClientNo" data-role="client"></div>
      </div>
      ${fld('fOutClientNo', 'Client ka number', given ? v('clientPhone') : '', 'type="tel" inputmode="tel" placeholder="03xx xxxxxxx"')}
      <div class="two">
        ${fld('fClientTotal', 'Client Package (Rs)', given ? (v('clientTotal', '') || '') : '', 'inputmode="numeric" placeholder="0"')}
        <label class="f"><span>Aap ka Margin / Commission</span><input id="fMargin" readonly tabindex="-1"></label>
      </div>
    </div>
  </details>` : '';

  const payTarget = given ? 'studio_out' : X ? 'studio_in' : 'client';
  const existingPayBtn = e ? `<button type="button" class="btn-tonal" data-payadd="${esc(e.id)}|${payTarget}|0">${ic('money', 's')}Payment Installment / History Dekhein</button>` : '';
  const initDate = e ? v('date') : (presetDate || today());
  const canMarkPaid = e ? payOK(e) : (!initDate || initDate < today());

  const body = `
    <div class="kindbar k-${esc(ctx.formKind)}">${ic(K.icon)}<span>${K.label}</span>${!e ? '<button class="link" data-act="picker">Badlo</button>' : ''}</div>
    ${e ? phaseBar(e, ctx) : ''}${e ? happenedBar(e, ctx) : ''}
    ${e ? quickActs(e) : ''}
    ${top}
    ${fld('fDate', 'Tareekh', e ? v('date') : (presetDate || today()), 'type="date"')}
    <div class="two">${fld('fStart', 'Shuru ka waqt', v('start'), `type="time" ${e && !e.start ? 'disabled' : ''}`)}${fld('fEnd', 'Khatam ka waqt', v('end'), `type="time" ${e && !e.start ? 'disabled' : ''}`)}</div>
    <p class="hint warnh hidden" id="evClashWarn"></p>
    <label class="ck fullday"><input type="checkbox" id="fFull" ${e && !e.start ? 'checked' : ''}><span>Poora din (Full day) — koi waqt nahi</span></label>
    <div class="ac-wrap">
      ${fld('fVenue', 'Jagah / Location', v('venue'), 'autocomplete="off"')}
      <input type="hidden" id="fVenueMap" value="${esc(v('venueMap'))}">
      <div class="ac-drop hidden" id="vSug"></div>
    </div>
    <div class="maprow">
      <a class="link maplink" id="mapLink" target="_blank" rel="noopener" href="${esc(mapUrl(v('venue'), v('venueMap')))}">${ic('pin', 's')}<span id="mapLinkLbl">${v('venueMap') ? 'Saved GPS Pin · Maps mein kholein' : 'Google Maps mein kholein'}</span></a>
      <button type="button" class="btn-s tonal" data-act="gpspin">${ic('pin', 's')}GPS Pin</button>
    </div>
    ${!X ? `<div class="ac-wrap">
      ${fld('fClientNo', 'Client ka number', v('clientPhone') || findNum(v('client')), 'type="tel" inputmode="tel" placeholder="03xx xxxxxxx" autocomplete="off" data-acinput="fClientNo"')}
      <div class="ac-drop hidden" data-ac="fClientNo" data-nid="fClient" data-pid="fClientNo" data-role="client"></div>
    </div>
    <button type="button" class="btn-tonal pick" data-pick="fClient|fClientNo||hCl">${ic('person', 's')}Client ko Contacts se chunein</button><p class="hint" id="hCl"></p>` : ''}
    ${outClientBlock}
    <div class="sub">Payment &amp; Khata</div>
    <div class="two">
      ${fld('fTotal', !X ? 'Full Package (Rs)' : given ? 'Crossing Rate jo dena hai (Rs)' : 'Crossing Rate jo milna hai (Rs)', (given ? v('crossFee', '') : (v('total', '') || v('crossFee', ''))) || '', 'inputmode="numeric" placeholder="0"')}
      ${fld('fAdvance', given ? 'Advance jo maine diya (Rs)' : 'Advance mila (Rs)', v('advance', '') || '', 'inputmode="numeric" placeholder="0"')}
    </div>
    <label class="f"><span>Baqi Payment (Auto Calculate)</span><input id="fRem" readonly tabindex="-1"></label>
    ${existingPayBtn}
    <label class="ck pay"><input type="checkbox" id="fPaid" ${(e && (given ? e.feePaid : isPaid(e, ctx.me, ctx.team))) ? 'checked' : ''} ${canMarkPaid ? '' : 'disabled'}><span id="fPaidT">${given ? 'Maine poori payment de di' : 'Poori payment mil gayi'}</span></label>
    <p class="hint" id="fPaidH"${canMarkPaid ? ' hidden' : ''}>Event ho jane ke baad poori payment mark hogi (abhi sirf Advance likh sakte hain)</p>
    <details class="acc" ${!X || FS.hires.length ? 'open' : ''}>
      <summary>Kis kis ko hire kiya (Crew Khata) <span class="cnt" id="hireCnt">${FS.hires.length ? FS.hires.length + ' hired' : 'zaroori nahi'}</span></summary>
      <div class="accb"><div id="hires">${hireHtml()}</div><button type="button" class="btn-tonal" data-act="addhire">${ic('add', 's')}Crew / Banda Add Karo</button></div>
    </details>
    <div class="row-sw"><div class="tx"><b>Date HOLD par rakhein</b></div><label class="sw"><input type="checkbox" id="fHold" ${hold ? 'checked' : ''}><i></i></label></div>
    <div id="holdBox" class="${hold ? '' : 'hidden'}">
      ${fld('fHoldUntil', 'Hold kab tak (aakhri tareekh)', v('holdUntil'), 'type="date"')}
      
    </div>
    <label class="f"><span>Note</span><textarea id="fNotes" rows="3" >${esc(v('notes'))}</textarea></label>
    ${!X ? `<details class="acc"><summary>Photography Checklist <span class="cnt" id="ckCnt">${doneN}/${CHECKS.length}</span></summary><div class="cks">${CHECKS.map((c, i) => `<label class="ck"><input type="checkbox" data-ck="${i}" ${checks[c] ? 'checked' : ''}><span>${c}</span></label>`).join('')}</div></details>` : ''}
    ${e && canDelete(e, ctx.me, ctx.team) ? '<button class="btn-del" data-act="del">Dustbin mein daalo (Delete)</button>' : ''}`;

  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">${e ? 'Event Edit Karo' : (X ? 'Nayi Crossing' : 'Naya Event')}</div><button class="btn-text strong" data-act="save">Save</button></div><div class="sh-body">${body}</div>`, 'tall');
  calcRem(ctx);
  checkAllHireClashes(ctx);
  setTimeout(() => whoAll(ctx), 60);
}

/* ================= Payment Installment Modal ================= */
export function showPayModal(eventId, target, targetIdx, ctx) {
  track('p:' + eventId + target + targetIdx, () => showPayModal(eventId, target, targetIdx, ctx));
  const e = ctx.events.find(x => x.id === eventId);
  if (!e) return;
  const idx = Number(targetIdx) || 0;
  let title = '', tot = 0, paid = 0, rem = 0;
  if (target === 'hire') {
    const h = hiresOf(e)[idx] || {};
    title = `${h.name || 'Crew'} — Hire Payment`;
    tot = Number(h.fee) || 0; paid = hirePaid(e, idx, h); rem = hireDue(e, idx, h);
  } else if (target === 'studio_out') {
    title = `${e.assigned || 'Studio'} — Crossing Dena`;
    tot = crossOutTotal(e); paid = crossOutPaid(e); rem = crossOutDue(e);
  } else if (target === 'studio_in') {
    title = `${studioOf(e) || 'Studio'} — Crossing Milna`;
    tot = incomeTotal(e); paid = incomeGot(e, ctx.me, ctx.team); rem = incomeDue(e, ctx.me, ctx.team);
  } else {
    title = `${e.client || titleOf(e)} — Client Payment`;
    tot = incomeTotal(e); paid = incomeGot(e, ctx.me, ctx.team); rem = incomeDue(e, ctx.me, ctx.team);
  }

  const txs = payTx(e, target, target === 'hire' ? idx : null).slice().sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);
  const half = rem > 1 ? Math.round(rem / 2) : 0;

  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">${esc(title)}</div></div>
    <div class="sh-body">
      <div class="pay-summary">
        <div><small>Kul Raqam</small><b>${rs(tot)}</b></div>
        <div><small>Ada / Mila</small><b style="color:var(--ok)">${rs(paid)}</b></div>
        <div><small>Baqi</small><b style="color:${rem > 0 ? 'var(--warn)' : 'var(--ok)'}">${rs(rem)}</b></div>
      </div>
      <div class="sub">Nayi Payment Entry Add Karein</div>
      ${rem > 0 ? `<div class="stchips" style="margin-top:6px"><button type="button" class="chip pri" data-qamt="${rem}">Baqi Poora (${rs(rem)})</button>${half ? `<button type="button" class="chip" data-qamt="${half}">Aadha (${rs(half)})</button>` : ''}</div>` : ''}
      <div class="two">
        ${fld('pAmt', 'Raqam (Rs)', rem > 0 ? rem : '', 'inputmode="numeric" placeholder="0"')}
        ${fld('pDate', 'Tareekh', today(), 'type="date"')}
      </div>
      <label class="f"><span>Zariya (Method)</span><select id="pMethod">${PAY_METHODS.map(m => `<option value="${m}">${m}</option>`).join('')}</select></label>
      ${fld('pNote', 'Note', '', '')}
      <button type="button" class="btn" style="margin-top:14px" data-paysave="${esc(e.id)}|${esc(target)}|${idx}">Payment Save Karo</button>
      ${sec(`Payment History (${txs.length})`)}
      ${txs.length ? txs.map(t => `<div class="txrow">
        <div class="txi"><b>${rs(t.amount)}</b><small>${shortDate(t.date || '')} · ${esc(t.method || 'Cash')}${t.note ? ' · ' + esc(t.note) : ''}${t.byName ? ' (' + esc(t.byName) + ')' : ''}</small></div>
        <button type="button" class="icon-btn x" data-paydel="${esc(e.id)}|${esc(t.id)}" aria-label="Entry hatao">${ic('close')}</button>
      </div>`).join('') : `<p class="hint">Abhi koi payment history nahi.</p>`}
    </div>`, 'tall');
}

/* ================= Khata Party Detail & Summary Report ================= */
export function khBody(o, ctx) {
  const st = o.st;
  const rows = o.items.map(({ e, role, idx }) => {
    const off = !live(e), ph = phaseOf(e), d = e.date ? new Date(e.date + 'T00:00') : null;
    const hired = role === 'hired', hh = hired ? (hiresOf(e)[idx] || {}) : null;
    const debited = payOK(e);
    const chips = [`<span class="chip">${KROLE[role]}</span>`];
    if (off) chips.push(`<span class="chip bad">${ph === 'cancelled' ? 'Cancel' : 'Reject'}</span>`);
    else if (ph === 'hold') chips.push('<span class="chip warn">Hold</span>');
    else if (!debited) chips.push('<span class="chip">Upcoming (event ke baad debit hoga)</span>');
    else chips.push('<span class="chip pri">Confirmed</span>');

    let tot = 0, paidAmt = 0, rem = 0, target = 'client';
    if (hired) {
      tot = Number(hh.fee) || 0; paidAmt = hirePaid(e, idx, hh); rem = hireDue(e, idx, hh); target = 'hire';
    } else if (role === 'to') {
      tot = crossOutTotal(e); paidAmt = crossOutPaid(e); rem = crossOutDue(e); target = 'studio_out';
    } else if (role === 'from') {
      tot = incomeTotal(e); paidAmt = incomeGot(e, ctx.me, ctx.team); rem = incomeDue(e, ctx.me, ctx.team); target = 'studio_in';
    } else {
      tot = incomeTotal(e); paidAmt = incomeGot(e, ctx.me, ctx.team); rem = incomeDue(e, ctx.me, ctx.team); target = 'client';
    }

    const done = hired ? hh.paid : role === 'to' ? e.feePaid : isPaid(e, ctx.me, ctx.team);
    if (!off && (tot || paidAmt || rem)) {
      chips.push(`<span class="chip">Kul ${rs(tot)}</span>`);
      if (paidAmt) chips.push(`<span class="chip ok">Ada ${rs(paidAmt)}</span>`);
      if (rem > 0) chips.push(`<span class="chip ${debited ? (hired || role === 'to' ? 'bad' : 'warn') : ''}">${debited ? 'Baqi ' : 'Expected '}${rs(rem)}</span>`);
    }

    const txs = payTx(e, target, hired ? idx : null);
    const txLine = txs.length ? `<div class="k-txs">${txs.slice(-3).map(p => `<span>${p.batch ? `<i class="bchain"></i>` : ''}${shortDate(p.date)}: ${rs(p.amount)} (${esc(p.method || 'Cash')})${p.batch ? ` · ek sath ${rs(p.batchAmt)} ka hissa` : ''}</span>`).join('')}</div>` : '';

    const eid = esc(e.id);
    const actions = off ? '' : `<div class="k-acts">
      <button type="button" class="btn-s fill" data-payadd="${eid}|${target}|${idx ?? 0}">${ic('money', 's')}+ Payment</button>
      <label class="ck sm"><input type="checkbox" data-pay="${eid}|${role}|${idx ?? ''}" ${done ? 'checked' : ''} ${debited ? '' : 'disabled'}><span>${hired || role === 'to' ? 'Poora Ada' : 'Poora Mila'}${debited ? '' : ' (event ke baad)'}</span></label>
    </div>`;

    return `<div class="krow${off ? ' off' : ''}">
      <div class="kd">${d ? `<b>${d.getDate()}</b><small>${MS[d.getMonth()]}</small>` : ic('cal')}</div>
      <div class="kb2">
        <div class="t" data-open="${eid}">${esc(titleOf(e))}</div>
        <div class="chips">${chips.join('')}</div>
        ${txLine}
        ${actions}
      </div>
    </div>`;
  }).join('');

  return `<div class="pay-summary" style="margin-bottom:10px">
      <div><small>Milna Baqi</small><b style="color:${st.recv ? 'var(--warn)' : 'var(--ok)'}">${rs(st.recv)}</b></div>
      <div><small>Dena Baqi</small><b style="color:${st.owe ? 'var(--bad)' : 'var(--ok)'}">${rs(st.owe)}</b></div>
      <div><small>Upcoming</small><b style="color:var(--primary)">${st.upcoming} event</b></div>
    </div>
    ${(st.recv > 0 && st.owe > 0) ? `<div class="netline"><span>Hisab ke baad (Milna − Dena)</span><b style="color:${st.recv >= st.owe ? 'var(--warn)' : 'var(--bad)'}">${st.recv === st.owe ? 'Barabar' : (st.recv > st.owe ? 'Aap ko milna ' : 'Aap ko dena ') + rs(Math.abs(st.recv - st.owe))}</b></div>` : ''}
    ${(st.upRecv > 0 || st.upOwe > 0) ? `<div class="muted" style="font-size:12.5px;margin:0 2px 8px">Event ke baad: ${st.upRecv > 0 ? 'Milna ' + rs(st.upRecv) : ''}${st.upRecv > 0 && st.upOwe > 0 ? ' · ' : ''}${st.upOwe > 0 ? 'Dena ' + rs(st.upOwe) : ''}</div>` : ''}
    <div class="muted" style="font-size:12.5px;margin:0 2px 8px">${st.live} active · ${st.hold} hold · ${st.cancel} cancel</div>
    ${rows || empty('wallet', 'Abhi koi event entry nahi')}`;
}

export function showKhata(key, ctx) {
  track('k:' + key, () => showKhata(key, ctx));
  const o = khataData(ctx.events, ctx.studios, ctx.me, ctx.team).find(x => x.key === key);
  if (!o) return;
  ctx.khCur = key;
  const qacts = `<div class="qrow" style="margin-bottom:10px">
    ${o.phone ? `<a class="btn-s tonal" href="tel:${telNum(o.phone)}">${ic('call', 's')}Call</a><a class="btn-s tonal" href="https://wa.me/${intl(o.phone)}">${ic('chat', 's')}WhatsApp</a>` : ''}
    <button type="button" class="btn-s fill" data-sharekh="${esc(o.key)}">${ic('share', 's')}Hisab Share</button>
    ${(o.st.recv > 0 || o.st.owe > 0) ? `<button type="button" class="btn-s tonal" data-bulk="${esc(o.key)}|${o.st.recv > 0 ? 'in' : 'out'}">${ic('money', 's')}Ek Sath Payment</button>` : ''}
  </div>`;
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">${esc(o.name)}</div>${o.sid ? `<button class="btn-text strong" data-act="editst" data-id="${esc(o.sid)}">Edit</button>` : ''}</div>
    <div class="sh-body">${qacts}<div id="khb">${khBody(o, ctx)}</div></div>`, 'tall');
}

/* ===== Ek Sath Payment: kai events ki ek hi raqam, purane events se pehle ===== */
export function bulkItems(o, ctx, dir) {
  const out = [];
  o.items.forEach(({ e, role, idx }) => {
    if (!live(e) || phaseOf(e) === 'hold' || phaseOf(e) === 'cancelled' || !payOK(e)) return;
    let rem = 0, target = '', tix = 0;
    if (dir === 'in' && role === 'from') { rem = incomeDue(e, ctx.me, ctx.team); target = 'studio_in'; }
    else if (dir === 'in' && role === 'client') { rem = incomeDue(e, ctx.me, ctx.team); target = 'client'; }
    else if (dir === 'out' && role === 'to') { rem = crossOutDue(e); target = 'studio_out'; }
    else if (dir === 'out' && role === 'hired') { rem = hireDue(e, idx, hiresOf(e)[idx] || {}); target = 'hire'; tix = idx || 0; }
    if (rem > 0) out.push({ e, target, tix, rem, key: e.id + '|' + target + '|' + tix });
  });
  return out.sort((a, b) => (a.e.date || '') < (b.e.date || '') ? -1 : (a.e.date || '') > (b.e.date || '') ? 1 : 0);
}

export function bulkAlloc(items, amt) {
  let left = amt;
  return items.map(it => {
    const give = Math.min(it.rem, left); left -= give;
    return { ...it, give };
  });
}

export function bulkPreview() {
  const items = [...document.querySelectorAll('[data-bk]')];
  const amt = num(val('bAmt'));
  const sel = items.filter(c => c.checked).map(c => ({ rem: Number(c.dataset.rem), id: c.dataset.bk }));
  const al = bulkAlloc(sel, amt);
  const map = new Map(al.map(a => [a.id, a.give]));
  items.forEach(c => {
    const el = document.getElementById('bg_' + c.dataset.i); if (!el) return;
    const g = map.get(c.dataset.bk) || 0, rem = Number(c.dataset.rem);
    el.className = 'bgv' + (g >= rem && g > 0 ? ' full' : g > 0 ? ' part' : '');
    el.textContent = !c.checked ? '—' : g <= 0 ? 'Rs 0' : g >= rem ? `${rs(g)} · poora` : `${rs(g)} · baqi ${rs(rem - g)}`;
  });
  const tot = sel.reduce((s, x) => s + x.rem, 0), used = al.reduce((s, x) => s + x.give, 0);
  const sm = document.getElementById('bSum');
  if (sm) sm.innerHTML = amt > tot && tot > 0 ? `<span class="bad">Raqam zyada hai: chune hue events ka baqi sirf ${rs(tot)} hai</span>` : `Chune hue baqi: <b>${rs(tot)}</b> · Is payment se: <b>${rs(used)}</b>`;
}

export function showBulkPay(key, dir, ctx) {
  track('b:' + key + dir, () => showBulkPay(key, dir, ctx));
  const o = khataData(ctx.events, ctx.studios, ctx.me, ctx.team).find(x => x.key === key);
  if (!o) return;
  const items = bulkItems(o, ctx, dir);
  const other = dir === 'in' ? 'out' : 'in';
  const hasOther = bulkItems(o, ctx, other).length > 0;
  const total = items.reduce((s, x) => s + x.rem, 0);
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Ek Sath Payment</div></div>
    <div class="sh-body">
      <div class="seg" style="margin:8px 0 10px"><button type="button" data-bdir="${esc(key)}|in" class="${dir === 'in' ? 'on' : ''}">Mujhe Mili</button><button type="button" data-bdir="${esc(key)}|out" class="${dir === 'out' ? 'on' : ''}">Maine Di</button></div>
      ${items.length ? `
      <div class="bchain-list">${items.map((it, i) => `<label class="brow">
        <input type="checkbox" checked data-bk="${esc(it.key)}" data-rem="${it.rem}" data-i="${i}">
        <span class="bl"><b>${esc(titleOf(it.e))}</b><small>${it.e.date ? fmtDate(it.e.date) : ''} · Baqi ${rs(it.rem)}</small></span>
        <span class="bgv" id="bg_${i}">—</span>
      </label>`).join('')}</div>
      <div class="stchips" style="margin-top:8px"><button type="button" class="chip pri" data-qbulk="${total}">Sab baqi (${rs(total)})</button></div>
      <div class="two">${fld('bAmt', dir === 'in' ? 'Total raqam jo mili (Rs)' : 'Total raqam jo di (Rs)', total, 'inputmode="numeric" placeholder="0"')}${fld('bDate', 'Tareekh', today(), 'type="date"')}</div>
      <label class="f"><span>Zariya (Method)</span><select id="bMethod">${PAY_METHODS.map(m => `<option value="${m}">${m}</option>`).join('')}</select></label>
      ${fld('bNote', 'Note', '', '')}
      <p class="hint" id="bSum"></p>
      <button type="button" class="btn" data-act="bulksave" data-bulk="${esc(key)}|${dir}">Payment Save Karo</button>`
      : empty('check', dir === 'in' ? 'Is taraf milne wali koi baqi payment nahi' : 'Is taraf dene wali koi baqi payment nahi')}
    </div>`, 'tall');
  if (items.length) bulkPreview();
}

export function showStudioForm(id, ctx) {
  track('s:' + id, () => showStudioForm(id, ctx));
  const x = id ? ctx.studios.find(y => y.id === id) : null;
  const roleVal = x ? (x.role || 'from') : 'from';
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">${x ? 'Contact Edit Karo' : 'Naya Studio / Contact'}</div><button class="btn-text strong" data-act="savest" data-id="${x ? esc(x.id) : ''}">Save</button></div>
    <div class="sh-body">
      <label class="f"><span>Category</span><select id="stRole">
        <option value="from" ${roleVal === 'from' ? 'selected' : ''}>Studio (Crossing)</option>
        <option value="hired" ${roleVal === 'hired' ? 'selected' : ''}>Hire / Crew (Photographer/Videographer)</option>
        <option value="client" ${roleVal === 'client' ? 'selected' : ''}>Client</option>
      </select></label>
      ${personBlock({ name: 'stName', nameLabel: 'Studio / Party ka naam', phone: 'stPhone', hint: 'hSt', vName: x ? x.name : '', vPhone: x ? x.phone : '', ph: '' }, true)}
      ${x && x.owner === ctx.me?.email ? `<button class="btn-tonal bad" data-act="delst" data-id="${esc(x.id)}">Ye Contact Hatao</button>` : ''}
    </div>`, 'tall');
}

function chartHtml(events, me, team) {
  const series = sixMonthSeries(events, me, team);
  const max = Math.max(1, ...series.map(x => Math.max(x.earn, x.cost)));
  if (!series.some(x => x.earn || x.cost)) return '';
  return `<div class="chart-card">
    <div class="ch-head"><span>${ic('chart', 's')} 6-Mahine Cashflow Report</span></div>
    <div class="bars">${series.map(s => {
      const h1 = s.earn ? Math.max(6, Math.round((s.earn / max) * 76)) : 2;
      const h2 = s.cost ? Math.max(6, Math.round((s.cost / max) * 76)) : 2;
      return `<div class="bc" title="${esc(s.fullLabel)}: Kamai ${rs(s.earn)}, Kharcha ${rs(s.cost)}">
        <div class="bp"><i class="a" style="height:${h1}px"></i><i class="b" style="height:${h2}px"></i></div>
        <small>${s.label}</small>
      </div>`;
    }).join('')}</div>
    <div class="lgd"><span><i style="background:var(--ok)"></i>Kamai (Income)</span><span><i style="background:var(--warn)"></i>Kharcha (Crossing/Hire)</span></div>
  </div>`;
}

export function showSummary(ctx) {
  track('sum', () => showSummary(ctx));
  const t = today(), wk = new Date(Date.now() - 6 * 864e5);
  const wks = `${wk.getFullYear()}-${String(wk.getMonth() + 1).padStart(2, '0')}-${String(wk.getDate()).padStart(2, '0')}`;
  const yr = t.slice(0, 4), ym = ymOf(0), pm = ymOf(1);
  const inP = e => ctx.accp === 'all' || (!!e.date && (ctx.accp === 'month' ? e.date.slice(0, 7) === ym : ctx.accp === 'prev' ? e.date.slice(0, 7) === pm : e.date.slice(0, 4) === yr));
  const curA = acct(ctx.events, inP, ctx.me, ctx.team);
  const curProfit = curA.earn - curA.cost;
  const lbl = (ACCP.find(x => x[0] === ctx.accp) || ACCP[0])[1];

  const row = (l, fn) => {
    const a = acct(ctx.events, fn, ctx.me, ctx.team), pr = a.earn - a.cost;
    return `<div class="sumr"><div class="sh"><b>${esc(l)}</b><small>${a.n} events</small></div><div class="sg">
      <span>Kamai<b>${rs(a.earn)}</b></span><span>Kharcha<b>${rs(a.cost)}</b></span>
      <span>Munafa<b style="color:${pr < 0 ? 'var(--bad)' : 'var(--ok)'}">${pr < 0 ? '-' : ''}${rs(Math.abs(pr))}</b></span>
      <span>Mil chuka<b>${rs(a.got)}</b></span><span>Baqi milna<b>${rs(a.due)}</b></span><span>Maine diya<b>${rs(a.paid)}</b></span>
    </div></div>`;
  };
  const ms = [0, 1, 2, 3, 4, 5].map(b => {
    const k = ymOf(b);
    return row(MONTHS[Number(k.slice(5)) - 1] + ' ' + k.slice(0, 4), e => !!e.date && e.date.slice(0, 7) === k);
  }).join('');

  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Business Summary &amp; Report</div></div>
    <div class="sh-body">
      <div class="acc-p">${ACCP.map(([k, l]) => `<button data-sumaccp="${k}" class="${ctx.accp === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="big" style="margin-bottom:10px">
        <small>NET MUNAFA (${esc(lbl).toUpperCase()})</small>
        <b>${curProfit < 0 ? '-' : ''}${rs(Math.abs(curProfit))}</b>
        <div class="bm"><span>Kamai <b>${rs(curA.earn)}</b></span><span>Kharcha <b>${rs(curA.cost)}</b></span><span>${curA.n} events</span></div>
      </div>
      <div class="stats s3" style="margin-bottom:12px">
        <div class="stat"><b class="sm" style="color:var(--ok)">${rs(curA.got)}</b><span>Mil chuka</span></div>
        <div class="stat"><b class="sm" style="color:var(--warn)">${rs(curA.due)}</b><span>Baqi milna</span></div>
        <div class="stat"><b class="sm" style="color:var(--bad)">${rs(curA.paid)}</b><span>Maine diya</span></div>
        <div class="stat"><b class="sm">${rs(curA.owe)}</b><span>Dena baqi</span></div>
      </div>
      ${chartHtml(ctx.events, ctx.me, ctx.team)}
      ${sec('Quick Breakdowns')}
      ${row('Aaj', e => e.date === t)}
      ${row('Pichle 7 Din', e => !!e.date && e.date >= wks && e.date <= t)}
      ${row('Is Saal (' + yr + ')', e => !!e.date && e.date.slice(0, 4) === yr)}
      ${row('Ab Tak Kul', () => true)}
      ${sec('Pichle 6 Mahine')}${ms}
    </div>`, 'tall');
}

export function showStat(k, statsFn, ctx) {
  track('st:' + k, () => showStat(k, statsFn, ctx));
  const [title, l] = statsFn(k, ctx.events, ctx.me, ctx.team);
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">${title} (${l.length})</div></div>
    <div class="sh-body">${l.length ? l.map((e, i) => evItem(e, i, true, false, ctx)).join('') : empty('check', 'Abhi kuch nahi')}</div>`, 'tall');
}

export function pastListHtml(ctx, anim = false) {
  const L = sortDesc(ctx.pastQ());
  return L.length ? L.map((e, i) => `<div class="item${anim ? ' pop' : ''}" style="--i:${Math.min(i, 8)}">
    <div class="lead">${e.date ? `<b>${new Date(e.date + 'T00:00').getDate()}</b><small>${MS[new Date(e.date + 'T00:00').getMonth()]}</small>` : ic('cal')}</div>
    <div class="ibody"><div class="t">${esc(titleOf(e))}</div><div class="m"><span class="mi">${e.date ? fmtDate(e.date) : ''}</span></div>
    <div class="acts"><button class="btn-s fill" data-hap="yes" data-id="${esc(e.id)}">${tr('yes_happened')}</button><button class="btn-s tonal" data-hap="no" data-id="${esc(e.id)}">${tr('no_reject')}</button></div></div>
  </div>`).join('') : empty('check', 'Sab ka jawab de diya');
}

export function showPast(ctx) {
  track('past', () => showPast(ctx));
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Kya ye events hue?</div></div>
    <div class="sh-body">
      
      <div id="pastList">${pastListHtml(ctx, true)}</div>
    </div>`, 'tall');
}

const NIC = {
  newev: 'add', invite: 'inn', watch: 'hold', accepted: 'check', done: 'check',
  declined: 'close', reject: 'close', cancel: 'close', deleted: 'trash',
  restored: 'check', update: 'cal', team_add: 'users', team_rm: 'users',
  payment: 'money', signup_req: 'users', approved: 'check'
};

export function showNotifs(ctx) {
  track('n', () => showNotifs(ctx));
  const unread = ctx.notifs.filter(n => !n.read).length;
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Notifications</div>${unread ? '<button class="btn-text" data-act="readall">Sab parh liye</button>' : ''}</div>
    <div class="sh-body">${ctx.notifs.length ? ctx.notifs.map(n => {
      const ntype = NIC[n.type] ? n.type : 'bell';
      return `<button class="nitem${n.read ? '' : ' un'}" data-nopen="${esc(n.id)}">
      <span class="ni t-${ntype}">${ic(NIC[n.type] || 'bell')}</span>
      <span class="nt"><b>${esc(n.text)}</b><small>${fmtStamp(n.createdAt)}</small></span>
      ${n.read ? '' : '<i class="dot"></i>'}
    </button>`;
    }).join('') : empty('bell', 'Abhi koi notification nahi')}</div>`, 'tall');
}

export function showTrash(ctx) {
  track('tr', () => showTrash(ctx));
  const L = ctx.trash.filter(e => canDelete(e, ctx.me, ctx.team)).sort((a, b) => a.deletedAt < b.deletedAt ? 1 : -1);
  const daysLeft = e => Math.max(0, Math.ceil((new Date(e.deletedAt).getTime() + DAY30 - Date.now()) / 864e5));
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Studio Dustbin (${L.length})</div></div>
    <div class="sh-body">
      
      ${L.length ? L.map((e, i) => `<div class="item past pop" style="--i:${Math.min(i, 8)}">
        <div class="lead">${e.date ? `<b>${new Date(e.date + 'T00:00').getDate()}</b><small>${MS[new Date(e.date + 'T00:00').getMonth()]}</small>` : ic('cal')}</div>
        <div class="ibody"><div class="t">${esc(titleOf(e))}</div>
          <div class="chips"><span class="chip bad">${daysLeft(e)} din baqi</span>${e.deletedBy ? `<span class="chip">By ${esc(e.deletedBy.split('@')[0])}</span>` : ''}</div>
          <div class="acts"><button class="btn-s fill" data-act="restore" data-id="${esc(e.id)}">Wapas Lao</button><button class="btn-s tonal" data-act="purge" data-id="${esc(e.id)}">Hamesha Hatao</button></div>
        </div>
      </div>`).join('') : empty('check', 'Dustbin khali hai')}
    </div>`, 'tall');
}

/* Owner-only preview: members whose role is not chosen yet keep their old access until the owner decides. Never auto-promoted. */
function rolePreviewHtml(ctx) {
  if (!ctx.me || !isOwner(ctx.me)) return '';
  const un = ctx.team.filter(t => /@member\.myevent\.app$/.test(t.email) && !cleanRole(t.role));
  if (!un.length) return '';
  return `<div class="dcard" style="margin-top:0"><div class="t">Role chunna baaqi hai (${un.length})</div>
    <div class="muted" style="font-size:13px;margin-top:4px">${un.map(t => esc(t.name)).join(', ')}.<br>${esc(roleInfo(''))} Role chunne tak ye members purane tareeqe se kaam karte rahenge.</div></div>`;
}

export function showTeam(ctx) {
  track('team', () => showTeam(ctx));
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Studio Team (${esc(ctx.me.studio || 'Studio')})</div></div>
    <div class="sh-body">
      
      ${rolePreviewHtml(ctx)}
      ${ctx.team.length ? `<div class="tmlist">${ctx.team.map(t => {
        const mem = /@member\.myevent\.app$/.test(t.email);
        const rl = cleanRole(t.role);
        const roleBtn = mem && isOwner(ctx.me) ? `<button type="button" class="btn-s ${rl ? 'fill' : 'tonal'}" data-act="roleteam" data-id="${esc(t.email)}" style="margin-top:6px">${esc(roleName(rl))}</button>` : '';
        return `<div class="tmcard">${avatarOf(t.name)}<div class="tmi"><b>${esc(t.name)}</b><small>${mem ? '@' + esc(t.username || t.email.split('@')[0]) + ' · Member' : esc(t.email)}</small>${roleBtn}</div><div class="tmb">
          <button class="icon-btn" data-act="rnteam" data-id="${esc(t.email)}" aria-label="Naam badlo">${ic('edit')}</button>
          ${mem && isOwner(ctx.me) ? `<button class="icon-btn" data-act="credteam" data-id="${esc(t.email)}" aria-label="Username">${ic('person')}</button>` : ''}
          ${mem && isOwner(ctx.me) && ctx.appConfig && ctx.appConfig.flags && ctx.appConfig.flags.backend === true ? `<button class="icon-btn" data-act="pwmember" data-id="${esc(t.email)}" aria-label="Naya password">${ic('lock')}</button>` : ''}
          <button class="icon-btn bad" data-act="rmteam" data-id="${esc(t.email)}" aria-label="Hatao">${ic('trash')}</button></div></div>`;
      }).join('')}</div>` : empty('users', 'Abhi koi teammate add nahi')}
      ${sec('Naya Member')}
      <div class="tmform">
        ${fld('mbName', 'Naam', '', 'autocapitalize="words" autocomplete="off"')}
        ${fld('mbUser', 'Username', '', 'autocapitalize="none" autocomplete="off"')}
        ${fld('mbPass', 'Password (8+ harf, harf aur number)', '', 'type="password" autocapitalize="none" autocomplete="new-password"')}
        <button class="btn" data-act="mkmember" style="margin-top:12px">Member Account Banao</button>
      </div>
    </div>`, 'tall');
  attachPw($('#mbPass'), true);
}

export function planCardHtml(ctx, isAdmin) {
  if (isAdmin) return '';
  const i = ctx.plan || { state: 'legacy' };
  const member = ctx.me && ctx.me.role === 'member';
  const head = i.state === 'trial' ? 'Free Trial' : i.state === 'paid' ? 'Package Active' : 'MyEvent Studio Pro';
  const line = i.state === 'trial' ? `${i.days} din baqi · ${untilTxt({ plan: 'trial', trialEnd: i.until })} tak`
    : i.state === 'paid' ? `${i.days} din baqi · ${untilTxt({ plan: 'paid', paidUntil: i.until })} tak` : 'Purana account';
  return `<div class="plancard"><div><b>${head}</b><span>${line}</span></div>${member ? '' : `<button type="button" class="btn-s fill" data-act="buyplan">${i.state === 'paid' ? 'Renew' : 'Purchase'}</button>`}</div>`;
}

/* ================= Admin: accounts, trial aur package ================= */
const untilTxt = u => { const i = planInfo(u); return i.until ? new Date(i.until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
function userCard(u, need) {
  const i = planInfo(u), st = u.status || 'approved';
  const cls = need ? 'warn' : (i.state === 'paid' ? 'ok' : (i.state === 'trial' ? 'trial' : ''));
  const lbl = st === 'pending' ? (i.state === 'expired' ? 'Trial khatam' : 'Naya account') : st === 'rejected' ? 'Reject' : planLabel(i);
  return `<div class="dcard">
    <div class="uhead"><div class="t">${esc(u.name || 'User')}${u.studio ? ' · ' + esc(u.studio) : ''}</div><span class="pchip ${cls}">${esc(lbl)}</span></div>
    <div class="muted" style="font-size:12.5px;margin-top:3px">${esc(u.email)}${u.username ? ' · @' + esc(u.username) : ''}</div>
    ${i.until ? `<div class="muted" style="font-size:12.5px;margin-top:2px">${i.state === 'expired' ? 'Khatam hua' : 'Tak'}: ${esc(untilTxt(u))}</div>` : ''}
    <div class="acts" style="margin-top:10px">
      <button class="btn-s fill" data-appr="grant|${esc(u.email)}">${i.state === 'paid' ? '1 Saal Barhao' : '1 Saal Allow'}</button>
      ${st === 'pending' ? `<button class="btn-s tonal" data-appr="rejected|${esc(u.email)}">${tr('reject')}</button>` : ''}
      <button class="btn-s tonal bad" data-appr="delete|${esc(u.email)}">Account Hatao</button>
    </div>
  </div>`;
}
export function showApprovals(ctx) {
  track('ap', () => showApprovals(ctx));
  const all = (ctx.allUsers || []).filter(u => u.email !== ADMIN_EMAIL && u.role !== 'member');
  const need = all.filter(needsAction), rest = all.filter(u => !needsAction(u) && (u.status || 'approved') !== 'rejected');
  const cfg = ctx.appConfig || {};
  const minB = Number(cfg.minBuild) || 0;
  const flags = { quote: true, drive: true, signup: true, backup: true, backend: false, ...(cfg.flags || {}) };
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">${tr('admin_approvals')} (${need.length})</div></div>
    <div class="sh-body">
      <div class="accsum">${[['Total', all.length], ['Trial', all.filter(u => planInfo(u).state === 'trial').length], ['Paid', all.filter(u => planInfo(u).state === 'paid').length], ['Expired', all.filter(u => planInfo(u).state === 'expired').length]].map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>
      <div class="setmenu" style="margin-top:10px">
        <button type="button" class="setrow" data-act="errlogs"><span>${ic('bug', 's')}Bug Reports &amp; Crash Logs (.log)</span><b class="cnt">${(ctx.errLogs || []).length || ''}</b><em>›</em></button>
      </div>
      ${sec('Action chahiye (' + need.length + ')')}
      ${need.length ? need.map(u => userCard(u, true)).join('') : empty('check', 'Koi account intezar mein nahi')}
      ${rest.length ? sec('Baaqi accounts (' + rest.length + ')') + rest.map(u => userCard(u, false)).join('') : ''}
      ${sec('APK Security & Remote Feature Flags')}
      <p class="hint" style="margin-top:0">Bina nayi APK banaye poore app ke features ya Maintenance lock control karein (mojooda build: ${window.APP_BUILD || 0}).</p>
      <div class="dcard">
        <label class="f" style="margin-top:0"><span>Minimum Build Lock (Purani/mod APK block karein)</span><input id="admMinBuild" type="number" inputmode="numeric" min="0" value="${minB}" placeholder="0"></label>
        <div class="row-sw"><div class="tx"><b>Maintenance Mode</b><small>Sab users ki app temporary band kar dein</small></div><label class="sw"><input type="checkbox" id="admMaintOn" ${cfg.maintenanceOn ? 'checked' : ''}><i></i></label></div>
        <label class="f"><span>Maintenance Message</span><input id="admMaintMsg" value="${esc(cfg.maintenanceMsg || '')}" placeholder="App update / maintenance chal rahi hai..."></label>
        <div class="row-sw"><div class="tx"><b>Quotation Tab ON</b></div><label class="sw"><input type="checkbox" id="admFlgQuote" ${flags.quote !== false ? 'checked' : ''}><i></i></label></div>
        <div class="row-sw"><div class="tx"><b>Google Drive Backup ON</b></div><label class="sw"><input type="checkbox" id="admFlgDrive" ${flags.drive !== false ? 'checked' : ''}><i></i></label></div>
        <div class="row-sw"><div class="tx"><b>New User Signups ON</b></div><label class="sw"><input type="checkbox" id="admFlgSignup" ${flags.signup !== false ? 'checked' : ''}><i></i></label></div>
        <div class="row-sw"><div class="tx"><b>Cloud Auto-Backup ON</b></div><label class="sw"><input type="checkbox" id="admFlgBackup" ${flags.backup !== false ? 'checked' : ''}><i></i></label></div>
        <div class="row-sw"><div class="tx"><b>Server Backend ON</b><small>Sirf tab chalu karein jab Functions deploy ho chuke hon</small></div><label class="sw"><input type="checkbox" id="admFlgServer" ${flags.backend === true ? 'checked' : ''}><i></i></label></div>
        <button type="button" class="btn" data-act="saveminbuild" style="margin-top:10px">Save Security &amp; Feature Flags</button>
      </div>
    </div>`, 'full');
}

export const remChipsHtml = () => {
  const cur = remList();
  if (!cur.length) return '';
  return cur.map(m => `<div class="rrow"><span class="ri">${ic('bell', 's')}</span><span class="rl">${remLbl(m)}</span><button type="button" class="rx" data-rem="${m}" aria-label="Hatao">${ic('close', 's')}</button></div>`).join('');
};

export const MODES = [
  ['auto', 'Auto'],
  ['light', 'Day'],
  ['dark', 'Dark'],
  ['jet', 'Jet Black']
];

export const THEMES = [
  ['teal', 'Teal Studio', '#0f766e'],
  ['purple', 'Purple Contrast', '#7e22ce'],
  ['blue', 'Blue Contrast', '#1d4ed8'],
  ['emerald', 'Emerald Pro', '#047857'],
  ['crimson', 'Crimson Gold', '#be123c'],
  ['mono', 'Mono Contrast', '#18181b']
];

const LANGSW = lang => `<button type="button" class="lsw" data-l="${lang}" data-setlang="${lang === 'en' ? 'ur' : 'en'}" aria-label="Language"><span class="lt lt-en">ENG</span><span class="lt lt-ur">URDU</span><span class="lk"><b class="lk-en">EN</b><b class="lk-ur">UR</b></span></button>`;
const WAI = (n = 18) => `<svg class="i s" viewBox="0 0 24 24" width="${n}" height="${n}" fill="currentColor" aria-hidden="true"><path d="M20.5 3.5A11.8 11.8 0 0 0 .1 11.9c0 2.1.6 4.1 1.6 5.9L0 24l6.4-1.7a11.9 11.9 0 0 0 5.6 1.4h0A11.9 11.9 0 0 0 20.5 3.5zM12 21.7h0a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.8 1 1-3.7-.2-.4A9.8 9.8 0 1 1 12 21.7zm5.4-7.3c-.3-.1-1.7-.9-2-1s-.5-.1-.7.1-.8 1-1 1.2-.4.2-.6.1a8 8 0 0 1-4-3.5c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.7 3.7 0 0 0-1.1 2.7 6.4 6.4 0 0 0 1.4 3.4 14.7 14.7 0 0 0 5.6 4.9c2.1.9 2.9 1 4 .8a3.4 3.4 0 0 0 2.2-1.6 2.7 2.7 0 0 0 .2-1.6c-.1-.1-.3-.2-.6-.3z"/></svg>`;
const LOCKI = '<svg class="i s" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

export function showSettings(ctx, page) {
  if (page !== undefined) ctx.setPage = page;
  page = ctx.setPage || '';
  const ini = (ctx.me.name || '?').trim().charAt(0).toUpperCase();
  const lang = getLang();
  const isAdmin = ctx.me.email === ADMIN_EMAIL;
  const trashCount = ctx.trash.filter(e => canDelete(e, ctx.me, ctx.team)).length;
  const own = isOwner(ctx.me);
  const trialLock = !!(ctx.plan && ctx.plan.state === 'trial');
  const PAGES = [
    ['acc', 'Account Information', 'users'],
    ['sec', 'Security & App Lock', 'shield'],
    ['qset', 'Quotation Settings', 'quote'],
    ['not', 'Notification', 'bell'],
    ['thm', 'Themes', 'camera'],
    ...(own ? [['drv', 'Google Drive Backup', 'download']] : []),
    ['lng', 'Language', 'chat'],
    ['abt', 'About', 'aperture'],
    ['cnt', 'Contact Us', 'wa']
  ];
  const PT = Object.fromEntries(PAGES.map(x => [x[0], x[1]]));
  const head = page
    ? `<div class="sh-head"><button class="icon-btn" data-act="setback" aria-label="Wapas">${ic('left')}</button><div class="sh-title">${PT[page] || tr('settings_title')}</div>${closeBtn}</div>`
    : `<div class="sh-head">${closeBtn}<div class="sh-title">${tr('settings_title')}</div></div>`;
  let body = '';
  if (!page) {
    body = `
      <div class="prof">
        <div class="avatar big">${esc(ini)}</div>
        <div>
          <b>${esc(ctx.me.name)} ${isAdmin ? `<span class="admin-badge">${tr('admin_badge')}</span>` : ''}</b>
          <div class="muted">${esc(ctx.me.email)}</div>
        </div>
        <button type="button" class="lo-btn" data-act="logout">${tr('logout')}</button>
      </div>
      <div class="setmenu">${PAGES.map(([k, l, i]) => k === 'lng'
        ? `<div class="setrow lngrow"><span>${ic(i, 's')}${l}</span>${LANGSW(lang)}</div>`
        : `<button type="button" class="setrow" data-act="${k === 'cnt' ? 'openwa' : k === 'qset' ? 'qset' : 'setpage'}" data-pg="${k}"><span>${i === 'wa' ? WAI() : ic(i, 's')}${l}${k === 'drv' && trialLock ? '<b class="lockt">' + LOCKI + 'Purchase</b>' : ''}</span><em>›</em></button>`).join('')}</div>
      <div class="brandft"><div class="bf-mark">${ic('aperture')}</div><b>Billi&#39;s Tech</b><small>&copy; 2026 Billi&#39;s Tech&reg; &middot; Sab haqooq mehfooz</small><small class="bf-v">MyEvent Studio Pro 4.0 &middot; Build ${window.APP_BUILD || 0}${ctx.store && ctx.store.mode === 'demo' ? ' &middot; Demo' : ''}</small></div>`;
  } else if (page === 'acc') {
    body = `
      <div class="prof">
        <div class="avatar big">${esc(ini)}</div>
        <div>
          <b>${esc(ctx.me.name)} ${isAdmin ? `<span class="admin-badge">${tr('admin_badge')}</span>` : ''}</b>
          <div class="muted">${esc(ctx.me.email)}</div>
        </div>
      </div>
      ${planCardHtml(ctx, isAdmin)}
      <div class="setmenu">
        ${isAdmin ? `<button type="button" class="setrow" data-act="approvals"><span>${ic('users', 's')}${tr('admin_approvals')}</span><b class="cnt${(ctx.pendingUsers || []).length ? ' hot' : ''}">${(ctx.pendingUsers || []).length}</b><em>›</em></button>` : ''}
        ${isAdmin ? `<button type="button" class="setrow" data-act="errlogs"><span>${ic('bug', 's')}Bug Reports &amp; Logs</span><b class="cnt">${(ctx.errLogs || []).length || ''}</b><em>›</em></button>` : ''}
        <button type="button" class="setrow" data-act="team"><span>${ic('users', 's')}Partners &amp; Team</span><b class="cnt">${ctx.team.length}</b><em>›</em></button>
        <button type="button" class="setrow" data-act="trash"><span>${ic('trash', 's')}Studio Dustbin</span><b class="cnt">${trashCount}</b><em>›</em></button>
        <button type="button" class="setrow" data-act="exprep"><span>${ic('download', 's')}Export Report (PDF)</span><em>›</em></button>
      </div>
      ${sec('Profile')}
      <div class="fsave">${fld('sStudio', 'Studio ka naam', ctx.me.studio || '', 'autocomplete="off"')}<button class="btn-s fill" data-act="savestudio">Save</button></div>
      <div class="fsave">${fld('sUser', 'Username', lsGet('me_username', ''), 'autocapitalize="none"')}<button class="btn-s fill" data-act="saveuser">Save</button></div>
      <div class="fsave">${fld('sPhone', 'Phone number', lsGet('me_phone', ''), 'type="tel" inputmode="tel"')}<button class="btn-s fill" data-act="savephone">Save</button></div>
      <button class="btn-del" data-act="delacc">Account Delete Karo</button>`;
  } else if (page === 'sec') {
    const lk = getLockCfg(ctx.me);
    const verified = !ctx.store || !ctx.store.isEmailVerified || ctx.store.isEmailVerified();
    const bioOk = !!ctx.bioAvail;
    body = `
      ${sec('4-Digit App PIN & Biometric Lock')}
      <div class="dcard">
        <div class="row-sw">
          <div class="tx"><b>4-Digit App PIN</b><small>Biometric na chale toh 4-digit PIN backup use karein</small></div>
          <label class="sw"><input type="checkbox" id="secPinOn" ${lk.enabled && lk.pinHash ? 'checked' : ''}><i></i></label>
        </div>
        <div class="row-sw" style="margin-top:8px">
          <div class="tx"><b>Biometric / Fingerprint Unlock</b><small>${bioOk ? 'Login page par Fingerprint / Face lock button dikhao' : (NATIVE ? 'Is phone mein biometric set nahi hai' : 'Sirf Android app mein chalta hai')}</small></div>
          <label class="sw"><input type="checkbox" id="secBioOn" ${lk.enabled && lk.bio && bioOk ? 'checked' : ''} ${bioOk ? '' : 'disabled'}><i></i></label>
        </div>
        ${lk.enabled ? `
          <label class="f" style="margin-top:10px"><span>Background se wapsi par kab lock ho</span>
            <select id="secLockWait">
              <option value="0" ${lk.timeoutSec === 0 ? 'selected' : ''}>Foran (Har dafa app wapsi kholne par)</option>
              <option value="30" ${lk.timeoutSec === 30 ? 'selected' : ''}>30 seconds baad</option>
              <option value="120" ${lk.timeoutSec === 120 ? 'selected' : ''}>2 minute baad</option>
            </select>
          </label>
          ${lk.pinHash ? `<button type="button" class="btn-tonal" style="margin-top:10px" data-act="changepin">${ic('lock', 's')} 4-Digit PIN Tabdeel Karein</button>` : `<button type="button" class="btn-tonal" style="margin-top:10px" data-act="setuppin">${ic('lock', 's')} 4-Digit PIN Backup Lagayein</button>`}
        ` : `<button type="button" class="btn" style="margin-top:10px" data-act="setuppin">${ic('lock', 's')} 4-Digit PIN &amp; Biometric Lagayein</button>`}
      </div>
      ${sec('Account Email Verification')}
      <div class="dcard">
        <div class="drow"><span>Email Status</span><b style="color:${verified ? 'var(--ok)' : 'var(--warn)'}">${verified ? 'Verified' : 'Verify Nahi Hua'}</b></div>
        ${!verified ? `<p class="hint" style="margin:6px 0">Apni email verify karein taake password reset aur account security pakki rahe.</p><button type="button" class="btn-tonal" data-act="sendverify">Verification Email Bhejein</button>` : ''}
      </div>
      ${sec('System Health Check')}
      <div class="dcard">
        <div class="drow"><span>Cloud Sync</span><b style="color:${ctx.store && ctx.store.mode === 'online' ? 'var(--ok)' : 'var(--warn)'}">${ctx.store && ctx.store.mode === 'online' ? 'Online Connected' : 'Demo / Offline'}</b></div>
        <div class="drow"><span>Offline Cache</span><b style="color:var(--ok)">Active</b></div>
        <div class="drow"><span>App Build</span><b>Build ${window.APP_BUILD || 0}</b></div>
        <div class="drow"><span>APK Tamper Guard</span><b style="color:${NATIVE ? 'var(--ok)' : 'var(--muted)'}">${NATIVE ? 'SHA-256 Active' : 'Web Browser'}</b></div>
        <div class="drow"><span>Auto Bug Tracker</span><b style="color:var(--ok)">Active</b></div>
      </div>`;
  } else if (page === 'not') {
    body = `
      ${sec('Notification Tone (4 Sounds)')}
      <div class="tonelist" id="toneList">${TONES.map(tn => {
        const cur = getToneId() === tn.id;
        return `<button type="button" class="tonerow${cur ? ' on' : ''}" data-tone="${tn.id}">
          <span class="tn-ic">${ic('bell', 's')}</span>
          <span class="tn-tx"><b>${esc(tn.label)}</b><small>${esc(tn.sub)}</small></span>
          <span class="tn-dot">${cur ? ic('check', 's') : 'Preview'}</span>
        </button>`;
      }).join('')}</div>
      ${sec('Roz ke Reminders')}
      ${DAY_REM.map(([k, l, tm]) => `<div class="row-sw"><div class="tx"><b>${l}</b><small>${tm}</small></div><label class="sw"><input type="checkbox" data-dayrem="${k}" ${dayRemOn(k) ? 'checked' : ''}><i></i></label></div>`).join('')}
      ${sec('Event ke Waqt ke Hisab se')}

      <div class="rlist" id="remChips">${remChipsHtml()}</div>
      <button type="button" class="radd" data-act="remopen">${ic('add', 's')}Reminder add karo</button>
      <div class="rbox hidden" id="remBox">
        <div class="rq">${[0, 10, 30, 60, 180, 1440].map(m => `<button type="button" data-remadd="${m}">${remLbl(m)}</button>`).join('')}</div>
        <div class="rcust"><span>Custom</span>
          <div class="remadd"><input id="remN" type="number" inputmode="numeric" min="1" max="99" placeholder="30"><select id="remU"><option value="1">Minute</option><option value="60">Ghanta</option><option value="1440">Din</option><option value="10080">Hafta</option></select><button type="button" class="btn-s fill" data-act="remadd">Add</button></div>
        </div>
      </div>
      ${sec('Alerts ka intezam')}
      <button class="btn-tonal" data-act="batt">Battery Unrestricted (Notifications pakki)</button>
      <button class="btn-tonal" data-act="calpick">Calendar chunein (konsa Google account)</button>
      <button class="btn-tonal" data-act="calsync">Google Calendar Sync: ${lsGet('me_cal', '1') === '1' && lsGet('me_cal_ok') === '1' ? 'ON' : 'OFF'}</button>
      <div class="two" style="margin-top:8px">
        <button class="btn-tonal" style="margin-top:0" data-act="resyncpush">Alerts Re-Sync</button>
        <button class="btn-tonal" style="margin-top:0" data-act="testnote">Test Alert</button>
      </div>
`;
  } else if (page === 'thm') {
    body = `
      ${sec('Mode (Day / Dark / Jet Black)')}
      <div class="seg" id="thModeSeg" style="margin-top:0">${MODES.map(([k, l]) => `<button type="button" data-th="${k}" class="${ctx.themePref === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${sec('Theme Color (Day &amp; Dark dono mein)')}
      <div class="th-grid" id="thSeg">${THEMES.map(([k, l, c]) => `<button type="button" data-accent="${k}" class="${ctx.accentPref === k ? 'on' : ''}"><i style="background:${c}"></i><span>${l}</span></button>`).join('')}</div>
      <button class="btn-tonal" style="margin-top:10px" data-act="bgpick">Background Picture lagayein</button>
`;
  } else if (page === 'drv') {
    body = trialLock ? `
      ${sec('Google Drive Backup')}
      <div class="lockcard"><div class="lk-ic">${LOCKI}</div><b>Premium Feature</b><p>Google Drive Backup Purchase ke baad dastiyab hai.</p></div>
      <button class="gbtn" data-act="locked" style="opacity:.55">Google se Connect Karein</button>
      <button class="btn wabtn" data-act="buyplan" style="display:flex;align-items:center;justify-content:center;gap:8px;height:50px;margin-top:12px">${WAI(20)}Purchase</button>` : `
      ${isOwner(ctx.me) ? `${sec('Google Drive Backup')}
      ${(() => { const ds = driveStatus(ctx.me); return `<div class="dcard" style="margin-top:4px"><div class="drow"><span>Google Drive</span><b style="color:${ds.email ? 'var(--ok)' : 'var(--warn)'}">${ds.email ? 'Connected' : 'Connect nahi'}</b></div>${ds.email ? `<div class="drow"><span>Account</span><b>${esc(ds.email)}</b></div>` : ''}${ds.last ? `<div class="drow"><span>Aakhri Drive Backup</span><b>${fmtStamp(ds.last)}</b></div>` : ''}${ds.err ? `<div class="drow"><span>Masla</span><b style="color:var(--bad)">${esc(ds.err)}</b></div>` : ''}<div class="drow"><span>Records</span><b>${(ctx.allEv || []).length} events · ${(ctx.studios || []).length} contacts</b></div></div>
      
      <div class="drvgrp"><button class="gbtn" data-act="drvconnect" ${driveNative() ? '' : 'disabled'}><svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.2 5.5-4.7 7.2l7.6 5.9c4.4-4.1 6.9-10.2 6.9-17.6z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 010-9.4l-7.9-6.1a24 24 0 000 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg> ${ds.email ? 'Dosra Google Account' : 'Google Account Connect Karo'}</button>
      ${ds.email ? '<div class="two"><button class="btn-tonal" data-act="drvnow">Abhi Backup Karo</button><button class="btn-tonal bad" data-act="drvoff">Disconnect</button></div>' : ''}
      <button class="btn-tonal" data-act="drvrestore" ${driveNative() ? '' : 'disabled'}>Drive Se Purana Data Restore Karo</button></div>`; })()}` : ''}
`;
  } else if (page === 'lng') {
    body = `
      ${sec(tr('language_lbl'))}
      <div class="seg" id="langSeg" style="margin-top:0">
        <button type="button" data-setlang="ur" class="${lang === 'ur' ? 'on' : ''}">${tr('lang_ur')}</button>
        <button type="button" data-setlang="en" class="${lang === 'en' ? 'on' : ''}">${tr('lang_en')}</button>
      </div>
`;
  } else if (page === 'abt') {
    body = `
      ${sec('About')}
      <div class="about-card">
        <div class="about-brand">
          <div class="mark sm">${ic('aperture')}</div>
          <div><b>MyEvent Studio Pro</b><small>by Billi&#39;s Tech</small></div>
        </div>
        <p class="abt">MyEvent is a studio management app for wedding and event photographers. Keep events and the calendar, third-party crossing, crew hiring, client and studio ledgers, PDF statements, reminders and cloud backup in one place. Your data stays private to your studio account.</p>
        <p class="abt ur">MyEvent shaadi aur events ke photographers ke liye studio manager hai. Events aur calendar, crossing, crew hire, client aur studio khata, PDF statement, reminders aur cloud backup ek jagah milte hain. Aap ka data sirf aap ke studio account mein mehfooz rehta hai.</p>
        <div class="drow"><span>Developer</span><b>Billi&#39;s Tech</b></div>
        <div class="drow"><span>Version</span><b>4.0 &middot; Build ${window.APP_BUILD || 0}</b></div>
      </div>
      <div id="updHead">${sec('App Updates')}</div>
      ${latestUpdate ? `<button class="btn" data-act="updshow" style="margin-bottom:8px">Update Download Karo (Build ${latestUpdate.n})</button>` : ''}
      <button class="btn-tonal" data-act="upd">${ic('download', 's')}Naya Update Check Karo</button>
      ${(isAdmin || lsGet('me_beta_ok', '') === '1') ? `<div class="row-sw" style="margin-top:10px"><div class="tx"><b>Beta Tester</b></div><label class="sw"><input type="checkbox" id="fBeta" ${lsGet('me_beta', '') === '1' ? 'checked' : ''}><i></i></label></div>` : ''}
      `;
  }
  openSheet(`${head}<div class="sh-body">${body}</div>`, page ? 'full' : 'tall');
}

export function askStudio(onSave) {
  const d = $('#dlg');
  d.innerHTML = `<div class="dlg pop"><p><b>Apne Studio ka naam likhein</b></p><input id="stIn" autocapitalize="words" autocomplete="off"><div class="dlg-b" style="margin-top:12px"><button class="btn-text strong" data-sn="1">Save</button></div></div>`;
  d.classList.remove('hidden');
  d.onclick = async ev => {
    if (!ev.target.closest('[data-sn]')) return;
    const n = ($('#stIn').value || '').trim();
    if (n.length < 2) return;
    d.classList.add('hidden'); d.onclick = null;
    await onSave(n);
  };
}
