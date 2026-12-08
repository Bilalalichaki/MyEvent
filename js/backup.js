import { lsGet, lsSet, today, toast } from './utils.js';
import { norm } from './model.js';

export function buildBackupPayload(ctx) {
  return {
    app: 'MyEvent',
    version: '2.2',
    exportedAt: new Date().toISOString(),
    studio: ctx.me ? (ctx.me.studio || '') : '',
    owner: ctx.me ? ctx.me.email : '',
    team: ctx.team || [],
    studios: ctx.studios || [],
    events: ctx.allEv || []
  };
}

export async function shareBackupToDrive(ctx) {
  const payload = buildBackupPayload(ctx);
  const json = JSON.stringify(payload, null, 2);
  const fname = `MyEvent-Backup-${today()}.json`;
  lsSet('me_last_backup', new Date().toISOString());

  /* Try Web/Android Share Sheet with File ("Save to Drive" appears directly on Android!) */
  try {
    const file = new File([json], fname, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ title: 'MyEvent Backup', text: 'MyEvent Studio Backup (Google Drive par save karein)', files: [file] });
      toast('Backup share khul gaya — Google Drive chunein');
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }

  /* Fallback: Download JSON file directly */
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = fname;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Backup file download ho gayi — isay Google Drive mein upload karein');
}

/* Direct Google Drive API v3 upload via Google Identity Services (when OAuth Client ID is set) */
export function getDriveClientId() {
  return lsGet('me_gdrive_cid', '');
}

export function setDriveClientId(cid) {
  lsSet('me_gdrive_cid', String(cid || '').trim());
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

export async function driveUploadDirect(ctx) {
  const cid = getDriveClientId();
  if (!cid) return shareBackupToDrive(ctx);
  try {
    const g = await loadGsi();
    const token = await new Promise((res, rej) => {
      const client = g.accounts.oauth2.initTokenClient({
        client_id: cid,
        scope: 'https://www.googleapis.com/auth/drive.file',
        callback: r => r && r.access_token ? res(r.access_token) : rej(new Error('Google Drive permission cancel hui'))
      });
      client.requestAccessToken();
    });

    const payload = buildBackupPayload(ctx);
    const meta = { name: `MyEvent-Backup-${today()}.json`, mimeType: 'application/json' };
    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
    form.append('file', new Blob([JSON.stringify(payload)], { type: 'application/json' }));

    const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token },
      body: form
    });
    if (!res.ok) throw new Error('Drive upload failed');
    lsSet('me_last_backup', new Date().toISOString());
    lsSet('me_gdrive_ok', '1');
    toast('Google Drive par backup save ho gaya!');
  } catch (er) {
    toast((er && er.message) || 'Direct Drive connect nahi hua — Share Backup use karein');
  }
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
