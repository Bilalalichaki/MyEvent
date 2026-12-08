import { Plug, lsDel, lsGet, lsSet, today, toast } from './utils.js';
import { norm } from './model.js';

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

export const isAutoBackup = () => lsGet('me_auto_bk', '1') === '1';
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
    events: ctx.allEv || []
  };
}

let bkTimer = 0;
export function queueAutoBackup(ctx) {
  if (!ctx || !ctx.me || !ctx.store || !isAutoBackup()) return;
  clearTimeout(bkTimer);
  bkTimer = setTimeout(() => runAutoBackup(ctx, true), 800);
}

export async function runAutoBackup(ctx, quiet = false) {
  if (!ctx || !ctx.me || !ctx.store) return false;
  const id = getBackupId(ctx.me);
  if (!id) return false;
  const payload = buildBackupPayload(ctx);
  lsSet('me_auto_backup_cache', JSON.stringify(payload));
  lsSet('me_last_backup', payload.updatedAt);
  try {
    if (ctx.store.saveBackup) await ctx.store.saveBackup(id, payload);
    if (!quiet) toast(`Cloud Backup save ho gaya (${id})`);
    return true;
  } catch (er) {
    if (!quiet) toast('Cloud backup error: ' + ((er && er.message) || er));
    return false;
  }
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
    let count = 0;
    for (const raw of data.events) {
      const ev = norm(raw);
      if (!ev.id) continue;
      if (ctx.me && !(ev.members || []).includes(ctx.me.email)) ev.members = [...new Set([...(ev.members || []), ctx.me.email])];
      if (ctx.me && !(ev.teamEmails || []).includes(ctx.me.email)) ev.teamEmails = [...new Set([...(ev.teamEmails || []), ctx.me.email])];
      ctx.store.save(ev).catch(() => {});
      count++;
    }
    if (Array.isArray(data.studios)) {
      for (const s of data.studios) {
        if (s && s.id && s.name) ctx.store.saveStudio(s).catch(() => {});
      }
    }
    toast(`${count} events (${key}) se restore ho gaye!`);
  } catch (er) {
    toast((er && er.message) || 'Restore nahi ho saka');
  }
}

export async function shareBackupToDrive(ctx) {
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
    let count = 0;
    for (const raw of data.events) {
      const ev = norm(raw);
      if (!ev.id) continue;
      if (ctx.me && !(ev.members || []).includes(ctx.me.email)) {
        ev.members = [...new Set([...(ev.members || []), ctx.me.email])];
      }
      if (ctx.me && !(ev.teamEmails || []).includes(ctx.me.email)) {
        ev.teamEmails = [...new Set([...(ev.teamEmails || []), ctx.me.email])];
      }
      ctx.store.save(ev).catch(() => {});
      count++;
    }
    if (Array.isArray(data.studios)) {
      for (const s of data.studios) {
        if (s && s.id && s.name) ctx.store.saveStudio(s).catch(() => {});
      }
    }
    toast(`${count} events backup se restore ho gaye!`);
  } catch (er) {
    toast((er && er.message) || 'Restore nahi ho saka');
  }
}
