import {
  $, CHECKS, NATIVE, Plug, ask, cleanUser, clearFieldErrs, esc, fieldErr, fmtDate, haptic, hydrate, ic,
  jget, lsDel, lsGet, lsSet, mapUrl, normPhone, num, rs, t12, today, toast
} from './js/utils.js';
import {
  bioCheck, bioPrompt, getLockCfg, handleLockBack, isAppLocked, noteAppBackground, openPinSetup, pauseAutoLock,
  requireUnlock, saveLockCfg, shouldLockOnResume, beatActive, canSkipColdLock, clearBeat, setAppActive
} from './js/applock.js';
import {
  flushErrorQueue, initErrorTracker, renderErrorLogsHtml, reportBug, shareBugLogFile
} from './js/errtrack.js';
import { ADMIN_EMAIL, getLang, setLang, startEnglishLayer, tr } from './js/i18n.js';
import {
  canDelete, canEdit, crewClashes, crossOutDue, crossOutPaid, crossOutTotal,
  hireDue, hirePaid, hiresOf, incomeDue, incomeGot, incomeTotal, isMine,
  isPaid, isStudioPartner, live, norm, overlap, payOK, payTx, pendingIn,
  phaseOf, sideLabel, studioOf, svcOf, titleOf
} from './js/model.js';
import { firebaseStore, localStore } from './js/store.js';
import { googleNative, googlePick } from './js/gauth.js';
import { attachPw, pwScore, suggestUsernames } from './js/secure.js';
import { attachWire, pwCommon } from './js/loginfx.js';
import { applyBg, bgClear, bgLoad, bgPalette, bgReadFile, bgSave } from './js/bg.js';
import { driveConnect, driveDisconnect, driveEmail, driveFindBackup, driveMarkConnected, driveProbe, driveNative, driveInteractiveProbe, driveRestoreFile, driveSync, isOwner, driveUploadDirect, getBackupId, queueAutoBackup, queueQuotesBackup, restoreFromBackupId, restoreFromFile, restoreQuotesFromCloud, runAutoBackup, setAutoBackup, setBackupId, setDriveClientId, shareBackupToDrive } from './js/backup.js';
import { formatKhataStatement, khKey, khataData } from './js/ledger.js';
import {
  batteryAsk, calEnable, calPick, checkUpdate, dayRem, getToneId, initNative, latestUpdate, previewTone, pushLocal,
  pushPing, pushSetup, queueCal, queueSync, remList, resetSchedSig, saveToken, setDayRem, setToneId,
  showUpdate, testNote, webReminders
} from './js/native.js';
import { buildStatementPdf } from './js/statement.js';
import { callEvent, sendMsgFlow } from './js/msg.js';
import { buildReportPdf } from './js/report.js';
import {
  DEFAULT_PRICES, QBUF, buildQuotePdf, buildQuoteWhatsappText, deleteQuote,
  getQuoteCfg, loadQuotes, nextQuoteNo, openAddGearModal, rQuote, rQuoteList, readCompressedImage,
  redrawQuoteGearAndCust, refreshQuoteBuilderTotals, saveQuoteCfg, setQBuf,
  showQuoteForm, showQuotePreview, showQuoteSettings, upsertQuote
} from './js/quote.js';
import { WA_NUM, effStatus, needsAction, ownerEmailOf, planInfo } from './js/plan.js';
import {
  crossList, khataList, mineList, rCal, rCross, rDash, rKhata, rMine, statItems
} from './js/views.js';
import {
  FS, addProg, askStudio, calcRem, checkAllHireClashes, closeBtn, closeSheet, drawHires, openSheet, sheetBack,
  drawProgs, khBody, pastListHtml, readHires, readProgs, remChipsHtml, setXK,
  sheetOpen, showApprovals, showAutocomplete, showBlock, showDetail, showForm, showKhata,
  bulkAlloc, bulkPreview, showBulkPay, showNotifs, showPast, showPayModal, showPicker, showSettings, showStat,
  showStudioForm, showSummary, showTeam, showTrash, venueSearch, whoAll,
  whoFind, whoRefresh
} from './js/sheets.js';
import { adminList, buildView, cleanRole, monitorSet, roleName, splitPatch, viewSig, VIEW_PATCH_KEYS } from './js/roles.js';
import { askRole, rMonitor, showMonitorDetail, showMonitorMenu } from './js/monitorui.js';
import { firebaseConfig } from './firebase-config.js';
import { createOnboarding, onbDone, onbMarkDoneFromCloud, onbMarkNew, onbNeeded } from './js/onboard.js';

const DAY30 = 30 * 864e5;

const ctx = {
  store: null,
  me: null,
  studios: [],
  events: [],
  allEv: [],
  trash: [],
  team: [],
  myRole: '',
  views: [],
  gen: 0,
  notifs: [],
  pendingUsers: [],
  allUsers: [],
  errLogs: [],
  bioAvail: false,
  appConfig: { minBuild: 0 },
  plan: null,
  planBan: '',
  view: 'dash',
  crossF: 'in',
  calMonth: new Date(),
  calSel: null,
  editing: null,
  formKind: 'personal',
  presetDate: '',
  khCur: '',
  themePref: (() => {
    const m = lsGet('me_theme', 'auto');
    if (['purple', 'blue', 'emerald', 'crimson', 'black'].includes(m)) return 'dark';
    return m;
  })(),
  accentPref: (() => {
    const c = lsGet('me_accent', '');
    if (c) return c;
    const m = lsGet('me_theme', 'auto');
    if (['purple', 'blue', 'emerald', 'crimson'].includes(m)) return m;
    if (m === 'black') return 'mono';
    return 'teal';
  })(),
  qs: { cross: '', mine: '', khata: '', quote: '' },
  qFilter: 'all',
  accp: lsGet('me_accp', 'month'),
  curKt: (() => { const v = lsGet('me_ktab', 'studio'); return ['studio', 'hire', 'client', 'all'].includes(v) ? v : 'studio'; })(),
  latestUpdate: null,
  pastQ: () => ctx.events.filter(e => !e.block && isStudioPartner(e, ctx.me, ctx.team) && live(e) && phaseOf(e) === 'confirmed' && e.date && e.date < today() && !e.happened)
};

let evSig = '', pastShown = false, countNext = true, saving = false;

/* ================= Language & Theme ================= */
startEnglishLayer();
function applyLangUI() {
  const l = getLang();
  document.querySelectorAll('#authLang button').forEach(b => b.classList.toggle('on', b.dataset.lang === l));
  const set = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };
  set('#authDesc', tr('auth_desc'));
  set('#tabIn', tr('login'));
  set('#tabUp', tr('signup'));
  set('#lblName', tr('your_name'));
  set('#lblStudio', tr('studio_name'));
  set('#lblUser', tr('username_lbl'));
  set('#lblEmail', tr('email_or_user'));
  set('#lblPass', tr('password'));
  set('#btnAuth', authMode === 'in' ? tr('login') : tr('create_btn'));
  set('#nvDash', tr('nav_home'));
  set('#nvCross', tr('nav_cross'));
  set('#nvMine', tr('nav_events'));
  set('#nvCal', tr('nav_cal'));
  set('#nvKhata', tr('nav_khata'));
  set('#nvQuote', tr('nav_quote'));
  set('#fabLbl', tr('new_event'));
  set('#btnGateRefresh', tr('check_status'));
  set('#btnGateLogout', tr('logout'));
  set('#bioTitle', l === 'en' ? 'Unlock with Biometric' : 'Biometric se Kholen');
  set('#bioSub', l === 'en' ? 'Use fingerprint or face to open Dashboard' : 'Fingerprint lagayein aur Dashboard kholen');
  set('#btnPinLogin', l === 'en' ? '4-Digit PIN' : '4-Digit PIN');
  set('#btnSwitchAcc', l === 'en' ? 'Switch Account' : 'Doosra Account');
  if (ctx.me) { render.k = ''; render(); }
}

const THEME_COLORS = {
  light: '#f6f5f0', dark: '#0d0f12', jet: '#000000'
};
const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;

/* ===== Background picture: preview first, then apply ===== */
function showBgPicker(startFile) {
  const cur = bgLoad();
  const draft = { ...cur };
  const th = () => document.documentElement.dataset.theme || 'dark';
  const prevHtml = () => `
    <div class="bgp" id="bgPrev"><i id="bgPi"></i><u id="bgPu"></u><h5 id="bgPh">Dashboard</h5>
      <div id="bgPc"><b>Shehbaz Studio</b>Shadi · 14 Dec · Payment baqi</div></div>`;
  const paint = () => {
    const p = bgPalette(draft, th());
    const i = $('#bgPi'); if (!i) return;
    i.style.backgroundImage = draft.img ? `url("${draft.img}")` : 'none';
    i.style.filter = `blur(${draft.blur}px)`;
    $('#bgPu').style.background = draft.img ? p.dim : 'transparent';
    const lightT = th() === 'light';
    const ink = p.ink || (lightT ? '#12161c' : '#f1f3f5');
    const card = p.tone ? p.card : (lightT ? '#fff' : '#16191f');
    $('#bgPh').style.color = ink;
    const c = $('#bgPc'); c.style.background = card; c.style.color = ink; c.style.borderColor = p.line || 'rgba(128,128,128,.25)';
    $('#bgDimO').textContent = draft.dim + '%'; $('#bgBlurO').textContent = draft.blur;
    document.querySelectorAll('#bgTxt button').forEach(b => b.classList.toggle('on', b.dataset.bt === draft.txt));
    $('#bgGlass').checked = draft.glass || draft.txt !== 'auto';
    $('#bgGlass').disabled = draft.txt !== 'auto';
    $('#bgApply').disabled = !draft.img;
  };
  openSheet(`
    <div class="sh-head">${closeBtn}<div class="sh-title">Background Picture</div></div>
    <div class="sh-body">
      ${prevHtml()}
      <button class="btn-tonal" id="bgChoose" style="margin-top:10px">Gallery se picture chunein</button>
      <div class="bgrow"><span style="width:74px">Andhera</span><input id="bgDim" type="range" min="0" max="80" step="5" value="${draft.dim}"><output id="bgDimO"></output></div>
      <div class="bgrow"><span style="width:74px">Blur</span><input id="bgBlur" type="range" min="0" max="20" step="1" value="${draft.blur}"><output id="bgBlurO"></output></div>
      <div class="bgrow"><span style="width:74px">Likhai ka rang</span></div>
      <div class="seg" id="bgTxt" style="margin-top:6px"><button type="button" data-bt="auto">Auto</button><button type="button" data-bt="light">Safed</button><button type="button" data-bt="dark">Kala</button></div>
      <label class="ck sm" style="margin-top:4px"><input type="checkbox" id="bgGlass"><span>Cards shaffaf (glass) rakhein</span></label>
      <div class="two" style="margin-top:12px">
        <button class="btn-tonal" id="bgRemove" style="margin-top:0">Background hatao</button>
        <button class="btn" id="bgApply" style="margin-top:0">Apply karo</button>
      </div>
      
    </div>`, 'tall');
  paint();
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  const load = async f => {
    if (!f) return;
    try { const r = await bgReadFile(f); draft.img = r.data; draft.lum = r.lum; paint(); } catch { toast('Picture khul nahi saki'); }
  };
  inp.onchange = () => load(inp.files && inp.files[0]);
  $('#bgChoose').onclick = () => inp.click();
  $('#bgDim').oninput = e => { draft.dim = +e.target.value; paint(); };
  $('#bgBlur').oninput = e => { draft.blur = +e.target.value; paint(); };
  $('#bgTxt').onclick = e => { const b = e.target.closest('button'); if (b) { draft.txt = b.dataset.bt; paint(); } };
  $('#bgGlass').onchange = e => { draft.glass = e.target.checked; paint(); };
  $('#bgRemove').onclick = () => { bgClear(); saveSettingsCloud(); applyBg(th()); closeSheet(ctx); toast('Background hata diya'); };
  $('#bgApply').onclick = () => {
    if (!draft.img) return;
    if (!bgSave(draft)) { toast('Picture bohat bari hai, doosri chunein'); return; }
    saveSettingsCloud();
    applyBg(th()); closeSheet(ctx); toast('Background lag gaya');
  };
}

/* WhatsApp / GitHub: seedha app mein kholo, browser mein nahi */
function waGo(num, text) {
  pauseAutoLock();
  num = String(num || '').replace(/\D/g, '');
  const q = text ? encodeURIComponent(text) : '';
  const web = 'https://wa.me/' + num + (q ? '?text=' + q : '');
  const app = 'whatsapp://send?' + (num ? 'phone=' + num : '') + (num && q ? '&' : '') + (q ? 'text=' + q : '');
  let left = false;
  const onVis = () => { if (document.hidden) left = true; };
  document.addEventListener('visibilitychange', onVis);
  try { window.location.href = app; } catch { /* ignore */ }
  setTimeout(() => { document.removeEventListener('visibilitychange', onVis); if (!left) window.open(web, '_system'); }, 1400);
}
const openWA = text => waGo(WA_NUM, text);
document.addEventListener('click', ev => {
  const a = ev.target && ev.target.closest ? ev.target.closest('a[href^="https://wa.me/"]') : null;
  if (!a) return;
  ev.preventDefault();
  try { const u = new URL(a.href); waGo(u.pathname.slice(1), u.searchParams.get('text') || ''); } catch { /* ignore */ }
}, true);
const blockedSt = st => st === 'pending' || st === 'rejected' || st === 'expired' || st === 'outdated' || st === 'blocked' || st === 'maintenance';
const flagOn = k => !ctx.appConfig || !ctx.appConfig.flags || ctx.appConfig.flags[k] !== false;
let sessionUnlockedFor = '';
const unlockedNow = u => {
  if (sessionUnlockedFor === u.email) return true;
  if (canSkipColdLock(u)) { sessionUnlockedFor = u.email; return true; }
  return false;
};
setInterval(() => { if (ctx.me && sessionUnlockedFor === ctx.me.email) beatActive(ctx.me); }, 4000);
let lockedUser = null;
let workspaceLoadedFor = '';
function openGH() { window.location.href = 'https://github.com/Bilalalichaki'; }

let bootT0 = (typeof performance !== 'undefined' ? performance.now() : 0);
function hideBoot() {
  const b = $('#boot'); if (!b || b.classList.contains('hidden')) return;
  const wait = Math.max(0, 1500 - (performance.now() - bootT0));
  setTimeout(() => { b.classList.add('out'); setTimeout(() => b.classList.add('hidden'), 380); }, wait);
}

function applyTheme() {
  const th = ctx.themePref === 'auto'
    ? ((mq && mq.matches) ? 'dark' : 'light')
    : (['light', 'dark', 'jet'].includes(ctx.themePref) ? ctx.themePref : 'dark');
  const isLight = th === 'light';
  document.documentElement.dataset.theme = th;
  document.documentElement.dataset.accent = 'mono';
  let bgCol = THEME_COLORS[th] || '#0d0f12';
  try {
    const cs = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    if (cs) bgCol = cs;
  } catch { /* ignore */ }
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.setAttribute('content', bgCol);
  try { applyBg(th); } catch { /* ignore */ }
  try {
    const sb = Plug('StatusBar');
    if (sb) {
      sb.setStyle({ style: isLight ? 'LIGHT' : 'DARK' }).catch(() => {});
      if (sb.setBackgroundColor) sb.setBackgroundColor({ color: bgCol }).catch(() => {});
    }
  } catch { /* ignore */ }
}
if (mq && mq.addEventListener) mq.addEventListener('change', applyTheme);

/* ================= Header & Render ================= */
let lastSync = 0;
function rotTick() {
  if (!ctx.me || ctx.view !== 'dash') return;
  const isAdmin = ctx.me.email === ADMIN_EMAIL;
  const d = lastSync ? new Date(lastSync) : null;
  const tm = d ? t12(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')) : '';
  const off = typeof navigator !== 'undefined' && navigator.onLine === false;
  const chip = off ? '<span class="role" style="background:var(--surface2);color:var(--muted)">Offline</span>' : (tm ? `<span class="role">Synced ${tm}</span>` : '');
  const h = `<span class="rot"><i class="live"></i>${esc(ctx.me.name)}${isAdmin ? ` <span class="role">${tr('admin_badge')}</span>` : ''} ${chip}</span>`;
  const el = $('#abSub');
  if (el && el.dataset.k !== h) { el.dataset.k = h; el.innerHTML = h; }
}

function setBar() {
  if (!ctx.me) return;
  const titles = { dash: null, cross: tr('nav_cross'), mine: tr('nav_events'), cal: tr('nav_cal'), khata: tr('nav_khata'), quote: tr('nav_quote') };
  $('#abTitle').textContent = ctx.view === 'dash' ? (ctx.me.studio || ctx.me.name || 'MyEvent') : titles[ctx.view];
  if (ctx.view === 'dash') rotTick();
  else {
    const el = $('#abSub'); el.dataset.k = '';
    el.textContent = ctx.me.studio || '';
  }
  const ini = (ctx.me.name || '?').trim().charAt(0).toUpperCase();
  $('#btnAvatar').textContent = ini;
  updateBell();
}

function updateBell() {
  const n = ctx.notifs.filter(x => !x.read).length, b = $('#bellN');
  b.textContent = n > 9 ? '9+' : n;
  b.classList.toggle('hidden', !n);
}

function countUp() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('.stat b[data-n]').forEach(el => {
    const to = +el.dataset.n || 0; if (!to) return;
    const t0 = performance.now();
    const f = t => {
      const p = Math.min(1, (t - t0) / 550);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(f);
    };
    el.textContent = '0';
    requestAnimationFrame(f);
  });
}

function updateNavInd() {
  const ind = $('#navInd');
  const on = document.querySelector('.nav button.on');
  if (!ind || !on || !ind.parentElement) return;
  const pill = on.querySelector('.pill') || on;
  const navRect = ind.parentElement.getBoundingClientRect();
  const r = pill.getBoundingClientRect();
  if (!r.width || !navRect.width) return;
  const x = Math.round(r.left - navRect.left);
  const y = Math.round(r.top - navRect.top);
  ind.style.width = Math.round(r.width) + 'px';
  ind.style.height = Math.round(r.height) + 'px';
  ind.style.setProperty('--ind-y', y + 'px');
  ind.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  ind.style.opacity = '1';
}
window.addEventListener('resize', () => { requestAnimationFrame(updateNavInd); });

function render() {
  if (!ctx.me || blockedSt(ctx.me.status)) return;
  ctx.latestUpdate = latestUpdate;
  let h;
  if (ctx.myRole === 'monitor') {
    h = rMonitor(ctx);
  } else if (ctx.view === 'quote' && !flagOn('quote') && ctx.me.email !== ADMIN_EMAIL) {
    h = `<div class="empty" style="padding:48px 16px"><div style="font-weight:700;font-size:15px">Quotation Feature Temporarily Off</div><div class="muted" style="margin-top:6px">Admin ne abhi Quotation tab band kiya hua hai.</div></div>`;
  } else {
    const fn = { dash: rDash, cross: rCross, mine: rMine, cal: rCal, khata: rKhata, quote: rQuote }[ctx.view];
    h = fn(ctx);
  }
  const key = ctx.view + '|' + getLang() + '|' + h;
  if (key === render.k) { setBar(); requestAnimationFrame(updateNavInd); return; }
  render.k = key;
  $('#view').innerHTML = h;
  if (ctx.view === 'dash' && countNext) { countNext = false; countUp(); }
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('on', b.dataset.v === ctx.view));
  requestAnimationFrame(updateNavInd);
  fabShow();
  setBar();
}

let rq = 0;
const schedRender = () => { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; render(); }); };

function setView(v) {
  ctx.view = v; render.k = '';
  countNext = true;
  const el = $('#view');
  el.classList.add('enter');
  render();
  el.scrollTop = 0;
  fabShow();
  haptic('light');
  clearTimeout(setView.t);
  setView.t = setTimeout(() => el.classList.remove('enter'), 600);
}

/* ================= Notifications ================= */
/* Monitors never get raw event access: they are filtered out of every sharing list */
const noMon = list => { const m = monitorSet(ctx.team); return m.size ? list.filter(x => !m.has(x)) : list; };
const membersFor = (e, old = null) => noMon([...new Set([
  ctx.me ? ctx.me.email : '',
  e.ownerEmail,
  ...ctx.team.map(t => t.email),
  ...(e.teamEmails || []),
  ...(old ? old.members || [] : []),
  ...(e.inviteeEmail ? [e.inviteeEmail] : []),
  ...(e.watchers || [])
])].filter(Boolean));

const teamEmailsFor = (e, old = null) => noMon([...new Set([
  ctx.me ? ctx.me.email : '',
  e.ownerEmail,
  ...ctx.team.map(t => t.email),
  ...(e.teamEmails || []),
  ...(old ? (old.members || []).filter(m => m !== old.inviteeEmail && !(old.watchers || []).includes(m)) : [])
])].filter(Boolean));

const others = ev => (ev.members || []).filter(m => m !== ctx.me.email);

async function sendNotif(to, type, text, ev) {
  if (!to.length || !ctx.store) return;
  try {
    const ids = [];
    await Promise.all(to.map(x => {
      const id = 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      ids.push(id);
      return ctx.store.notify({
        id, to: x, from: ctx.me.email, fromName: type === 'approved' ? 'MyEvent' : ctx.me.name, type,
        eventId: ev ? ev.id : '', title: ev ? titleOf(ev) : (ctx.me.studio || ''),
        date: (ev && ev.date) || '', text, createdAt: new Date().toISOString(), read: false
      });
    }));
    await pushPing(ctx.store, ids);
  } catch { /* ignore */ }
}

async function notify(ev, type, to, customText = '') {
  if (!to.length) return;
  const t = titleOf(ev), d = ev.date ? fmtDate(ev.date) : 'tareekh nahi';
  const hd = phaseOf(ev) === 'hold' ? ' [HOLD par hai]' : '';
  const nv = ev.kind === 'received'
    ? `ne ${studioOf(ev) ? studioOf(ev) + ' se ' : ''}crossing li`
    : ev.kind === 'given'
      ? `ne ${ev.assigned ? ev.assigned + ' ko ' : ''}crossing di`
      : 'ne naya event dala';
  const T = customText || {
    newev: `${ctx.me.name} ${nv}: ${t}, ${d}${ev.start ? ', ' + t12(ev.start) : ''}${hd}`,
    invite: `${ctx.me.name} ne aap ko crossing di hai: ${t}, ${d}${hd}`,
    hold: `${ctx.me.name} ne ${t} (${d}) ko HOLD par rakh diya. Is din doosri booking na lein.`,
    accepted: `${ctx.me.name} ne crossing qubool kar li: ${t}`,
    declined: `${ctx.me.name} ne crossing radd kar di: ${t}`,
    done: `${ctx.me.name} ne ${t} pakka kar diya (Done): ${d}`,
    reject: `${ctx.me.name} ne ${t} reject kar diya. ${d} khali ho gayi`,
    cancel: `${ctx.me.name} ne ${t} cancel kar diya. ${d} khali ho gayi`,
    deleted: `${ctx.me.name} ne ${t} dustbin mein daal diya. ${d} khali ho gayi`,
    restored: `${ctx.me.name} ne ${t} dustbin se wapas laga diya: ${d}`,
    update: `${ctx.me.name} ne ${t} mein tabdeeli ki: ${d}${ev.start ? ', ' + t12(ev.start) : ''}${ev.venue ? ', ' + ev.venue : ''}`
  }[type];
  if (T) await sendNotif(to, type, T, ev);
}

function alertNew() {
  const shown = new Set(jget('me_nshown', []));
  const fresh = ctx.notifs.filter(n => !n.read && !shown.has(n.id));
  if (!fresh.length) return;
  fresh.forEach(n => shown.add(n.id));
  lsSet('me_nshown', JSON.stringify([...shown].slice(-200)));
  if (ctx.me && ctx.me.email === ADMIN_EMAIL && fresh.some(n => n.type === 'signup_req')) {
    refreshPendingUsers();
  }
  /* Always surface unseen partner/crossing notifications as device alerts (deduped via me_nshown) */
  fresh.filter(n => n.type !== 'approved').slice(0, 5).forEach(n => {
    const ev = n.type === 'invite' && ctx.events.find(x => x.id === n.eventId);
    pushLocal(n.fromName || 'MyEvent', n.text, n.id, ev && pendingIn(ev, ctx.me) ? n.eventId : '');
  });
}

/* ================= Save / Phase / Payment / Delete ================= */
function commitEv(ev, isNew = false) {
  /* sirf isi event ka purana hal yaad rakhte hain, taake rollback doosre changes ko na mitaye */
  const prev = { id: ev.id, was: ctx.allEv.find(x => x.id === ev.id) || null, sig: evSig };
  ctx.allEv = isNew ? [ev, ...ctx.allEv] : ctx.allEv.map(x => x.id === ev.id ? ev : x);
  queueViews();
  ctx.events = ctx.allEv.filter(e => !e.deletedAt);
  ctx.trash = ctx.allEv.filter(e => e.deletedAt);
  if (ctx.me) lsSet('me_ev_' + ctx.me.email, JSON.stringify(ctx.allEv));
  return prev;
}

function rollbackEv(prev) {
  if (!prev) return;
  ctx.allEv = prev.was ? ctx.allEv.map(x => x.id === prev.id ? prev.was : x) : ctx.allEv.filter(x => x.id !== prev.id);
  ctx.events = ctx.allEv.filter(e => !e.deletedAt);
  ctx.trash = ctx.allEv.filter(e => e.deletedAt);
  evSig = '';
  if (ctx.me) lsSet('me_ev_' + ctx.me.email, JSON.stringify(ctx.allEv));
  schedRender();
}

const eventOwnerFields = ['ownerEmail', 'ownerName', 'studio', 'inviteeEmail', 'watchers', 'teamEmails', 'members', 'deletedAt', 'deletedBy'];

function keepEventOwnerFields(ev, old) {
  if (old && !isMine(old, ctx.me)) {
    for (const key of eventOwnerFields) {
      if (Object.prototype.hasOwnProperty.call(old, key)) ev[key] = old[key];
      else delete ev[key];
    }
    ev.status = old.status;
  }
}

async function writeExistingEvent(old, patch) {
  const data = { ...patch };
  delete data.id;
  const owner = isMine(old, ctx.me);
  if (!owner) for (const key of eventOwnerFields) delete data[key];
  if (ctx.store.patchEvent) {
    /* rules cap work per write: very large edits go in small chunks (audit fields repeat in each) */
    let r;
    for (const c of splitPatch(data, 8)) r = await ctx.store.patchEvent(old.id, c);
    return r;
  }
  if (!owner) throw new Error('Team edits need partial updates');
  return ctx.store.save({ ...old, ...data });
}

function writeEventForm(old, ev) {
  if (!old) return ctx.store.save(ev);
  const patch = { ...ev };
  delete patch.createdAt;
  if (!isMine(old, ctx.me)) delete patch.status;
  return writeExistingEvent(old, patch);
}

