import { Plug, lsDel, lsGet, lsSet, today, toast } from './utils.js';
import { norm } from './model.js';
import { pauseAutoLock } from './applock.js';
import { reportBug } from './errtrack.js';

export const isValidOAuthCid = s => /^\d+-[a-z0-9._-]+\.apps\.googleusercontent\.com$/i.test(String(s || '').trim());

export function getDriveClientId() {
  const v = lsGet('me_gdrive_cid', '').trim();
  if (v && !isValidOAuthCid(v)) {
    lsDel('me_gdrive_cid');
    return '';
  }
  return v;
}

export function setDriveClientId(cid) {
  const v = String(cid || '').trim();
  if (!v) { lsDel('me_gdrive_cid'); return true; }
  if (!isValidOAuthCid(v)) {
    toast('Sahi Google OAuth Client ID likhein (...apps.googleusercontent.com), email nahi');
    return false;
  }
  lsSet('me_gdrive_cid', v);
  return true;
}

export function getBackupId(me) {
  return (lsGet('me_backup_id', '') || (me && me.email) || '').trim().toLowerCase();
}

export function setBackupId(email) {
  const v = String(email || '').trim().toLowerCase();
  if (!v || !v.includes('@')) { toast('Sahi Backup Email ID likhein'); return false; }
  lsSet('me_backup_id', v);
  return true;
}

export const setAutoBackup = on => lsSet('me_auto_bk', on ? '1' : '0');

export function buildBackupPayload(ctx) {
  const backupId = getBackupId(ctx.me);
  const teamEmails = [...new Set([
    ctx.me ? ctx.me.email : '',
    ...(ctx.team || []).map(t => t.email)
  ])].filter(Boolean);
  return {
    app: 'MyEvent',
    version: '2.4',
    backupId,
    exportedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    studio: ctx.me ? (ctx.me.studio || '') : '',
    owner: ctx.me ? ctx.me.email : '',
    teamEmails,
    team: ctx.team || [],
    studios: ctx.studios || [],
    events: ctx.allEv || [],
    quotes: (() => { try { return JSON.parse(lsGet('me_quotes_' + (ctx.me ? ctx.me.email : 'local'), '[]')) || []; } catch { return []; } })()
  };
}

let bkTimer = 0, qBkTimer = 0;
export const isOwner = me => !me || me.role !== 'member';

export function queueAutoBackup(ctx) {
  if (!ctx || !ctx.me || !ctx.store || !isOwner(ctx.me) || (ctx.plan && ctx.plan.state === 'trial')) return;
  if (ctx.appConfig && ctx.appConfig.flags && ctx.appConfig.flags.drive === false) return;
  clearTimeout(bkTimer);
  bkTimer = setTimeout(() => { if (driveEmail(ctx.me)) driveSync(ctx, true); }, 800);
}

export function queueQuotesBackup(ctx) {
  if (!ctx || !ctx.me || !ctx.store || !isOwner(ctx.me)) return;
  if (ctx.appConfig && ctx.appConfig.flags && ctx.appConfig.flags.backup === false) return;
  clearTimeout(qBkTimer);
  qBkTimer = setTimeout(() => { runAutoBackup(ctx, true); }, 1200);
}

export async function runAutoBackup(ctx, quiet = false) {
  if (!ctx || !ctx.me || !ctx.store) return false;
  if (ctx.appConfig && ctx.appConfig.flags && ctx.appConfig.flags.backup === false) return false;
  const id = getBackupId(ctx.me);
  if (!id) return false;
  const payload = buildBackupPayload(ctx);
  let json = JSON.stringify(payload);
  if (json.length > 880000 && Array.isArray(payload.events)) {
    const trimmed = [...payload.events].sort((a, b) => (b.updatedAt || b.date || '') < (a.updatedAt || a.date || '') ? -1 : 1);
    while (trimmed.length > 50 && JSON.stringify({ ...payload, events: trimmed }).length > 880000) trimmed.pop();
    payload.events = trimmed;
    json = JSON.stringify(payload);
  }
  lsSet('me_auto_backup_cache', json);
  lsSet('me_last_backup', payload.updatedAt);
  try {
    if (ctx.store.saveBackup && (isOwner(ctx.me) || id !== ctx.me.email)) await ctx.store.saveBackup(id, payload);
    if (!quiet) toast(`Cloud Backup save ho gaya (${id})`);
    return true;
  } catch (er) {
    if (!quiet || !/permission-denied/i.test(String((er && er.code) || (er && er.message) || ''))) reportBug('backup.cloud', er, ctx);
    if (!quiet) toast('Cloud backup error: ' + ((er && er.message) || er));
    return false;
  }
}

