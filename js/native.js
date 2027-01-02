import { NATIVE, Plug, hash, ic, jget, lsGet, lsSet, t12, toast } from './utils.js';
import { getLang } from './i18n.js';
import { contactFor } from './msg.js';
import { attending, live, phaseOf, studioOf, titleOf, isStudioPartner } from './model.js';

export const REPO = 'Bilalalichaki/MyEvent';
export const APK_URL = `https://github.com/${REPO}/releases/latest/download/MyEvent.apk`;
export const PUSH_URL = 'https://myevent-push.bilalalichaki.workers.dev/';

export const TONES = [
  { id: 'chime', label: 'Studio Chime', sub: 'Crystal warm triad', ch: 'events_chime_v4', sound: 'myevent_chime.wav', seq: [[659.25, 0, .55], [880, .13, .6], [1174.66, .26, .75], [1318.51, .4, .85]] },
  { id: 'bell', label: 'Soft Bell', sub: 'Gentle double glass bell', ch: 'events_bell_v4', sound: 'myevent_bell.wav', seq: [[987.77, 0, .7], [1318.51, .22, .9]] },
  { id: 'marimba', label: 'Marimba Pluck', sub: 'Light rhythmic arpeggio', ch: 'events_marimba_v4', sound: 'myevent_marimba.wav', seq: [[523.25, 0, .25], [659.25, .10, .25], [783.99, .20, .28], [1046.50, .31, .55]] },
  { id: 'pulse', label: 'Executive Pulse', sub: 'Clean crisp studio ping', ch: 'events_pulse_v4', sound: 'myevent_pulse.wav', seq: [[880, 0, .32], [1396.91, .15, .55]] }
];
export const getToneId = () => {
  const v = lsGet('me_tone', 'chime');
  return TONES.some(t => t.id === v) ? v : 'chime';
};
export const setToneId = id => {
  const ok = TONES.find(t => t.id === id) ? id : 'chime';
  lsSet('me_tone', ok);
  schedSig = '';
  return ok;
};
const activeTone = () => TONES.find(t => t.id === getToneId()) || TONES[0];

let audioCtx = null, previewEl = null;
const wavCache = new Map();
function buildWavDataUri(tn) {
  if (wavCache.has(tn.id)) return wavCache.get(tn.id);
  const rate = 22050;
  const maxEnd = Math.max(...tn.seq.map(([, off, dur]) => off + dur)) + 0.05;
  const len = Math.ceil(rate * maxEnd);
  const mixBuf = new Float32Array(len);
  for (const [freq, off, dur] of tn.seq) {
    const start = Math.floor(off * rate), count = Math.floor(dur * rate);
    for (let i = 0; i < count && start + i < len; i++) {
      const t = i / rate;
      const env = Math.min(1, t / 0.006) * Math.exp(-t * (tn.id === 'marimba' ? 8.5 : 4.6));
      const wave = tn.id === 'marimba'
        ? (Math.sin(2 * Math.PI * freq * t) + 0.16 * Math.sin(4 * Math.PI * freq * t))
        : (Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(4 * Math.PI * freq * t) + 0.1 * Math.sin(6 * Math.PI * freq * t));
      mixBuf[start + i] += (wave / 1.4) * env * 0.5;
    }
  }
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(mixBuf[i]));
  peak = peak || 1;
  const bytes = new Uint8Array(44 + len * 2);
  const dv = new DataView(bytes.buffer);
  const wStr = (o, s) => { for (let i = 0; i < s.length; i++) bytes[o + i] = s.charCodeAt(i); };
  wStr(0, 'RIFF'); dv.setUint32(4, 36 + len * 2, true); wStr(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true);
  dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  wStr(36, 'data'); dv.setUint32(40, len * 2, true);
  for (let i = 0; i < len; i++) dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, (mixBuf[i] / peak) * 0.9)) * 32767, true);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const uri = 'data:audio/wav;base64,' + btoa(bin);
  wavCache.set(tn.id, uri);
  return uri;
}