function saveEvPatch(ev, patch, prev, failTag = 'event.patch') {
  /* owner/team ke patch mein bhi "kis ne badla" likho (partner ko sahi alert jaye). Invitee/watcher ke liye rules ye keys allow nahi karte. */
  { const me0 = ctx.me ? ctx.me.email : '';
    if (me0 && (ev.ownerEmail === me0 || (ev.teamEmails || []).includes(me0)) && patch && patch.lastBy === undefined) patch = { ...patch, lastBy: me0, lastByName: ctx.me.name || '' }; }
  const exec = writeExistingEvent(prev?.was || ev, patch);
  return exec.catch(er => {
    rollbackEv(prev);
    const mm = ctx.me ? ctx.me.email : '';
    reportBug(failTag, er, ctx, `op=patch id=${ev.id} kind=${ev.kind} keys=${Object.keys(patch || {}).join(',')} owner=${ev.ownerEmail === mm ? 'me' : 'other'} invitee=${ev.inviteeEmail ? (ev.inviteeEmail === mm ? 'me' : 'other') : 'none'} inTeam=${(ev.teamEmails || []).includes(mm)} inMembers=${(ev.members || []).includes(mm)} phase=${ev.phase} status=${ev.status}`);
    toast('Save nahi hua (' + failTag + '): ' + (er && er.code ? er.code : (er && er.message ? er.message : er)));
    return false;
  });
}

async function answerInvite(id, ans) {
  const e = ctx.events.find(x => x.id === id); if (!e) return false;
  const now = new Date().toISOString();
  const ev = { ...e, status: ans, updatedAt: now };
  const prev = commitEv(ev);
  if (sheetOpen()) closeSheet(ctx);
  schedRender();
  toast(ans === 'accepted' ? 'Crossing qubool kar li' : 'Crossing radd kar di');
  saveEvPatch(ev, { status: ans, updatedAt: now }, prev, 'event.answerInvite')
    .then(ok => { if (ok !== false) notify(ev, ans, others(ev)); });
  return true;
}

function openEv(e) { return e.block ? showBlock(e, ctx) : showDetail(e, ctx); }

function waMenu(num, nm) {
  const e = ctx.editing; if (!e) return;
  const n = String(num || '').replace(/[^\d+]/g, '');
  const intl = n.startsWith('+') ? n.slice(1) : n.startsWith('00') ? n.slice(2) : n.startsWith('0') ? '92' + n.slice(1) : n;
  const d = $('#dlg');
  d.innerHTML = `<div class="dlg pop wamenu"><p><b>${esc(nm || 'Contact')}</b></p>
    <a class="btn-tonal" href="tel:${n}">Call karo</a>
    <a class="btn-tonal" href="https://wa.me/${intl}">WhatsApp message</a>
    <button class="btn-tonal" data-rem="1">Reminder bhejo</button>
    <button class="btn-text" data-d="0">Band karo</button></div>`;
  d.classList.remove('hidden');
  d.onclick = ev => { if (ev.target.closest('[data-rem]')) { d.classList.add('hidden'); d.onclick = null; sendMsgFlow(e, n); return; } if (ev.target.closest('a,[data-d]') || ev.target === d) { d.classList.add('hidden'); d.onclick = null; } };
}

async function saveBlock() {
  if (saving) return;
  const email = ctx.me?.email, store = ctx.store, editingId = ctx.editing?.id;
  if (!email || !store) return;
  saving = true;
  try {
    const date = (($('#bDate') || {}).value || '').trim(), note = (($('#bNote') || {}).value || '').trim();
    if (!date) return toast('Tareekh chunein');
    const blockId = ctx.editing?.block ? editingId : null;
    let old = blockId ? ctx.events.find(e => e.id === blockId && e.block) : null;
    if (blockId && (!old || !canEdit(old, ctx.me, ctx.team))) return toast('Is event ko edit karne ki ijazat nahi');
    const clash = ctx.events.filter(o => (!old || o.id !== old.id) && o.date === date && live(o) && phaseOf(o) !== 'cancelled' && o.kind !== 'given' && !o.block);
    if (clash.length && !(await ask(`Is tareekh par pehle se event hai:<br>${clash.map(c => '&bull; ' + esc(titleOf(c))).join('<br>')}<br><br>Phir bhi date band karun?`, 'Band karo', 'Wapas'))) return;
    if (ctx.me?.email !== email || ctx.store !== store || ctx.editing?.id !== editingId) return;
    if (blockId) {
      old = ctx.events.find(e => e.id === blockId && e.block);
      if (!old || !canEdit(old, ctx.me, ctx.team)) return toast('Is event ko edit karne ki ijazat nahi');
    }
    const ev = norm({
      id: old ? old.id : 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title: note ? 'Date band: ' + note : 'Date band', type: '', block: true,
      date, start: '', end: '', venue: '', client: '', clientPhone: '', kind: 'personal',
      ownerEmail: old ? old.ownerEmail : ctx.me.email, ownerName: old ? old.ownerName : ctx.me.name,
      notes: note, remind: false, phase: 'confirmed', happened: true, programs: [], hires: [], payments: [],
      watchers: [], studio: old ? old.studio || '' : (ctx.me.studio || ''),
      deletedAt: '', deletedBy: '', lastBy: ctx.me.email, lastByName: ctx.me.name,
      createdAt: old ? old.createdAt : new Date().toISOString(), updatedAt: new Date().toISOString()
    });
    if (old && !isMine(old, ctx.me)) keepEventOwnerFields(ev, old);
    else { ev.teamEmails = teamEmailsFor(ev, old); ev.members = membersFor(ev, old); }
    const prev = commitEv(ev, !old);
    haptic('light');
    closeSheet(ctx);
    schedRender();
    toast('Date band ho gayi');
    queueAutoBackup(ctx);
    Promise.resolve(writeEventForm(old, ev)).catch(er => {
      rollbackEv(prev);
      toast('Cloud sync masla: ' + (er && er.message ? er.message : er));
    });
  } finally {
    saving = false;
  }
}

/* permission-denied par account ki halat dikhao (plan/status/trial) taake wajah pata chale */
async function acctHint() {
  try {
    const p = await ctx.store.getProfile(ctx.me.email);
    if (!p) { toast('Account profile cloud par nahi mila - dobara login karein'); return; }
    const te = p.trialEnd ? new Date(p.trialEnd).toLocaleDateString() : '-';
    const pu = p.paidUntil ? new Date(p.paidUntil).toLocaleDateString() : '-';
    const bad = p.status && p.status !== 'approved' ? 'status=' + p.status : (p.plan === 'trial' && p.trialEnd < Date.now() ? 'trial khatam' : (p.plan === 'paid' && p.paidUntil < Date.now() ? 'plan khatam' : ''));
    setTimeout(() => toast('Account: ' + (p.plan || 'no-plan') + ' / ' + (p.status || 'approved') + ' / trial ' + te + ' / paid ' + pu + (bad ? ' -> ' + bad : '')), 3200);
    reportBug('acct.hint', new Error('plan=' + p.plan + ' status=' + p.status + ' role=' + (p.role || '') + ' trialEnd=' + p.trialEnd + ' paidUntil=' + p.paidUntil), ctx);
  } catch (e) { toast('Account check fail: ' + (e.code || e.message)); }
}

function remapHirePays(list, map) {
  return list.reduce((a, p) => {
    if (p && p.target === 'hire') {
      const ni = map[Number(p.targetIdx) || 0];
      if (ni === undefined) return a;
      a.push(ni === Number(p.targetIdx) ? p : { ...p, targetIdx: ni });
    } else a.push(p);
    return a;
  }, []);
}

async function saveForm() {
  if (saving) return;
  const email = ctx.me?.email, store = ctx.store, editId = ctx.editing?.id;
  if (!email || !store) return;
  let old = editId ? ctx.events.find(e => e.id === editId) : null;
  if (editId && (!old || !canEdit(old, ctx.me, ctx.team))) return toast('Is event ko edit karne ki ijazat nahi');
  saving = true;
  try {
    const g = id => (($('#' + id) || {}).value || '').trim();
    const on = id => !!($('#' + id) && $('#' + id).checked);
    const kind = ctx.formKind, X = kind !== 'personal', given = kind === 'given';

    readProgs(); readHires();
    const hold = on('fHold'), date = g('fDate');
    clearFieldErrs();
    if (!date) return fieldErr('fDate', 'Event ki tareekh chunein');
    if (hold && g('fHoldUntil') && g('fHoldUntil') < date) return fieldErr('fHoldUntil', 'Hold tareekh event ke din ya baad ki ho');
    const checks = {};
    CHECKS.forEach((c, i) => { const el = document.querySelector(`[data-ck="${i}"]`); checks[c] = !!(el && el.checked); });

    const keptHires = FS.hires.filter(h => h.name || h.phone || h.fee || h.advance);
    /* purani index -> nayi index (hire hata/ghuma dene par payments sahi hire par rahein) */
    const hireIdxMap = {};
    keptHires.forEach((h, ni) => { if (h._oi !== undefined && h._oi !== null) hireIdxMap[h._oi] = ni; });
    const hires = keptHires.map((h, i) => {
      const types = Array.isArray(h.types) && h.types.length ? h.types : (h.type ? [h.type] : []);
      return {
        name: h.name, phone: h.phone, type: types[0] || '', types,
        male: !!h.male, female: !!h.female,
        fee: num(h.fee),
        advance: num(h.advance),
        paid: !!h.paid
      };
    });

    const programs = X ? [] : FS.programs;
    const cname = g('fCName');
    const client = given ? g('fOutClient') : g('fClient');
    const clientPhone = given ? g('fOutClientNo') : g('fClientNo');
    const total = num(g('fTotal'));
    const clientTotal = given ? num(g('fClientTotal')) : 0;
    const adv = num(g('fAdvance'));
    const isPastNew = !old && !!date && date < today();
    const canPayOnSave = !date || (old ? payOK({ ...old, date }) : isPastNew);
    const paidTick = on('fPaid') && canPayOnSave;

    let inviteeEmail = old ? old.inviteeEmail || '' : '';
    if (given && (!old || isMine(old, ctx.me))) {
      const rawInv = g('fCEmail').toLowerCase().replace(/^@/, '');
      const whoEmail = ($('#who_hC')?.dataset?.email || '').trim().toLowerCase();
      if (rawInv && rawInv.includes('@')) {
        inviteeEmail = rawInv === ctx.me.email ? '' : rawInv;
      } else if (whoEmail) {
        inviteeEmail = whoEmail === ctx.me.email ? '' : whoEmail;
      } else if (rawInv || normPhone(g('fCPhone')).length >= 7) {
        try {
          const found = await Promise.race([
            whoFind(rawInv || g('fCPhone'), ctx),
            new Promise(r => setTimeout(() => r(null), 1200))
          ]);
          inviteeEmail = (found && !found.self && found.email) ? found.email : '';
        } catch { inviteeEmail = ''; }
      } else if ($('#fCEmail')) {
        inviteeEmail = '';
      }
    }

    if (ctx.me?.email !== email || ctx.store !== store || ctx.editing?.id !== editId) return;
    const kindChanged = !!(old && old.kind !== kind);
    const title = X
      ? ((kindChanged && / k[oi] crossing$/.test(g('fTitle')) ? '' : g('fTitle')) || (cname ? cname + (given ? ' ko crossing' : ' ki crossing') : 'Crossing'))
      : (client || programs.map(p => p.name).join(' + ') || 'Event');

    const baseOwner = old ? old.ownerEmail : ctx.me.email;
    const baseOwnerName = old ? old.ownerName : ctx.me.name;

    const ev = norm({
      id: old ? old.id : 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title,
      type: X ? '' : (programs[0] ? programs[0].name : ''),
      date, start: on('fFull') ? '' : g('fStart'), end: on('fFull') ? '' : g('fEnd'),
      venue: g('fVenue'), venueMap: g('fVenueMap'),
      groom: g('fGroom'),
      bride: g('fBride'),
      brideSide: on('fBrideSide'),
      groomSide: on('fGroomSide'),
      client: X && !given ? (old && old.kind === 'received' ? old.client || '' : '') : client,
      clientPhone: X && !given ? (old && old.kind === 'received' ? old.clientPhone || '' : '') : clientPhone,
      kind,
      ownerEmail: baseOwner,
      ownerName: baseOwnerName,
      assigned: given ? cname : (old && !kindChanged ? old.assigned || '' : ''),
      assignedPhone: given ? g('fCPhone') : (old ? old.assignedPhone || '' : ''),
      fromName: kind === 'received' ? cname : (old ? old.fromName || '' : ''),
      fromContact: kind === 'received' ? g('fCPhone') : (old ? old.fromContact || '' : ''),
      inviteeEmail,
      status: old && inviteeEmail === (old.inviteeEmail || '') ? old.status || '' : (kind === 'received' ? 'accepted' : (inviteeEmail ? 'pending' : '')),
      notes: g('fNotes'),
      checks: X ? (old ? old.checks || {} : {}) : checks,
      remind: old ? (old.remind !== false) : true,
      total: given ? 0 : total,
      clientTotal,
      advance: adv,
      crossFee: X ? total : (old ? old.crossFee || 0 : 0),
      payments: old ? remapHirePays(old.payments || [], hireIdxMap).map(p => kindChanged && p && p.target && /^studio_(in|out)$/.test(p.target) ? { ...p, target: kind === 'given' ? 'studio_out' : 'studio_in' } : p) : [],
      programs,
      services: X ? { photo: on('xPhoto'), video: on('xVideo'), drone: on('xDrone') } : {},
      gender: X ? { male: on('xMale'), female: on('xFemale') } : {},
      hires,
      hiredName: '', hiredPhone: '', hiredFee: 0, hiredPaid: false,
      phase: hold ? 'hold' : (old && phaseOf(old) === 'cancelled' ? 'cancelled' : 'confirmed'),
      holdUntil: hold ? g('fHoldUntil') : '',
      watchers: old ? old.watchers || [] : [],
      studio: old ? old.studio || (ctx.me.studio || '') : (ctx.me.studio || ''),
      paid: given ? (old ? !!old.paid : false) : (canPayOnSave || !old ? paidTick : !!old.paid),
      feePaid: given ? (canPayOnSave || !old ? paidTick : !!old.feePaid) : (old ? !!old.feePaid : false),
      paidBy: old ? old.paidBy || {} : {},
      cancelledAt: old ? old.cancelledAt || '' : '',
      happened: old ? !!(old.date === date && old.happened) : !!(isPastNew && !hold && paidTick),
      deletedAt: '', deletedBy: '',
      lastBy: ctx.me.email, lastByName: ctx.me.name,
      createdBy: old ? old.createdBy || '' : ctx.me.email, createdByName: old ? old.createdByName || '' : ctx.me.name,
      createdAt: old ? old.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    if (old && !isMine(old, ctx.me)) keepEventOwnerFields(ev, old);
    else {
      ev.teamEmails = teamEmailsFor(ev, old);
      ev.members = membersFor(ev, old);
    }

    if (kind !== 'given' && ev.date && phaseOf(ev) !== 'cancelled' && !hires.length) {
      const clash = ctx.events.filter(o => o.id !== ev.id && o.date === ev.date && live(o) && phaseOf(o) !== 'cancelled' && o.kind !== 'given' && !hiresOf(o).length && overlap(o, ev));
      if (clash.length) {
        const l = clash.map(c => `&bull; ${esc(c.block ? 'Date band' + (c.notes ? ' (' + c.notes + ')' : '') : titleOf(c))}${phaseOf(c) === 'hold' ? ' [HOLD]' : ''} (${c.start ? t12(c.start) + (c.end ? ' – ' + t12(c.end) : '') : 'Poora din'})`).join('<br>');
        if (!(await ask(`${ev.start ? 'Is waqt' : 'Is din'} aap ka pehle se event / hold hai:<br>${l}<br><br>Kya phir bhi save karein? (Baad mein Crew hire add kar sakte hain)`, 'Phir Bhi Save Karo', 'Wapas'))) return;
      }
    }

    if (ctx.me?.email !== email || ctx.store !== store || ctx.editing?.id !== editId) return;
    if (editId) {
      const current = ctx.events.find(e => e.id === editId);
      if (!current || current.ownerEmail !== old.ownerEmail || !canEdit(current, ctx.me, ctx.team)) return toast('Is event ko edit karne ki ijazat nahi');
      old = current;
      keepEventOwnerFields(ev, old);
    }

    /* Optimistic instant save: UI turant update aur sheet band, background mein Firestore sync + Auto-Backup */
    const prev = commitEv(ev, !old);
    haptic('heavy');
    closeSheet(ctx);
    schedRender();
    toast('Save ho gaya' + (ev.members.length > 1 ? ' · partners ko notify kar diya' : ''));
    queueAutoBackup(ctx);
    queueSync(() => ctx);
    queueCal(() => ctx);

    Promise.resolve(writeEventForm(old, ev))
      .then(() => { if (ctx.me?.email === email && ctx.store === store) { afterSave(old, ev); autoSaveContactsFromEvent(ev); } })
      .catch(er => {
        if (ctx.me?.email !== email || ctx.store !== store) return;
        rollbackEv(prev);
        const mm = ctx.me ? ctx.me.email : '';
        reportBug('event.saveForm', er, ctx, `op=${old ? 'update' : 'create'} id=${ev.id} kind=${ev.kind} owner=${ev.ownerEmail === mm ? 'me' : 'other'} invitee=${ev.inviteeEmail ? 'yes' : 'none'} members=${ev.members.length} team=${ev.teamEmails.length} hires=${ev.hires.length} progs=${ev.programs.length} titleLen=${(ev.title || '').length} venueLen=${(ev.venue || '').length} mapLen=${(ev.venueMap || '').length} notesLen=${(ev.notes || '').length} meIn=${ev.members.includes(mm)}`);
        toast('Save nahi hua (event.saveForm): ' + (er && er.code ? er.code : (er && er.message ? er.message : er)));
        if (er && er.code === 'permission-denied') acctHint();
      });
  } finally {
    saving = false;
  }
}

async function ensureSharedContact(name, phone, role) {
  name = String(name || '').trim();
  phone = String(phone || '').trim();
  if (!name || !ctx.me || !ctx.store) return;
  const k = khKey(name);
  const existing = ctx.studios.find(s => khKey(s.name) === k);
  const wantTeam = teamEmailsFor({ ownerEmail: ctx.me.email });
  if (existing) {
    const needPhone = phone && !existing.phone;
    const ownsContact = existing.owner === ctx.me.email;
    const needTeam = ownsContact && wantTeam.some(m => !(existing.teamEmails || []).includes(m));
    if (!needPhone && !needTeam) return;
    const upd = { ...existing, phone: existing.phone || phone };
    if (needTeam) upd.teamEmails = [...new Set([...(existing.teamEmails || []), ...wantTeam])];
    ctx.studios = ctx.studios.map(s => s.id === upd.id ? upd : s);
    try { await ctx.store.saveStudio(upd); } catch { /* ignore */ }
    return;
  }
  const doc = {
    id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    owner: ctx.me.email,
    teamEmails: wantTeam,
    name,
    role: role || 'from',
    phone,
    createdAt: new Date().toISOString()
  };
  ctx.studios = [...ctx.studios, doc];
  try { await ctx.store.saveStudio(doc); } catch { /* ignore */ }
}

async function autoSaveContactsFromEvent(ev) {
  if (!ev || !ctx.me) return;
  if (ev.kind === 'received' && ev.fromName) await ensureSharedContact(ev.fromName, ev.fromContact, 'from');
  if (ev.kind === 'given' && ev.assigned) await ensureSharedContact(ev.assigned, ev.assignedPhone, 'to');
  if (ev.client) await ensureSharedContact(ev.client, ev.clientPhone, 'client');
  for (const h of hiresOf(ev)) {
    if (h.name) await ensureSharedContact(h.name, h.phone, 'hired');
  }
}

async function afterSave(old, ev) {
  const oldM = old ? old.members || [] : [];
  const teamTargets = (ev.teamEmails || []).filter(m => m !== ctx.me.email);
  const newInvite = ev.inviteeEmail && ev.inviteeEmail !== ctx.me.email && (!old || old.inviteeEmail !== ev.inviteeEmail);

  if (newInvite) await notify(ev, 'invite', [ev.inviteeEmail]);

  if (!old) {
    if (teamTargets.length) await notify(ev, phaseOf(ev) === 'hold' ? 'hold' : 'newev', teamTargets);
  } else {
    const fresh = teamTargets.filter(m => !oldM.includes(m));
    const keep = teamTargets.filter(m => oldM.includes(m));
    if (fresh.length) await notify(ev, 'newev', fresh);
    if (phaseOf(old) !== 'hold' && phaseOf(ev) === 'hold' && keep.length) {
      await notify(ev, 'hold', keep);
    } else {
      const changed = ['date', 'start', 'end', 'venue', 'title', 'total', 'crossFee', 'advance'].some(k => String(old[k] || '') !== String(ev[k] || ''))
        || phaseOf(old) !== phaseOf(ev)
        || (old.hires || []).length !== (ev.hires || []).length;
      if (keep.length && changed) await notify(ev, 'update', keep);
    }
  }
}

async function setPhase(e, ph, quiet) {
  const was = phaseOf(e);
  const text = ph === 'cancelled'
    ? (was === 'hold' ? 'Ye hold reject kar dun? Tareekh khali ho jaye gi aur partners ko khabar jaye gi.' : 'Ye event cancel / reject kar dun? Tareekh khali ho jaye gi aur partners ko khabar jaye gi.')
    : ph === 'hold' ? 'Is event ko HOLD par daal dun? Partners ko alert jaye ga.' : '';
  if (!quiet && text && !(await ask(text, ph === 'hold' ? 'Hold karein' : ph === 'cancelled' && was === 'hold' ? 'Reject karo' : 'Cancel / Reject', 'Nahi'))) return;
  const now = new Date().toISOString(), cancelAt = ph === 'cancelled' ? now : '';
  const ev = { ...e, phase: ph, updatedAt: now, cancelledAt: cancelAt };
  const prev = commitEv(ev);
  haptic('light');
  if (!quiet && sheetOpen()) closeSheet(ctx);
  schedRender();
  toast(ph === 'confirmed' ? (was === 'hold' ? 'Done! Date pakki ho gayi' : 'Event dobara chalu') : ph === 'hold' ? 'Date Hold par daal di' : 'Event reject/cancel, tareekh khali');
  const ntype = ph === 'confirmed' ? (was === 'hold' ? 'done' : 'update') : ph === 'hold' ? 'hold' : (was === 'hold' ? 'reject' : 'cancel');
  saveEvPatch(ev, { phase: ph, cancelledAt: cancelAt, updatedAt: now }, prev, 'event.setPhase')
    .then(ok => { if (ok !== false) notify(ev, ntype, others(ev)); });
}

async function savePayment(eventId, target, targetIdx) {
  const e = ctx.events.find(x => x.id === eventId); if (!e) return;
  const amt = num((($('#pAmt') || {}).value || ''));
  if (!amt) return toast('Sahi raqam likhein');
  const date = (($('#pDate') || {}).value || '').trim() || today();
  const method = (($('#pMethod') || {}).value || 'Cash').trim();
  const note = (($('#pNote') || {}).value || '').trim();
  const idx = Number(targetIdx) || 0;

  let payments = [...(e.payments || [])];
  const existingForTarget = payTx(e, target, target === 'hire' ? idx : null);

  if (!existingForTarget.length) {
    const legacyAdv = target === 'hire' ? (Number((hiresOf(e)[idx] || {}).advance) || 0)
      : (target === 'studio_out' && e.kind === 'given') ? (Number(e.advance) || 0)
      : (target !== 'client' || e.kind !== 'given') ? (Number(e.advance) || 0) : 0;
    if (legacyAdv > 0) {
      payments.push({
        id: 'p' + (Date.now() - 1).toString(36),
        target, targetIdx: target === 'hire' ? idx : null,
        amount: legacyAdv, date: e.date || today(), method: 'Advance',
        note: 'Initial advance', by: e.ownerEmail, byName: e.ownerName || 'Studio'
      });
    }
  }

  payments.push({
    id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    target, targetIdx: target === 'hire' ? idx : null,
    amount: amt, date, method, note, by: ctx.me.email, byName: ctx.me.name
  });

  const sumFor = (tg, ix = null) => payments.filter(p => p.target === tg && (ix === null || Number(p.targetIdx) === Number(ix))).reduce((s, p) => s + (Number(p.amount) || 0), 0);

  let ev = { ...e, payments, updatedAt: new Date().toISOString() };
  if (target === 'hire') {
    const tot = Number((hiresOf(ev)[idx] || {}).fee) || 0;
    const paidSum = sumFor('hire', idx);
    ev.hires = hiresOf(ev).map((h, i) => i === idx ? { ...h, advance: paidSum, paid: tot > 0 ? paidSum >= tot : h.paid } : h);
  } else if (target === 'studio_out') {
    const tot = crossOutTotal(ev), paidSum = sumFor('studio_out');
    ev.advance = paidSum;
    if (tot > 0 && paidSum >= tot) ev.feePaid = true;
  } else if (target === 'client' && ev.kind === 'given') {
    const tot = incomeTotal(ev), paidSum = sumFor('client');
    if (tot > 0 && paidSum >= tot) ev.paid = true;
  } else {
    const tot = incomeTotal(ev), paidSum = sumFor(target);
    ev.advance = paidSum;
    if (tot > 0 && paidSum >= tot) ev.paid = true;
  }

  const prev = commitEv(ev);
  if (ctx.editing && ctx.editing.id === eventId) ctx.editing = ev;
  haptic('heavy');
  toast(`${rs(amt)} payment save ho gayi`);
  if (ctx.khCur && $('#khb')) showKhata(ctx.khCur, ctx);
  else showPayModal(eventId, target, idx, ctx);
  schedRender();
  queueAutoBackup(ctx);

  const patch = { payments: ev.payments, advance: ev.advance, paid: ev.paid, feePaid: ev.feePaid, hires: ev.hires, updatedAt: ev.updatedAt };
  if (ev.inviteeEmail === ctx.me.email && !isStudioPartner(ev, ctx.me, ctx.team)) {
    delete patch.feePaid; delete patch.hires;
  }
  saveEvPatch(ev, patch, prev, 'payment.save').then(ok => {
    if (ok === false) return;
    const teamTargets = (ev.teamEmails || []).filter(m => m !== ctx.me.email);
    if (teamTargets.length) notify(ev, 'payment', teamTargets, `${ctx.me.name} ne ${titleOf(ev)} mein ${rs(amt)} (${method}) payment record ki.`);
  });
}

/* Ek payment event par lagao (savePayment jaisa hisab) — bulk ke liye */
function payEv(e, target, idx, pay) {
  let payments = [...(e.payments || [])];
  if (!payTx(e, target, target === 'hire' ? idx : null).length) {
    const legacyAdv = target === 'hire' ? (Number((hiresOf(e)[idx] || {}).advance) || 0)
      : (target === 'studio_out' && e.kind === 'given') ? (Number(e.advance) || 0)
      : (target !== 'client' || e.kind !== 'given') ? (Number(e.advance) || 0) : 0;
    if (legacyAdv > 0) payments.push({ id: 'p' + (Date.now() - 1).toString(36) + Math.random().toString(36).slice(2, 4), target, targetIdx: target === 'hire' ? idx : null, amount: legacyAdv, date: e.date || today(), method: 'Advance', note: 'Initial advance', by: e.ownerEmail, byName: e.ownerName || 'Studio' });
  }
  payments.push(pay);
  const sumFor = (tg, ix = null) => payments.filter(p => p.target === tg && (ix === null || Number(p.targetIdx) === Number(ix))).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const ev = { ...e, payments, updatedAt: new Date().toISOString() };
  if (target === 'hire') {
    const tot = Number((hiresOf(ev)[idx] || {}).fee) || 0, ps = sumFor('hire', idx);
    ev.hires = hiresOf(ev).map((h, i) => i === idx ? { ...h, advance: ps, paid: tot > 0 ? ps >= tot : h.paid } : h);
  } else if (target === 'studio_out') {
    const tot = crossOutTotal(ev), ps = sumFor('studio_out'); ev.advance = ps; if (tot > 0 && ps >= tot) ev.feePaid = true;
  } else if (target === 'client' && ev.kind === 'given') {
    const tot = incomeTotal(ev), ps = sumFor('client'); if (tot > 0 && ps >= tot) ev.paid = true;
  } else {
    const tot = incomeTotal(ev), ps = sumFor(target); ev.advance = ps; if (tot > 0 && ps >= tot) ev.paid = true;
  }
  return ev;
}

async function saveBulkPay() {
  const amt = num((($('#bAmt') || {}).value || ''));
  if (!amt) return toast('Sahi raqam likhein');
  const sel = [...document.querySelectorAll('[data-bk]')].filter(c => c.checked).map(c => ({ key: c.dataset.bk, rem: Number(c.dataset.rem) }));
  if (!sel.length) return toast('Kam az kam ek event chunein');
  const tot = sel.reduce((s, x) => s + x.rem, 0);
  if (amt > tot) return toast('Raqam zyada hai — chune hue baqi sirf ' + rs(tot));
  const date = (($('#bDate') || {}).value || '').trim() || today();
  const method = (($('#bMethod') || {}).value || 'Cash').trim();
  const note = (($('#bNote') || {}).value || '').trim();
  const batch = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const al = bulkAlloc(sel, amt).filter(x => x.give > 0);
  const saved = [];
  for (const a of al) {
    const [id, target, tix] = a.key.split('|');
    const e = ctx.events.find(x => x.id === id); if (!e) continue;
    const idx = Number(tix) || 0;
    const ev = payEv(e, target, idx, {
      id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      target, targetIdx: target === 'hire' ? idx : null,
      amount: a.give, date, method, note, batch, batchAmt: amt, by: ctx.me.email, byName: ctx.me.name
    });
    saved.push({ ev, prev: commitEv(ev) });
  }
  haptic('heavy');
  toast(`${rs(amt)} ${saved.length} event par lag gaye`);
  if (ctx.khCur) showKhata(ctx.khCur, ctx); else closeSheet(ctx);
  schedRender();
  queueAutoBackup(ctx);
  for (const s of saved) {
    const ev = s.ev;
    const patch = { payments: ev.payments, advance: ev.advance, paid: ev.paid, feePaid: ev.feePaid, hires: ev.hires, updatedAt: ev.updatedAt };
    if (ev.inviteeEmail === ctx.me.email && !isStudioPartner(ev, ctx.me, ctx.team)) {
      delete patch.feePaid; delete patch.hires;
    }
    saveEvPatch(ev, patch, s.prev, 'payment.bulk');
  }
}

async function deletePayment(eventId, payId) {
  const e = ctx.events.find(x => x.id === eventId); if (!e) return;
  const tx = (e.payments || []).find(p => p.id === payId); if (!tx) return;
  if (!(await ask(`${rs(tx.amount)} ki payment entry hata dun?`, 'Hatao', 'Nahi'))) return;
  const payments = (e.payments || []).filter(p => p.id !== payId);
  const sumFor = (tg, ix = null) => payments.filter(p => p.target === tg && (ix === null || Number(p.targetIdx) === Number(ix))).reduce((s, p) => s + (Number(p.amount) || 0), 0);

  let ev = { ...e, payments, updatedAt: new Date().toISOString() };
  if (tx.target === 'hire') {
    const ix = Number(tx.targetIdx) || 0, tot = Number((hiresOf(ev)[ix] || {}).fee) || 0, paidSum = sumFor('hire', ix);
    ev.hires = hiresOf(ev).map((h, i) => i === ix ? { ...h, advance: paidSum, paid: tot > 0 ? paidSum >= tot : false } : h);
  } else if (tx.target === 'studio_out') {
    const paidSum = sumFor('studio_out'); ev.advance = paidSum; ev.feePaid = crossOutTotal(ev) > 0 ? paidSum >= crossOutTotal(ev) : false;
  } else if (tx.target === 'client' && ev.kind === 'given') {
    const paidSum = sumFor('client'); ev.paid = incomeTotal(ev) > 0 ? paidSum >= incomeTotal(ev) : false;
  } else {
    const paidSum = sumFor(tx.target); ev.advance = paidSum; ev.paid = incomeTotal(ev) > 0 ? paidSum >= incomeTotal(ev) : false;
  }

  const prev = commitEv(ev);
  if (ctx.editing && ctx.editing.id === eventId) ctx.editing = ev;
  toast('Entry hata di gayi');
  showPayModal(eventId, tx.target, tx.targetIdx || 0, ctx);
  schedRender();
  queueAutoBackup(ctx);
  const patch = { payments: ev.payments, advance: ev.advance, paid: ev.paid, feePaid: ev.feePaid, hires: ev.hires, updatedAt: ev.updatedAt };
  if (ev.inviteeEmail === ctx.me.email && !isStudioPartner(ev, ctx.me, ctx.team)) {
    delete patch.feePaid; delete patch.hires;
  }
  saveEvPatch(ev, patch, prev, 'payment.delete');
}

async function setPay(id, role, on, idx) {
  const e = ctx.events.find(x => x.id === id); if (!e) return;
  const now = new Date().toISOString();
  const refreshKh = () => {
    const o = khataData(ctx.events, ctx.studios, ctx.me, ctx.team).find(x => x.key === ctx.khCur);
    const b = $('#khb');
    if (o && b) b.innerHTML = khBody(o, ctx);
  };
  let patch;
  if (role === 'hired') {
    const hi = Number(idx);
    const h = hiresOf(e)[hi] || {};
    const fee = Number(h.fee) || 0;
    const txsSum = payTx(e, 'hire', hi).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    if (!on && fee > 0 && txsSum >= fee) {
      refreshKh();
      return toast('Full installments record hain — + Payment mein entry hataiyein');
    }
    patch = {
      hires: hiresOf(e).map((item, i) => i === hi ? { ...item, paid: on, ...( !on && fee > 0 && (Number(item.advance) || 0) >= fee ? { advance: txsSum } : {}) } : item),
      hiredName: '', hiredPhone: '', hiredFee: 0, hiredPaid: false, updatedAt: now
    };
  } else if (role === 'to') {
    const tot = crossOutTotal(e);
    const txsSum = payTx(e, 'studio_out').reduce((s, p) => s + (Number(p.amount) || 0), 0);
    if (!on && tot > 0 && txsSum >= tot) {
      refreshKh();
      return toast('Full installments record hain — + Payment mein entry hataiyein');
    }
    patch = { feePaid: on, updatedAt: now };
    if (!on && tot > 0 && (Number(e.advance) || 0) >= tot) patch.advance = txsSum;
  } else if (isStudioPartner(e, ctx.me, ctx.team)) {
    const target = e.kind === 'received' ? 'studio_in' : 'client';
    const tot = incomeTotal(e);
    const txsSum = payTx(e, target).reduce((s, p) => s + (Number(p.amount) || 0), 0);
    if (!on && tot > 0 && txsSum >= tot) {
      refreshKh();
      return toast('Full installments record hain — + Payment mein entry hataiyein');
    }
    patch = { paid: on, updatedAt: now };
    if (!on && e.kind !== 'given' && tot > 0 && (Number(e.advance) || 0) >= tot) patch.advance = txsSum;
  } else {
    patch = { paidBy: { ...(e.paidBy || {}), [ctx.me.email]: on }, updatedAt: now };
  }
  const ev = { ...e, ...patch };
  const prev = commitEv(ev);
  refreshKh();
  schedRender();
  saveEvPatch(ev, patch, prev, 'payment.setPay');
}

async function softDelete(e) {
  if (!e || !isMine(e, ctx.me)) return toast('Sirf event owner isay hata sakta hai');
  const email = ctx.me.email, store = ctx.store;
  const now = new Date().toISOString();
  const ev = { ...e, deletedAt: now, deletedBy: ctx.me.email, updatedAt: now };
  const prev = commitEv(ev);
  closeSheet(ctx);
  schedRender();
  toast('Dustbin mein chala gaya (30 din tak wapas aa sakta hai)', { undo: () => { if (ctx.me?.email === email && ctx.store === store) restoreEv(e.id, true); }, ms: 5200 });
  queueAutoBackup(ctx);
  saveEvPatch(ev, { deletedAt: now, deletedBy: ctx.me.email, updatedAt: now }, prev, 'event.softDelete')
    .then(ok => { if (ok !== false) notify(ev, 'deleted', others(ev)); });
}

async function restoreEv(id, fromUndo = false) {
  const e = ctx.trash.find(x => x.id === id); if (!e || !isMine(e, ctx.me)) return;
  const now = new Date().toISOString();
  const ev = { ...e, deletedAt: '', deletedBy: '', updatedAt: now, teamEmails: teamEmailsFor(e), members: membersFor(e) };
  const prev = commitEv(ev);
  toast('Event wapas aa gaya');
  if (!fromUndo || document.querySelector('#sheetBody [data-act="purge"]')) showTrash(ctx);
  schedRender();
  queueAutoBackup(ctx);
  saveEvPatch(ev, { deletedAt: '', deletedBy: '', updatedAt: now, teamEmails: ev.teamEmails, members: ev.members }, prev, 'event.restore')
    .then(ok => { if (ok !== false) notify(ev, 'restored', others(ev)); });
}

async function purgeEv(id) {
  const target = () => ctx.trash.find(e => e.id === id);
  if (!target() || !isMine(target(), ctx.me)) return toast('Sirf event owner isay hata sakta hai');
  const email = ctx.me.email, store = ctx.store;
  if (!(await ask('Ye event hamesha ke liye delete kar dun? Wapas nahi aaye ga.', 'Hamesha Hatao', 'Nahi'))) return;
  const e = target();
  if (ctx.me?.email !== email || ctx.store !== store || !e || !isMine(e, ctx.me)) return;
  try { await store.remove(id); }
  catch { if (ctx.me?.email === email && ctx.store === store) toast('Nahi hua'); return; }
  if (ctx.me?.email !== email || ctx.store !== store) return;
  ctx.allEv = ctx.allEv.filter(x => x.id !== id);
  queueViews();
  ctx.events = ctx.events.filter(x => x.id !== id);
  ctx.trash = ctx.trash.filter(x => x.id !== id);
  if (ctx.me) lsSet('me_ev_' + ctx.me.email, JSON.stringify(ctx.allEv));
  showTrash(ctx);
}

async function answerHappened(id, yes) {
  const e = ctx.events.find(x => x.id === id); if (!e) return;
  const now = new Date().toISOString(), was = phaseOf(e);
  const ev = yes
    ? { ...e, happened: true, updatedAt: now }
    : { ...e, phase: 'cancelled', cancelledAt: now, updatedAt: now };
  const prev = commitEv(ev);
  if (ctx.editing && ctx.editing.id === id) ctx.editing = ev;
  haptic('light');
  toast(yes ? 'Confirmed! Payment ab khate mein aa gayi' : 'Event reject/cancel, tareekh khali');

  const pl = $('#pastList');
  if (pl) {
    if (ctx.pastQ().length) pl.innerHTML = pastListHtml(ctx, false);
    else closeSheet(ctx);
  } else if ($('#happenedBar') && ctx.editing && ctx.editing.id === id) {
    if ($('#fNotes')) {
      if (!yes) closeSheet(ctx);
      else {
        $('#happenedBar')?.remove();
        const pd = $('#fPaid'); if (pd) pd.disabled = false;
        $('#fPaidH')?.remove();
      }
    } else {
      if (yes) showDetail(ev, ctx);
      else closeSheet(ctx);
    }
  }
  schedRender();
  queueAutoBackup(ctx);
  const patch = yes ? { happened: true, updatedAt: now } : { phase: 'cancelled', cancelledAt: now, updatedAt: now };
  saveEvPatch(ev, patch, prev, 'event.answerHappened')
    .then(ok => { if (ok !== false && !yes) notify(ev, was === 'hold' ? 'reject' : 'cancel', others(ev)); });
}

/* ================= Team, Studios Sync & Admin Approvals ================= */
async function setStudio(n) {
  ctx.me.studio = n; lsSet('me_studio_' + ctx.me.email, n);
  try { await ctx.store.saveProfile({ email: ctx.me.email, name: ctx.me.name, studio: n }); } catch { /* later */ }
  setBar(); if (ctx.view === 'dash') render();
}

const rmKey = () => 'me_team_rm_' + (ctx.me ? ctx.me.email : '');
const rmSet = () => new Set(jget(rmKey(), []));
const rmMark = (email, on) => { const s = rmSet(); on ? s.add(email) : s.delete(email); lsSet(rmKey(), JSON.stringify([...s])); };

function saveTeam() {
  lsSet('me_team_' + ctx.me.email, JSON.stringify(ctx.team));
  try { ctx.store.saveProfile({ email: ctx.me.email, name: ctx.me.name, team: ctx.team }).catch(() => {}); } catch { /* ignore */ }
}

async function syncMembers() {
  const email = ctx.me?.email, store = ctx.store;
  if (!email || !store) return;
  const L = ctx.events.filter(e => isMine(e, ctx.me) && (!e.date || e.date >= today()));
  for (const e of L) {
    if (ctx.me?.email !== email || ctx.store !== store) return;
    const wantM = membersFor(e), wantT = teamEmailsFor(e);
    if (wantM.length === (e.members || []).length && wantM.every(m => (e.members || []).includes(m))
      && wantT.length === (e.teamEmails || []).length && wantT.every(m => (e.teamEmails || []).includes(m))) continue;
    const patch = { teamEmails: wantT, members: wantM, updatedAt: new Date().toISOString() };
    try { await writeExistingEvent(e, patch); } catch { /* ignore */ }
  }
  if (ctx.me?.email !== email || ctx.store !== store) return;
  /* Sync saved contacts/studios across all team members too */
  const wantTeam = teamEmailsFor({ ownerEmail: email });
  for (const s of ctx.studios) {
    if (ctx.me?.email !== email || ctx.store !== store) return;
    if (s.owner !== email) continue;
    const cur = s.teamEmails || [];
    if (wantTeam.length === cur.length && wantTeam.every(m => cur.includes(m))) continue;
    try { await store.saveStudio({ ...s, teamEmails: wantTeam }); } catch { /* ignore */ }
  }
  /* Backfill studio/client/hire contacts from events into shared studios */
  for (const e of ctx.events) {
    if (ctx.me?.email !== email || ctx.store !== store) return;
    if (isStudioPartner(e, ctx.me, ctx.team)) await autoSaveContactsFromEvent(e);
  }
}

/* ===== Member usernames and legacy credential cleanup ===== */
function clearLegacyMemberCredentials(email) {
  if (email) lsDel('me_mcred_' + email);
}
function memberPasswordNotice() {
  return ctx.store?.mode === 'online'
    ? 'Password app mein dobara dikhane ke liye save nahi kiya gaya; member ko account banate waqt set kiya gaya password chahiye.'
    : 'Password yahan nahi dikhaya jata; member ko account banate waqt set kiya gaya password chahiye.';
}
function showMemberUsername(email) {
  if (!ctx.me || !isOwner(ctx.me)) return;
  const t = ctx.team.find(x => x.email === email); if (!t) return;
  return ask(`<b>${esc(t.name)}</b><br>Username: <b>${esc(t.username || '—')}</b><br>Password yahan nahi dikhaya jata. Login mein madad ke liye studio owner se rabta karein.`, 'Theek hai', 'Band karo');
}
function askName(title, val) {
  return new Promise(res => {
    const d = $('#dlg');
    d.innerHTML = `<div class="dlg pop"><p><b>${esc(title)}</b></p><input id="rnIn" value="${esc(val)}" autocapitalize="words" autocomplete="off"><div class="dlg-b" style="margin-top:12px"><button class="btn-text" data-rn="0">Nahi</button><button class="btn-text strong" data-rn="1">Save</button></div></div>`;
    d.classList.remove('hidden');
    const inp = $('#rnIn');
    setTimeout(() => { try { inp && inp.focus(); } catch { /* ignore */ } }, 40);
    if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const ok = d.querySelector('[data-rn="1"]'); if (ok) ok.click(); } });
    d.onclick = ev => {
      const b = ev.target.closest('[data-rn]'); if (!b) return;
      const v = ($('#rnIn').value || '').trim();
      d.classList.add('hidden'); d.onclick = null;
      res(b.dataset.rn === '1' && v ? v : null);
    };
  });
}
async function renameTeam(email) {
  const t = ctx.team.find(x => x.email === email); if (!t) return;
  const n = await askName('Naam likhein', t.name || ''); if (!n) return;
  ctx.team = ctx.team.map(x => x.email === email ? { ...x, name: n } : x);
  saveTeam(); showTeam(ctx); render(); toast('Naam badal diya');
}