export async function restoreQuotesFromCloud(ctx) {
  if (!ctx || !ctx.me || !ctx.store || !ctx.store.loadBackup) return false;
  const bkId = isOwner(ctx.me) ? getBackupId(ctx.me) : (((ctx.team && ctx.team[0] && ctx.team[0].email) || '') || getBackupId(ctx.me));
  if (!bkId) return false;
  try {
    const bk = await ctx.store.loadBackup(bkId);
    if (!bk || !Array.isArray(bk.quotes) || !bk.quotes.length) return false;
    const qk = 'me_quotes_' + ctx.me.email;
    const cur = JSON.parse(lsGet(qk, '[]')) || [];
    const qm = new Map(cur.map(q => [q.id, q]));
    const tsOf = q => Date.parse((q && (q.updatedAt || q.createdAt)) || '') || 0;
    let changed = false;
    for (const q of bk.quotes) {
      if (!q || !q.id) continue;
      const old = qm.get(q.id);
      if (!old || tsOf(q) > tsOf(old)) {
        qm.set(q.id, q);
        changed = true;
      }
    }
    if (changed) lsSet(qk, JSON.stringify([...qm.values()]));
    return changed;
  } catch { return false; }
}

export function importPayload(data, ctx, onlyNewer = true) {
  let count = 0;
  let added = 0;
  const evMap = new Map((ctx.allEv || []).map(x => [x.id, x]));
  const tsOf = o => Date.parse((o && (o.updatedAt || o.createdAt)) || '') || 0;
  for (const raw of (data.events || [])) {
    const ev = norm(raw);
    if (!ev.id) continue;
    if (ctx.me) {
      if (!ev.ownerEmail || (ev.ownerEmail !== ctx.me.email && !(ctx.team || []).some(t => t.email === ev.ownerEmail))) {
        ev.ownerEmail = ctx.me.email;
        ev.ownerName = ev.ownerName || ctx.me.name;
      }
      if (!(ev.members || []).includes(ctx.me.email)) ev.members = [...new Set([...(ev.members || []), ctx.me.email])];
      if (!(ev.teamEmails || []).includes(ctx.me.email)) ev.teamEmails = [...new Set([...(ev.teamEmails || []), ctx.me.email])];
    }
    count++;
    const cur = evMap.get(ev.id);
    if (onlyNewer && cur && tsOf(cur) >= tsOf(ev)) continue;
    evMap.set(ev.id, ev);
    ctx.store.save(ev).catch(() => {});
    added++;
  }
  ctx.allEv = [...evMap.values()];
  ctx.events = ctx.allEv.filter(e => !e.deletedAt);
  ctx.trash = ctx.allEv.filter(e => e.deletedAt);
  if (Array.isArray(data.studios)) {
    const stMap = new Map((ctx.studios || []).map(s => [s.id, s]));
    for (const rawS of data.studios) {
      if (rawS && rawS.id && rawS.name) {
        const curS = stMap.get(rawS.id);
        if (onlyNewer && curS) continue;
        const s = { ...rawS };
        if (ctx.me && (!s.owner || (s.owner !== ctx.me.email && !(ctx.team || []).some(t => t.email === s.owner)))) {
          s.owner = ctx.me.email;
        }
        if (ctx.me && !(s.teamEmails || []).includes(ctx.me.email)) {
          s.teamEmails = [...new Set([...(s.teamEmails || []), ctx.me.email])];
        }
        stMap.set(s.id, s);
        ctx.store.saveStudio(s).catch(() => {});
      }
    }
    ctx.studios = [...stMap.values()];
  }
  if (Array.isArray(data.quotes) && ctx.me) {
    try {
      const qk = 'me_quotes_' + ctx.me.email;
      const cur = JSON.parse(lsGet(qk, '[]')) || [];
      const qm = new Map(cur.map(q => [q.id, q]));
      data.quotes.forEach(q => {
        if (!q || !q.id) return;
        const old = qm.get(q.id);
        if (!old || (!onlyNewer) || tsOf(q) > tsOf(old)) qm.set(q.id, q);
      });
      lsSet(qk, JSON.stringify([...qm.values()]));
    } catch { /* ignore */ }
  }
  return { count, added, studio: String(data.studio || '').trim() };
}

