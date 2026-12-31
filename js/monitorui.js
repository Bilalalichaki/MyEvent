/* Monitor (schedule-only) screens + role / assignment dialogs. No client, phone, payment or notes data here. */
import { $, esc, fmtDate, ic, mapUrl, t12, today } from './utils.js';
import { closeBtn, openSheet } from './sheets.js';
import { empty, sec } from './views.js';
import { cleanRole, roleInfo, roleName } from './roles.js';

const byTime = (a, b) => ((a.date || '9999') + (a.start || '')).localeCompare((b.date || '9999') + (b.start || ''));
const phaseChip = p => p === 'cancelled' ? '<span class="pchip warn">Cancel</span>' : p === 'hold' ? '<span class="pchip trial">Hold</span>' : '';

const kindChip = v => v.kind === 'received' ? '<span class="pchip">Crossing li</span>' : v.kind === 'given' ? '<span class="pchip">Crossing di</span>' : '';
const crossLine = v => v.kind === 'received' ? (v.studioName ? 'Kis se li: ' + v.studioName : '') : v.kind === 'given' ? (v.studioName ? 'Kis ko di: ' + v.studioName : '') : '';

function card(v) {
  const when = [v.date ? fmtDate(v.date) : '', v.start ? t12(v.start) + (v.end ? ' – ' + t12(v.end) : '') : ''].filter(Boolean).join(' · ');
  const who = [v.groom, v.bride].filter(Boolean).join(' & ') || v.client || '';
  const line = (x, i) => x ? `<div class="muted">${i ? ic(i, 's') + ' ' : ''}${esc(x)}</div>` : '';
  return `<button type="button" class="dcard mon-card" data-mon="${esc(v.id)}" style="width:100%;text-align:left">
    <div class="uhead"><div class="t">${esc(v.title || 'Event')}</div><span>${kindChip(v)}${phaseChip(v.phase)}</span></div>
    ${line(when)}${line(who)}${line(crossLine(v))}${line(v.venue, 'pin')}
  </button>`;
}

export function rMonitor(ctx) {
  const t = today(), all = (ctx.views || []).filter(v => v && v.id);
  const up = all.filter(v => !v.date || v.date >= t).sort(byTime);
  const past = all.filter(v => v.date && v.date < t).sort((a, b) => byTime(b, a)).slice(0, 10);
  return `<div class="mon-wrap">
    <p class="hint" style="margin:4px 2px 0">Saare events aur crossing yahan hain. Client ka phone aur paisa nahi dikhta.</p>
    ${sec('Aane wale events (' + up.length + ')')}
    ${up.length ? up.map(card).join('') : empty('calm', 'Abhi koi event nahi hai')}
    ${past.length ? sec('Guzre hue') + past.map(card).join('') : ''}
  </div>`;
}

export function showMonitorDetail(v) {
  const row = (l, x) => x ? `<div class="drow"><span>${l}</span><b>${x}</b></div>` : '';
  const pg = (v.programs || []).map(p => `<div class="drow"><span>${esc(p.name || '')}</span><b>${esc([p.time || p.start, p.end].filter(Boolean).map(t12).join(' – ') || '-')}</b></div>`).join('');
  openSheet(`<div class="sh-head">${closeBtn}<div class="sh-title">Event</div></div>
    <div class="sh-body">
      <div class="dcard"><div class="t">${esc(v.title || 'Event')}</div>
        ${row('Kism', v.kind === 'received' ? 'Crossing li' : v.kind === 'given' ? 'Crossing di' : 'Event')}
        ${row(v.kind === 'received' ? 'Kis se li' : 'Kis ko di', v.kind === 'personal' ? '' : esc(v.studioName || ''))}
        ${row('Client', esc(v.client || ''))}
        ${row('Groom', esc(v.groom || ''))}
        ${row('Bride', esc(v.bride || ''))}
        ${row('Side', esc([v.brideSide && 'Bride Side', v.groomSide && 'Groom Side'].filter(Boolean).join(' · ')))}
        ${row('Tareekh', v.date ? esc(fmtDate(v.date)) : '')}
        ${row('Waqt', v.start ? esc(t12(v.start) + (v.end ? ' – ' + t12(v.end) : '')) : '')}
        ${row('Jagah', esc(v.venue || ''))}
        ${row('Services', esc((v.svc || []).join(', ')))}
        ${row('Crew', esc((v.crew || []).join(', ')))}
        ${row('Event dala', esc(v.createdByName || v.ownerName || ''))}
        ${v.holdUntil ? row('Hold tak', esc(fmtDate(v.holdUntil))) : ''}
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