const serverOn = () => !!(ctx.appConfig && ctx.appConfig.flags && ctx.appConfig.flags.backend === true && ctx.store && ctx.store.mode === 'online');

/* Owner sets a new password for a member. The password goes straight to the server function (hashed there). */
async function resetMemberPw(email) {
  if (!ctx.me || !isOwner(ctx.me) || !serverOn()) return;
  const t = ctx.team.find(x => x.email === email); if (!t) return;
  const d = $('#dlg');
  const pass = await new Promise(res => {
    d.innerHTML = `<div class="dlg pop"><p><b>${esc(t.name)} ka naya password</b><br><small>8+ harf, harf aur number</small></p><input id="npIn" type="password" autocomplete="new-password" autocapitalize="none"><div class="dlg-b" style="margin-top:12px"><button class="btn-text" data-np="0">Nahi</button><button class="btn-text strong" data-np="1">Badlo</button></div></div>`;
    d.classList.remove('hidden');
    d.onclick = ev => { const b = ev.target.closest('[data-np]'); if (!b) return; const v = ($('#npIn').value || ''); d.classList.add('hidden'); d.onclick = null; $('#dlg').innerHTML = ''; res(b.dataset.np === '1' ? v : null); };
  });
  if (pass === null) return;
  if (pass.length < 8 || pwScore(pass).n < 2) return toast('Password kamzor hai: 8+ harf, harf aur number');
  try { await ctx.store.resetMemberPassword(email, pass); toast('Password badal diya. Member ko naya password batayein'); }
  catch (er) { toast((er && er.message) || 'Password nahi badla'); }
}

async function makeMember() {
  if (!ctx.me || !isOwner(ctx.me)) return toast('Sirf studio owner member account bana sakta hai');
  const passInput = $('#mbPass');
  const name = ($('#mbName')?.value || '').trim(), user = cleanUser($('#mbUser')?.value || ''), pass = (passInput?.value || '');
  if (!name) return toast('Partner / member ka naam likhein');
  if (!user) return toast('Username 3-20 harf ka ho: a-z, 0-9, . ya _');
  if (pass.length < 8 || pwScore(pass).n < 2) return toast('Password kamzor hai: 8+ harf, harf aur number mila kar likhein');
  if (!ctx.me.studio) return toast('Pehle Studio ka naam save karein');
  const b = document.querySelector('[data-act=mkmember]');
  if (b) { b.disabled = true; b.textContent = 'Account ban raha hai...'; }
  try {
    const m = await ctx.store.createMember({
      name, username: user, pass, studio: ctx.me.studio, viaBackend: serverOn(),
      admin: { email: ctx.me.email, name: ctx.me.name, username: lsGet('me_username', '') }
    });
    if (passInput) passInput.value = '';
    rmMark(m.email, false); ctx.team = [...ctx.team, { email: m.email, name: m.name, username: m.username }];
    saveTeam();
    await sendNotif([m.email], 'team_add', `${ctx.me.name} ne aap ko ${ctx.me.studio} ki team mein add kiya.`, null);
    syncMembers(); showTeam(ctx); render();
    ask(`<b>${esc(name)} ka account ban gaya!</b><br>Username: <b>${esc(m.username)}</b><br>${esc(memberPasswordNotice())}`, 'Theek hai', 'Band karo');
  } catch (er) {
    if (b) { b.disabled = false; b.textContent = 'Member Account Banao'; }
    toast((er && er.message) || 'Account nahi ban saka');
  }
}

async function addTeam() {
  const raw = ($('#tmIn')?.value || '').trim() || ($('#tmPh')?.value || '').trim();
  if (!raw) return toast('Username, email ya number likhein');
  const f = await whoFind(raw, ctx);
  if (!f) return toast('Is ka MyEvent account nahi mila');
  if (f.self) return toast('Ye aap khud hain');
  if (ctx.team.some(t => t.email === f.email)) return toast('Ye pehle se team mein hain');
  rmMark(f.email, false); ctx.team = [...ctx.team, { email: f.email, name: f.name || f.username || f.email, username: f.username || '' }];
  saveTeam(); toast((f.name || f.username || 'Partner') + ' team mein add ho gaye');
  await sendNotif([f.email], 'team_add', `${ctx.me.name} ne aap ko ${ctx.me.studio ? ctx.me.studio + ' ki ' : 'apni '}team mein add kiya.`, null);
  syncMembers(); showTeam(ctx); render();
}

async function rmTeam(email) {
  const actor = ctx.me?.email, store = ctx.store;
  if (!actor || !store) return;
  const t = ctx.team.find(x => x.email === email); if (!t) return;
  if (!(await ask(`${esc(t.name)} ko team se hata dun?`, 'Hatao', 'Nahi'))) return;
  if (ctx.me?.email !== actor || ctx.store !== store || !ctx.team.some(t => t.email === email)) return;
  ctx.team = ctx.team.filter(x => x.email !== email); rmMark(email, true); saveTeam();
  sendNotif([email], 'team_rm', `${ctx.me.name} ne aap ko studio team se hata diya.`, null);
  /* Remove teammate access from studio events & contacts */
  const now = new Date().toISOString();
  const evUpdates = [];
  ctx.allEv = ctx.allEv.map(e => {
    if (!isMine(e, ctx.me)) return e;
    const hadT = (e.teamEmails || []).includes(email);
    const keepInMembers = email === e.ownerEmail || email === e.inviteeEmail || (e.watchers || []).includes(email);
    const hadM = !keepInMembers && (e.members || []).includes(email);
    if (!hadT && !hadM) return e;
    const patch = {
      teamEmails: (e.teamEmails || []).filter(m => m !== email),
      members: keepInMembers ? e.members : (e.members || []).filter(m => m !== email),
      updatedAt: now
    };
    evUpdates.push({ old: e, patch });
    return { ...e, ...patch };
  });
  ctx.events = ctx.allEv.filter(e => !e.deletedAt);
  ctx.trash = ctx.allEv.filter(e => e.deletedAt);
  ctx.studios = ctx.studios.map(s => {
    if (s.owner !== ctx.me.email || !(s.teamEmails || []).includes(email)) return s;
    const upd = { ...s, teamEmails: (s.teamEmails || []).filter(m => m !== email) };
    Promise.resolve(ctx.store.saveStudio(upd)).catch(() => {});
    return upd;
  });
  evUpdates.forEach(({ old, patch }) => writeExistingEvent(old, patch).catch(() => {}));
  showTeam(ctx); schedRender();
}

let teamAskBusy = false;
async function processTeamNotifs() {
  const done = new Set(jget('me_tdone', [])); let ch = false;
  const pendingAdds = [];
  ctx.notifs.filter(n => (n.type === 'team_add' || n.type === 'team_rm') && !done.has(n.id))
    .sort((a, b) => a.createdAt < b.createdAt ? -1 : 1)
    .forEach(n => {
      if (n.type === 'team_rm') {
        done.add(n.id);
        if (ctx.team.some(t => t.email === n.from)) {
          ctx.team = ctx.team.filter(t => t.email !== n.from); ch = true;
        }
      } else if (n.type === 'team_add') {
        if (ctx.team.some(t => t.email === n.from)) { done.add(n.id); return; }
        pendingAdds.push(n);
      }
    });
  lsSet('me_tdone', JSON.stringify([...done].slice(-100)));
  if (ch) { saveTeam(); syncMembers(); schedRender(); }

  if (pendingAdds.length && !teamAskBusy) {
    teamAskBusy = true;
    try {
      for (const n of pendingAdds) {
        if (done.has(n.id)) continue;
        done.add(n.id);
        lsSet('me_tdone', JSON.stringify([...done].slice(-100)));
        if (ctx.team.some(t => t.email === n.from)) continue;
        const ok = await ask(
          `<b>${esc(n.fromName || n.from)}</b> (${esc(n.from)}) ne aap ko apni studio team mein add kiya hai.`,
          'Team Join Karo', 'Radd Karo'
        );
        if (ok) {
          rmMark(n.from, false); ctx.team = [...ctx.team, { email: n.from, name: n.fromName || n.from, username: '' }];
          saveTeam(); syncMembers(); schedRender();
          toast((n.fromName || 'Partner') + ' team mein shamil ho gaye');
        }
      }
    } finally {
      teamAskBusy = false;
    }
  }
}

async function refreshPendingUsers() {
  if (!ctx.me || ctx.me.email !== ADMIN_EMAIL) return;
  try {
    const tasks = [];
    if (ctx.store.getAppConfig) tasks.push(ctx.store.getAppConfig().then(cfg => { if (cfg) ctx.appConfig = cfg; }).catch(() => {}));
    if (ctx.store.listErrors) tasks.push(ctx.store.listErrors().then(l => { ctx.errLogs = l || []; }).catch(() => {}));
    if (ctx.store.listUsers) {
      tasks.push(ctx.store.listUsers().then(all => {
        ctx.allUsers = all || [];
        const old = ctx.allUsers.filter(u => u.email !== ADMIN_EMAIL && u.role !== 'member' && u.plan === 'trial' && Number(u.trialEnd) && Number(u.trialEnd) + 182 * 86400000 < Date.now());
        if (old.length) {
          ctx.allUsers = ctx.allUsers.filter(u => !old.includes(u));
          old.forEach(u => Promise.resolve(ctx.store.removeUser(u.email)).catch(() => {}));
        }
        ctx.pendingUsers = ctx.allUsers.filter(needsAction);
      }).catch(() => {}));
    } else if (ctx.store.listPendingUsers) {
      tasks.push(ctx.store.listPendingUsers().then(l => { ctx.pendingUsers = l || []; }).catch(() => {}));
    }
    await Promise.all(tasks);
    schedRender();
  } catch { /* ignore */ }
}

async function handleApproval(status, email) {
  if (!ctx.me || ctx.me.email !== ADMIN_EMAIL) return;
  try {
    if (status === 'grant') {
      await ctx.store.grantPlan(email, ctx.me.email);
      await sendNotif([email], 'approved', 'Mubarak ho, aap ne 1 saal ka premium khareed liya hai.', null);
      toast(`${email}: 1 saal allow ho gaya`);
    } else if (status === 'delete') {
      if (!await ask(`${email} ka account hamesha ke liye hata dein?`, 'Hatao', 'Nahi')) return;
      await ctx.store.removeUser(email);
      toast('Account hata diya');
    } else {
      await ctx.store.setUserStatus(email, status, ctx.me.email);
      await sendNotif([email], 'declined', 'Aap ki signup request approve nahi ho saki.', null);
      toast(`${email} reject ho gaya`);
    }
    await refreshPendingUsers();
    showApprovals(ctx);
    render();
  } catch (er) {
    toast('Nahi hua: ' + (er.message || er));
  }
}