export function previewTone(id = getToneId()) {
  const tn = TONES.find(t => t.id === id) || TONES[0];
  try {
    if (typeof Audio !== 'undefined') {
      if (previewEl) { try { previewEl.pause(); previewEl.currentTime = 0; } catch { /* ignore */ } }
      previewEl = new Audio(buildWavDataUri(tn));
      previewEl.volume = 1;
      const p = previewEl.play();
      if (p && p.catch) p.catch(() => {});
      return true;
    }
  } catch { /* fallback to WebAudio */ }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!audioCtx || audioCtx.state === 'closed') audioCtx = new AC();
    Promise.resolve(audioCtx.state === 'suspended' ? audioCtx.resume() : null).then(() => {
      const t0 = audioCtx.currentTime + 0.02;
      tn.seq.forEach(([freq, off, dur]) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = tn.id === 'marimba' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t0 + off);
        gain.gain.setValueAtTime(0.0001, t0 + off);
        gain.gain.exponentialRampToValueAtTime(0.24, t0 + off + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + off + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(t0 + off);
        osc.stop(t0 + off + dur + 0.02);
      });
    }).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export const remList = () => {
  try {
    const a = JSON.parse(lsGet('me_rem', ''));
    if (Array.isArray(a)) return [...new Set(a.map(Number).filter(n => n >= 0 && n <= 20160))].sort((x, y) => y - x).slice(0, 8);
  } catch { /* default */ }
  return [60, 0];
};

/* Roz ke din wale reminders: 2 din pehle (10 AM), event ke din 12 AM / 10 AM / 3 PM */
export const DAY_REM = [
  ['d2', '2 din pehle', '10:00 AM', 10, -2],
  ['m12', 'Event ke din, raat 12 baje', '12:00 AM', 0, 0],
  ['a10', 'Event ke din, subah', '10:00 AM', 10, 0],
  ['p3', 'Event ke din, dopehar', '3:00 PM', 15, 0]
];
export const dayRem = () => {
  try { const o = JSON.parse(lsGet('me_dayrem', '')); if (o && typeof o === 'object') return o; } catch { /* default */ }
  return {};
};
export const dayRemOn = k => dayRem()[k] !== false;
export const setDayRem = (k, on) => { const o = dayRem(); o[k] = !!on; lsSet('me_dayrem', JSON.stringify(o)); };

export const remLbl = m => m === 0 ? 'Event ke waqt'
  : m % 10080 === 0 ? `${m / 10080} hafta pehle`
  : m % 1440 === 0 ? `${m / 1440} din pehle`
  : m % 60 === 0 ? `${m / 60} ghanta pehle`
  : `${m} min pehle`;

const remBody = m => m === 0 ? 'Abhi shuru hai'
  : m === 1440 ? 'Kal ka event'
  : m > 1440 ? `${Math.round(m / 1440)} din baad event`
  : `Event ${m % 60 === 0 ? m / 60 + ' ghante' : m + ' minute'} mein`;

/* Fixed schedule: 3 din pehle (9am), 1 din pehle (12am), Event day (10am & 3pm), Event se 1 ghanta pehle
   Sabhi events par chalta hai: Apna Event, Crossing Mili, aur Crossing Di */
export function slots(e, me, team) {
  if (!e.date || e.remind === false) return [];
  const [y, m, d] = e.date.split('-').map(Number);
  const [sh, sm] = (e.start || '10:00').split(':').map(Number);
  const hold = phaseOf(e) === 'hold';
  const kindTag = e.kind === 'received' ? 'Crossing Mili: ' : e.kind === 'given' ? 'Crossing Di: ' : '';
  const when = e.start ? ` (${t12(e.start)})` : '', at = e.venue ? ` · ${e.venue}` : '';
  const name = `${hold ? 'HOLD · ' : ''}${kindTag}${titleOf(e)}`;

  const startAt = new Date(y, m - 1, d, sh, sm || 0, 0);
  const out = [];
  /* Din wale reminders (Settings mein on/off): event ka waqt guzar jaye to us din ke baad wale nahi lagte */
  DAY_REM.forEach(([key, , , hr, off], idx) => {
    if (!dayRemOn(key)) return;
    const at0 = new Date(y, m - 1, d + off, hr, 0, 0);
    if (e.start && off === 0 && at0 >= startAt) return;
    out.push({ k: 1 + idx, at: at0, title: name, body: off < 0 ? `${-off} din baad event${when}${at}` : `Aaj event hai${when}${at}` });
  });
  /* Event ke waqt ke hisab se (jo user ne chune): sirf tab jab waqt diya ho */
  if (e.start) {
    remList().forEach((min, idx) => out.push({
      k: 10 + idx,
      at: new Date(startAt.getTime() - min * 60000),
      title: name,
      body: `${remBody(min)}${when}${at}`
    }));
  }

  if (hold && e.holdUntil && isStudioPartner(e, me, team)) {
    const [hy, hm, hd] = e.holdUntil.split('-').map(Number);
    out.push({
      k: 9,
      at: new Date(hy, hm - 1, hd, 9, 0),
      title: `Hold ki muddat: ${titleOf(e)}`,
      body: 'Aaj hold ki aakhri tareekh hai. Done ya Reject karein.'
    });
  }
  return out;
}