export async function restoreFromBackupId(id, ctx) {
  const key = String(id || getBackupId(ctx.me)).trim().toLowerCase();
  if (!key || !ctx.store) return toast('Backup Email ID likhein');
  try {
    let data = ctx.store.loadBackup ? await ctx.store.loadBackup(key) : null;
    if (!data) {
      try {
        const c = JSON.parse(lsGet('me_auto_backup_cache', 'null'));
        if (c && c.backupId === key) data = c;
      } catch { /* ignore */ }
    }
    if (!data || !Array.isArray(data.events)) return toast('Is ID par koi backup nahi mila');
    const res = importPayload(data, ctx, true);
    toast(`${res.added || res.count} events (${key}) se restore ho gaye!`);
    return res;
  } catch (er) {
    toast((er && er.message) || 'Restore nahi ho saka');
  }
}

export async function shareBackupToDrive(ctx) {
  pauseAutoLock();
  const payload = buildBackupPayload(ctx);
  const json = JSON.stringify(payload, null, 2);
  const filename = `MyEvent-Backup-${today()}.json`;
  lsSet('me_last_backup', payload.updatedAt);

  const AU = Plug('ApkUpdater');
  if (AU && AU.shareBackup) {
    try {
      await AU.shareBackup({ filename, content: json });
      return;
    } catch { /* fallback below */ }
  }

  try {
    const file = new File([json], filename, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ title: 'MyEvent Backup', text: 'Google Drive mein save karein', files: [file] });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }

  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Backup file download ho gayi');
}

export async function driveUploadDirect(ctx) {
  pauseAutoLock();
  await runAutoBackup(ctx, true);
  const payload = buildBackupPayload(ctx);
  const json = JSON.stringify(payload, null, 2);
  const filename = `MyEvent-Backup-${today()}.json`;

  /* Android Native Storage / Google Drive Picker (works with ANY Google Drive account on phone) */
  const AU = Plug('ApkUpdater');
  if (AU && AU.saveBackupPicker) {
    try {
      const res = await AU.saveBackupPicker({ filename, content: json });
      if (res && res.saved) {
        lsSet('me_last_backup', new Date().toISOString());
        toast('Backup file Google Drive / Phone mein save ho gayi!');
        return;
      }
      if (res && res.cancelled) return;
    } catch {
      /* Fallback to Android native Share chooser (Save to Drive) */
      return shareBackupToDrive(ctx);
    }
  }

  /* Optional direct Web OAuth Drive API if valid Web Client ID is configured */
  const cid = getDriveClientId();
  if (cid) {
    try {
      const g = await loadGsi();
      const token = await new Promise((res, rej) => {
        const client = g.accounts.oauth2.initTokenClient({
          client_id: cid,
          scope: 'https://www.googleapis.com/auth/drive.file',
          prompt: 'select_account',
          callback: r => r && r.access_token ? res(r.access_token) : rej(new Error('Permission cancel hui'))
        });
        client.requestAccessToken();
      });
      const meta = { name: filename, mimeType: 'application/json' };
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
      form.append('file', new Blob([json], { type: 'application/json' }));
      const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: form
      });
      if (!r.ok) throw new Error('Drive upload fail hua');
      toast('Google Drive par backup save ho gaya!');
      return;
    } catch (er) {
      toast((er && er.message) || 'Share backup khul raha hai...');
    }
  }
  return shareBackupToDrive(ctx);
}

function loadGsi() {
  return new Promise((res, rej) => {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) return res(window.google);
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = () => window.google ? res(window.google) : rej(new Error('Google SDK load nahi hua'));
    s.onerror = () => rej(new Error('Internet check karein'));
    document.head.appendChild(s);
  });
}