/* Khata ka naam/number badla to purane events bhi naye naam par: naya alag khata nahi banta */
async function renameParty(old, nw) {
  const ok = khKey(old.name), me = ctx.me, store = ctx.store;
  if (!me || !store) return 0;
  const same = n => khKey(n) === ok;
  const changed = [];
  const upd = ctx.allEv.map(e => {
    if (!canEdit(e, me, ctx.team)) return e;
    const patch = {};
    if (same(e.fromName)) { patch.fromName = nw.name; patch.fromContact = nw.phone; }
    if (same(e.assigned)) { patch.assigned = nw.name; patch.assignedPhone = nw.phone; }
    if (same(e.client)) { patch.client = nw.name; patch.clientPhone = nw.phone; }
    if (hiresOf(e).some(h => same(h.name))) { patch.hires = hiresOf(e).map(h => same(h.name) ? { ...h, name: nw.name, phone: nw.phone } : h); }
    if (!Object.keys(patch).length) return e;
    if (e.title && same(e.client) && khKey(e.title) === ok) patch.title = nw.name;
    patch.updatedAt = new Date().toISOString(); patch.lastBy = me.email; patch.lastByName = me.name;
    const next = { ...e, ...patch };
    changed.push({ old: e, patch, next }); return next;
  });
  if (!changed.length) return 0;
  const ids = new Map(changed.map(({ next }) => [next.id, next]));
  ctx.allEv = upd;
  queueViews();
  ctx.events = ctx.events.map(e => ids.get(e.id) || e);
  render();
  for (const { old, patch } of changed) {
    if (ctx.me?.email !== me.email || ctx.store !== store) break;
    try { await writeExistingEvent(old, patch); } catch { /* ignore */ }
  }
  return changed.length;
}

async function saveStudio(id) {
  const email = ctx.me?.email, store = ctx.store;
  if (!email || !store) return;
  clearFieldErrs();
  const name = ($('#stName')?.value || '').trim(); if (!name) return fieldErr('stName', 'Party / Studio ka naam likhein');
  const role = ($('#stRole')?.value || 'from').trim();
  const old = id ? ctx.studios.find(y => y.id === id) : null;
  if (id && !old) return toast('Ye contact ab maujood nahi');
  if (!old && ctx.studios.some(y => khKey(y.name) === khKey(name))) return fieldErr('stName', 'Is naam ka khata pehle se hai');
  const x = {
    ...(old || {}),
    id: old ? old.id : 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    owner: old ? old.owner : email,
    ...(!old || old.owner === email ? { teamEmails: teamEmailsFor({ ownerEmail: email }) } : {}),
    name,
    role,
    phone: ($('#stPhone')?.value || '').trim(),
    createdAt: old ? old.createdAt : new Date().toISOString()
  };
  const prevStudios = ctx.studios;
  ctx.studios = [...ctx.studios.filter(y => y.id !== x.id), x];
  try { await store.saveStudio(x); }
  catch {
    if (ctx.me?.email !== email || ctx.store !== store) return;
    if (ctx.studios.includes(x)) ctx.studios = prevStudios;
    if (ctx.view === 'khata') schedRender();
    return toast('Save nahi hua');
  }
  if (ctx.me?.email !== email || ctx.store !== store) return;
  let moved = 0;
  if (old && (khKey(old.name) !== khKey(name) || (old.phone || '') !== x.phone)) moved = await renameParty(old, x);
  if (ctx.me?.email !== email || ctx.store !== store) return;
  closeSheet(ctx); toast(moved ? `Contact save ho gaya · ${moved} event naye naam par aa gaye` : 'Contact save ho gaya (team mein synced)');
  if (ctx.view === 'khata') schedRender();
}

async function deleteStudio(id) {
  const email = ctx.me?.email, store = ctx.store;
  const ownsContact = () => !!email && ctx.studios.some(s => s.id === id && s.owner === email);
  if (!store || !ownsContact()) return toast('Sirf contact owner isay hata sakta hai');
  if (!(await ask('Ye party khata hata dun? Events wahin rahen ge.', 'Hatao', 'Nahi'))) return;
  if (ctx.me?.email !== email || ctx.store !== store || !ownsContact()) return;
  try { await store.delStudio(id); }
  catch {
    if (ctx.me?.email === email && ctx.store === store) toast('Nahi hua');
    return;
  }
  if (ctx.me?.email !== email || ctx.store !== store) return;
  ctx.studios = ctx.studios.filter(y => y.id !== id);
  closeSheet(ctx); schedRender();
}

async function shareEv(e) {
  const side = sideLabel(e);
  const sv = svcOf(e).join(', ');
  const crew = hiresOf(e).map(h => {
    const ts = (Array.isArray(h.types) && h.types.length ? h.types : [h.type]).filter(Boolean).join('/');
    return `${h.name}${ts ? ` (${ts})` : ''}${h.phone ? ' ' + h.phone : ''}`;
  }).join(', ');
  const lines = [
    `*${titleOf(e)}*${phaseOf(e) === 'hold' ? ' (HOLD)' : ''}`,
    e.date ? `Date: ${fmtDate(e.date)}${e.start ? ' · ' + t12(e.start) + (e.end ? ' - ' + t12(e.end) : '') : ''}` : '',
    side ? `Side: ${side}` : '',
    sv ? `Services: ${sv}` : '',
    e.groom || e.bride ? `Couple: ${[e.groom && 'Dulha: ' + e.groom, e.bride && 'Dulhan: ' + e.bride].filter(Boolean).join(' · ')}` : '',
    e.venue ? `Venue: ${e.venue}` : '',
    (e.venue || e.venueMap) ? `Map: ${mapUrl(e.venue, e.venueMap)}` : '',
    e.client ? `Client: ${e.client}${e.clientPhone ? ' (' + e.clientPhone + ')' : ''}` : '',
    crew ? `Crew: ${crew}` : '',
    e.notes ? `Note: ${e.notes}` : ''
  ].filter(Boolean);
  const text = lines.join('\n');
  try { if (navigator.share) { await navigator.share({ text }); return; } } catch { return; }
  waGo('', text);
}

async function shareRoster(rdate) {
  const dt = rdate || today();
  const list = ctx.events.filter(e => live(e) && e.date === dt).sort((a, b) => (a.start || '99') < (b.start || '99') ? -1 : 1);
  if (!list.length) return toast('Aaj koi event nahi');
  const studio = (ctx.me && ctx.me.studio) || 'MyEvent Studio';
  const blocks = list.map((e, i) => {
    const side = sideLabel(e);
    const crew = hiresOf(e).map(h => h.name).filter(Boolean).join(', ');
    return [
      `${i + 1}. *${titleOf(e)}*`,
      `   Time: ${e.start ? t12(e.start) + (e.end ? ' - ' + t12(e.end) : '') : 'Full Day'}`,
      side ? `   Side: ${side}` : '',
      e.venue ? `   Venue: ${e.venue}` : '',
      (e.venue || e.venueMap) ? `   Map: ${mapUrl(e.venue, e.venueMap)}` : '',
      crew ? `   Crew: ${crew}` : ''
    ].filter(Boolean).join('\n');
  });
  const text = `*${studio} — Duty Roster (${fmtDate(dt)})*\n\n${blocks.join('\n\n')}`;
  try { if (navigator.share) { await navigator.share({ text }); return; } } catch { return; }
  waGo('', text);
}

async function shareKhata(key) {
  const o = khataData(ctx.events, ctx.studios, ctx.me, ctx.team).find(x => x.key === key);
  if (!o) return;
  const fname = `Khata-${o.name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'Party'}-${today()}.pdf`;
  let pdf;
  try { pdf = buildStatementPdf(o, ctx.me, ctx.team); } catch { pdf = null; }
  if (!pdf) {
    const text = formatKhataStatement(o, ctx.me, ctx.team);
    try { if (navigator.share) { await navigator.share({ title: `${o.name} - Khata`, text }); return; } } catch { return; }
    waGo('', text);
    return;
  }
  await sharePdfFile(pdf, fname, `${o.name} - Khata Statement`);
}

async function sharePdfFile(pdf, fname, title) {
  pauseAutoLock();
  const Fs = Plug('Filesystem'), Sh = Plug('Share');
  if (Fs && Sh) {
    try {
      const r = await Fs.writeFile({ path: fname, data: pdf.base64(), directory: 'CACHE' });
      await Sh.share({ title: title, url: r.uri, dialogTitle: 'PDF bhejein' });
      return;
    } catch (er) { if (/cancel/i.test(String((er && er.message) || er))) return; }
  }
  const file = new File([pdf.bytes()], fname, { type: 'application/pdf' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: title }); return; }
  } catch (er) { if (er && er.name === 'AbortError') return; }
  const url = URL.createObjectURL(file), a = document.createElement('a');
  a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('PDF download ho gayi');
}


async function exportReport() {
  let pdf;
  try { pdf = buildReportPdf(ctx, ctx.plan); } catch { pdf = null; }
  if (!pdf) { toast('Report nahi ban saki'); return false; }
  await sharePdfFile(pdf, `Report-${(ctx.me.studio || 'Studio').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'Studio'}-${today()}.pdf`, 'Studio Report');
  return true;
}

/* ================= Contacts Picker ================= */
async function pickContact(spec) {
  pauseAutoLock();
  const C = Plug('Contacts');
  if (!C) return toast('Phone Contacts sirf Android app mein chalte hain.');
  try {
    let p = await C.checkPermissions();
    if (p.contacts !== 'granted' && p.contacts !== 'limited') p = await C.requestPermissions();
    if (p.contacts !== 'granted' && p.contacts !== 'limited') return toast('Contacts ki ijazat dein');
    let c = null;
    try { const r = await C.pickContact({ projection: { name: true, phones: true, emails: true } }); c = (r && r.contact) || null; }
    catch (er0) { if (/cancel/i.test(String((er0 && er0.message) || er0))) return; c = await listPick(C, spec); }
    if (c) await applyContact(c, spec);
  } catch (er) {
    const m = String((er && er.message) || er || '');
    if (!/cancel/i.test(m)) toast('Contact nahi mil saka');
  }
}

async function applyContact(c, spec) {
  const [nameId, phoneId, emailId, hintId] = spec.split('|'), hint = $('#' + hintId);
  const set = (id, v) => { const el = id && $('#' + id); if (el && v) el.value = v; };
  const name = (c.name && (c.name.display || c.name.given)) || '';
  const phones = (c.phones || []).map(x => x.number).filter(Boolean), emails = (c.emails || []).map(x => (x.address || '').toLowerCase()).filter(Boolean);
  set(nameId, name); set(phoneId, phones[0]);
  let found = null;
  try {
    for (const em of emails) { found = await ctx.store.findUser({ email: em }); if (found) break; }
    if (!found) for (const ph of phones) { found = await ctx.store.findUser({ phone: normPhone(ph) }); if (found) break; }
  } catch { found = null; }
  if (found && found.email === ctx.me.email) found = null;
  if (found) {
    if (emailId) set(emailId, found.email);
    if (hint) { hint.className = 'hint okh'; hint.textContent = `${found.name || name} MyEvent mein hain — invite app mein jaye ga.`; }
  } else if (hint) {
    hint.className = 'hint warnh'; hint.textContent = `${name || 'Contact'} save ho gaya.`;
  }
  whoRefresh(hintId, ctx);
  checkAllHireClashes(ctx);
}