const nid = (id, k) => (hash(id) % 90000000) * 20 + k;

let schedSig = '', syncT = 0, chanReady = false;
export function resetSchedSig() { schedSig = ''; }

async function ensureChannel() {
  const LN = Plug('LocalNotifications');
  if (!LN) return null;
  if (!chanReady) {
    try {
      await LN.createChannel({
        id: 'events',
        name: 'Event & Partner Alerts',
        description: 'Event reminders, partner updates aur crossing alerts',
        importance: 5,
        visibility: 1,
        vibration: true
      });
      for (const tn of TONES) {
        await LN.createChannel({
          id: tn.ch,
          name: `MyEvent · ${tn.label}`,
          description: `Event reminders (${tn.label})`,
          importance: 5,
          visibility: 1,
          sound: tn.sound,
          vibration: true
        });
      }
      const p = await LN.checkPermissions();
      if (p.display !== 'granted') await LN.requestPermissions();
      chanReady = true;
    } catch { /* ignore */ }
  }
  return LN;
}

export function queueSync(getCtx) {
  clearTimeout(syncT);
  syncT = setTimeout(() => syncNotifications(getCtx()), 500);
}

export async function syncNotifications({ events, me, team }) {
  const LN = await ensureChannel();
  if (!LN || !me) return;
  const from = Date.now() + 5000, items = [], chId = activeTone().ch;
  events.filter(e => (attending(e, me, team) || isStudioPartner(e, me, team)) && live(e)).forEach(e => {
    slots(e, me, team).forEach(s => {
      if (s.at.getTime() > from) {
        items.push({
          id: nid(e.id, s.k),
          title: s.title,
          body: s.body,
          schedule: { at: s.at, allowWhileIdle: true },
          channelId: chId,
          ...(contactFor(e).num && e.kind !== 'block' ? { actionTypeId: 'REM' } : {}),
          extra: { id: e.id }
        });
      }
    });
  });
  items.sort((a, b) => a.schedule.at - b.schedule.at);
  const lst = items.slice(0, 120);
  const sig = JSON.stringify([chId, ...lst.map(i => [i.id, +i.schedule.at, i.title, i.body, i.actionTypeId || ''])]);
  if (sig === schedSig) return;
  try {
    const p = await LN.getPending();
    const old = ((p && p.notifications) || []).filter(n => !(n.schedule && n.schedule.at) || new Date(n.schedule.at).getTime() > Date.now() + 30000);
    if (old.length) await LN.cancel({ notifications: old.map(n => ({ id: n.id })) });
    if (lst.length) await LN.schedule({ notifications: lst });
    schedSig = sig;
  } catch { /* ignore */ }
}

export async function pushLocal(title, body, id, eventId) {
  const LN = await ensureChannel();
  if (LN) {
    const nidVal = (hash(id) % 1800000000) + 1000;
    const baseNotif = {
      id: nidVal,
      title,
      body,
      channelId: activeTone().ch,
      ...(eventId ? { actionTypeId: 'INVITE', extra: { eventId } } : {})
    };
    try {
      /* Immediate notification without exact-alarm dependency */
      await LN.schedule({ notifications: [baseNotif] });
    } catch {
      try {
        await LN.schedule({ notifications: [{ ...baseNotif, schedule: { at: new Date(Date.now() + 300) } }] });
      } catch {
        toast(body);
      }
    }
  } else {
    toast(body);
    if ('Notification' in window && Notification.permission === 'granted') {
      try { new Notification(title, { body }); } catch { /* ignore */ }
    }
  }
}