export async function restoreFromFile(file, ctx) {
  if (!file) return;
  try {
    const txt = await file.text();
    const data = JSON.parse(txt);
    if (!data || !Array.isArray(data.events)) throw new Error('Backup file sahi nahi hai');
    const res = importPayload(data, ctx, false);
    toast(`${res.count} events backup se restore ho gaye!`);
  } catch (er) {
    toast((er && er.message) || 'Restore nahi ho saka');
  }
}

/* ================= Google Drive (apna account chunen, har event par auto backup) ================= */
const gk = (me, k) => `me_gd_${k}_${me ? me.email : ''}`;
export const driveEmail = me => lsGet(gk(me, 'email'), '');
export const driveNative = () => { const AU = Plug('ApkUpdater'); return !!(AU && AU.driveAuth); };

async function driveToken(me, interactive) {
  const AU = Plug('ApkUpdater');
  if (!AU || !AU.driveAuth) throw new Error('Ye sirf Android app mein chalta hai');
  if (interactive) pauseAutoLock();
  const cur = driveEmail(me);
  const r = await AU.driveAuth({ interactive, email: cur.includes('@') ? cur : '' });
  if (r && r.token) {
    let em = r.email || '';
    if (!em && !cur) {
      try {
        const a = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', { headers: { Authorization: 'Bearer ' + r.token } });
        if (a.ok) { const j = await a.json(); em = (j && j.user && j.user.emailAddress) || ''; }
      } catch { /* ignore */ }
    }
    if (em) lsSet(gk(me, 'email'), em);
    else if (!cur) lsSet(gk(me, 'email'), 'Google account');
    return r.token;
  }
  return '';
}

async function driveUpload(me, token, json) {
  const name = `MyEvent-Backup-${(me.email || '').split('@')[0]}.json`;
  let id = lsGet(gk(me, 'file'), '');
  const H = { Authorization: 'Bearer ' + token };
  if (id) {
    const r = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { ...H, 'content-type': 'application/json' }, body: json });
    if (r.ok) return;
    if (r.status === 401) throw new Error('Drive login dobara chahiye');
    lsDel(gk(me, 'file'));
  }
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify({ name, mimeType: 'application/json', parents: ['appDataFolder'] })], { type: 'application/json' }));
  form.append('file', new Blob([json], { type: 'application/json' }));
  const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: H, body: form });
  if (!r.ok) throw new Error(r.status === 403 ? 'Drive API band hai (Google Cloud mein enable karein)' : 'Drive upload nahi hua (' + r.status + ')');
  const j = await r.json();
  if (j && j.id) lsSet(gk(me, 'file'), j.id);
}

export async function driveSync(ctx, quiet = false) {
  const me = ctx && ctx.me; if (!me || !driveEmail(me)) return false;
  if (ctx.appConfig && ctx.appConfig.flags && ctx.appConfig.flags.drive === false) return false;
  try {
    const token = await driveToken(me, false);
    if (!token) { if (!quiet) toast('Drive dobara connect karein'); return false; }
    await driveUpload(me, token, JSON.stringify(buildBackupPayload(ctx), null, 2));
    lsSet(gk(me, 'last'), new Date().toISOString());
    if (!quiet) toast('Google Drive mein backup ho gaya (' + driveEmail(me) + ')');
    return true;
  } catch (er) {
    const msg = String((er && er.message) || er || '');
    lsSet(gk(me, 'err'), msg.slice(0, 120));
    const isTransientNet = /failed to fetch|network|err_|timeout|offline|abort/i.test(msg);
    if (!quiet || !isTransientNet) reportBug('backup.driveSync', er, ctx);
    if (!quiet) toast(msg || 'Drive backup nahi hua');
    return false;
  }
}

export async function driveConnect(ctx) {
  const me = ctx.me;
  if (!driveNative()) { toast('Drive connect sirf Android app mein hota hai'); return false; }
  try {
    lsDel(gk(me, 'email'));
    const token = await driveToken(me, true);
    if (!token) { toast('Account select nahi hua'); return false; }
    lsDel(gk(me, 'file')); lsDel(gk(me, 'err'));
    toast('Drive connect: ' + driveEmail(me));
    await driveSync(ctx, true);
    return true;
  } catch (er) {
    toast((er && er.message) || 'Drive connect nahi hua');
    return false;
  }
}