async function listPick(C, spec) {
  const r = await C.getContacts({ projection: { name: true, phones: true, emails: true } });
  const all = ((r && r.contacts) || []).filter(x => (x.phones || []).length || (x.emails || []).length)
    .sort((a, b) => String((a.name && a.name.display) || '').localeCompare(String((b.name && b.name.display) || '')));
  if (!all.length) { toast('Phone mein koi contact nahi mila'); return null; }
  return new Promise(res => {
    const old = $('#cpanel'); if (old) old.remove();
    const btn = document.querySelector(`[data-pick="${spec}"]`);
    const box = document.createElement('div'); box.id = 'cpanel'; box.className = 'cpanel';
    box.innerHTML = '<input id="cpq" placeholder="Naam ya number dhoondein" style="margin-bottom:8px"><div id="cpl"></div>';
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

/* ================= Event Delegation & Gestures ================= */
document.addEventListener('click', async ev => {
  if (ev.target.closest('#updHead')) { betaTaps = (Date.now() - betaT0 > 3000 ? 0 : betaTaps) + 1; betaT0 = Date.now(); if (betaTaps >= 7 && lsGet('me_beta_ok', '') !== '1') { lsSet('me_beta_ok', '1'); toast('Beta Tester option khul gaya'); showSettings(ctx); } }
  if (!ev.target.closest('.ac-wrap')) {
    document.querySelectorAll('.ac-drop').forEach(d => d.classList.add('hidden'));
  }
  if (ev.target.closest('a[href]')) return;
  const t = ev.target.closest('[data-act],[data-ans],[data-ph],[data-open],[data-nopen],[data-day],[data-nav],[data-v],[data-kind],[data-cf],[data-th],[data-accent],[data-pick],[data-kh],[data-acpick],[data-stat],[data-hap],[data-padd],[data-vfill],[data-xk],[data-tone],[data-rem],[data-accp],[data-sumaccp],[data-ktab],[data-dkt],[data-payadd],[data-paysave],[data-paydel],[data-qamt],[data-sharekh],[data-adddate],[data-wa],[data-bulk],[data-bdir],[data-qbulk],[data-remadd],[data-lang],[data-setlang],[data-appr],[data-htype],[data-qact],[data-qflt],[data-qcat],[data-qalb],[data-qtplm],[data-qtplt],[data-mon]');
  if (!t) return;
  const d = t.dataset;

  if (d.lang) { const ch = d.lang !== getLang(); setLang(d.lang); applyLangUI(); if (ch) { saveSettingsCloud(); setTimeout(() => location.reload(), 700); } return; }
  if (d.setlang) {
    const sw = t.closest('.lsw');
    if (sw) { sw.dataset.l = d.setlang; await new Promise(r => setTimeout(r, 420)); }
    { const ch = d.setlang !== getLang(); setLang(d.setlang); applyLangUI(); if (ch) { saveSettingsCloud(); setTimeout(() => location.reload(), 700); return; } } showSettings(ctx);
    saveSettingsCloud();
    return;
  }

  /* Monitor accounts: only schedule viewing, notifications and logout are allowed. Rules enforce the same on the server. */
  if (ctx.myRole === 'monitor' && !(d.mon || d.nopen || ['close', 'logout', 'readall'].includes(d.act))) return;

  if (!ctx.store) return toast('App tayar ho rahi hai...');

  {
    const inSet = !!document.querySelector('#sheetBody .setmenu, #sheetBody [data-act="setback"]');
    if (inSet && ['team', 'trash', 'bgpick', 'approvals', 'qset', 'errlogs'].includes(d.act)) ctx.retSet = true;
    else if (inSet && d.act === 'close') ctx.retSet = false;
  }

  if (d.qflt) { ctx.qFilter = d.qflt; return render(); }
  if (d.qcat && QBUF) {
    QBUF.category = d.qcat;
    document.querySelectorAll('#qCatSeg button').forEach(b => b.classList.toggle('on', b.dataset.qcat === d.qcat));
    const ti = $('#qfTitle'); if (ti) ti.placeholder = d.qcat === 'commercial' ? 'e.g. Product Launch Shoot' : 'e.g. Mehndi, Barat & Walima Coverage';
    if (d.qcat === 'commercial' && Array.isArray(QBUF.addons)) {
      const ca = QBUF.addons.find(a => a.key === 'commercialShoot');
      if (ca && !ca.on) {
        ca.on = true;
        const cb = document.querySelector(`[data-qaddon="${QBUF.addons.indexOf(ca)}|on"]`);
        if (cb) cb.checked = true;
      }
    }
    refreshQuoteBuilderTotals(ctx);
    return;
  }
  if (d.qalb && QBUF) {
    const cfg = getQuoteCfg(ctx.me);
    QBUF.album = QBUF.album || { on: true, qty: 1, sheets: 40 };
    QBUF.album.type = d.qalb;
    QBUF.album.unitPrice = d.qalb === 'simple' ? (cfg.prices.albumSimple || 15000) : (cfg.prices.albumFancy || 30000);
    const pr = $('#qfAlbPrice'); if (pr) pr.value = QBUF.album.unitPrice;
    document.querySelectorAll('[data-qalb]').forEach(b => b.classList.toggle('on', b.dataset.qalb === d.qalb));
    refreshQuoteBuilderTotals(ctx);
    return;
  }
  if (d.qtplm) {
    const cfg = getQuoteCfg(ctx.me);
    cfg.templateMode = d.qtplm; saveQuoteCfg(ctx.me, cfg);
    document.querySelectorAll('#qsTplMode button').forEach(b => b.classList.toggle('on', b.dataset.qtplm === d.qtplm));
    $('#qsBuiltinBox')?.classList.toggle('hidden', d.qtplm === 'custom');
    $('#qsCustomBox')?.classList.toggle('hidden', d.qtplm !== 'custom');
    return;
  }
  if (d.qtplt) {
    const cfg = getQuoteCfg(ctx.me);
    cfg.templateTheme = d.qtplt; saveQuoteCfg(ctx.me, cfg);
    document.querySelectorAll('[data-qtplt]').forEach(b => b.classList.toggle('on', b.dataset.qtplt === d.qtplt));
    return;
  }
  if (d.qact) {
    if (d.qact === 'new') return showQuoteForm(null, ctx, openSheet, closeBtn);
    if (d.qact === 'settings') return showQuoteSettings(ctx, openSheet, closeBtn);
    if (d.qact === 'edit') {
      const q = loadQuotes(ctx.me).find(x => x.id === d.id);
      if (q) showQuoteForm(q, ctx, openSheet, closeBtn);
      return;
    }
    if (d.qact === 'preview') {
      const q = loadQuotes(ctx.me).find(x => x.id === d.id);
      if (q) showQuotePreview(q, ctx, openSheet, closeBtn);
      return;
    }
    if (d.qact === 'dup') {
      const q = loadQuotes(ctx.me).find(x => x.id === d.id);
      if (!q) return;
      const copy = { ...JSON.parse(JSON.stringify(q)), id: 'q' + Date.now().toString(36), quoteNo: nextQuoteNo(ctx.me), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      upsertQuote(ctx.me, copy); queueQuotesBackup(ctx); toast('Quotation duplicated'); render(); return;
    }
    if (d.qact === 'del') {
      const old = loadQuotes(ctx.me).find(x => x.id === d.id);
      if (old && await ask('Delete this quotation?', 'Delete', 'Cancel')) {
        deleteQuote(ctx.me, d.id);
        queueQuotesBackup(ctx);
        render();
        toast('Quotation deleted', { undo: () => { upsertQuote(ctx.me, old); queueQuotesBackup(ctx); render(); toast('Quotation wapas aa gaya'); }, ms: 5200 });
      }
      return;
    }
    if (d.qact === 'addgear') return openAddGearModal(ctx);
    if (d.qact === 'rmgear' && QBUF) { QBUF.gear.splice(+d.i, 1); return redrawQuoteGearAndCust(ctx); }
    if (d.qact === 'addcust' && QBUF) { QBUF.customItems = [...(QBUF.customItems || []), { label: '', qty: 1, unitPrice: 0 }]; return redrawQuoteGearAndCust(ctx); }
    if (d.qact === 'rmcust' && QBUF) { QBUF.customItems.splice(+d.i, 1); return redrawQuoteGearAndCust(ctx); }
    if ((d.qact === 'daysm' || d.qact === 'daysp') && QBUF) {
      const nextDays = Math.max(1, Math.min(30, (Number(QBUF.days) || 1) + (d.qact === 'daysp' ? 1 : -1)));
      QBUF.days = nextDays;
      const fd = $('#qfDays'); if (fd) fd.value = nextDays;
      (QBUF.gear || []).forEach(g => { g.days = nextDays; });
      return redrawQuoteGearAndCust(ctx);
    }
    if ((d.qact === 'save' || d.qact === 'finish') && QBUF) {
      QBUF.clientName = ($('#qfClient')?.value || '').trim();
      QBUF.clientPhone = ($('#qfPhone')?.value || '').trim();
      QBUF.days = Math.max(1, Number($('#qfDays')?.value) || QBUF.days || 1);
      QBUF.eventTitle = ($('#qfTitle')?.value || '').trim();
      QBUF.pkgSubtitle = ($('#qfSub')?.value || '').trim();
      QBUF.dailyHours = ($('#qfHours')?.value || '').trim();
      QBUF.eventDate = ($('#qfDate')?.value || '').trim();
      QBUF.venue = ($('#qfVenue')?.value || '').trim();
      QBUF.discount = num($('#qfDisc')?.value || 0);
      QBUF.quoteNo = ($('#qfNo')?.value || '').trim() || QBUF.quoteNo;
      QBUF.notes = ($('#qfNotes')?.value || '').trim();
      QBUF.updatedAt = new Date().toISOString();
      upsertQuote(ctx.me, QBUF);
      queueQuotesBackup(ctx);
      const savedQ = QBUF;
      render();
      if (d.qact === 'finish') return showQuotePreview(savedQ, ctx, openSheet, closeBtn);
      closeSheet(ctx); toast('Quotation saved'); return;
    }
    if (d.qact === 'picklogo') { const f = $('#qsLogoFile'); if (f) f.click(); return; }
    if (d.qact === 'clrlogo') { const cfg = getQuoteCfg(ctx.me); cfg.logo = ''; saveQuoteCfg(ctx.me, cfg); saveSettingsCloud(); return showQuoteSettings(ctx, openSheet, closeBtn); }
    if (d.qact === 'picktpl') { const f = $('#qsTplFile'); if (f) f.click(); return; }
    if (d.qact === 'clrtpl') { const cfg = getQuoteCfg(ctx.me); cfg.templateImg = ''; cfg.templateMode = 'builtin'; saveQuoteCfg(ctx.me, cfg); saveSettingsCloud(); return showQuoteSettings(ctx, openSheet, closeBtn); }
    if (d.qact === 'saveset') {
      const cfg = getQuoteCfg(ctx.me);
      cfg.studioName = ($('#qsName')?.value || '').trim();
      cfg.tagline = ($('#qsTag')?.value || '').trim();
      cfg.address = ($('#qsAddr')?.value || '').trim();
      cfg.phone = ($('#qsPhone')?.value || '').trim();
      cfg.email = ($('#qsEmail')?.value || '').trim();
      cfg.facebook = ($('#qsFb')?.value || '').trim();
      cfg.instagram = ($('#qsIg')?.value || '').trim();
      cfg.tiktok = ($('#qsTt')?.value || '').trim();
      cfg.terms = ($('#qsTerms')?.value || '').trim();
      cfg.customShowHeader = $('#qsCustHdr') ? $('#qsCustHdr').checked : true;
      cfg.customTopPad = Number($('#qsTopPad')?.value) || 125;
      cfg.showItemPrices = !!($('#qsShowItemPrices') && $('#qsShowItemPrices').checked);
      cfg.commType = ($('#qsCommType')?.value === 'rs') ? 'rs' : 'pct';
      cfg.commVal = Math.max(0, Number($('#qsCommVal')?.value) || 0);
      Object.keys(DEFAULT_PRICES).forEach(k => {
        const el = $('#qp_' + k);
        if (el) cfg.prices[k] = Math.max(0, Number(el.value) || 0);
      });
      saveQuoteCfg(ctx.me, cfg);
      saveSettingsCloud();
      toast('Quotation settings saved');
      if (ctx.retSet) { ctx.retSet = false; showSettings(ctx, ''); } else closeSheet(ctx);
      if (ctx.view === 'quote') render();
      return;
    }
    if (d.qact === 'sharepdf') {
      const q = loadQuotes(ctx.me).find(x => x.id === d.id) || QBUF;
      if (!q) return;
      toast('Generating PDF...');
      try {
        const cfg = getQuoteCfg(ctx.me);
        const pdf = await buildQuotePdf(q, cfg, ctx.me);
        const safeName = (q.clientName || q.quoteNo || 'Quotation').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'Quotation';
        await sharePdfFile(pdf, `Quotation-${safeName}.pdf`, `Quotation - ${q.clientName || q.quoteNo}`);
      } catch (er) {
        toast('PDF error: ' + ((er && er.message) || er));
      }
      return;
    }
    if (d.qact === 'sharewa') {
      const q = loadQuotes(ctx.me).find(x => x.id === d.id) || QBUF;
      if (!q) return;
      const text = buildQuoteWhatsappText(q, getQuoteCfg(ctx.me), ctx.me);
      waGo(q.clientPhone || '', text);
      return;
    }
    return;
  }

  if (d.appr) { const [st, em] = d.appr.split('|'); return handleApproval(st, em); }
  if (d.ans) return answerInvite(d.id, d.ans);
  if (d.ph) { const e = ctx.events.find(x => x.id === d.id); if (e) await setPhase(e, d.ph); return; }
  if (d.hap) return answerHappened(d.id, d.hap === 'yes');
  if (d.padd) return addProg(d.padd);
  if (d.xk) return setXK(d.xk, ctx);
  if (d.tone) {
    const id = setToneId(d.tone);
    previewTone(id);
    document.querySelectorAll('#toneList .tonerow').forEach(row => {
      const on = row.dataset.tone === id;
      row.classList.toggle('on', on);
      const dot = row.querySelector('.tn-dot');
      if (dot) dot.innerHTML = on ? ic('check', 's') : 'Preview';
    });
    queueSync(() => ctx);
    saveSettingsCloud();
    return;
  }
  if (d.rem !== undefined) {
    const m = Number(d.rem), cur = remList();
    const nxt = cur.includes(m) ? cur.filter(x => x !== m) : [...cur, m].sort((a, b) => b - a);
    lsSet('me_rem', JSON.stringify(nxt));
    const c = $('#remChips'); if (c) c.innerHTML = remChipsHtml();
    resetSchedSig(); queueSync(() => ctx);
    saveSettingsCloud();
    return;
  }
  if (d.accp) { ctx.accp = d.accp; lsSet('me_accp', d.accp); saveSettingsCloud(); return render(); }
  if (d.sumaccp) { ctx.accp = d.sumaccp; lsSet('me_accp', d.sumaccp); saveSettingsCloud(); return showSummary(ctx); }
  if (d.dkt) { ctx.dashKt = d.dkt; return render(); }
  if (d.ktab) { ctx.curKt = d.ktab; lsSet('me_ktab', d.ktab); saveSettingsCloud(); return render(); }
  if (d.qamt) { const p = $('#pAmt'); if (p) p.value = d.qamt; return; }
  if (d.payadd) { const [id, tg, ix] = d.payadd.split('|'); return showPayModal(id, tg, ix, ctx); }
  if (d.paysave) { const [id, tg, ix] = d.paysave.split('|'); return savePayment(id, tg, ix); }
  if (d.paydel) { const [id, pid] = d.paydel.split('|'); return deletePayment(id, pid); }
  if (d.sharekh) return shareKhata(d.sharekh);
  if (d.bdir) { const [k, dr] = d.bdir.split('|'); return showBulkPay(k, dr, ctx); }
  if (d.qbulk) { const p = $('#bAmt'); if (p) { p.value = d.qbulk; bulkPreview(); } return; }
  if (d.bulk && d.act !== 'bulksave') { const [k, dr] = d.bulk.split('|'); return showBulkPay(k, dr, ctx); }
  if (d.act === 'bulksave') return saveBulkPay();
  if (d.adddate) return showPicker(ctx, d.adddate);

  if (d.acpick) {
    const [nid, pid, fid] = d.acpick.split('|');
    const a = $('#' + nid), b = pid && $('#' + pid), f = fid && $('#' + fid);
    if (a) a.value = d.n;
    if (b && d.p) b.value = d.p;
    if (f && Number(d.f) > 0 && !num(f.value)) f.value = d.f;
    const bx = t.closest('.ac-drop'); if (bx) { bx.innerHTML = ''; bx.classList.add('hidden'); }
    if (a) a.dispatchEvent(new Event('input', { bubbles: true }));
    whoAll(ctx);
    checkAllHireClashes(ctx);
    return;
  }
  if (d.vfill) {
    const inp = $('#fVenue'), pinInp = $('#fVenueMap');
    const lat = Number(d.lat) || 0, lng = Number(d.lng) || 0;
    const pin = (lat && lng) ? `${lat.toFixed(6)},${lng.toFixed(6)}` : '';
    if (pinInp) pinInp.value = pin;
    if (inp) {
      inp.value = d.vfill;
      const ml = $('#mapLink'), lbl = $('#mapLinkLbl');
      if (ml) ml.href = mapUrl(d.vfill, pin);
      if (lbl) lbl.textContent = pin ? 'Saved GPS Pin · Maps mein kholein' : 'Google Maps mein kholein';
    }
    const b = $('#vSug'); if (b) { b.innerHTML = ''; b.classList.add('hidden'); }
    return;
  }
  if (d.act === 'gpspin') {
    if (!navigator.geolocation) return toast('Is device par GPS support nahi hai');
    pauseAutoLock();
    toast('Current GPS location pakad rahe hain...');
    navigator.geolocation.getCurrentPosition(async pos => {
      const lat = pos.coords.latitude.toFixed(6), lng = pos.coords.longitude.toFixed(6);
      const pin = `${lat},${lng}`;
      const pinInp = $('#fVenueMap'); if (pinInp) pinInp.value = pin;
      const ml = $('#mapLink'), lbl = $('#mapLinkLbl');
      if (ml) ml.href = mapUrl($('#fVenue')?.value || '', pin);
      if (lbl) lbl.textContent = 'GPS Pin Save · Maps mein kholein';
      const inp = $('#fVenue');
      if (inp && !inp.value.trim()) {
        inp.value = `GPS Location (${lat}, ${lng})`;
        try {
          const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`);
          const j = await r.json();
          if (j && j.display_name) inp.value = String(j.display_name).split(',').slice(0, 4).join(',').trim();
        } catch { /* keep coordinates */ }
      }
      toast('Exact GPS Pin lag gaya!');
    }, () => toast('Location permission on karein (GPS nahi mila)'), { enableHighAccuracy: true, timeout: 10000 });
    return;
  }
  if (d.act === 'roster') return shareRoster(d.rdate);

  if (d.act === 'remopen') { const bx = $('#remBox'); if (bx) bx.classList.toggle('hidden'); return; }
  if (d.remadd !== undefined) {
    const m = Number(d.remadd), cur = remList();
    if (cur.length >= 8 && !cur.includes(m)) return toast('Zyada se zyada 8 reminders');
    lsSet('me_rem', JSON.stringify([...new Set([...cur, m])].sort((a, b) => b - a)));
    const c = $('#remChips'); if (c) c.innerHTML = remChipsHtml();
    resetSchedSig(); queueSync(() => ctx);
    saveSettingsCloud();
    return;
  }
  if (d.act === 'remadd') {
    const n = parseInt(($('#remN')?.value || ''), 10), u = parseInt(($('#remU')?.value || ''), 10) || 1, m = n * u;
    if (!(n > 0) || m > 20160) return toast('Sahi waqt likhein (max 2 hafte)');
    const cur = remList();
    if (cur.length >= 8 && !cur.includes(m)) return toast('Zyada se zyada 8 reminders');
    $('#remN').value = '';
    const nxt = [...new Set([...cur, m])].sort((a, b) => b - a);
    lsSet('me_rem', JSON.stringify(nxt));
    const c = $('#remChips'); if (c) c.innerHTML = remChipsHtml();
    resetSchedSig(); queueSync(() => ctx);
    saveSettingsCloud();
    return;
  }
  if (d.htype) { readHires(); const h = FS.hires[+d.i]; if (h) h.type = h.type === d.htype ? '' : d.htype; return drawHires(ctx); }
  if (d.act === 'addprog') return addProg($('#fProgIn')?.value || '');
  if (d.act === 'rmprog') { readProgs(); FS.programs.splice(+d.i, 1); return drawProgs(); }
  if (d.act === 'addhire') { readHires(); FS.hires.push({ name: '', phone: '', type: '', fee: 0, advance: 0, paid: false }); drawHires(ctx); const x = $('#hn' + (FS.hires.length - 1)); if (x) x.focus(); return; }
  if (d.act === 'rmhire') { readHires(); FS.hires.splice(+d.i, 1); return drawHires(ctx); }
  if (d.act === 'pastask') return showPast(ctx);
  if (d.act === 'trash') return showTrash(ctx);
  if (d.act === 'restore') return restoreEv(d.id);
  if (d.act === 'purge') return purgeEv(d.id);
  if (d.act === 'summary') return showSummary(ctx);
  if (d.act === 'approvals') {
    showApprovals(ctx);
    refreshPendingUsers().then(() => { if ($('#admMinBuild')) showApprovals(ctx); });
    return;
  }
  if (d.act === 'errlogs') {
    if (!ctx.me || ctx.me.email !== ADMIN_EMAIL || !ctx.store.listErrors) return;
    openSheet(renderErrorLogsHtml(ctx.errLogs || [], closeBtn), 'full');
    ctx.store.listErrors().then(l => {
      ctx.errLogs = l || [];
      if (document.querySelector('[data-act="errlogdl"]')) openSheet(renderErrorLogsHtml(ctx.errLogs, closeBtn), 'full');
    }).catch(() => {});
    return;
  }
  if (d.act === 'errlogdl') {
    if (!ctx.me || ctx.me.email !== ADMIN_EMAIL) return;
    try { await shareBugLogFile(ctx.errLogs || [], ctx); } catch (er) { toast('Export fail: ' + ((er && er.message) || er)); }
    return;
  }
  if (d.act === 'errlogdel') {
    if (!ctx.me || ctx.me.email !== ADMIN_EMAIL || !ctx.store.removeError) return;
    try {
      await ctx.store.removeError(d.id);
      ctx.errLogs = (ctx.errLogs || []).filter(x => x.id !== d.id);
      openSheet(renderErrorLogsHtml(ctx.errLogs, closeBtn), 'full');
      toast('Bug log hata diya');
    } catch { toast('Nahi hata saka'); }
    return;
  }
  if (d.act === 'errlogclrall') {
    if (!ctx.me || ctx.me.email !== ADMIN_EMAIL || !ctx.store.clearErrors) return;
    if (!await ask('Sab bug logs clear kar dein?', 'Clear All', 'Cancel')) return;
    try {
      await ctx.store.clearErrors();
      ctx.errLogs = [];
      openSheet(renderErrorLogsHtml([], closeBtn), 'full');
      toast('Sab bug logs clear ho gaye');
    } catch { toast('Clear nahi ho saka'); }
    return;
  }
  if (d.act === 'setuppin') {
    if (await openPinSetup(ctx.me, {})) {
      sessionUnlockedFor = ctx.me.email;
      bioCheck(true).then(r => { ctx.bioAvail = !!(r && r.available); });
      showSettings(ctx, 'sec');
    }
    return;
  }
  if (d.act === 'changepin') {
    if (await openPinSetup(ctx.me, { verifyFirst: true })) showSettings(ctx, 'sec');
    return;
  }
  if (d.act === 'sendverify') {
    try { await ctx.store.sendVerifyEmail(); toast('Verification email bhej di gayi. Apna inbox/spam check karein.'); }
    catch { toast('Email nahi bheji ja saki'); }
    return;
  }
  if (d.act === 'saveminbuild') {
    if (!ctx.me || ctx.me.email !== ADMIN_EMAIL || !ctx.store.saveAppConfig) return;
    const minBuild = Math.max(0, parseInt(($('#admMinBuild')?.value || '0'), 10) || 0);
    const maintenanceOn = !!($('#admMaintOn') && $('#admMaintOn').checked);
    const maintenanceMsg = ($('#admMaintMsg')?.value || '').trim().slice(0, 400);
    const flags = {
      quote: !$('#admFlgQuote') || $('#admFlgQuote').checked,
      drive: !$('#admFlgDrive') || $('#admFlgDrive').checked,
      signup: !$('#admFlgSignup') || $('#admFlgSignup').checked,
      backup: !$('#admFlgBackup') || $('#admFlgBackup').checked,
      backend: !!($('#admFlgServer') && $('#admFlgServer').checked)
    };
    const nextCfg = { minBuild, maintenanceOn, maintenanceMsg, flags };
    try { await ctx.store.saveAppConfig(nextCfg, ctx.me.email); ctx.appConfig = nextCfg; toast('Security & Feature Flags save ho gaye'); }
    catch { toast('Save nahi hua'); }
    return;
  }
  if (d.act === 'profile') return showSettings(ctx);
  if (d.act === 'qset') return showQuoteSettings(ctx, openSheet, closeBtn);
  if (d.act === 'team') return showTeam(ctx);
  if (d.act === 'addteam') return addTeam();
  if (d.act === 'mkmember') return makeMember();
  if (d.act === 'rmteam') return rmTeam(d.id);
  if (d.act === 'rnteam') return renameTeam(d.id);
  if (d.act === 'roleteam') return setMemberRole(d.id);
    if (d.act === 'credteam') return showMemberUsername(d.id);
  if (d.act === 'pwmember') return resetMemberPw(d.id);
  if (d.act === 'savestudio') { const n = ($('#sStudio')?.value || '').trim(); if (n.length < 2) return toast('Studio ka naam likhein'); await setStudio(n); return toast('Studio naam save ho gaya'); }
  if (d.act === 'close') return closeSheet(ctx);
  if (d.act === 'picker') return showPicker(ctx);
  if (d.act === 'save') return saveForm();
  if (d.act === 'share') return ctx.editing && shareEv(ctx.editing);
  if (d.act === 'readall') { const ids = ctx.notifs.filter(n => !n.read).map(n => n.id); if (ids.length) { ctx.notifs = ctx.notifs.map(n => ({ ...n, read: true })); updateBell(); Promise.resolve(ctx.store.markRead(ids)).catch(() => {}); } return showNotifs(ctx); }
  if (d.act === 'newst') return showStudioForm(null, ctx);
  if (d.act === 'editst') return showStudioForm(d.id, ctx);
  if (d.act === 'savest') return saveStudio(d.id);
  if (d.act === 'delst') return deleteStudio(d.id);
  if (d.act === 'batt') return batteryAsk(true);
  if (d.act === 'calpick') { if (await calPick()) { toast('Calendar chun liya'); saveSettingsCloud(); queueCal(() => ctx); } return showSettings(ctx); }
  if (d.act === 'calsync') {
    if (lsGet('me_cal', '1') === '1' && lsGet('me_cal_ok') === '1') { lsSet('me_cal', '0'); lsSet('me_cal_ok', '0'); toast('Calendar sync band'); }
    else { lsSet('me_cal', '1'); lsSet('me_cal_ask', '1'); if (await calEnable(false)) { toast('Calendar sync on'); queueCal(() => ctx); } }
    saveSettingsCloud();
    return;
  }
  if (d.act === 'upd') { toast('Update check ho raha hai...'); return checkUpdate(true, () => render()); }
  if (d.act === 'updshow' && latestUpdate) return showUpdate(latestUpdate.cur, latestUpdate.n, latestUpdate.body, latestUpdate.url);
  if (d.act === 'saveuser') {
    const n = cleanUser($('#sUser')?.value); if (!n) return toast('Username 3 se 20 harf: a-z, 0-9, . _');
    try { await ctx.store.claimUsername(ctx.me.email, n); lsSet('me_username', n); $('#sUser').value = n; toast('Username save: @' + n); }
    catch (er) { toast((er && er.message) || 'Save nahi hua'); }
    return;
  }
  if (d.act === 'savephone') {
    const p = ($('#sPhone')?.value || '').trim(); lsSet('me_phone', p);
    try { await ctx.store.saveProfile({ email: ctx.me.email, name: ctx.me.name, phone: normPhone(p) }); toast('Number save ho gaya'); }
    catch { toast('Number save nahi hua'); }
    return;
  }
  if (d.act === 'del') {
    const e = ctx.editing;
    if (!e || !isMine(e, ctx.me)) return toast('Sirf event owner isay hata sakta hai');
    const email = ctx.me.email, store = ctx.store;
    if (!(await ask('Ye event dustbin mein daal dun? Partner ko khabar jaye gi aur 30 din tak restore ho sakta hai.', 'Delete Karo', 'Nahi'))) return;
    if (ctx.me?.email === email && ctx.store === store) softDelete(ctx.events.find(ev => ev.id === e.id));
    return;
  }
  if (d.act === 'logout') {
    const st = ctx.store, meSnap = ctx.me;
    showAuth();
    Promise.resolve(saveToken(st, meSnap, false)).catch(() => {}).finally(() => {
      if (st && st.signOut) st.signOut().catch(() => {});
    });
    return;
  }
  if (d.act === 'locked' || ((d.act === 'drvconnect' || d.act === 'drvnow' || d.act === 'drvrestore') && ctx.plan && ctx.plan.state === 'trial')) return toast('Purchase ke baghair ye nahi chalega');
  if ((d.act === 'drvconnect' || d.act === 'drvnow' || d.act === 'drvrestore') && !flagOn('drive') && ctx.me.email !== ADMIN_EMAIL) return toast('Google Drive backup abhi Admin ne band kiya hua hai');
  if (d.act === 'drvconnect') { if (await driveConnect(ctx)) { try { ctx.store.saveProfile({ email: ctx.me.email, name: ctx.me.name, driveEmail: driveEmail(ctx.me) }).catch(() => {}); } catch { /* ignore */ } showSettings(ctx); } return; }
  if (d.act === 'drvrestore') { await driveRestoreFlow(false); return; }
  if (d.act === 'drvnow') { await driveSync(ctx, false); showSettings(ctx); return; }
  if (d.act === 'drvoff') { driveDisconnect(ctx.me); lsDel('me_gd_hint_' + ctx.me.email); try { ctx.store.saveProfile({ email: ctx.me.email, name: ctx.me.name, driveEmail: '' }).catch(() => {}); } catch { /* ignore */ } return showSettings(ctx); }
  if (d.act === 'gdrive') return driveUploadDirect(ctx);
  if (d.act === 'sharebk') return shareBackupToDrive(ctx);
  if (d.act === 'savebkid') { if (setBackupId($('#bkId')?.value || '')) { await runAutoBackup(ctx, false); showSettings(ctx); } return; }
  if (d.act === 'restorebkid') { await restoreFromBackupId($('#bkId')?.value || '', ctx); render(); return; }
  if (d.act === 'restorepick') { const f = $('#restoreFile'); if (f) f.click(); return; }
  if (d.act === 'savegdcid') { if (setDriveClientId($('#gdCid')?.value || '')) { toast('Google Drive Client ID save ho gaya'); showSettings(ctx); } return; }
  if (d.act === 'clrgdcid') { setDriveClientId(''); toast('OAuth Client ID clear kar diya — ab Share to Drive chalega'); return showSettings(ctx); }
  if (d.act === 'openwa') return openWA('');
  if (d.act === 'buyplan') return openWA(`Assalamualaikum, mujhe MyEvent ka 1 saal ka package lena / renew karna hai. Naam: ${ctx.me.name}, Studio: ${ctx.me.studio || ''}, Email: ${ctx.me.email}.`);
  if (d.act === 'opengh') return openGH();
  if (d.act === 'setpage') return showSettings(ctx, d.pg);
  if (d.act === 'setback') return showSettings(ctx, '');
  if (d.act === 'exprep') return void (await exportReport());
  if (d.act === 'delacc') {
    if (!await ask('Account hamesha ke liye delete ho jaye ga. Delete se pehle aap ka poora record (events, hisab, khata) PDF mein save hoga. Jari rakhein?', 'Aage Barho', 'Nahi')) return;
    if (!await exportReport()) return;
    if (!await ask('PDF mehfooz kar li? Ab account delete hoga aur wapas nahi aayega.', 'Delete Karo', 'Nahi')) return;
    try {
      const st = ctx.store;
      await st.deleteAccount();
      ['me_session', 'me_notifs', 'me_nshown', 'me_username', 'me_phone', 'me_bg'].forEach(k => lsDel(k));
      closeSheet(ctx); showAuth(); toast('Account delete ho gaya');
    } catch (e) { toast(e && e.code === 'auth/requires-recent-login' ? 'Pehle logout karke dobara login karein, phir delete karein' : 'Delete nahi ho saka: ' + ((e && e.message) || '')); }
    return;
  }
  if (d.act === 'bgpick') return showBgPicker();
  if (d.act === 'resyncpush') { await pushSetup(ctx.store, () => ctx.me, () => showNotifs(ctx)); toast('Push token re-sync ho gaya'); return showSettings(ctx); }
  if (d.act === 'testnote') return testNote(ctx.store, () => ctx.me, { onInviteAction: answerInvite, onOpenNotifs: () => showNotifs(ctx), getEvents: () => ctx.events, onRemAction: (id, a) => { const ev = ctx.events.find(x => x.id === id); if (ev) (a === 'call' ? callEvent : sendMsgFlow)(ev); } });
  if (d.pick) return pickContact(d.pick);
  if (d.kind === 'block') return showBlock(null, ctx, ctx.presetDate);
  if (d.kind) return showForm(null, d.kind, ctx, ctx.presetDate);
  if (d.th) { ctx.themePref = d.th; lsSet('me_theme', d.th); applyTheme(); saveSettingsCloud(); document.querySelectorAll('#thModeSeg button').forEach(b => b.classList.toggle('on', b.dataset.th === d.th)); return; }
  if (d.accent) { ctx.accentPref = d.accent; lsSet('me_accent', d.accent); applyTheme(); saveSettingsCloud(); document.querySelectorAll('#thSeg button').forEach(b => b.classList.toggle('on', b.dataset.accent === d.accent)); return; }
  if (d.mon) { const v = ctx.views.find(x => x.id === d.mon); if (v) showMonitorDetail(v); return; }
  if (d.nopen) {
    const n = ctx.notifs.find(x => x.id === d.nopen); if (!n) return;
    if (!n.read) { try { await ctx.store.markRead([n.id]); } catch { /* ignore */ } n.read = true; updateBell(); }
    if (ctx.myRole === 'monitor') { const v = ctx.views.find(x => x.id === n.eventId); if (v) showMonitorDetail(v); return; }
    if (n.type === 'signup_req') { await refreshPendingUsers(); return showApprovals(ctx); }
    if (/^team_/.test(n.type)) return showTeam(ctx);
    const e = ctx.events.find(x => x.id === n.eventId);
    if (e) openEv(e); else toast('Ye event ab maujood nahi');
    return;
  }
  if (d.cf) { ctx.crossF = d.cf; if (d.v) ctx.view = 'cross'; return d.v ? setView('cross') : render(); }
  if (d.open) { const e = ctx.events.find(x => x.id === d.open); if (e) openEv(e); return; }
  if (d.act === 'editev') { const e = ctx.editing; if (e) showForm(e, e.kind, ctx); return; }
  if (d.act === 'saveblock') return saveBlock();
  if (d.wa) return waMenu(d.wa, d.wn);
  if (d.kh) return showKhata(d.kh, ctx);
  if (d.stat) return showStat(d.stat, statItems, ctx);
  if (d.day) { ctx.calSel = d.day; return render(); }
  if (d.nav !== undefined) {
    const step = +d.nav;
    ctx.calMonth = step === 0 ? new Date() : new Date(ctx.calMonth.getFullYear(), ctx.calMonth.getMonth() + step, 1);
    if (step === 0) ctx.calSel = today();
    return render();
  }
  if (d.v) return setView(d.v);
});

document.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.id === 'qsLogoFile') {
    const f = t.files && t.files[0]; if (!f) return;
    try {
      const data = await readCompressedImage(f, 400, 400, true, 190000);
      const cfg = getQuoteCfg(ctx.me); cfg.logo = data; saveQuoteCfg(ctx.me, cfg); saveSettingsCloud();
      toast('Studio logo uploaded'); showQuoteSettings(ctx, openSheet, closeBtn);
    } catch { toast('Could not load logo image'); }
    t.value = ''; return;
  }
  if (t.id === 'qsTplFile') {
    const f = t.files && t.files[0]; if (!f) return;
    try {
      const data = await readCompressedImage(f, 1000, 1420, false, 250000);
      const cfg = getQuoteCfg(ctx.me); cfg.templateImg = data; cfg.templateMode = 'custom'; saveQuoteCfg(ctx.me, cfg); saveSettingsCloud();
      toast('Template picture uploaded'); showQuoteSettings(ctx, openSheet, closeBtn);
    } catch { toast('Could not load picture'); }
    t.value = ''; return;
  }
  if (QBUF && t.id === 'qfUsbOn') { QBUF.usb.on = t.checked; $('#qfUsbWrap')?.classList.toggle('hidden', !t.checked); refreshQuoteBuilderTotals(ctx); return; }
  if (QBUF && t.id === 'qfAlbOn') { QBUF.album.on = t.checked; $('#qfAlbWrap')?.classList.toggle('hidden', !t.checked); refreshQuoteBuilderTotals(ctx); return; }
  if (QBUF && t.dataset && t.dataset.qgear) {
    const [ix, k] = t.dataset.qgear.split('|'); const g = QBUF.gear[+ix];
    if (g) { g[k] = k === 'gender' ? t.value : Math.max(k === 'unitPrice' ? 0 : 1, Number(t.value) || 0); redrawQuoteGearAndCust(ctx); }
    return;
  }
  if (QBUF && t.dataset && t.dataset.qaddon) {
    const [ix, k] = t.dataset.qaddon.split('|'); const a = QBUF.addons[+ix];
    if (a) { a[k] = k === 'on' ? t.checked : Math.max(0, Number(t.value) || 0); refreshQuoteBuilderTotals(ctx); }
    return;
  }
  if (t.dataset && t.dataset.dayrem) { setDayRem(t.dataset.dayrem, t.checked); resetSchedSig(); queueSync(() => ctx); saveSettingsCloud(); return; }
  if (t.id === 'secPinOn') {
    const lk = getLockCfg(ctx.me);
    if (t.checked) {
      const ok = await openPinSetup(ctx.me, {});
      if (ok) {
        sessionUnlockedFor = ctx.me.email;
        bioCheck(true).then(r => { ctx.bioAvail = !!(r && r.available); });
      }
      showSettings(ctx, 'sec');
    } else if (lk.enabled) {
      const ok = await openPinSetup(ctx.me, { verifyFirst: true, onlyVerify: true });
      if (ok) {
        saveLockCfg(ctx.me, { ...lk, enabled: !!(lk.bio && ctx.bioAvail), pinHash: '', salt: '' });
        toast('App PIN lock band kar diya');
      }
      showSettings(ctx, 'sec');
    }
    return;
  }
  if (t.id === 'secBioOn') {
    const lk = getLockCfg(ctx.me);
    const nextEn = t.checked ? true : !!lk.pinHash;
    saveLockCfg(ctx.me, { ...lk, enabled: nextEn, bio: t.checked });
    if (t.checked) sessionUnlockedFor = ctx.me.email;
    toast(t.checked ? 'Biometric unlock ON ho gaya' : 'Biometric unlock OFF ho gaya');
    showSettings(ctx, 'sec');
    return;
  }
  if (t.id === 'secLockWait') {
    const lk = getLockCfg(ctx.me);
    saveLockCfg(ctx.me, { ...lk, timeoutSec: Math.max(0, Number(t.value) || 0) });
    toast('Auto-lock time save ho gaya');
    return;
  }
  if (t.id === 'fBeta') { lsSet('me_beta', t.checked ? '1' : '0'); toast(t.checked ? 'Beta updates ON' : 'Sirf stable updates'); return; }
  if (t.id === 'fAutoBk') { setAutoBackup(t.checked); saveSettingsCloud(); toast(t.checked ? 'Auto-Backup har event par ON hai' : 'Auto-Backup band'); return; }
  if (t.id === 'restoreFile') {
    const f = t.files && t.files[0];
    if (f) { await restoreFromFile(f, ctx); t.value = ''; render(); }
    return;
  }
  if (t.dataset && t.dataset.bk !== undefined) { bulkPreview(); return; }
  if (t.id === 'fFull') {
    ['fStart', 'fEnd'].forEach(i => { const el = $('#' + i); if (el) { el.disabled = t.checked; if (t.checked) el.value = ''; } });
    return;
  }
  if (t.id === 'fHold') { $('#holdBox')?.classList.toggle('hidden', !t.checked); return; }
  if (t.id === 'fDate' || t.id === 'fStart' || t.id === 'fEnd') {
    checkAllHireClashes(ctx);
    if (t.id === 'fDate') {
      const pd = $('#fPaid'), ok = !t.value || (ctx.editing ? payOK({ ...ctx.editing, date: t.value }) : t.value < today());
      if (pd) { pd.disabled = !ok; if (!ok) pd.checked = false; }
      const h = $('#fPaidH'); if (h) h.hidden = ok;
    }
    return;
  }
  if (t.dataset.pay) { const [id, role, ix] = t.dataset.pay.split('|'); return setPay(id, role, t.checked, ix); }
  if (t.dataset.paidin && ctx.editing) {
    const now = new Date().toISOString();
    const paidBy = { ...(ctx.editing.paidBy || {}), [ctx.me.email]: t.checked };
    const ev2 = { ...ctx.editing, paidBy, updatedAt: now };
    const prev = commitEv(ev2);
    ctx.editing = ev2;
    schedRender();
    saveEvPatch(ev2, { paidBy, updatedAt: now }, prev, 'event.paidin');
    return;
  }
  if (t.dataset.ck === undefined || !ctx.editing) return;
  const checks = {}; CHECKS.forEach((c, i) => { const el = document.querySelector(`[data-ck="${i}"]`); checks[c] = !!(el && el.checked); });
  const n = Object.values(checks).filter(Boolean).length;
  const cnt = $('#ckCnt'); if (cnt) cnt.textContent = `${n}/${CHECKS.length}`;
  ctx.editing = { ...ctx.editing, checks };
  const prev = commitEv(ctx.editing);
  saveEvPatch(ctx.editing, { checks, updatedAt: new Date().toISOString() }, prev, 'event.checklist');
});

let whoT = 0;
document.addEventListener('input', ev => {
  const t = ev.target, id = t.id;
  if (id === 'fTotal' || id === 'fAdvance' || id === 'fClientTotal') calcRem(ctx);
  else if (id === 'bAmt') bulkPreview();
  else if (id === 'fVenue') {
    const pm = $('#fVenueMap'), lbl = $('#mapLinkLbl');
    if (pm && pm.value) { pm.value = ''; if (lbl) lbl.textContent = 'Google Maps mein kholein'; }
    venueSearch(t.value, ctx);
  }
  if (t.dataset && t.dataset.acinput) showAutocomplete(t, ctx);
  if (/^(hn|hp)\d+$/.test(id)) checkAllHireClashes(ctx);
  if (t.dataset && t.dataset.who) {
    clearTimeout(whoT);
    const hint = t.dataset.who.split('|')[2];
    whoT = setTimeout(() => whoRefresh(hint, ctx), 400);
  }
  if (id === 'qQuoteIn') {
    ctx.qs.quote = t.value;
    const ql = $('#quoteList');
    if (ql) ql.innerHTML = rQuoteList(ctx);
  }
  if (QBUF && (id === 'qfDays' || id === 'qfUsbQty' || id === 'qfUsbPrice' || id === 'qfUsbLbl' || id === 'qfAlbQty' || id === 'qfAlbPrice' || id === 'qfAlbSheets' || id === 'qfDisc' || (t.dataset && (t.dataset.qgear || t.dataset.qaddon || t.dataset.qcust)))) {
    if (id === 'qfDays') {
      const nd = Math.max(1, Math.min(30, Number(t.value) || 1));
      QBUF.days = nd;
      (QBUF.gear || []).forEach(g => { g.days = nd; });
      redrawQuoteGearAndCust(ctx);
      return;
    }
    if (id === 'qfUsbQty') QBUF.usb.qty = Math.max(1, Number(t.value) || 1);
    else if (id === 'qfUsbPrice') QBUF.usb.unitPrice = Math.max(0, Number(t.value) || 0);
    else if (id === 'qfUsbLbl') QBUF.usb.label = t.value;
    else if (id === 'qfAlbQty') QBUF.album.qty = Math.max(1, Number(t.value) || 1);
    else if (id === 'qfAlbPrice') QBUF.album.unitPrice = Math.max(0, Number(t.value) || 0);
    else if (id === 'qfAlbSheets') QBUF.album.sheets = Math.max(10, Number(t.value) || 40);
    else if (id === 'qfDisc') QBUF.discount = Math.max(0, Number(t.value) || 0);
    else if (t.dataset.qgear) {
      const [ix, k] = t.dataset.qgear.split('|'); const g = QBUF.gear[+ix];
      if (g) { g[k] = k === 'gender' ? t.value : Math.max(k === 'unitPrice' ? 0 : 1, Number(t.value) || 0); }
    } else if (t.dataset.qaddon) {
      const [ix, k] = t.dataset.qaddon.split('|'); const a = QBUF.addons[+ix];
      if (a && k === 'unitPrice') a.unitPrice = Math.max(0, Number(t.value) || 0);
    } else if (t.dataset.qcust) {
      const [ix, k] = t.dataset.qcust.split('|'); const c = QBUF.customItems[+ix];
      if (c) c[k] = k === 'label' ? t.value : Math.max(0, Number(t.value) || 0);
    }
    refreshQuoteBuilderTotals(ctx);
  }
  if (id === 'qIn') {
    ctx.qs[ctx.view] = t.value;
    const l = $('#lst');
    if (l) l.innerHTML = ctx.view === 'cross' ? crossList(ctx) : ctx.view === 'khata' ? khataList(ctx) : mineList(ctx);
  }
});

document.addEventListener('focusin', ev => {
  const t = ev.target;
  if (t.dataset && t.dataset.acinput) showAutocomplete(t, ctx);
  if (t.id === 'fVenue' && t.value.trim().length === 0) venueSearch('', ctx, true);
});

/* View Swipe Gestures (Crossing, Khata Tabs & Calendar) */
let tX = 0, tY = 0;
$('#view').addEventListener('touchstart', e => { tX = e.touches[0].clientX; tY = e.touches[0].clientY; }, { passive: true });
$('#view').addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - tX, dy = e.changedTouches[0].clientY - tY;
  if (ctx.view === 'cross') {
    if (Math.abs(dx) < 60 || Math.abs(dy) > 50) return;
    const cs = ['in', 'out', 'hold', 'all'], i = cs.indexOf(ctx.crossF);
    const n = cs[Math.max(0, Math.min(cs.length - 1, i + (dx < 0 ? 1 : -1)))];
    if (n !== ctx.crossF) {
      ctx.crossF = n; render();
      const l = $('#lst'); if (l) { l.classList.add(dx < 0 ? 'sl' : 'sr'); setTimeout(() => l.classList.remove('sl', 'sr'), 320); }
    }
    return;
  }
  if (ctx.view === 'khata') {
    if (Math.abs(dx) < 60 || Math.abs(dy) > 50) return;
    const ks = ['studio', 'hire', 'client', 'all'], i = ks.indexOf(ctx.curKt);
    const n = ks[Math.max(0, Math.min(ks.length - 1, i + (dx < 0 ? 1 : -1)))];
    if (n !== ctx.curKt) {
      ctx.curKt = n; lsSet('me_ktab', n); saveSettingsCloud(); render();
      const l = $('#lst'); if (l) { l.classList.add(dx < 0 ? 'sl' : 'sr'); setTimeout(() => l.classList.remove('sl', 'sr'), 320); }
    }
    return;
  }
  if (ctx.view === 'cal') {
    if (Math.abs(dx) < 70 || Math.abs(dy) > 60) return;
    ctx.calMonth = new Date(ctx.calMonth.getFullYear(), ctx.calMonth.getMonth() + (dx < 0 ? 1 : -1), 1);
    ctx.calSel = null; render();
    const c = $('.cal'); if (c) { c.classList.add(dx < 0 ? 'sl' : 'sr'); setTimeout(() => c.classList.remove('sl', 'sr'), 320); }
  }
}, { passive: true });

/* Bottom Sheet Swipe-Down-To-Close */
let shStartY = 0;
$('#sheetBody').addEventListener('touchstart', e => {
  const body = $('#sheetBody .sh-body');
  if ($('#fDate') || $('#bDate') || $('#sheetBody').classList.contains('full') || document.querySelector('#sheetBody .setmenu')) shStartY = 0;
  else if (!body || body.scrollTop <= 2 || e.target.closest('.sh-head,.sh-handle')) shStartY = e.touches[0].clientY;
  else shStartY = 0;
}, { passive: true });
$('#sheetBody').addEventListener('touchend', e => {
  if (!shStartY) return;
  const dy = e.changedTouches[0].clientY - shStartY;
  shStartY = 0;
  if (dy > 95) closeSheet(ctx);
}, { passive: true });

/* AppBar, FAB, Sheet Backdrop */
const fabClick = () => { if (ctx.store) { haptic('light'); showPicker(ctx); } };
$('#fab').onclick = fabClick;
let fabT = 0, fabTop = 0;
const fabShow = () => {
  const f = $('#fab'); if (!f) return;
  const showFab = ctx.view !== 'quote';
  f.classList.toggle('hidden', !showFab);
  if (!showFab) return;
  f.classList.remove('mini');
  clearTimeout(fabT);
  fabT = setTimeout(() => f.classList.add('mini'), 2800);
};
fabShow();
$('#view').addEventListener('scroll', () => {
  const f = $('#fab'), t = $('#view').scrollTop;
  $('#appbar').classList.toggle('scrolled', t > 4);
  clearTimeout(fabT);
  if (t > fabTop + 8 && t > 60) f.classList.add('mini');
  else if (t < fabTop - 8 || t < 20) f.classList.remove('mini');
  fabTop = t;
}, { passive: true });
$('#btnAvatar').onclick = () => { if (!ctx.store) return; if (ctx.myRole === 'monitor') showMonitorMenu(ctx); else showSettings(ctx, ''); };
$('#btnBell').onclick = () => showNotifs(ctx);
setInterval(() => { if (!document.hidden) rotTick(); }, 5000);
$('#sheet').addEventListener('click', ev => { if (ev.target.id === 'sheet') closeSheet(ctx); });
if (NATIVE) document.addEventListener('contextmenu', e => e.preventDefault());

/* ================= Auth, Approval Gate & Session ================= */
let authMode = 'in';
function setAuthMode(m) {
  authMode = m;
  $('#tabIn').classList.toggle('on', m === 'in');
  $('#tabUp').classList.toggle('on', m === 'up');
  $('#btnForgot').classList.toggle('hidden', m === 'up');
  $('#aNameWrap').classList.toggle('hidden', m === 'in');
  $('#aStudioWrap').classList.toggle('hidden', m === 'in');
  $('#aUserWrap').classList.toggle('hidden', m === 'in');
  $('#btnAuth').textContent = m === 'in' ? tr('login') : tr('create_btn');
  $('#aPass').autocomplete = m === 'in' ? 'current-password' : 'new-password';
  $('#aErr').textContent = '';
  try { pwFx.refresh(); } catch { /* ignore */ }
  try { $('#gLbl').textContent = m === 'in' ? 'Google se Login' : 'Google se Signup'; } catch { /* ignore */ }
}
$('#tabIn').onclick = () => setAuthMode('in');
$('#tabUp').onclick = () => setAuthMode('up');
$('#btnForgot').onclick = async () => {
  const v = await askName('Apna email ya username likhein', ($('#aEmail').value || '').trim());
  if (!v) return;
  try {
    await ctx.store.resetPassword(v.trim().toLowerCase());
    toast('Agar ye account maujood hai to reset ka link email par bhej diya gaya. Spam bhi check karein.');
  } catch (er) {
    toast(er && er.code === 'member' ? 'Member accounts ke liye email reset nahi chalta. Login mein madad ke liye studio owner se rabta karein.' : ((er && er.message) || 'Reset nahi ho saka'));
  }
};

const AUTH_ERR = {
  'auth/invalid-credential': 'Email ya password ghalat hai',
  'auth/wrong-password': 'Email ya password ghalat hai',
  'auth/user-not-found': 'Ye account mojood nahi',
  'auth/email-already-in-use': 'Ye email pehle se mojood hai',
  'auth/weak-password': 'Password kam az kam 6 harf ka rakhein',
  'auth/invalid-email': 'Email sahi nahi hai',
  'auth/network-request-failed': 'Internet check karein',
  'auth/too-many-requests': 'Thori der baad dobara try karein'
};

let authFailCount = 0;
let authCoolUntil = 0;
$('#btnAuth').onclick = async () => {
  if (!ctx.store) return ($('#aErr').textContent = 'Thora ruken, app tayar ho rahi hai');
  clearFieldErrs($('#authCard') || document);
  if (authCoolUntil > Date.now()) {
    const s = Math.ceil((authCoolUntil - Date.now()) / 1000);
    return ($('#aErr').textContent = `Zyada ghalat koshish — ${s} seconds baad try karein`);
  }
  if (authMode === 'up' && !flagOn('signup')) {
    return ($('#aErr').textContent = 'Naye accounts abhi temporary band hain. Admin se rabta karein.');
  }
  const name = $('#aName').value.trim(), email = $('#aEmail').value.trim().toLowerCase(), pass = $('#aPass').value, b = $('#btnAuth');
  $('#aErr').textContent = '';
  if (!email) return fieldErr('aEmail', 'Apna email ya username likhein');
  if (pass.length < 6) return fieldErr('aPass', 'Kam az kam 6 harf ka password likhein');
  if (authMode === 'up' && pwCommon(pass)) return pwFx.throwOut('Bohat aam password. 3-4 lafzon ka jumla try karein.');
  if (authMode === 'up' && (pass.length < 8 || pwScore(pass).n < 2)) return pwFx.throwOut('Kamzor password. 8+ harf, harf aur number mila kar likhein.');
  if (authMode === 'up' && !email.includes('@')) return fieldErr('aEmail', 'Sahi email likhein');
  if (authMode === 'up' && !name) return fieldErr('aName', 'Apna naam likhein');
  const studio = authMode === 'up' ? $('#aStudio').value.trim() : '';
  if (authMode === 'up' && studio.length < 2) return fieldErr('aStudio', 'Studio ka naam likhein');
  const uname = authMode === 'up' ? cleanUser($('#aUser').value) : '';
  if (authMode === 'up' && !uname) return fieldErr('aUser', 'Username 3-20 harf: a-z, 0-9, . _');
  b.disabled = true;
  const nPass = pass.length;
  await pwFx.success(); pwFx.reset();
  authBusy(true, authMode === 'up' ? 'Account ban raha hai' : 'Login ho raha hai');
  try {
    if (authMode === 'up') {
      lsSet('me_username', uname);
      lsSet('me_studio_' + email, studio);
      let done; authHold = new Promise(r => { done = r; });
      try {
        await ctx.store.signUp(name, email, pass, uname, studio, getLang());
        if (email !== ADMIN_EMAIL) onbMarkNew(email);
        if (ctx.store.sendVerifyEmail) ctx.store.sendVerifyEmail().catch(() => {});
      } finally {
        done(); authHold = null;
      }
      if (email !== ADMIN_EMAIL) {
        const nid = 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        await ctx.store.notify({
          id: nid, to: ADMIN_EMAIL, from: email, fromName: name, type: 'signup_req',
          eventId: '', title: studio, date: today(),
          text: `${name} (${studio}) ne naya account banaya hai.`,
          createdAt: new Date().toISOString(), read: false
        }).catch(() => {});
        pushPing(ctx.store, [nid]);
      }
      authFailCount = 0; authCoolUntil = 0;
    } else {
      const prevLocked = lockedUser;
      const signedEmail = await ctx.store.signIn(email, pass);
      authFailCount = 0; authCoolUntil = 0;
      const resolvedEmail = signedEmail || (email.includes('@') ? email : '');
      if (resolvedEmail) sessionUnlockedFor = resolvedEmail;
      if (prevLocked && (!resolvedEmail || resolvedEmail === prevLocked.email)) {
        const target = ctx.me && ctx.me.email === prevLocked.email ? ctx.me : prevLocked;
        await playUnlockAndOpen(target, 'Login ho gaya');
      }
    }
  } catch (er) {
    authFailCount++;
    if (authFailCount >= 5) authCoolUntil = Date.now() + 30000;
    $('#aErr').textContent = AUTH_ERR[er.code] || (er.message || 'Kuch masla hua').replace('Firebase: ', '');
    authBusy(false);
    if (/password|credential/i.test(er.code || '')) pwFx.fail(null, nPass);
  }
  b.disabled = false;
};
['aName', 'aStudio', 'aUser', 'aEmail', 'aPass'].forEach(id => {
  const el = $('#' + id); if (el) el.addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnAuth').click(); });
});

/* password aankh + strength meter */
const pwFx = attachWire($('#aPass'), () => authMode);
function authBusy(on, txt) {
  const c = $('#authCard'); if (!c) return;
  if (txt) $('#busyTxt').textContent = txt;
  c.classList.toggle('busy', !!on); if (!on) c.classList.remove('ok');
}
let uhT = 0;
function userHint(inpId, hintId) {
  const inp = $('#' + inpId), box = $('#' + hintId); if (!inp || !box) return;
  const run = async () => {
    const u = cleanUser(inp.value);
    if (!u) { box.className = 'uhint hidden'; box.textContent = ''; return; }
    if (!ctx.store || !ctx.store.usernameFree) return;
    const mine = lsGet('me_username', '');
    let free = true; try { free = u === mine || await ctx.store.usernameFree(u); } catch { return; }
    if (cleanUser(inp.value) !== u) return;
    if (free) { box.className = 'uhint ok'; box.textContent = '@' + u + ' available hai'; return; }
    box.className = 'uhint bad'; box.textContent = '@' + u + ' pehle se kisi ne le liya hai';
    const alt = await suggestUsernames(u, n => ctx.store.usernameFree(n));
    if (cleanUser(inp.value) !== u) return;
    if (alt.length) {
      box.innerHTML = '@' + esc(u) + ' pehle se kisi ne le liya hai. Available:<div class="uchips">' + alt.map(x => `<button type="button" class="uchip" data-uname="${esc(x)}">${esc(x)}</button>`).join('') + '</div>';
      box.querySelectorAll('[data-uname]').forEach(b => b.onclick = () => { inp.value = b.dataset.uname; run(); });
    }
  };
  inp.addEventListener('input', () => { clearTimeout(uhT); uhT = setTimeout(run, 450); });
}
userHint('aUser', 'aUserHint');
userHint('gsUser', 'gsUserHint');

$('#btnGateLogout').onclick = () => ctx.store && ctx.store.signOut();
$('#btnGateRefresh').onclick = async () => {
  if (!ctx.me || !ctx.store) return;
  const b = $('#btnGateRefresh'); b.disabled = true;
  try {
    const p = await ctx.store.getProfile(ctx.me.email);
    const st = p ? await resolveStatus(ctx.me, p) : 'pending';
    if (st === 'approved') {
      ctx.me.status = 'approved';
      lsSet('me_status_' + ctx.me.email, 'approved');
      enterWorkspace(ctx.me, true);
      connect(ctx.me);
    } else {
      ctx.me.status = st; showGate(st);
      toast(st === 'rejected' ? 'Request reject ho chuki hai' : st === 'expired' ? 'Plan abhi khatam hai' : 'Abhi trial ya package shuru nahi hua');
    }
  } catch { toast('Check nahi ho saka, internet dekhein'); }
  b.disabled = false;
};
$('#btnTrial').onclick = async () => {
  if (!ctx.me || !ctx.store) return;
  const b = $('#btnTrial'); b.disabled = true; b.textContent = 'Shuru ho raha hai...';
  try {
    await ctx.store.startTrial(ctx.me.email);
    ctx.me.status = 'approved';
    lsSet('me_status_' + ctx.me.email, 'approved');
    const p = await ctx.store.getProfile(ctx.me.email);
    if (p) await resolveStatus(ctx.me, p);
    enterWorkspace(ctx.me, true);
    connect(ctx.me);
    toast('7 din ka free trial shuru ho gaya');
  } catch { b.disabled = false; b.textContent = '7 Din Free Trial Shuru Karein'; toast('Trial shuru nahi hua, dobara koshish karein'); }
};

let unsubE = () => {}, unsubN = () => {}, unsubS = () => {}, unsubP = () => {}, unsubR = () => {}, unsubV = () => {}, nativeInit = false;

async function resolveStatus(u, p) {
  if (u.email === ADMIN_EMAIL) { ctx.plan = null; ctx.planBan = ''; return 'approved'; }
  const oe = ownerEmailOf(p);
  let src = p;
  if (oe) {
    src = null;
    try { src = await ctx.store.getProfile(oe); }
    catch (er) { if (er && er.code === 'permission-denied') { lsSet('me_plan_' + u.email, JSON.stringify({ plan: 'trial', trialEnd: 1, paidUntil: 0 })); ctx.plan = { state: 'expired', until: 0, days: 0 }; return 'expired'; } }
    if (!src) src = jget('me_plan_' + u.email, null);
  }
  if (src) lsSet('me_plan_' + u.email, JSON.stringify({ plan: src.plan || '', trialEnd: src.trialEnd || 0, paidUntil: src.paidUntil || 0 }));
  ctx.plan = src ? planInfo(src) : null;
  setPlanBan();
  return effStatus(p, oe ? src : null);
}

function setPlanBan() {
  const i = ctx.plan; ctx.planBan = '';
  if (!i || !ctx.me || ctx.me.role === 'member') return;
  if (i.state === 'trial') ctx.planBan = `Free trial: ${i.days} din baqi. Package lene ke liye yahan dabayein`;
  else if (i.state === 'paid' && i.days <= 7) ctx.planBan = `Aap ka package ${i.days} din mein khatam hoga. Renew karein`;
}

function planExpiredNow() {
  if (!ctx.me || ctx.me.email === ADMIN_EMAIL || blockedSt(ctx.me.status)) return false;
  const snap = jget('me_plan_' + ctx.me.email, null);
  return !!(snap && planInfo(snap).state === 'expired');
}



function showLoader(on) {
  if (!on) { try { $('#authCard').classList.remove('busy', 'ok'); } catch { /* ignore */ } }
  const l = $('#ldr'); if (!l) return;
  if (on) { l.classList.remove('hidden', 'out'); clearTimeout(showLoader.t); showLoader.t = setTimeout(() => showLoader(false), 20000); }
  else { clearTimeout(showLoader.t); if (!l.classList.contains('hidden')) { l.classList.add('out'); setTimeout(() => l.classList.add('hidden'), 260); } }
}

function clearLockedAuthUI() {
  lockedUser = null;
  $('#authLockBar')?.classList.add('hidden');
  $('#bioAuthZone')?.classList.add('hidden');
  $('#authTabs')?.classList.remove('hidden');
}

function updateLockBioVisibility(u) {
  if (!u || !lockedUser || lockedUser.email !== u.email) return;
  const lk = getLockCfg(u);
  const canBio = !!(lk.enabled && lk.bio && ctx.bioAvail);
  const canPin = !!(lk.enabled && lk.pinHash);
  $('#btnBioLogin')?.classList.toggle('hidden', !canBio);
  $('#btnPinLogin')?.classList.toggle('hidden', !canPin);
}

function showLockedAuth(u) {
  if (!u || !u.email) return;
  const same = lockedUser && lockedUser.email === u.email && !$('#auth').classList.contains('hidden');
  const studio = (u.studio || lsGet('me_studio_' + u.email, '') || u.name || 'MyEvent Studio').trim();
  lockedUser = { ...u, studio };
  hideBoot(); showLoader(false);
  try { closeSheet(ctx); } catch { /* ignore */ }
  $('#app').classList.add('hidden');
  $('#gate').classList.add('hidden');
  $('#gsetup').classList.add('hidden');
  $('#auth').classList.remove('hidden');
  if ($('#albAv')) $('#albAv').textContent = (studio || u.name || '?').trim().charAt(0).toUpperCase();
  if ($('#albStudio')) $('#albStudio').textContent = studio;
  if ($('#albEmail')) $('#albEmail').textContent = u.email;
  $('#authLockBar')?.classList.remove('hidden');
  $('#bioAuthZone')?.classList.remove('hidden');
  $('#authTabs')?.classList.add('hidden');
  updateLockBioVisibility(lockedUser);
  if (!same) {
    setAuthMode('in');
    const savedId = lsGet('me_username', '') || u.email;
    if ($('#aEmail')) $('#aEmail').value = savedId;
    if ($('#aPass')) { $('#aPass').value = ''; try { pwFx.reset(); } catch { /* ignore */ } }
    if ($('#aErr')) $('#aErr').textContent = '';
    const ac = $('#authCard'); if (ac) ac.classList.remove('busy', 'ok');
  }
}

async function playUnlockAndOpen(u, msg = 'Unlock ho gaya') {
  if (!u || !u.email) return;
  sessionUnlockedFor = u.email;
  lockedUser = null;
  const ac = $('#authCard');
  if (ac && !$('#auth').classList.contains('hidden')) {
    if ($('#busyTxt')) $('#busyTxt').textContent = msg;
    ac.classList.add('busy', 'ok');
    await new Promise(r => setTimeout(r, 720));
    ac.classList.remove('busy', 'ok');
  }
  clearLockedAuthUI();
  const target = (ctx.me && ctx.me.email === u.email) ? ctx.me : { ...u, studio: u.studio || lsGet('me_studio_' + u.email, ''), role: lsGet('me_role_' + u.email, u.email === ADMIN_EMAIL ? 'admin' : 'user'), status: lsGet('me_status_' + u.email, 'approved') };
  ctx.me = target;
  await enterWorkspace(target, workspaceLoadedFor !== target.email, true);
}

if ($('#btnBioLogin')) {
  $('#btnBioLogin').onclick = async () => {
    if (!lockedUser || $('#btnBioLogin').classList.contains('scanning')) return;
    const u = lockedUser;
    const b = $('#btnBioLogin');
    $('#aErr').textContent = '';
    b.classList.add('scanning');
    haptic('medium');
    try {
      const r = await bioPrompt(u.studio || u.name || 'MyEvent Studio');
      b.classList.remove('scanning');
      if (r && r.ok) {
        haptic('light');
        await playUnlockAndOpen(u, 'Biometric Verified');
      } else {
        haptic('error');
        const cancelled = r && (r.code === 10 || r.code === 13 || /cancel|negative/i.test(String(r.error || '')));
        $('#aErr').textContent = cancelled ? 'Fingerprint cancel hui — Password ya PIN use karein' : ((r && r.error) || 'Biometric verify nahi hua — Password ya PIN use karein');
      }
    } catch (er) {
      b.classList.remove('scanning');
      reportBug('auth.bio', er, ctx);
      $('#aErr').textContent = 'Biometric check nahi ho saka — Password ya PIN use karein';
    }
  };
}
if ($('#btnPinLogin')) {
  $('#btnPinLogin').onclick = async () => {
    if (!lockedUser) return;
    const u = lockedUser;
    const ok = await requireUnlock(u, {
      autoBio: false,
      allowBack: true,
      onForgotLogout: () => ctx.store && ctx.store.signOut && ctx.store.signOut()
    });
    if (ok && (!ctx.me || ctx.me.email === u.email)) {
      await playUnlockAndOpen(u, 'PIN Verified');
    }
  };
}
if ($('#btnSwitchAcc')) {
  $('#btnSwitchAcc').onclick = async () => {
    clearLockedAuthUI();
    sessionUnlockedFor = '';
    workspaceLoadedFor = '';
    if (ctx.store && ctx.store.signOut) { try { await ctx.store.signOut(); } catch { /* ignore */ } }
    showAuth();
  };
}

function showAuth() {
  sessionUnlockedFor = ''; clearBeat();
  workspaceLoadedFor = '';
  clearLockedAuthUI();
  clearLegacyMemberCredentials(ctx.me?.email);
  $('#gsTeam')?.replaceChildren();
  ctx.me = null; ctx.events = []; ctx.allEv = []; ctx.trash = []; ctx.team = [];
  ctx.myRole = ''; ctx.views = []; ctx.gen++; viewMap.clear(); applyRoleUI();
  ctx.notifs = []; ctx.studios = []; ctx.pendingUsers = []; evSig = ''; pastShown = false; resetSchedSig();
  try { unsubE(); } catch {} try { unsubN(); } catch {} try { unsubS(); } catch {} try { unsubP(); } catch {}
  unsubE = unsubN = unsubS = unsubP = () => {};
  stopRoleListeners();
  lsDel('me_user');
  hideBoot(); showLoader(false);
  $('#auth').classList.remove('hidden'); $('#gate').classList.add('hidden'); $('#app').classList.add('hidden'); $('#gsetup').classList.add('hidden');
  closeSheet(ctx);
  const LN = Plug('LocalNotifications');
  if (LN) LN.getPending().then(p => p.notifications && p.notifications.length && LN.cancel({ notifications: p.notifications.map(n => ({ id: n.id })) })).catch(() => {});
}

function currentSettings() {
  return {
    lang: getLang(),
    onb: ctx.me && onbDone(ctx.me.email) ? '1' : '',
    theme: ctx.themePref,
    accent: ctx.accentPref,
    rem: remList(),
    dayRem: dayRem(),
    tone: getToneId(),
    cal: lsGet('me_cal', '1'),
    calAsk: lsGet('me_cal_ask', ''),
    calId: lsGet('me_cal_id', ''),
    accp: ctx.accp,
    ktab: ctx.curKt,
    backupId: lsGet('me_backup_id', ''),
    autoBk: lsGet('me_auto_bk', '1'),
    bg: (() => {
      const b = bgLoad();
      if (!b.img) return null;
      const o = { dim: b.dim, blur: b.blur, lum: b.lum, txt: b.txt, glass: b.glass };
      if (b.img.length <= 180000) o.img = b.img;
      return o;
    })(),
    qCfg: (() => {
      const c = getQuoteCfg(ctx.me);
      const copy = { ...c };
      delete copy.commType; delete copy.commVal; /* commission private: cloud mein nahi jati */
      if ((copy.logo || '').length > 200000) { copy.logo = ''; copy.logoOmitted = true; }
      else delete copy.logoOmitted;
      if ((copy.templateImg || '').length > 260000) { copy.templateImg = ''; copy.templateOmitted = true; }
      else delete copy.templateOmitted;
      return copy;
    })()
  };
}

function saveSettingsCloud() {
  if (!ctx.store || !ctx.me) return;
  try {
    ctx.store.saveProfile({ email: ctx.me.email, lang: getLang(), settings: currentSettings() }).catch(() => {});
  } catch { /* ignore */ }
}
window.addEventListener('me-settings-dirty', saveSettingsCloud);

function closeStudioPromptIfOpen() {
  if ($('#stIn')) {
    const d = $('#dlg');
    if (d) { d.classList.add('hidden'); d.onclick = null; }
  }
}

function applyProfileFields(p, u, liveUpdate = false) {
  if (!p || !ctx.me || ctx.me.email !== u.email) return;
  if (p.role && p.role !== ctx.me.role) { ctx.me.role = p.role; lsSet('me_role_' + u.email, p.role); }
  if (p.studio && p.studio !== ctx.me.studio) {
    ctx.me.studio = p.studio;
    lsSet('me_studio_' + u.email, p.studio);
    closeStudioPromptIfOpen();
  }
  if (Array.isArray(p.team) && JSON.stringify(p.team) !== JSON.stringify(ctx.team)) {
    ctx.team = p.team; lsSet('me_team_' + u.email, JSON.stringify(ctx.team));
  }
  if (p.username) lsSet('me_username', p.username);
  if (p.driveEmail) lsSet('me_gd_hint_' + u.email, p.driveEmail); else lsDel('me_gd_hint_' + u.email);
  if (p.phone && !lsGet('me_phone')) lsSet('me_phone', p.phone);

  const s = p.settings || {};
  if (s.onb === '1') onbMarkDoneFromCloud(u.email);
  const targetLang = s.lang || p.lang;
  if (targetLang && (targetLang === 'en' || targetLang === 'ur') && targetLang !== getLang()) {
    setLang(targetLang);
    applyLangUI();
    setTimeout(() => location.reload(), 300);
  }
  let themeChanged = false;
  if (s.theme && s.theme !== ctx.themePref) { ctx.themePref = s.theme; lsSet('me_theme', s.theme); themeChanged = true; }
  
  if (themeChanged) applyTheme();
  if (Array.isArray(s.rem)) { lsSet('me_rem', JSON.stringify(s.rem)); resetSchedSig(); }
  if (s.dayRem && typeof s.dayRem === 'object') { lsSet('me_dayrem', JSON.stringify(s.dayRem)); resetSchedSig(); }
  if (s.tone) setToneId(s.tone);
  if (s.cal !== undefined) lsSet('me_cal', String(s.cal));
  if (s.calAsk) lsSet('me_cal_ask', String(s.calAsk));
  if (s.calId) lsSet('me_cal_id', String(s.calId));
  if (s.accp) { ctx.accp = s.accp; lsSet('me_accp', s.accp); }
  if (s.ktab) { ctx.curKt = s.ktab; lsSet('me_ktab', s.ktab); }
  if (s.backupId) lsSet('me_backup_id', s.backupId);
  if (s.autoBk !== undefined) lsSet('me_auto_bk', String(s.autoBk));
  if (s.bg && typeof s.bg === 'object' && s.bg.img && !bgLoad().img) {
    const d = { img: s.bg.img, dim: Number(s.bg.dim) || 0, blur: Number(s.bg.blur) || 0, lum: s.bg.lum === undefined ? '' : s.bg.lum, txt: s.bg.txt || 'auto', glass: s.bg.glass !== false };
    if (bgSave(d)) applyTheme();
  }
  if (s.qCfg && typeof s.qCfg === 'object') {
    const cur = getQuoteCfg(ctx.me);
    const merged = { ...cur, ...s.qCfg, prices: { ...cur.prices, ...(s.qCfg.prices || {}) } };
    if (s.qCfg.logoOmitted && !s.qCfg.logo && cur.logo) merged.logo = cur.logo;
    if (s.qCfg.templateOmitted && !s.qCfg.templateImg && cur.templateImg) merged.templateImg = cur.templateImg;
    delete merged.logoOmitted;
    delete merged.templateOmitted;
    saveQuoteCfg(ctx.me, merged);
  }

  if (ctx.me && isOwner(ctx.me) && ctx.team.length) queueReconcileRoles();
  if (liveUpdate) { setBar(); schedRender(); }
}

function showGate(status) {
  hideBoot(); showLoader(false);
  if (!['maintenance', 'outdated', 'rejected', 'expired'].includes(status) && ctx.me && onbNeeded(ctx.me)) { onbStart(); return; }
  try { closeSheet(ctx); } catch { /* ignore */ }
  try { unsubE(); } catch {} try { unsubN(); } catch {} try { unsubS(); } catch {}
  unsubE = unsubN = unsubS = () => {};
  stopRoleListeners();
  $('#auth').classList.add('hidden'); $('#app').classList.add('hidden'); $('#gsetup').classList.add('hidden');
  $('#gate').classList.remove('hidden');
  const member = !!(ctx.me && ctx.me.role === 'member');
  const nm = ctx.me ? ctx.me.name : '', em = ctx.me ? ctx.me.email : '', st = ctx.me ? ctx.me.studio : '';
  let title, msg, buy = '', text = '', trial = false;
  if (status === 'maintenance') {
    title = 'Maintenance Mode';
    msg = (ctx.appConfig && ctx.appConfig.maintenanceMsg) || 'App update aur maintenance chal rahi hai. Thori der baad dobara kholen.';
    buy = 'Contact Us';
    text = `Assalamualaikum, MyEvent app maintenance ke baare mein maloomat chahiye. Email: ${em}.`;
  } else if (status === 'outdated') {
    title = 'Naya Update Zaroori Hai';
    msg = 'Ye app version purana hai. Official latest MyEvent APK update karein.';
    buy = 'Contact Us';
    text = `Assalamualaikum, mujhe MyEvent ka latest update link chahiye. Email: ${em}.`;
  } else if (status === 'rejected') {
    title = tr('rejected_title'); msg = tr('rejected_msg'); buy = 'Contact Us';
    text = `Assalamualaikum, mene MyEvent app par account banaya hai. Naam: ${nm}, Email: ${em}.`;
  } else if (status === 'expired') {
    title = member ? 'Studio ka plan khatam' : 'Aap ka plan khatam ho gaya';
    msg = member ? 'Aap ki studio ke owner ka plan khatam ho gaya hai. App dobara chalane ke liye owner se rabta karein.' : 'Trial ya package ki muddat poori ho gayi hai. App dobara chalane ke liye 1 saal ka package lein. Team ke sab members ke liye ek hi package kaafi hai.';
    buy = member ? '' : 'Purchase';
    text = `Assalamualaikum, mera MyEvent ka plan khatam ho gaya hai, 1 saal ka package lena hai. Naam: ${nm}, Studio: ${st}, Email: ${em}.`;
  } else {
    title = 'Aap ka account tayar hai';
    msg = 'Pehle 7 din ka free trial chala kar dekhein, ya seedha 1 saal ka package lein.';
    buy = 'Purchase'; trial = true;
    text = `Assalamualaikum, mujhe MyEvent ka 1 saal ka package lena hai. Naam: ${nm}, Studio: ${st}, Email: ${em}.`;
  }
  $('#gateTitle').textContent = title;
  $('#gateMsg').textContent = msg;
  $('#gateEmail').textContent = ctx.me ? `${nm} · ${em}` : '';
  const tb = $('#btnTrial'); if (tb) { tb.classList.toggle('hidden', !trial); tb.disabled = false; tb.textContent = '7 Din Free Trial Shuru Karein'; }
  const wa = $('#gateWa');
  if (wa) { wa.classList.toggle('hidden', !buy); wa.innerHTML = WA_SVG + '<span>' + buy + '</span>'; wa.onclick = ev => { ev.preventDefault(); openWA(text); }; }
  $('#btnGateRefresh').classList.toggle('hidden', status === 'outdated');
  $('#btnGateRefresh').textContent = status === 'maintenance' ? 'Dobara Check Karein' : (trial ? 'Status Check Karein' : 'Plan Check Karein');
}

/* ===== Signup ke baad onboarding wizard (js/onboard.js) ===== */
const onb = createOnboarding({
  ctx: () => ctx, esc, ask, adminEmail: ADMIN_EMAIL, flagOn, isOwner, driveEmail, getLockCfg, saveLockCfg, openPinSetup,
  calEnable, calPick, driveFindBackup,
  openWA: t => openWA(t),
  settingsDirty: () => { try { window.dispatchEvent(new Event('me-settings-dirty')); } catch { /* ignore */ } },
  markUnlocked: em => { sessionUnlockedFor = em; },
  setStudio: async n => {
    ctx.me.studio = n; lsSet('me_studio_' + ctx.me.email, n);
    await ctx.store.saveProfile({ email: ctx.me.email, name: ctx.me.name, studio: n });
    setBar();
  },
  startTrial: async () => {
    /* Trial sirf ek baar: server (Firestore rules) plan/trialEnd likhne ki ijazat deta hai, reinstall/relogin par reset nahi hota */
    await ctx.store.startTrial(ctx.me.email);
    ctx.me.status = 'approved';
    lsSet('me_status_' + ctx.me.email, 'approved');
  },
  refreshPlan: async () => {
    const p = await ctx.store.getProfile(ctx.me.email);
    if (!p) throw new Error('profile');
    const st = await resolveStatus(ctx.me, p);
    ctx.me.status = st; lsSet('me_status_' + ctx.me.email, st);
  },
  driveConnect: async () => {
    const ok = await driveConnect(ctx);
    if (ok) { try { ctx.store.saveProfile({ email: ctx.me.email, name: ctx.me.name, driveEmail: driveEmail(ctx.me) }).catch(() => {}); } catch { /* ignore */ } }
    return ok;
  },
  driveRestoreFile: f => driveRestoreFile(ctx, f, true),
  onFinish: active => {
    if (active && ctx.me.status === 'approved') {
      enterWorkspace(ctx.me, true);
      connect(ctx.me);
      if (ctx.myRole !== 'monitor') queueCal(() => ctx);
    } else showGate(ctx.me.status === 'approved' ? 'pending' : ctx.me.status);
  }
});
const onbStart = () => { if (ctx.me) onb.start(ctx.me); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) onb.refresh(); });

const WA_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M20.5 3.5A11.8 11.8 0 0 0 .1 11.9c0 2.1.6 4.1 1.6 5.9L0 24l6.4-1.7a11.9 11.9 0 0 0 5.6 1.4h0A11.9 11.9 0 0 0 20.5 3.5zM12 21.7h0a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.8 1 1-3.7-.2-.4A9.8 9.8 0 1 1 12 21.7zm5.4-7.3c-.3-.1-1.7-.9-2-1s-.5-.1-.7.1-.8 1-1 1.2-.4.2-.6.1a8 8 0 0 1-4-3.5c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.7 3.7 0 0 0-1.1 2.7 6.4 6.4 0 0 0 1.4 3.4 14.7 14.7 0 0 0 5.6 4.9c2.1.9 2.9 1 4 .8a3.4 3.4 0 0 0 2.2-1.6 2.7 2.7 0 0 0 .2-1.6c-.1-.1-.3-.2-.6-.3z"/></svg>';
async function enterWorkspace(u, first = true, animate = false) {
  hideBoot(); showLoader(false);
  if (onb.isOpen()) return;
  if (onbNeeded(u) && !(ctx.appConfig && ctx.appConfig.maintenanceOn && u.email !== ADMIN_EMAIL)) { onbStart(); return; }
  if (ctx.appConfig && ctx.appConfig.maintenanceOn && u.email !== ADMIN_EMAIL) {
    showGate('maintenance');
    return;
  }
  const lk = getLockCfg(u);
  if (lk.enabled && !unlockedNow(u)) {
    showLockedAuth(u);
    return;
  }
  clearLockedAuthUI();
  lsSet('me_user', JSON.stringify({ email: u.email, name: u.name }));
  $('#auth').classList.add('hidden'); $('#gate').classList.add('hidden'); $('#gsetup').classList.add('hidden');
  const appEl = $('#app');
  appEl.classList.remove('hidden');
  if (animate) {
    appEl.classList.remove('unlock-in');
    void appEl.offsetWidth;
    appEl.classList.add('unlock-in');
  }
  if (first || workspaceLoadedFor !== u.email) {
    workspaceLoadedFor = u.email;
    ctx.team = jget('me_team_' + u.email, []);
    evSig = '';
    ctx.allEv = jget('me_ev_' + u.email, []).map(norm).filter(e => (e.members || []).includes(u.email));
    ctx.events = ctx.allEv.filter(e => !e.deletedAt);
    ctx.trash = ctx.allEv.filter(e => e.deletedAt);
    ctx.notifs = [];
    setView('dash');
  } else {
    setBar();
  }
  requestAnimationFrame(updateNavInd);
  setTimeout(updateNavInd, 90);
  if (!pastShown && ctx.pastQ().length) {
    pastShown = true;
    setTimeout(() => {
      if (ctx.me && !$('#app').classList.contains('hidden') && !sheetOpen() && $('#dlg').classList.contains('hidden') && ctx.pastQ().length) showPast(ctx);
    }, 1800);
  }
}

async function maybeAskPinLock(u) {
  if (!u || !ctx.me || ctx.me.email !== u.email || blockedSt(ctx.me.status) || onbBusy) return;
  const lk = getLockCfg(u);
  if (lk.enabled || lk.dismissedSetup) return;
  if ($('#app').classList.contains('hidden') || !$('#dlg').classList.contains('hidden') || sheetOpen()) return;
  const ok = await openPinSetup(u, { allowSkip: true, skipLabel: 'Abhi Nahi (Settings se lagayein)' });
  if (ok) {
    sessionUnlockedFor = u.email;
    bioCheck(true).then(r => { ctx.bioAvail = !!(r && r.available); });
  }
}

function showUser(u, deferEnter = false) {
  const first = !ctx.me || ctx.me.email !== u.email;
  const isAdm = u.email === ADMIN_EMAIL;
  const fallbackSt = (isAdm || (ctx.store && ctx.store.mode === 'demo')) ? 'approved' : 'pending';
  let cachedStatus = isAdm ? 'approved' : lsGet('me_status_' + u.email, fallbackSt);
  const snap = isAdm ? null : jget('me_plan_' + u.email, null);
  if (cachedStatus === 'approved' && snap && planInfo(snap).state === 'expired') cachedStatus = 'expired';
  ctx.me = { ...u, studio: lsGet('me_studio_' + u.email, ''), role: lsGet('me_role_' + u.email, isAdm ? 'admin' : 'user'), status: cachedStatus };
  ctx.plan = snap ? planInfo(snap) : null; setPlanBan();
  ctx.myRole = cleanRole(lsGet('me_myrole_' + u.email, '')); applyRoleUI();
  if (deferEnter) {
    hideBoot();
    const lt = $('#ldr .ldr-t');
    if (lt) lt.textContent = 'Aap ka studio aur data restore ho raha hai...';
    $('#auth').classList.add('hidden'); $('#gate').classList.add('hidden'); $('#gsetup').classList.add('hidden'); $('#app').classList.add('hidden');
    showLoader(true);
    return;
  }
  if (blockedSt(cachedStatus)) {
    showGate(cachedStatus);
  } else {
    enterWorkspace(ctx.me, first);
  }
}

const sinceJoin = (x, u) => !u || !u.created || u.email === ADMIN_EMAIL || !x || !x.createdAt || (Date.parse(x.createdAt) || 0) >= u.created - 600000;

function applyEvents(l, u) {
  const prevMap = new Map(ctx.allEv.map(x => [x.id, x.updatedAt || x.createdAt || '']));
  const hadCache = prevMap.size > 0 || !!lsGet('me_ev_' + u.email);
  const all = l.map(norm).filter(e => (e.members || []).includes(u.email));
  const sig = JSON.stringify(all);
  if (sig === evSig) return;
  evSig = sig;
  ctx.allEv = all;
  queueViews();
  ctx.events = all.filter(e => !e.deletedAt);
  ctx.trash = all.filter(e => e.deletedAt);
  lsSet('me_ev_' + u.email, sig);

  /* Auto-discover studio teammates from studio-owned events & fire fail-safe notification if partner saved an event */
  let teamAdded = false;
  const shown = new Set(jget('me_nshown', []));
  let shownChanged = false;
  all.forEach(e => {
    const trustedStudio = e.ownerEmail === u.email || ctx.team.some(t => t.email === e.ownerEmail);
    if (trustedStudio) {
      (e.teamEmails || []).forEach(em => {
        if (em && em !== u.email && !ctx.team.some(t => t.email === em) && !rmSet().has(em)) {
          ctx.team = [...ctx.team, { email: em, name: em === e.ownerEmail ? (e.ownerName || em.split('@')[0]) : em.split('@')[0], username: '' }];
          teamAdded = true;
        }
      });
    }
    if (hadCache && !e.deletedAt) {
      const prevUpd = prevMap.get(e.id);
      const curUpd = e.updatedAt || e.createdAt || '';
      const actorEmail = e.lastBy || e.ownerEmail;
      const isFresh = curUpd && (Date.now() - new Date(curUpd).getTime() < 600000);
      const dedupKey = 'ev:' + e.id + ':' + curUpd;
      if (actorEmail && actorEmail !== u.email && isFresh && prevUpd !== curUpd && !shown.has(dedupKey)) {
        shown.add(dedupKey); shownChanged = true;
        const actor = e.lastByName || e.ownerName || 'Partner';
        const action = prevUpd ? 'ne event update kiya' : (e.kind === 'received' ? 'ne crossing li' : e.kind === 'given' ? 'ne crossing di' : 'ne naya event dala');
        pushLocal(`${actor} · MyEvent`, `${actor} ${action}: ${titleOf(e)}${e.date ? ' (' + fmtDate(e.date) + ')' : ''}`, dedupKey, e.id);
      }
    }
  });
  if (shownChanged) lsSet('me_nshown', JSON.stringify([...shown].slice(-200)));
  if (teamAdded) saveTeam();

  all.filter(e => e.deletedAt && canDelete(e, ctx.me, ctx.team) && Date.now() - new Date(e.deletedAt).getTime() > DAY30)
    .forEach(e => { try { Promise.resolve(ctx.store.remove(e.id)).catch(() => {}); } catch { /* ignore */ } });
  if (ctx.me && !ctx.me.studio) {
    const evSt = all.find(e => e.studio && isStudioPartner(e, ctx.me, ctx.team));
    if (evSt && evSt.studio) {
      ctx.me.studio = evSt.studio;
      lsSet('me_studio_' + u.email, evSt.studio);
      closeStudioPromptIfOpen();
      setBar();
      try { ctx.store.saveProfile({ email: u.email, name: u.name, studio: evSt.studio }).catch(() => {}); } catch { /* ignore */ }
    }
  }
  schedRender();
  queueSync(() => ctx);
  queueAutoBackup(ctx);
  webReminders(ctx.events, ctx.me, ctx.team);
  if (!$('#app').classList.contains('hidden')) queueCal(() => ctx);
  if (!pastShown && !$('#app').classList.contains('hidden') && ctx.pastQ().length) {
    pastShown = true;
    setTimeout(() => {
      if (ctx.me && !$('#app').classList.contains('hidden') && !sheetOpen() && $('#dlg').classList.contains('hidden') && ctx.pastQ().length) showPast(ctx);
    }, 1800);
  }
}

async function checkMinBuildLock() {
  if (!ctx.store || !ctx.store.getAppConfig) return false;
  try {
    const cfg = await ctx.store.getAppConfig();
    const prevFlg = JSON.stringify((ctx.appConfig && ctx.appConfig.flags) || {});
    ctx.appConfig = cfg || { minBuild: 0 };
    if (cfg && cfg.maintenanceOn && (!ctx.me || ctx.me.email !== ADMIN_EMAIL)) {
      if (ctx.me) showGate('maintenance');
      return true;
    }
    const minB = Number((cfg && cfg.minBuild) || 0);
    const curB = Number(window.APP_BUILD || 0);
    if (NATIVE && minB > 0 && curB < minB) {
      showGate('outdated');
      checkUpdate(true, () => {});
      return true;
    }
    if (JSON.stringify((ctx.appConfig && ctx.appConfig.flags) || {}) !== prevFlg && ctx.me && !blockedSt(ctx.me.status)) {
      schedRender();
    }
  } catch { /* ignore */ }
  return false;
}

async function recoverStudioFallback(u) {
  if (!ctx.me || ctx.me.email !== u.email || ctx.me.studio || ctx.myRole === 'monitor') return;
  let found = '';
  const evSt = ctx.allEv.find(e => e.studio && isStudioPartner(e, ctx.me, ctx.team));
  if (evSt) found = evSt.studio;
  if (!found && ctx.me.role === 'member' && ctx.team.length && ctx.store && ctx.store.getProfile) {
    try {
      const op = await ctx.store.getProfile(ctx.team[0].email);
      if (op && op.studio) found = op.studio;
    } catch { /* ignore */ }
  }
  if (!found && ctx.store && ctx.store.loadBackup) {
    try {
      const bk = await ctx.store.loadBackup(getBackupId(ctx.me));
      if (bk && bk.studio) found = String(bk.studio).trim();
    } catch { /* ignore */ }
  }
  if (found) {
    ctx.me.studio = found;
    lsSet('me_studio_' + u.email, found);
    try { ctx.store.saveProfile({ email: u.email, name: u.name, studio: found }).catch(() => {}); } catch { /* ignore */ }
  }
}

async function loadProfile(u, { deferEnter = false } = {}) {
  let profFail = false;
  try {
    let p;
    try { p = await ctx.store.getProfile(u.email); } catch { await new Promise(r => setTimeout(r, 1200)); p = await ctx.store.getProfile(u.email); }
    if (p) {
      const st = await resolveStatus(u, p);
      lsSet('me_status_' + u.email, st);
      if (ctx.me) { ctx.me.status = st; if (p.role) ctx.me.role = p.role; }
      if (blockedSt(st)) {
        showGate(st);
        return st;
      }
      applyProfileFields(p, u, false);
      if (!deferEnter && $('#app').classList.contains('hidden')) {
        enterWorkspace(ctx.me, true);
        connect(ctx.me);
        return st;
      }
    } else if (u.email !== ADMIN_EMAIL && ctx.store.mode !== 'demo') {
      if (ctx.me) ctx.me.status = 'pending';
      lsSet('me_status_' + u.email, 'pending');
      if (!deferEnter) showGate('pending');
      return 'pending';
    }
  } catch { profFail = true; }
  if (!ctx.me || ctx.me.email !== u.email) return 'pending';
  if (blockedSt(ctx.me.status)) return ctx.me.status;
  if (!deferEnter) {
    await recoverStudioFallback(u);
    setBar(); render();
    let shown = false;
    if (!profFail) {
      try {
        const hint = lsGet('me_gd_hint_' + u.email, '');
        if (!shown && (hint || ctx.me.studio)) shown = await driveOnboard();
      } catch { /* ignore */ }
    }
    if (!ctx.me || ctx.me.email !== u.email) return ctx.me.status;
    if (!ctx.me.studio && !profFail && isOwner(ctx.me)) askStudio(async n => { await setStudio(n); setTimeout(maybeAskDrive, 600); });
    else if (!shown) { setTimeout(maybeAskDrive, 1500); setTimeout(() => maybeAskPinLock(u), 2400); }
    if (u.email === ADMIN_EMAIL) refreshPendingUsers();
    if (ctx.team.length) setTimeout(() => { if (ctx.me && ctx.me.email === u.email) syncMembers(); }, 1500);
  }
  const prof = { email: u.email, name: u.name, lang: getLang(), settings: currentSettings() }, ph = normPhone(lsGet('me_phone', ''));
  if (ph) prof.phone = ph;
  if (ctx.me.studio) prof.studio = ctx.me.studio;
  try { ctx.store.saveProfile(prof).catch(() => {}); } catch { /* ignore */ }
  return ctx.me.status;
}

let betaTaps = 0, betaT0 = 0;
async function driveRestoreFlow(auto) {
  try {
    const f = await driveFindBackup(ctx);
    if (!f) { if (!auto) toast('Is Google account ke Drive mein MyEvent ka backup nahi mila'); return; }
    const when = f.modifiedTime ? fmtDate(f.modifiedTime.slice(0, 10)) : '';
    if (!(await ask(`Drive mein purana backup mila${when ? ' (' + when + ')' : ''}.<br>Restore kar dun?`, 'Restore karo', 'Nahi'))) return;
    const res = await driveRestoreFile(ctx, f, false);
    if (res.studio && !ctx.me.studio) await setStudio(res.studio);
    toast(`${res.count} events Drive se wapas aa gaye`);
    render();
  } catch (er) { toast((er && er.message) || 'Restore nahi ho saka'); }
}

const DRIVE_LOGO = '<svg viewBox="0 0 87.3 78" width="46" height="41" aria-hidden="true"><path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da"/><path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0-1.2 4.5h27.5z" fill="#00ac47"/><path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335"/><path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d"/><path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc"/><path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00"/></svg>';

/* Reinstall ke baad: agar Drive mein backup mile to silently ya 1 tap par Restore */
function onbPage(cfg) {
  return new Promise(res => {
    const d = document.createElement('div');
    d.className = 'rpage';
    document.body.appendChild(d);
    const close = () => { d.classList.add('out'); setTimeout(() => d.remove(), 250); res(true); };
    const show = c => {
      d.innerHTML = `<div class="rp-card"><div class="rp-ic">${DRIVE_LOGO}</div><h2>${c.title}</h2><p>${c.text}</p>${c.go ? `<button class="btn" id="rpGo">${c.go}</button>` : ''}<button class="btn-tonal" id="rpSkip">${c.skip || 'Skip'}</button></div>`;
      $('#rpSkip').onclick = close;
      if (c.go) $('#rpGo').onclick = () => c.onGo({ show, close, btn: $('#rpGo'), label: c.go });
    };
    show(cfg);
  });
}

let onbBusy = false;
async function driveOnboard() {
  const me = ctx.me;
  if (onbBusy || !me || !driveNative() || !isOwner(me) || driveEmail(me)) return false;
  const trial = ctx.plan && ctx.plan.state === 'trial';
  const saveDrv = em => { try { ctx.store.saveProfile({ email: me.email, name: me.name, driveEmail: em }).catch(() => {}); } catch { /* ignore */ } };
  if (trial) {
    if (lsGet('me_gd_trial_' + me.email, '') === '1') return false;
    lsSet('me_gd_trial_' + me.email, '1');
    onbBusy = true;
    await onbPage({
      title: 'Google Drive Backup',
      text: 'Ye Premium feature hai. Purchase karne ke baad apka data apke Google Drive mein mehfooz rahega. Abhi aap Skip kar sakte hain.',
      go: 'Purchase',
      onGo: () => openWA('Assalam o Alaikum, mujhe MyEvent ka premium purchase karna hai.')
    });
    onbBusy = false;
    return true;
  }
  const hint = lsGet('me_gd_hint_' + me.email, '');
  let f = null;
  try { f = await driveProbe(ctx); } catch { f = null; }
  if (!ctx.me || ctx.me.email !== me.email) return false;
  if (f) {
    /* Paid/old user ke liye silent Drive reconnect + missing/newer records auto-restore */
    try {
      const res = await driveRestoreFile(ctx, f, true);
      driveMarkConnected(me, f.email);
      if (f.email && f.email !== hint) saveDrv(f.email);
      if (res.studio && !ctx.me.studio) await setStudio(res.studio);
      lsSet('me_gd_ask_' + me.email, '1');
      if (res.added > 0) {
        toast(`${res.added} events Google Drive se auto-restore ho gaye!`);
        render();
      }
      return false;
    } catch { /* fallback below */ }
  }
  if (lsGet('me_gd_ask_' + me.email, '') === '1') return false;
  onbBusy = true;
  lsSet('me_gd_ask_' + me.email, '1');
  const restoreWith = async (file, token, email) => {
    const res = await driveRestoreFile(ctx, { ...file, token, email }, true);
    driveMarkConnected(me, email);
    saveDrv(email);
    if (res.studio && !ctx.me.studio) await setStudio(res.studio);
    toast(res.added > 0 ? `${res.added} events wapas aa gaye` : `Google Drive connect ho gaya (${res.count} records checked)`);
    render();
  };
  const tryGo = async c => {
    c.btn.disabled = true; c.btn.textContent = 'Check ho raha hai...';
    try {
      const r = await driveInteractiveProbe(ctx);
      if (!r) { c.btn.disabled = false; c.btn.textContent = c.label; toast('Account select nahi hua'); return; }
      if (r.file) { await restoreWith(r.file, r.token, r.email); c.close(); return; }
      c.show({
        title: 'Data nahi mila',
        text: `<b>${esc(r.email || 'Is Google account')}</b> mein MyEvent ka data maujood nahi hai. Doosra account chunein, ya Skip kar dein.`,
        go: 'Doosra account', skip: 'Skip, data maujood nahi', onGo: tryGo
      });
    } catch (er) { c.btn.disabled = false; c.btn.textContent = c.label; toast((er && er.message) || 'Restore nahi ho saka'); }
  };
  let page;
  if (hint || !ctx.allEv.length) {
    page = onbPage({
      title: hint ? 'Data Restore Karein' : 'Google Drive Backup',
      text: hint
        ? 'Naye phone par apka data Google Drive se wapas aa sakta hai. Wohi Google account chunein jis se pehle backup connect kiya tha.'
        : 'Apka data aap ke apne Google Drive mein mehfooz rahe, is liye backup connect karein.',
      go: hint ? 'Google se connect karo' : 'Connect karo',
      onGo: hint ? tryGo : async c => {
        c.btn.disabled = true;
        if (await driveConnect(ctx)) { saveDrv(driveEmail(me)); c.close(); showSettings(ctx); } else { c.btn.disabled = false; }
      }
    });
  } else {
    onbBusy = false;
    return false;
  }
  await page;
  onbBusy = false;
  return true;
}
const maybeAskDrive = driveOnboard;

/* ================= Roles: owner / admin / monitor ================= */
const viewMap = new Map();
const noop = () => {};
function stopRoleListeners() {
  try { unsubR(); } catch { /* ignore */ }
  try { unsubV(); } catch { /* ignore */ }
  unsubR = unsubV = noop;
}
function applyRoleUI() { document.body.classList.toggle('is-monitor', ctx.myRole === 'monitor'); }

/* Remove locally cached copies of data a monitor must not hold (already-downloaded device cache of the
   Firestore SDK itself can only be wiped by clearing app data; remote erase is not possible). */
function clearSensitiveCaches(email) {
  ['me_ev_', 'me_st_', 'me_quotes_'].forEach(k => lsDel(k + email));
  ['me_auto_backup_cache', 'me_last_backup', 'me_nshown', 'me_calmap'].forEach(k => lsDel(k));
}

function applyViews(l) {
  ctx.views = (l || []).filter(v => v && v.id && (v.viewers || []).includes(ctx.me.email))
    .map(v => ({ id: v.id, title: v.title || '', type: v.type || '', kind: v.kind || 'personal', date: v.date || '', start: v.start || '', end: v.end || '', venue: v.venue || '', venueMap: v.venueMap || '', phase: v.phase || 'confirmed', programs: Array.isArray(v.programs) ? v.programs : [], updatedAt: v.updatedAt || '' }));
  schedRender();
}

function switchRoleMode() {
  const u = ctx.me; if (!u) return;
  ctx.gen++;
  try { unsubE(); } catch { /* ignore */ } try { unsubN(); } catch { /* ignore */ } try { unsubS(); } catch { /* ignore */ }
  unsubE = unsubN = unsubS = noop;
  stopRoleListeners();
  if (ctx.myRole === 'monitor') clearSensitiveCaches(u.email);
  ctx.allEv = []; ctx.events = []; ctx.trash = []; ctx.studios = []; ctx.notifs = []; ctx.views = []; evSig = '';
  viewMap.clear(); applyRoleUI(); updateBell();
  try { closeSheet(ctx); } catch { /* ignore */ }
  render.k = '';
  connect(ctx.me);
  ctx.view = 'dash'; setBar(); render();
}

function applyMyRole(r, fromCache = false) {
  if (!ctx.me) return;
  if (!r && fromCache) return; /* an offline "no such doc" must not strip a role */
  const role = r ? cleanRole(r.role) : '';
  if (role === ctx.myRole) return;
  const was = ctx.myRole;
  ctx.myRole = role; lsSet('me_myrole_' + ctx.me.email, role);
  if ((role === 'monitor') !== (was === 'monitor')) switchRoleMode();
  else { restartViewListener(); setBar(); schedRender(); }
}

async function resolveMyRole() {
  const email = ctx.me && ctx.me.email;
  if (!email || !ctx.store || !ctx.store.getRole) return;
  try { const r = await ctx.store.getRole(email); if (ctx.me && ctx.me.email === email) applyMyRole(r); } catch { /* ignore */ }
}

function startRoleListeners(u, live) {
  if (ctx.store.onRole && u.email !== ADMIN_EMAIL) {
    unsubR = ctx.store.onRole(u.email, (r, fc) => { if (live()) applyMyRole(r, fc); }, () => {}) || noop;
  }
  viewsReady = false; viewSent.clear();
  restartViewListener();
}

function restartViewListener() {
  try { unsubV(); } catch { /* ignore */ }
  unsubV = noop;
  const me = ctx.me; if (!me || !ctx.store || !ctx.store.onViews || ctx.myRole === 'monitor') return;
  const kind = isOwner(me) ? 'owner' : ctx.myRole === 'admin' ? 'admin' : '';
  if (!kind) return;
  const gen = ctx.gen;
  unsubV = ctx.store.onViews(kind, me.email, l => {
    if (gen !== ctx.gen || !ctx.me) return;
    viewMap.clear(); (l || []).forEach(v => viewMap.set(v.id, v)); viewsReady = true;
    queueViews();
  }, () => {}) || noop;
}

let viewT = 0, viewsReady = false;
const viewSent = new Map(); /* last view signature sent per event: never write the same view twice in a row */
function queueViews() { clearTimeout(viewT); viewT = setTimeout(syncViews, 1200); }
const sameView = (a, b) => viewSig({ ...a, updatedAt: '' }) === viewSig({ ...b, updatedAt: '' });
async function syncViews() {
  const me = ctx.me, store = ctx.store, gen = ctx.gen;
  if (!me || !store || !store.saveView || !viewsReady) return;
  const owner = isOwner(me);
  if (!owner && ctx.myRole !== 'admin') return;
  const mons = [...monitorSet(ctx.team)];
  for (const e of ctx.allEv) {
    if (ctx.gen !== gen || ctx.me !== me) return;
    const cur = viewMap.get(e.id);
    try {
      if (owner) {
        if (e.ownerEmail !== me.email) continue;
        if (e.deletedAt || e.block || !mons.length) { if (cur) await store.delView(e.id); continue; }
        const want = buildView(e, { admins: adminList(ctx.team), viewers: mons });
        const sg = viewSig({ ...want, updatedAt: '' });
        if ((!cur || !sameView(want, cur)) && viewSent.get(e.id) !== sg) { viewSent.set(e.id, sg); await store.saveView(want); }
      } else if (cur && !e.deletedAt) {
        const want = buildView(e, { admins: cur.admins, viewers: cur.viewers });
        if (sameView(want, cur)) continue;
        const sg = viewSig({ ...want, updatedAt: '' });
        if (viewSent.get(e.id) === sg) continue;
        viewSent.set(e.id, sg);
        const patch = {};
        VIEW_PATCH_KEYS.forEach(k => { patch[k] = want[k]; });
        await store.patchView(e.id, patch);
      }
    } catch { viewSent.delete(e.id); /* retry on next change */ }
  }
}

/* The roles/{member} docs are the truth; the role copy inside ctx.team is only a mirror. Heal the mirror
   (e.g. fresh device, or the team list was saved before the profile arrived) so monitors never get re-added to events. */
let recT = 0;
function queueReconcileRoles() { clearTimeout(recT); recT = setTimeout(reconcileRoles, 800); }
async function reconcileRoles() {
  const me = ctx.me, store = ctx.store, gen = ctx.gen;
  if (!me || !store || !store.getRole || !isOwner(me)) return;
  const mem = ctx.team.filter(t => /@member\.myevent\.app$/.test(t.email));
  if (!mem.length) return;
  const found = new Map(); let changed = false;
  for (const t of mem) {
    let role = '';
    try {
      const r = await store.getRole(t.email);
      role = r && r.owner === me.email ? cleanRole(r.role) : '';
    } catch (er) {
      if (!er || er.code !== 'permission-denied') return; /* offline etc.: keep what we have */
    }
    if (ctx.gen !== gen || ctx.me !== me) return;
    found.set(t.email, role);
    if (role !== cleanRole(t.role)) changed = true;
  }
  if (!changed) return;
  ctx.team = ctx.team.map(x => found.has(x.email) ? { ...x, role: found.get(x.email) } : x);
  saveTeam(); syncMembers(); queueViews(); schedRender();
}

async function pruneViewer(email) {
  for (const cur of [...viewMap.values()]) {
    if (!(cur.viewers || []).includes(email)) continue;
    const viewers = cur.viewers.filter(x => x !== email);
    try { if (viewers.length) await ctx.store.saveView({ ...cur, viewers }); else await ctx.store.delView(cur.id); } catch { /* ignore */ }
  }
}

async function setMemberRole(email) {
  if (!ctx.me || !isOwner(ctx.me)) return toast('Sirf studio owner role de sakta hai');
  const t = ctx.team.find(x => x.email === email); if (!t) return;
  if (!/@member\.myevent\.app$/.test(email)) return toast('Role sirf member account ko diya ja sakta hai. Is partner ka apna account hai.');
  const pick = await askRole(t.name, t.role);
  if (pick === null) return;
  const role = pick === 'none' ? '' : cleanRole(pick);
  if (role === cleanRole(t.role)) return;
  const actor = ctx.me.email;
  try {
    if (role) await ctx.store.setRole(email, role, actor); else await ctx.store.delRole(email);
  } catch { return toast('Role save nahi hua. Dobara koshish karein'); }
  if (ctx.me?.email !== actor) return;
  ctx.team = ctx.team.map(x => x.email === email ? { ...x, role } : x);
  saveTeam();
  if (role !== 'monitor') await pruneViewer(email);
  sendNotif([email], role === 'monitor' ? 'monitor' : 'team_add', role ? `${ctx.me.name} ne aap ka role ${roleName(role)} kar diya.` : `${ctx.me.name} ne aap ka role hata diya.`, null);
  syncMembers(); queueViews(); showTeam(ctx); render();
  toast(role ? `Role: ${roleName(role)}` : 'Role hata diya');
}

function connect(u, { deferEnter = false } = {}) {
  if (!ctx.store) return;
  try { unsubE(); } catch {} try { unsubN(); } catch {} try { unsubS(); } catch {} try { unsubP(); } catch {}
  stopRoleListeners();
  const gen = ++ctx.gen;
  const live = () => gen === ctx.gen && !!ctx.me && ctx.me.email === u.email;
  const monitor = ctx.myRole === 'monitor';
  if (!deferEnter) lsSet('me_user', JSON.stringify({ email: u.email, name: u.name }));
  flushErrorQueue(ctx.store, ctx);
  bioCheck().then(r => { ctx.bioAvail = !!(r && r.available); });

  if (NATIVE && !nativeInit) {
    nativeInit = true;
    setTimeout(() => initNative(ctx.store, () => ctx.me, { onInviteAction: answerInvite, onOpenNotifs: () => showNotifs(ctx), getEvents: () => ctx.events }), 700);
  } else if (NATIVE) {
    saveToken(ctx.store, ctx.me, true);
    pushSetup(ctx.store, () => ctx.me, () => showNotifs(ctx));
  } else if ('Notification' in window && Notification.permission === 'default') {
    try { Notification.requestPermission(); } catch { /* ignore */ }
  }

  let evDone = false, stDone = false, profDone = false, settled = false, waitingRestore = deferEnter;
  let rEv = () => {}, rSt = () => {}, rProf = () => {};
  const pEv = new Promise(r => { rEv = () => { if (!evDone) { evDone = true; r(); } }; });
  const pSt = new Promise(r => { rSt = () => { if (!stDone) { stDone = true; r(); } }; });
  const pProf = new Promise(r => { rProf = () => { if (!profDone) { profDone = true; r(); } }; });

  if (ctx.store.onProfile) {
    unsubP = ctx.store.onProfile(u.email, async p => {
      if (!ctx.me || ctx.me.email !== u.email) return;
      const st = await resolveStatus(u, p);
      if (!ctx.me || ctx.me.email !== u.email) return;
      const prev = ctx.me.status;
      ctx.me.status = st;
      lsSet('me_status_' + u.email, st);
      applyProfileFields(p, u, !waitingRestore && !blockedSt(st));
      if (waitingRestore) {
        if (blockedSt(st)) {
          waitingRestore = false; settled = true;
          showGate(st);
        }
        rProf();
        return;
      }
      if (blockedSt(prev) && st === 'approved') {
        enterWorkspace(ctx.me, true);
        connect(ctx.me);
      } else if (blockedSt(st)) {
        showGate(st);
      } else if (!blockedSt(prev)) { setPlanBan(); render(); }
    }) || (() => {});
  }

  const denied = er => {
    rEv();
    if (!live()) return;
    if (er && er.code === 'permission-denied') {
      /* a monitor account is denied raw events by design: check the role first, then fall back to the old hint */
      resolveMyRole().then(() => {
        if (!live() || ctx.myRole === 'monitor') return;
        loadProfile(ctx.me, { deferEnter: waitingRestore }).then(() => { if (ctx.me && !blockedSt(ctx.me.status)) toast('Firestore Rules update karein'); });
      });
    } else toast('Data load nahi hua');
  };
  if (monitor) {
    ctx.allEv = []; ctx.events = []; ctx.trash = []; ctx.studios = [];
    unsubE = (ctx.store.onViews && ctx.store.onViews('viewer', u.email, l => {
      if (!live()) return;
      lastSync = Date.now(); applyViews(l); rEv();
    }, denied)) || (() => { rEv(); });
    rSt();
  } else {
    unsubE = ctx.store.onEvents(l => {
      if (!live()) return;
      lastSync = Date.now(); rotTick(); applyEvents(l, u); rEv();
    }, denied) || (() => {});

    try { ctx.studios = JSON.parse(lsGet('me_st_' + u.email, '[]')) || []; } catch { ctx.studios = []; }
    unsubS = (ctx.store.onStudios && ctx.store.onStudios(l => {
      if (!live()) return;
      ctx.studios = l; lsSet('me_st_' + u.email, JSON.stringify(l)); rSt();
      if (ctx.view === 'khata') render();
    }, () => { rSt(); })) || (() => { rSt(); });
  }

  unsubN = ctx.store.onNotifs(l => {
    if (!live()) return;
    ctx.notifs = l.filter(n => n.to === u.email && (!monitor || n.type === 'monitor') && sinceJoin(n, ctx.me)).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);
    updateBell(); alertNew(); if (!monitor) processTeamNotifs();
  }, () => {}, { onlyMonitor: monitor }) || (() => {});

  startRoleListeners(u, live);

  let profStatus = 'pending';
  loadProfile(u, { deferEnter }).then(s => {
    profStatus = s;
    if (!blockedSt(s) && ctx.myRole !== 'monitor') restoreQuotesFromCloud(ctx).then(ch => { if (ch && ctx.view === 'quote') render(); });
  }).finally(rProf);
  checkMinBuildLock();

  if (deferEnter) {
    const cap = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
    Promise.all([cap(pEv, 7000), cap(pSt, 7000), cap(pProf, 14000)]).then(async () => {
      if (settled || !ctx.me || ctx.me.email !== u.email) return;
      settled = true;
      waitingRestore = false;
      await recoverStudioFallback(u);
      if (blockedSt(ctx.me.status)) {
        showGate(ctx.me.status);
        return;
      }
      enterWorkspace(ctx.me, true);
      if (ctx.myRole !== 'monitor') queueCal(() => ctx);
      if (u.email === ADMIN_EMAIL) refreshPendingUsers();
      if (ctx.team.length && ctx.myRole !== 'monitor') setTimeout(() => { if (ctx.me && ctx.me.email === u.email) syncMembers(); }, 1500);
      if (ctx.myRole !== 'monitor') restoreQuotesFromCloud(ctx).then(ch => { if (ch && ctx.view === 'quote') render(); });
      let shown = false;
      try { shown = await driveOnboard(); } catch { /* ignore */ }
      if (!ctx.me || ctx.me.email !== u.email) return;
      if (!ctx.me.studio && profStatus === 'approved' && isOwner(ctx.me)) askStudio(async n => { await setStudio(n); if (!shown) setTimeout(maybeAskDrive, 600); });
      else if (!shown) setTimeout(() => maybeAskPinLock(u), 900);
    });
  }
}

let authHold = null;
async function onUser(u) {
  clearLegacyMemberCredentials(u?.email);
  if (u && authHold) { try { await authHold; } catch { /* ignore */ } }
  const ac = $('#authCard');
  if (u && ac && ac.classList.contains('busy')) {
    $('#busyTxt').textContent = authMode === 'up' ? 'Account ban gaya' : 'Login ho gaya';
    ac.classList.add('ok');
    await new Promise(r => setTimeout(r, 1200));
  }
  if (u && u.google && ctx.store && ctx.store.getProfile && !lsGet('me_gok_' + u.email, '')) {
    try {
      const p = await ctx.store.getProfile(u.email);
      if (!p && u.email !== ADMIN_EMAIL) return showGSetup(u);
      lsSet('me_gok_' + u.email, '1');
    } catch { /* offline: normal flow */ }
  }
  onUser2(u);
}

function onUser2(u) {
  hideBoot();
  if (!u) return showAuth();
  const isFresh = !lsGet('me_ev_' + u.email) && !lsGet('me_studio_' + u.email);
  showUser(u, isFresh);
  if (!isFresh && ctx.me && blockedSt(ctx.me.status)) {
    if (ctx.store && ctx.store.onProfile) {
      unsubP = ctx.store.onProfile(u.email, async p => {
        const st = await resolveStatus(u, p);
        lsSet('me_status_' + u.email, st);
        if (!ctx.me) return;
        applyProfileFields(p, u, false);
        if (st === 'approved' && (ctx.me.status !== 'approved' || $('#app').classList.contains('hidden'))) {
          ctx.me.status = 'approved';
          enterWorkspace(ctx.me, true);
          connect(ctx.me);
        } else if (st !== 'approved') { ctx.me.status = st; showGate(st); }
      }) || (() => {});
    }
    loadProfile(u);
  } else {
    connect(u, { deferEnter: isFresh });
  }
}


/* ===== Google signup: profile + team members ===== */
let gsU = null;
function gsRow() {
  const d = document.createElement('div');
  d.className = 'gs-row';
  d.innerHTML = `<input class="gsm-n" placeholder="Member ka naam"><input class="gsm-u" autocapitalize="none" placeholder="username"><input class="gsm-p" type="password" placeholder="password (8+ harf)"><button type="button" class="icon-btn gsm-x" aria-label="Hatao">${ic('close')}</button>`;
  d.querySelector('.gsm-x').onclick = () => d.remove();
  $('#gsTeam').appendChild(d);
  attachPw(d.querySelector('.gsm-p'), true);
}
function showGSetup(u) {
  gsU = u;
  hideBoot();
  ['#auth', '#gate', '#app'].forEach(s => $(s).classList.add('hidden'));
  $('#gsetup').classList.remove('hidden');
  $('#gsEmail').textContent = u.email;
  $('#gsName').value = u.name || ''; $('#gsUser').value = ''; $('#gsStudio').value = '';
  $('#gsTeam').innerHTML = ''; $('#gsErr').textContent = '';
}
$('#gsAdd').onclick = () => gsRow();
$('#gsOut').onclick = async () => { try { await ctx.store.signOut(); } catch { /* ignore */ } gsU = null; showAuth(); };
$('#gsGo').onclick = async () => {
  const u = gsU; if (!u) return;
  const err = m => { $('#gsErr').textContent = m; };
  const name = $('#gsName').value.trim(), uname = cleanUser($('#gsUser').value), studio = $('#gsStudio').value.trim();
  if (!name) return err('Apna naam likhein');
  if (!uname) return err('Username 3-20 harf: a-z, 0-9, . _');
  if (studio.length < 2) return err('Studio ka naam likhein');
  const rows = [...document.querySelectorAll('#gsTeam .gs-row')].map(r => ({
    name: r.querySelector('.gsm-n').value.trim(), username: cleanUser(r.querySelector('.gsm-u').value), pass: r.querySelector('.gsm-p').value
  })).filter(m => m.name || m.username || m.pass);
  const seen = new Set([uname]);
  for (const m of rows) {
    if (!m.name || !m.username || m.pass.length < 8 || pwScore(m.pass).n < 2) return err('Har member ka naam, username (a-z, 0-9) aur mazboot password (8+ harf, harf+number) likhein');
    if (seen.has(m.username)) return err('Username dohra hai: ' + m.username);
    seen.add(m.username);
  }
  const b = $('#gsGo'); b.disabled = true; b.textContent = 'Account ban raha hai...';
  try {
    const status = u.email === ADMIN_EMAIL ? 'approved' : 'pending';
    await ctx.store.saveProfile({ email: u.email, name, studio, status });
    await ctx.store.claimUsername(u.email, uname);
    lsSet('me_username', uname); lsSet('me_studio_' + u.email, studio);
    lsSet('me_status_' + u.email, status); lsSet('me_gok_' + u.email, '1');
    if (u.email !== ADMIN_EMAIL) onbMarkNew(u.email);
    ctx.me = { ...u, name, studio, role: u.email === ADMIN_EMAIL ? 'admin' : 'user', status };
    ctx.team = [];
    const made = [], failed = [];
    for (const m of rows) {
      try {
        const r = await ctx.store.createMember({ name: m.name, username: m.username, pass: m.pass, studio, admin: { email: u.email, name, username: uname } });
        ctx.team = [...ctx.team, { email: r.email, name: r.name, username: r.username }];
        made.push({ name: r.name, username: r.username });
      } catch (e) { failed.push(m.username + ': ' + ((e && e.message) || 'nahi bana')); }
    }
    $('#gsTeam').replaceChildren();
    if (ctx.team.length) saveTeam();
    if (status === 'pending') {
      const nid = 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      await ctx.store.notify({
        id: nid, to: ADMIN_EMAIL, from: u.email, fromName: name, type: 'signup_req', eventId: '', title: studio, date: today(),
        text: `${name} (${studio}) ne naya account banaya hai.`, createdAt: new Date().toISOString(), read: false
      }).catch(() => {});
      pushPing(ctx.store, [nid]);
    }
    gsU = null;
    onUser2({ ...u, name });
    if (made.length || failed.length) {
      ask(`<b>Team accounts</b><br>${made.map(m => `${esc(m.name)} — Username: <b>${esc(m.username)}</b>`).join('<br>')}${failed.length ? '<br><br>Nahi bane:<br>' + failed.map(esc).join('<br>') : ''}${made.length ? `<br><span class="muted">${esc(memberPasswordNotice())}</span>` : ''}`, 'Theek hai', 'Band karo');
    }
  } catch (e) {
    err((e && e.message) || 'Account nahi ban saka');
  }
  b.disabled = false; b.textContent = 'Account Banao';
};

/* Google login / signup button */
function syncGoogleBtn() {
  const ok = googleNative() && ctx.store && ctx.store.mode === 'online';
  $('#btnGoogle').classList.toggle('hidden', !ok); $('#gOr').classList.toggle('hidden', !ok);
  $('#gLbl').textContent = authMode === 'in' ? 'Google se Login' : 'Google se Signup';
}
$('#btnGoogle').onclick = async () => {
  if (!ctx.store) return;
  $('#aErr').textContent = '';
  const b = $('#btnGoogle'); b.disabled = true;
  try {
    const r = await googlePick();
    if (r && r.idToken) {
      showLoader(true);
      const signedEmail = await ctx.store.signInGoogle(r.idToken);
      if (signedEmail) sessionUnlockedFor = signedEmail;
    }
  } catch (er) {
    showLoader(false);
    $('#aErr').textContent = AUTH_ERR[er.code] || ((er && er.message) || 'Google login nahi hua').replace('Firebase: ', '');
  }
  b.disabled = false;
};

(async () => {
  initErrorTracker(() => ctx);
  lsDel('me_creds');
  try { applyTheme(); hydrate(); applyLangUI(); } catch { /* ignore */ }
  bioCheck().then(r => {
    ctx.bioAvail = !!(r && r.available);
    if (lockedUser) updateLockBioVisibility(lockedUser);
  });
  try {
    const cu = firebaseConfig ? jget('me_user', null) : null;
    clearLegacyMemberCredentials(cu?.email);
    if (cu && cu.email && (lsGet('me_ev_' + cu.email) || lsGet('me_studio_' + cu.email))) {
      const lk = getLockCfg(cu);
      const st = cu.email === ADMIN_EMAIL ? 'approved' : lsGet('me_status_' + cu.email, 'approved');
      if (lk.enabled && !blockedSt(st) && !unlockedNow(cu)) {
        showLockedAuth({ ...cu, studio: lsGet('me_studio_' + cu.email, '') });
      } else {
        showUser(cu);
        hideBoot();
      }
    }
  } catch { /* corrupt cache */ }
  setTimeout(() => { const b = $('#boot'); if (b) b.classList.add('hidden'); }, 4500);
  try { ctx.store = firebaseConfig ? await firebaseStore() : localStore(); }
  catch (er) {
    reportBug('store.init', er, ctx);
    if (NATIVE && firebaseConfig) {
      hideBoot(); showLoader(false);
      toast('Server se connect nahi ho saka. Internet check karke app dobara kholen.');
      return;
    }
    ctx.store = localStore();
    toast('Offline/Demo mode chal raha hai');
  }
  if (ctx.store.mode === 'demo') {
    const n = $('#modeNote');
    n.textContent = 'Demo mode: data isi device par save hoga. Live sync ke liye firebase-config.js check karein.';
    n.classList.remove('hidden');
  }
  ctx.store.onAuth(onUser); syncGoogleBtn();
  setTimeout(() => checkUpdate(false, () => render()), 2200);
  setInterval(() => { if (planExpiredNow()) { ctx.me.status = 'expired'; showGate('expired'); return; } webReminders(ctx.events, ctx.me, ctx.team); if (ctx.me && ctx.view === 'dash' && !sheetOpen()) render(); }, 30000);
  const App = Plug('App');
  if (App && App.addListener) {
    App.addListener('appStateChange', st => {
      if (st && !st.isActive) { beatActive(ctx.me); setAppActive(false); noteAppBackground(); return; }
      if (st && st.isActive) {
        setAppActive(true);
        checkMinBuildLock();
        if (shouldLockOnResume(ctx.me)) {
          sessionUnlockedFor = ''; clearBeat();
          showLockedAuth(ctx.me);
        }
        setTimeout(() => checkUpdate(false, () => render()), 1200);
      }
    });
    App.addListener('backButton', () => {
      if (isAppLocked()) { handleLockBack(); return; }
      const dl = $('#dlg');
      if (!dl.classList.contains('hidden')) { const c = dl.querySelector('[data-d="0"], [data-rn="0"]'); if (c) c.click(); return; }
      if (sheetOpen()) {
        if (document.querySelector('#sheetBody [data-act="setback"]')) return showSettings(ctx, '');
        if (document.querySelector('#sheetBody .setmenu')) ctx.retSet = false;
        if (sheetBack(ctx)) return;
        return closeSheet(ctx);
      }
      if (ctx.me && !$('#app').classList.contains('hidden') && ctx.view !== 'dash') return setView('dash');
      if (App.exitApp) App.exitApp();
    });
  }
})();