export async function pushPing(store, ids) {
  if (!PUSH_URL || !store || !store.idToken || !ids.length) return;
  try {
    const t = await store.idToken();
    if (!t) { lsSet('me_last_push', 'No auth token'); return; }
    const resList = await Promise.all(ids.map(async notifId => {
      try {
        const r = await fetch(PUSH_URL, {
          method: 'POST',
          headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' },
          body: JSON.stringify({ notifId }),
          keepalive: true
        });
        return r.status;
      } catch { return 'net_err'; }
    }));
    lsSet('me_last_push', `HTTP ${resList.join(',')}`);
  } catch { lsSet('me_last_push', 'err'); }
}

const tokKey = t => 'k' + hash(t).toString(36);
export async function saveToken(store, me, on = true) {
  const t = lsGet('me_fcm'); if (!t || !me || !store || !store.setToken) return;
  try { await store.setToken(me.email, tokKey(t), on ? t : null); lsSet('me_fcm_saved', me.email); } catch { /* later */ }
}

let pushRegBound = false;
export async function pushSetup(store, getMe, onOpenNotifs) {
  const PN = Plug('PushNotifications'); if (!PN) return;
  const meObj = typeof getMe === 'function' ? getMe() : getMe;
  if (!meObj) return;
  try {
    if (!pushRegBound) {
      pushRegBound = true;
      await PN.addListener('registration', t => {
        lsSet('me_fcm', t.value); lsSet('me_push_ok', '1');
        const curMe = typeof getMe === 'function' ? getMe() : getMe;
        if (curMe) saveToken(store, curMe, true);
      });
      await PN.addListener('registrationError', e => {
        lsSet('me_push_ok', '0');
        lsSet('me_push_err', String((e && e.error) || 'reg_err').slice(0, 60));
      });
      await PN.addListener('pushNotificationReceived', n => {
        const title = (n && n.title) || 'MyEvent';
        const body = (n && n.body) || 'Partner ne naya update dala';
        pushLocal(title, body, 'fcm' + Date.now());
      });
      await PN.addListener('pushNotificationActionPerformed', () => { if (onOpenNotifs) onOpenNotifs(); });
    }
    const p = await PN.checkPermissions(); if (p.receive !== 'granted') await PN.requestPermissions();
    await PN.register();
    if (lsGet('me_fcm')) await saveToken(store, meObj, true);
  } catch { lsSet('me_push_ok', '0'); }
}

export async function initNative(store, getMe, { onInviteAction, onOpenNotifs, getEvents, onRemAction }) {
  const LN = await ensureChannel();
  if (LN) {
    try {
      await LN.registerActionTypes({ types: [{ id: 'INVITE', actions: [{ id: 'accept', title: 'Qubool' }, { id: 'decline', title: 'Radd' }] }, { id: 'REM', actions: [{ id: 'call', title: 'Call' }, { id: 'msg', title: 'Message' }] }] });
      LN.addListener('localNotificationActionPerformed', async ev => {
        const ex = (ev && ev.notification && ev.notification.extra) || {};
        if (ex.id && (ev.actionId === 'call' || ev.actionId === 'msg')) {
          for (let i = 0; i < 30 && !getEvents().some(x => x.id === ex.id); i++) await new Promise(r => setTimeout(r, 500));
          if (onRemAction) onRemAction(ex.id, ev.actionId);
          return;
        }
        const id = ex.eventId;
        if (!id || (ev.actionId !== 'accept' && ev.actionId !== 'decline')) return;
        for (let i = 0; i < 30 && !getEvents().some(x => x.id === id); i++) await new Promise(r => setTimeout(r, 500));
        await onInviteAction(id, ev.actionId === 'accept' ? 'accepted' : 'declined');
        try { await LN.cancel({ notifications: [{ id: ev.notification.id }] }); } catch { /* ignore */ }
      });
    } catch { /* ignore */ }
  }
  await pushSetup(store, getMe, onOpenNotifs);
  setTimeout(() => batteryAsk(false), 6000);
}

