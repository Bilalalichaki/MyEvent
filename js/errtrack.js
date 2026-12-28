import { $, NATIVE, Plug, esc, jget, lsGet, lsSet, toast } from './utils.js';
import { getLang } from './i18n.js';

/* ================= Auto Bug / Error Tracker -> Admin Log Queue ================= */
const Q_KEY = 'me_err_q';
const MAX_QUEUE = 25;
const MAX_SESSION = 15;
const DEDUP_MS = 10 * 60 * 1000;

let sessionSent = 0;
let flushing = false;
const recentMap = new Map();
let ctxGetter = () => ({});

const trimStr = (v, max) => String(v == null ? '' : v).replace(/\s+\n/g, '\n').trim().slice(0, max);

function loadQueue() {
  const list = jget(Q_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveQueue(list) {
  lsSet(Q_KEY, JSON.stringify((list || []).slice(-MAX_QUEUE)));
}

export function reportBug(source, err, ctxOverride = null, info = '') {
  try {
    const ctx = ctxOverride || ctxGetter() || {};
    const msg = trimStr(
      (err && (err.message || err.reason || err.error)) || (typeof err === 'string' ? err : JSON.stringify(err || 'Unknown error')),
      480
    );
    if (!msg || /^ResizeObserver loop/i.test(msg)) return;

    const src = trimStr(source || 'runtime', 80);
    const sig = src + '|' + msg.slice(0, 140);
    const now = Date.now();
    if (recentMap.has(sig) && now - recentMap.get(sig) < DEDUP_MS) return;
    recentMap.set(sig, now);

    const stack = trimStr(
      (info ? 'Info: ' + info + '\n' : '') + ((err && err.stack) || (err && err.code ? 'Code: ' + err.code : '')),
      1400
    );
    const me = ctx.me || {};
    const item = {
      id: 'e' + now.toString(36) + Math.random().toString(36).slice(2, 6),
      email: trimStr(me.email || '', 120),
      studio: trimStr(me.studio || '', 120),
      source: src,
      msg,
      stack,
      view: trimStr(ctx.view || '', 40),
      build: String(window.APP_BUILD || 0),
      platform: NATIVE ? 'android' : 'web',
      lang: trimStr(getLang() || 'ur', 10),
      ua: trimStr(navigator.userAgent || '', 180),
      ts: new Date(now).toISOString(),
      resolved: false
    };

    const q = loadQueue();
    q.push(item);
    saveQueue(q);
    flushErrorQueue(ctx.store, ctx);
  } catch { /* never throw inside error logger */ }
}

export async function flushErrorQueue(store, ctxOverride = null) {
  if (flushing || sessionSent >= MAX_SESSION) return;
  const ctx = ctxOverride || ctxGetter() || {};
  const st = store || ctx.store;
  const me = ctx.me;
  if (!st || !st.reportError || !me || !me.email) return;
  const queue = loadQueue();
  if (!queue.length) return;

  flushing = true;
  try {
    const remaining = [];
    for (const item of queue) {
      if (sessionSent >= MAX_SESSION) { remaining.push(item); continue; }
      const payload = {
        ...item,
        email: trimStr(me.email, 120),
        studio: item.studio || trimStr(me.studio || '', 120),
        resolved: false
      };
      try {
        await st.reportError(payload);
        sessionSent++;
      } catch (er) {
        if (er && /permission-denied|invalid-argument/i.test(String(er.code || er.message || ''))) {
          /* Drop malformed or disallowed item instead of retrying forever */
          continue;
        }
        remaining.push(item);
      }
    }
    saveQueue(remaining);
  } finally {
    flushing = false;
  }
}

export function initErrorTracker(getCtx) {
  ctxGetter = getCtx;
  window.addEventListener('error', ev => {
    const src = ev.filename ? `${ev.filename.split('/').pop()}:${ev.lineno || 0}:${ev.colno || 0}` : 'window.error';
    reportBug(src, ev.error || ev.message);
  });
  window.addEventListener('unhandledrejection', ev => {
    const r = ev.reason;
    const msg = String((r && (r.message || r)) || '');
    /* Skip harmless user-cancelled prompts/pickers */
    if (/cancel|abort|user closed|popup_closed/i.test(msg)) return;
    reportBug('unhandledrejection', r);
  });
}

export function pendingErrorCount() {
  return loadQueue().length;
}

export function buildBugLogText(errors, me) {
  const list = Array.isArray(errors) ? errors : [];
  const lines = [
    '====================================================',
    'MyEvent Studio Pro — Automatic Bug & Crash Log File',
    `Generated: ${new Date().toISOString()}`,
    `App Build: ${window.APP_BUILD || 0}`,
    `Admin: ${(me && me.email) || ''}`,
    `Total Entries: ${list.length}`,
    '====================================================',
    ''
  ];
  if (!list.length) {
    lines.push('No crash or error logs recorded.');
  } else {
    list.forEach((e, idx) => {
      lines.push(`--- #${idx + 1} [${e.ts || ''}] ---`);
      lines.push(`User: ${e.email || 'unknown'} | Studio: ${e.studio || '-'}`);
      lines.push(`Build: ${e.build || 0} | Platform: ${e.platform || '-'} | View: ${e.view || '-'} | Lang: ${e.lang || '-'}`);
      lines.push(`Source: ${e.source || '-'}`);
      lines.push(`Error: ${e.msg || '-'}`);
      if (e.stack) lines.push(`Stack:\n${e.stack}`);
      if (e.ua) lines.push(`Device: ${e.ua}`);
      lines.push('');
    });
  }
  return lines.join('\n');
}

export async function shareBugLogFile(errors, ctx) {
  const text = buildBugLogText(errors, ctx && ctx.me);
  const fname = `myevent-bug-logs-${new Date().toISOString().slice(0, 10)}.log`;
  if (NATIVE) {
    const AU = Plug('ApkUpdater');
    let savedPath = '';
    if (AU && typeof AU.saveDownload === 'function') {
      try {
        const res = await AU.saveDownload({ filename: fname, content: text, mime: 'text/plain' });
        if (res && res.saved) savedPath = res.path || ('Downloads/' + fname);
      } catch { /* ignore */ }
    }
    if (AU && typeof AU.shareBackup === 'function') {
      try {
        await AU.shareBackup({ filename: fname, content: text, mime: 'text/plain', title: 'Bug Log File Save ya Share Karein' });
        toast(savedPath ? `Downloads mein save ho gayi: ${fname}` : 'Share sheet khul gayi');
        return true;
      } catch { /* fallback below */ }
    }
    const FS = Plug('Filesystem'), Sh = Plug('Share');
    if (FS && Sh) {
      try {
        const res = await FS.writeFile({ path: fname, data: text, directory: 'CACHE', encoding: 'utf8' });
        await Sh.share({ title: fname, url: res.uri, dialogTitle: 'Share Bug Log File' });
        toast(savedPath ? `Downloads mein save ho gayi: ${fname}` : 'Share sheet khul gayi');
        return true;
      } catch { /* fallback below */ }
    }
    if (savedPath) {
      toast('Log file Downloads mein save ho gayi: ' + fname);
      return true;
    }
  }
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = fname;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Log file download ho gayi: ' + fname);
  return true;
}

export function renderErrorLogsHtml(errors, closeBtnHtml) {
  const list = Array.isArray(errors) ? errors : [];
  return `<div class="sh-head">${closeBtnHtml}<div class="sh-title">Bug Reports &amp; Logs (${list.length})</div></div>
    <div class="sh-body">
      <div class="dcard" style="margin-bottom:10px">
        <p class="hint" style="margin:0 0 8px">Kisi bhi user ke phone mein JS error ya sync masla aaye toh auto yahan save ho jata hai. Log file download karke share kar sakte hain.</p>
        <div class="acts">
          <button type="button" class="btn-s fill" data-act="errlogdl">${esc('Download / Share .log File')}</button>
          ${list.length ? `<button type="button" class="btn-s tonal bad" data-act="errlogclrall">Clear All</button>` : ''}
        </div>
      </div>
      ${list.length ? list.map(e => `<div class="dcard errcard">
        <div class="uhead">
          <div class="t" style="color:var(--bad);font-size:13px">${esc(e.source || 'error')}</div>
          <span class="chip">${esc(e.platform || 'app')} · b${esc(e.build || '0')}</span>
        </div>
        <div style="font-weight:700;font-size:13px;margin-top:4px;word-break:break-word">${esc(e.msg || '')}</div>
        <div class="muted" style="font-size:11.5px;margin-top:4px">${esc(e.email || 'user')}${e.studio ? ' · ' + esc(e.studio) : ''} · ${esc(e.view || '-')} · ${esc((e.ts || '').replace('T', ' ').slice(0, 19))}</div>
        ${e.stack ? `<details style="margin-top:6px"><summary style="font-size:11.5px;color:var(--primary);cursor:pointer">Stack Trace</summary><pre class="errstack">${esc(e.stack)}</pre></details>` : ''}
        <div class="acts" style="margin-top:8px">
          <button type="button" class="btn-s tonal bad" data-act="errlogdel" data-id="${esc(e.id)}">Resolved / Remove</button>
        </div>
      </div>`).join('') : `<div class="empty" style="padding:32px 16px"><div style="font-weight:700">Koi Bug / Error Log Nahi</div><div class="muted" style="margin-top:4px">Sab users ki app bilkul theek chal rahi hai.</div></div>`}
    </div>`;
}