export function driveDisconnect(me) {
  ['email', 'file', 'last', 'err'].forEach(k => lsDel(gk(me, k)));
  toast('Google Drive disconnect ho gaya');
}

export function driveStatus(me) {
  return { email: driveEmail(me), last: lsGet(gk(me, 'last'), ''), err: lsGet(gk(me, 'err'), '') };
}

export async function driveFindBackup(ctx) {
  const token = await driveToken(ctx.me, !driveEmail(ctx.me));
  if (!token) return null;
  const q = encodeURIComponent("name contains 'MyEvent-Backup' and trashed=false");
  const r = await fetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&orderBy=modifiedTime%20desc&pageSize=5&fields=files(id,name,modifiedTime)`, { headers: { Authorization: 'Bearer ' + token } });
  if (!r.ok) throw new Error(r.status === 403 ? 'Drive API band hai' : 'Drive search nahi hua (' + r.status + ')');
  const f = ((await r.json()).files || [])[0];
  return f ? { ...f, token } : null;
}

export async function driveRestoreFile(ctx, f, onlyNewer = true) {
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`, { headers: { Authorization: 'Bearer ' + f.token } });
  if (!r.ok) throw new Error('Backup file download nahi hui (' + r.status + ')');
  const data = await r.json();
  if (!data || !Array.isArray(data.events)) throw new Error('Ye MyEvent ka backup nahi lagta');
  return importPayload(data, ctx, onlyNewer);
}

/* Reinstall ke baad: bina popup ke dekho ke is account ka Drive backup maujood hai ya nahi */
export async function driveProbe(ctx) {
  const me = ctx.me, AU = Plug('ApkUpdater');
  if (!me || !AU || !AU.driveAuth) return null;
  const hint = lsGet('me_gd_hint_' + me.email, '') || me.email;
  if (!hint || !hint.includes('@')) return null;
  const r = await AU.driveAuth({ interactive: false, email: hint });
  if (!r || !r.token) return null;
  const q = encodeURIComponent("name contains 'MyEvent-Backup' and trashed=false");
  const x = await fetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&orderBy=modifiedTime%20desc&pageSize=3&fields=files(id,name,modifiedTime)`, { headers: { Authorization: 'Bearer ' + r.token } });
  if (!x.ok) return null;
  const f = ((await x.json()).files || [])[0];
  return f ? { ...f, token: r.token, email: r.email || hint } : null;
}
/* Login par profile mein jo Drive account likha hai usay bina poochay dobara jorna (sync/upload nahi karta) */
export async function driveReconnect(ctx, email) {
  const me = ctx && ctx.me, AU = Plug('ApkUpdater');
  if (!me || !AU || !AU.driveAuth || !email) return false;
  for (const interactive of [false, true]) {
    try {
      const r = await AU.driveAuth({ interactive, email });
      if (r && r.token) { lsSet(gk(me, 'email'), r.email || email); lsDel(gk(me, 'err')); lsDel(gk(me, 'file')); return true; }
    } catch { /* agla tareeqa */ }
  }
  return false;
}
/* Naye phone par: user Google account chune, phir dekho us mein backup hai ya nahi (upload nahi karta) */
export async function driveInteractiveProbe(ctx) {
  const AU = Plug('ApkUpdater');
  if (!AU || !AU.driveAuth) return null;
  const r = await AU.driveAuth({ interactive: true, email: '' });
  if (!r || !r.token) return null;
  const q = encodeURIComponent("name contains 'MyEvent-Backup' and trashed=false");
  const x = await fetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&orderBy=modifiedTime%20desc&pageSize=3&fields=files(id,name,modifiedTime)`, { headers: { Authorization: 'Bearer ' + r.token } });
  if (!x.ok) throw new Error('Drive check nahi ho saka (' + x.status + ')');
  const f = ((await x.json()).files || [])[0] || null;
  return { token: r.token, email: r.email || '', file: f };
}
export const driveMarkConnected = (me, email) => lsSet(gk(me, 'email'), email || 'Google account');