export async function batteryAsk(force) {
  const AU = Plug('ApkUpdater'); if (!AU || !AU.isIgnoringBattery) return;
  try {
    const r = await AU.isIgnoringBattery();
    if (r && r.ignoring) { if (force) toast('Battery pehle se Unrestricted hai'); return; }
    if (!force && lsGet('me_batt_asked')) return;
    lsSet('me_batt_asked', '1');
    const { ask } = await import('./utils.js');
    if (await ask('Reminder aur partner notifications waqt par aane ke liye battery "Unrestricted" karna zaroori hai. Abhi allow karein?', 'Haan, allow karo', 'Baad mein')) {
      await AU.requestIgnoreBattery();
    }
  } catch { /* ignore */ }
}

let calBusy = false, calT = 0, calSkip = false;
export function queueCal(getCtx) {
  clearTimeout(calT);
  calT = setTimeout(() => syncDeviceCalendar(getCtx()), 2500);
}

const calSig = e => ['v4', e.date, e.start, e.end, e.title, e.venue, studioOf(e), phaseOf(e)].join('|');

/* Konsa calendar (Google account) mein save karna hai: list se chunein */
function calPickDlg(list, curId) {
  return new Promise(res => {
    const d = document.getElementById('dlg'); if (!d) return res(null);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    d.innerHTML = `<div class="dlg pop"><p><b>Events kis calendar mein save hon?</b></p><div class="calpick">${list.map(c => `<button type="button" class="calrow${String(c.id) === String(curId) ? ' on' : ''}" data-cid="${esc(c.id)}"><i style="background:${esc(c.color || '#0f766e')}"></i><span><b>${esc(c.title || c.name || 'Calendar')}</b><small>${esc(c.account || c.accountName || c.owner || '')}</small></span></button>`).join('')}</div><div class="dlg-b" style="margin-top:10px"><button class="btn-text" data-cid="">Abhi nahi</button></div></div>`;
    d.classList.remove('hidden');
    d.onclick = ev => {
      const b = ev.target.closest('[data-cid]'); if (!b) return;
      d.classList.add('hidden'); d.onclick = null; res(b.dataset.cid || null);
    };
  });
}

export async function calPick(force) {
  const CAL = Plug('CapacitorCalendar'); if (!CAL) return null;
  try {
    const r = await CAL.listCalendars();
    let list = (r && (r.result || r.calendars)) || [];
    list = list.filter(c => c && c.id != null && c.allowsModifications !== false && c.isWritable !== false);
    if (!list.length) { toast('Is phone mein koi calendar nahi mila'); return null; }
    const cur = lsGet('me_cal_id', '');
    const id = await calPickDlg(list, cur);
    if (!id) return null;
    if (cur && String(cur) !== String(id)) {
      const map = jget('me_calmap', {});
      for (const k of Object.keys(map)) { try { await CAL.deleteEventsById({ ids: [map[k].id] }); } catch { /* ignore */ } }
      lsSet('me_calmap', '{}');
    }
    lsSet('me_cal_id', String(id));
    return String(id);
  } catch (er) {
    toast('Calendar list nahi mili');
    return null;
  }
}

export async function calEnable(ask1) {
  const CAL = Plug('CapacitorCalendar'); if (!CAL) return false;
  if (lsGet('me_cal_ok') === '1') return true;
  if (ask1 && lsGet('me_cal_ask')) return false;
  if (ask1) {
    lsSet('me_cal_ask', '1');
    const { ask } = await import('./utils.js');
    if (!(await ask('Events ko phone ke Google Calendar mein bhi auto-save kar dun?', 'Haan, save karo', 'Nahi'))) {
      lsSet('me_cal', '0');
      try { window.dispatchEvent(new Event('me-settings-dirty')); } catch { /* ignore */ }
      return false;
    }
  }
  try {
    await CAL.requestFullCalendarAccess();
    lsSet('me_cal_ok', '1'); lsSet('me_cal', '1');
    if (!lsGet('me_cal_id', '')) await calPick();
    return true;
  } catch {
    lsSet('me_cal_ok', '0'); toast('Calendar ki ijazat nahi mili');
    return false;
  }
}

