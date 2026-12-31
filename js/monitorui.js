/* Monitor (schedule-only) screens + role / assignment dialogs. No client, phone, payment or notes data here. */
import { $, esc, fmtDate, ic, mapUrl, t12, today } from './utils.js';
import { closeBtn, openSheet } from './sheets.js';
import { empty, sec } from './views.js';
import { cleanRole, roleInfo, roleName } from './roles.js';

const byTime = (a, b) => ((a.date || '9999') + (a.start || '')).localeCompare((b.date || '9999') + (b.start || ''));
const phaseChip = p => p === 'cancelled' ? '<span class="pchip warn">Cancel</span>' : p === 'hold' ? '<span class="pchip trial">Hold</span>' : '';

function card(v) {
  const when = [v.date ? fmtDate(v.date) : '', v.start ? t12(v.start) + (v.end ? ' – ' + t12(v.end) : '') : ''].filter(Boolean).join(' · ');
  return `<button type="button" class="dcard mon-card" data-mon="${esc(v.id)}" style="width:100%;text-align:left">
    <div class="uhead"><div class="t">${esc(v.title || 'Event')}</div>${phaseChip(v.phase)}</div>
    ${when ? `<div class="muted" style="font-size:13px;margin-top:4px">${esc(when)}</div>` : ''}
    ${v.venue ? `<div class="muted" style="font-size:13px;margin-top:2px">${ic('pin', 's')} ${esc(v.venue)}</div>` : ''}
  </button>`;
}

export function rMonitor(ctx) {
  const t = today(), all = (ctx.views || []).filter(v => v && v.id);
  const up = all.filter(v => !v.date || v.date >= t).sort(byTime);
  const past = all.filter(v => v.date && v.date < t).sort((a, b) => byTime(b, a)).slice(0, 10);
  return `<div class="mon-wrap">
    <p class="hint" style="margin:4px 2px 0">Aap ko sirf diye gaye events ka schedule nazar aata hai.</p>
    ${sec('Aane wale events (' + up.length + ')')}
    ${up.length ? up.map(card).join('') : empty('calm', 'Abhi koi event assign nahi hua')}
    ${past.length ? sec('Guzre hue') + past.map(card).join('') : ''}
  </div>`;
}

export function showMonitorDetail(v) {
  const row = (l, x) => x ? `<div class="drow"><span>${l}</span><b>${x}</b></div>` : '';
  const pg = (v.programs || []).map(p => `<div class="drow"><span>${esc(p.name || '')}</span><b>${esc([p.time || p.start, p.end].filter(Boolean).map(t12).join(' – ') || '-')}</b></div>`).join('');
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Schedule</div></div>
    <div class="sh-body">
      <div class="dcard"><div class="t">${esc(v.title || 'Event')}</div>
        ${row('Tareekh', v.date ? esc(fmtDate(v.date)) : '')}
        ${row('Waqt', v.start ? esc(t12(v.start) + (v.end ? ' – ' + t12(v.end) : '')) : '')}
        ${row('Jagah', esc(v.venue || ''))}
        ${v.phase === 'cancelled' ? row('Halat', 'Cancel') : v.phase === 'hold' ? row('Halat', 'Hold') : ''}
        ${pg}
      </div>
      ${(v.venue || v.venueMap) ? `<a class="btn" target="_blank" rel="noopener" style="margin-top:12px;display:block;text-align:center;text-decoration:none" href="${esc(mapUrl(v.venue, v.venueMap))}">Map kholein</a>` : ''}
    </div>`, 'tall');
}

export function showMonitorMenu(ctx) {
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">${esc(ctx.me.name || 'Monitor')}</div></div>
    <div class="sh-body">
      <div class="dcard"><div class="t">Monitor account</div><div class="muted" style="margin-top:6px">${esc(roleInfo('monitor'))}</div></div>
      <button class="btn-del" data-act="logout" style="margin-top:14px">Logout</button>
    </div>`, '');
}

/* ===== Owner dialogs ===== */
function dlg(html) {
  return new Promise(res => {
    const d = $('#dlg');
    d.innerHTML = `<div class="dlg pop">${html}</div>`;
    d.classList.remove('hidden');
    d.onclick = ev => {
      const b = ev.target.closest('[data-rd]'); if (!b) return;
      const checked = [...d.querySelectorAll('input[data-mv]:checked')].map(i => i.dataset.mv);
      d.classList.add('hidden'); d.onclick = null;
      res(b.dataset.rd === 'x' ? null : { pick: b.dataset.rd, checked });
    };
  });
}

/* returns 'admin' | 'monitor' | 'none' | null(cancel) */
export async function askRole(name, current) {
  const cur = cleanRole(current);
  const opt = (r, lbl) => `<button type="button" class="btn-s ${cur === r ? 'fill' : 'tonal'}" style="display:block;width:100%;text-align:left;margin-top:8px" data-rd="${r}"><b>${lbl}</b><br><small>${esc(roleInfo(r))}</small></button>`;
  const r = await dlg(`<p><b>${esc(name)} ka role</b><br><small>Abhi: ${esc(roleName(cur))}</small></p>
    ${opt('admin', 'Admin')}${opt('monitor', 'Monitor')}
    <div class="dlg-b" style="margin-top:12px"><button class="btn-text" data-rd="x">Nahi</button><button class="btn-text" data-rd="none">Role hatao</button></div>`);
  return r ? r.pick : null;
}

/* returns array of monitor emails chosen, or null(cancel) */
export async function askAssign(title, monitors, current) {
  if (!monitors.length) return null;
  const r = await dlg(`<p><b>Monitor chunein</b><br><small>${esc(title)}</small></p>
    <div style="margin-top:8px">${monitors.map(m => `<label class="row-sw" style="margin:6px 0"><div class="tx"><b>${esc(m.name)}</b></div><label class="sw"><input type="checkbox" data-mv="${esc(m.email)}" ${current.includes(m.email) ? 'checked' : ''}><i></i></label></label>`).join('')}</div>
    <div class="dlg-b" style="margin-top:12px"><button class="btn-text" data-rd="x">Nahi</button><button class="btn-text strong" data-rd="ok">Save</button></div>`);
  return r ? r.checked : null;
}