export async function syncDeviceCalendar({ events, me, team }) {
  const CAL = Plug('CapacitorCalendar');
  if (!NATIVE || !CAL || !me || calBusy || lsGet('me_cal', '1') !== '1') return;
  const want = events.filter(e => e.date && phaseOf(e) !== 'cancelled');
  const map = jget('me_calmap', {});
  if (!want.length && !Object.keys(map).length) return;
  if (lsGet('me_cal_ok') !== '1' && !(await calEnable(true))) return;
  if (!lsGet('me_cal_id', '')) {
    if (calSkip) return;
    calSkip = true;
    if (!(await calPick())) return;
  }
  calBusy = true;
  try {
    const calId = lsGet('me_cal_id', '') || undefined;
    const MK = 'MyEvent#';
    const wantMap = new Map();
    want.forEach(e => {
      const d0 = new Date(e.date + 'T' + (e.start || '00:00'));
      const d1 = e.start ? new Date(e.date + 'T' + (e.end || e.start)) : new Date(d0.getTime() + 12 * 3600e3);
      if (e.start && d1 <= d0) d1.setTime(d0.getTime() + 2 * 3600e3);
      wantMap.set(e.id, {
        e,
        data: {
          title: (phaseOf(e) === 'hold' ? 'HOLD: ' : '') + (studioOf(e) ? studioOf(e) + ' - ' : '') + titleOf(e),
          location: e.venue || '',
          description: `${MK}${e.id}\nMyEvent${isStudioPartner(e, me, team) ? '' : ' · ' + (e.ownerName || '')}${e.client ? '\nClient: ' + e.client + (e.clientPhone ? ' ' + e.clientPhone : '') : ''}${e.notes ? '\n' + e.notes : ''}`,
          startDate: d0.getTime(),
          endDate: d1.getTime(),
          isAllDay: !e.start,
          calendarId: calId
        }
      });
    });
    /* Calendar mein jo MyEvent ki entries hain unhein padho (reinstall ke baad bhi pehchaan rehti hai) */
    const ds = want.map(e => e.date).sort();
    const now = Date.now();
    const from = Math.min(now - 400 * 864e5, ds.length ? new Date(ds[0] + 'T00:00').getTime() - 864e5 : now);
    const to = Math.max(now + 800 * 864e5, ds.length ? new Date(ds[ds.length - 1] + 'T23:59').getTime() + 864e5 : now);
    const r = await CAL.listEventsInRange({ from, to });
    const all = ((r && (r.result || r.events)) || []).filter(x => x && x.id != null && (!calId || String(x.calendarId) === String(calId)) && /^MyEvent/.test(String(x.description || '')));
    const found = new Map(), del = [];
    all.forEach(x => {
      const m = /^MyEvent#(\S+)/.exec(String(x.description || ''));
      if (!m) { del.push(String(x.id)); return; }          // purani bina-nishan wali copy
      const id = m[1];
      if (!wantMap.has(id)) { del.push(String(x.id)); return; }   // event delete / cancel ho gaya
      if (found.has(id)) { del.push(String(x.id)); return; }      // faltu duplicate
      found.set(id, x);
    });
    const map = jget('me_calmap', {});
    Object.keys(map).forEach(k => { if (!wantMap.has(k) && map[k] && map[k].id != null) del.push(String(map[k].id)); });
    const dd = [...new Set(del)];
    if (dd.length) { try { await CAL.deleteEventsById({ ids: dd }); } catch { /* ignore */ } }
    const nmap = {};
    for (const [id, w] of wantMap) {
      const x = found.get(id), sig = calSig(w.e);
      if (x) {
        const same = map[id] && String(map[id].id) === String(x.id) && map[id].sig === sig;
        const diff = !same && (x.title !== w.data.title || (x.location || '') !== w.data.location || !!x.isAllDay !== w.data.isAllDay || (!w.data.isAllDay && Math.abs(Number(x.startDate) - w.data.startDate) > 60000) || (!w.data.isAllDay && Math.abs(Number(x.endDate) - w.data.endDate) > 60000));
        if (diff || (map[id] && map[id].sig !== sig)) { try { await CAL.modifyEvent({ id: String(x.id), ...w.data }); } catch { /* ignore */ } }
        nmap[id] = { id: String(x.id), sig };
      } else {
        const c = await CAL.createEvent(w.data);
        if (c && c.id) nmap[id] = { id: String(c.id), sig };
      }
    }
    lsSet('me_calmap', JSON.stringify(nmap));
  } catch (er) {
    if (/permission|denied/i.test(String((er && er.message) || er))) lsSet('me_cal_ok', '0');
  }
  calBusy = false;
}

export function webReminders(events, me, team) {
  if (NATIVE || !me) return;
  const done = jget('me_notified', {}), now = Date.now();
  events.filter(e => (attending(e, me, team) || isStudioPartner(e, me, team)) && live(e)).forEach(e => slots(e, me, team).forEach(s => {
    const k = `${e.id}:${s.k}:${e.date}`, diff = now - s.at.getTime();
    if (diff >= 0 && diff < 180000 && !done[k]) {
      done[k] = 1; lsSet('me_notified', JSON.stringify(done));
      toast(`${s.title}: ${s.body}`);
      if ('Notification' in window && Notification.permission === 'granted') new Notification(s.title, { body: s.body });
    }
  }));
}

export async function testNote(store, me, callbacks) {
  previewTone();
  const LN = await ensureChannel();
  if (LN) {
    try {
      await initNative(store, me, callbacks);
      const tn = activeTone();
      await LN.schedule({ notifications: [{ id: 7, title: 'MyEvent', body: `Alert (${tn.label}) bilkul theek chal raha hai`, channelId: tn.ch }] });
      toast(`Test alert (${tn.label}) bhej diya`);
    } catch (er) { toast('Notification ki ijazat dein: ' + (er.message || er)); }
  } else if ('Notification' in window) {
    const p = await Notification.requestPermission();
    if (p === 'granted') { new Notification('MyEvent', { body: 'Reminder theek chal raha hai' }); toast('Notification bhej di'); }
    else toast('Browser ne notification ki ijazat nahi di');
  } else toast('Is device par notification nahi chalti');
}

/* ================= In-App Update (GitHub Releases + ApkUpdaterPlugin) ================= */
let updShown = false, updLast = 0, updSkip = false;
export let latestUpdate = null;

export async function checkUpdate(manual, onAvailable) {
  if (!NATIVE && !manual) return;
  if (updShown) return;
  if (!manual && (updSkip || Date.now() - updLast < 90e3)) return;
  updLast = Date.now();
  const cur = Number(window.APP_BUILD || 0);
  try {
    const beta = (() => { try { return localStorage.getItem('me_beta') === '1'; } catch { return false; } })();
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases${beta ? '?per_page=15' : '/latest'}${beta ? '&' : '?'}t=${Date.now()}`, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store'
    });
    if (!r.ok) { const e = new Error('fetch'); e.status = r.status; throw e; }
    let j = await r.json();
    if (beta) {
      const bn = x => parseInt(String(x.tag_name || '').replace(/\D/g, ''), 10) || 0;
      j = (Array.isArray(j) ? j : []).filter(x => !x.draft).sort((a, b) => bn(b) - bn(a))[0] || {};
    }
    const n = parseInt(String(j.tag_name || '').replace(/\D/g, ''), 10) || 0;
    const apkAsset = (j.assets || []).find(a => /\.apk$/i.test(a.name || '')) || {};
    const dlUrl = apkAsset.browser_download_url || APK_URL;
    if (n > cur) {
      latestUpdate = { cur, n, body: String(j.body || ''), url: dlUrl };
      if (onAvailable) onAvailable(latestUpdate);
      let seen = 0; try { seen = Number(localStorage.getItem('me_upd_n') || 0); } catch { /* ignore */ }
      if (!manual && seen !== n) {
        try { localStorage.setItem('me_upd_n', String(n)); } catch { /* ignore */ }
        pushLocal('MyEvent ka naya update aa gaya', `Build ${n} tayar hai — download aur install karne ke liye tap karein`, 'upd' + n);
      }
      showUpdate(cur, n, String(j.body || ''), dlUrl);
    } else if (manual) {
      toast('Aap ke paas sab se naya version hai (Build ' + cur + ')');
    }
  } catch (er) {
    if (manual) toast(er && (er.status === 403 || er.status === 429) ? 'Update server thori der ke liye busy hai. 15 minute baad ya dusre internet se try karein' : 'Update check nahi ho saka. Internet check karein');
  }
}

export function showUpdate(cur, n, body = '', dlUrl = APK_URL) {
  if (updShown) return;
  updShown = true;
  const mb = x => (x / 1048576).toFixed(1);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const parts = String(body).split(/^\s*---+\s*$/m);
  const pick = (parts.length > 1 ? (getLang() === 'en' ? parts[1] : parts[0]) : body);
  const items = pick.split(/\r?\n/).map(x => x.replace(/^\s*(?:[-*#]|\d+[.)])\s+/, '').trim()).filter(x => x && !/^(update|billi|myevent)/i.test(x)).slice(0, 10);
  const o = document.createElement('div');
  o.className = 'upd-scrim'; o.id = 'upd';
  o.innerHTML = `<div class="upd pop" role="dialog" aria-live="polite">
    <div class="upd-ic">${ic('rocket')}</div>
    <div class="upd-st" id="updSt">UPDATE TAYAR HAI</div>
    <h2 class="upd-ti" id="updTi">Naya update tayar hai</h2>
    <p class="upd-su" id="updSu">Behtari aur naye features ke liye update karein.</p>
    <div class="upd-pill">Build ${cur} <span>&rarr;</span> <b>Build ${n}</b></div>
    ${items.length ? `<ol class="upd-n" id="updN">${items.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
    <div id="updP" class="upd-p hidden">
      <div class="upd-l"><span id="updPt">Download ho raha hai</span><b id="updPc">0%</b></div>
      <div class="upd-track"><div class="upd-fill" id="updBar"><i></i></div></div>
      <div class="upd-mb" id="updMb"></div>
    </div>
    <div class="upd-f"><button class="btn-tonal" id="updLater">Baad mein</button><button class="btn" id="updGo">Download &amp; Install</button></div>
  </div>`;
  document.body.appendChild(o);
  const q = id => o.querySelector(id);
  const close = () => { o.remove(); updShown = false; };
  q('#updLater').onclick = () => { updSkip = true; close(); };
  const AU = Plug('ApkUpdater'); let busy = false;
  const head = (st, ti, su) => { q('#updSt').textContent = st; q('#updTi').textContent = ti; q('#updSu').textContent = su; };
  q('#updGo').onclick = async () => {
    if (!AU) { toast('Update sirf Android app mein install hota hai'); return; }
    if (busy) return;
    const go = q('#updGo');
    const set = (t, p, mbt) => { q('#updPt').textContent = t; q('#updPc').textContent = p; q('#updMb').textContent = mbt || ''; };
    try {
      if (go.dataset.ready) {
        const r = await AU.install();
        if (r && r.needsPermission) toast('"Allow from this source" on karke wapas aayen, phir "Install karo" dabayen');
        return;
      }
      busy = true; go.disabled = true; go.textContent = 'Download ho raha hai...';
      head('DOWNLOADING', 'Naya version download ho raha hai', 'Download poora hone tak app khula rakhein.');
      const nn = q('#updN'); if (nn) nn.classList.add('hidden');
      q('#updP').classList.remove('hidden');
      q('#updLater').classList.add('hidden');
      const h = await AU.addListener('progress', e => {
        const pc = e.total > 0 ? Math.min(100, Math.round(e.done * 100 / e.total)) : 0;
        q('#updBar').style.width = pc + '%';
        set('Download ho raha hai', e.total > 0 ? pc + '%' : '', e.total > 0 ? `${mb(e.done)} MB / ${mb(e.total)} MB` : `${mb(e.done)} MB`);
      });
      await AU.download({ url: dlUrl });
      try { h && h.remove && h.remove(); } catch { /* ignore */ }
      q('#updBar').style.width = '100%';
      head('READY', 'Download mukammal', 'Ab install shuru ho raha hai.');
      set('Download mukammal', '100%', '');
      go.disabled = false; go.dataset.ready = '1'; go.textContent = 'Install karo'; busy = false;
      const r = await AU.install();
      if (r && r.needsPermission) toast('"Allow from this source" on karke wapas aayen, phir "Install karo" dabayen');
    } catch (er) {
      busy = false; go.disabled = false; go.textContent = 'Dobara koshish karo';
      head('FAILED', 'Update download nahi hua', 'Internet check karke dobara koshish karein.');
      q('#updLater').classList.remove('hidden');
      toast('Update download nahi ho saka');
    }
  };
}
