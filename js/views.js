import { DAYS, MONTHS, MS, esc, fmtDate, fmtStamp, ic, rs, shortDate, t12, telNum, intl, today, ymd } from './utils.js';
import {
  VERB, attending, canPhase, countdown, crewOf, crossOutDue, crossOutTotal, due,
  hay, hireDue, hiresOf, incomeDue, incomeTotal, isIn, isMine, isOut, isPaid,
  isPersonal, isStudioPartner, isTeam, isUp, live, nameOf, pendingIn, phaseOf,
  sortDesc, sortUp, split, studioOf, svcOf, titleOf
} from './model.js';
import { ACCP, KTAB, acct, khCat, khataData, sixMonthSeries, ymOf } from './ledger.js';

export const sec = (t, r = '') => `<div class="sec"><span>${t}</span>${r}</div>`;
export const empty = (icon, text) => `<div class="empty">${ic(icon, 'big')}<div>${text}</div></div>`;
export const searchBar = (v, ph = 'Naam, jagah, studio ya client dhoondein') =>
  `<div class="search">${ic('search')}<input id="qIn" type="search" placeholder="${ph}" value="${esc(v)}"></div>`;

const avatarOf = (n, cls = 'sm') => `<span class="avatar ${cls}">${esc(String(n || '?').trim().charAt(0).toUpperCase())}</span>`;

export function teamStrip(me, team) {
  const names = [{ name: me.name }, ...team];
  return `<div class="team" data-act="team">
    <div class="avs">${names.slice(0, 4).map(t => avatarOf(t.name)).join('')}${names.length > 4 ? `<span class="avatar sm">+${names.length - 4}</span>` : ''}</div>
    <div class="tt">
      <b>${esc(me.studio || 'Mera Studio')}</b>
      <small><i class="live"></i>${team.length ? `${team.length + 1} partners connected · live sync` : 'Partner / teammates add karein'}</small>
    </div>
    <span class="btn-s tonal">${ic('users', 's')}Team</span>
  </div>`;
}

function studioTag(e, me, team) {
  const st = (e.kind === 'given' && !studioOf(e)) ? (e.assigned || '') : studioOf(e);
  if (!st) return '';
  const actor = isMine(e, me) ? 'Aap' : nameOf(e, me);
  return `<div class="stu">${ic('wallet', 's')}<b>${esc(st)}</b><span>(${esc(actor)} ${VERB[e.kind] || VERB.personal})</span></div>`;
}

export function evItem(e, i = 0, acts = false, past = false, ctx = {}) {
  const { me, team = [] } = ctx;
  const d = e.date ? new Date(e.date + 'T00:00') : null;
  const ph = phaseOf(e), off = !live(e), st = e.status;
  const lead = d ? `<b>${d.getDate()}</b><small>${MS[d.getMonth()]}</small>` : ic('cal');
  const incoming = me && e.inviteeEmail === me.email && !isMine(e, me);
  const meta = [];
  if (e.start) meta.push(`<span class="mi">${ic('clock', 's')}${t12(e.start)}${e.end ? ' – ' + t12(e.end) : ''}</span>`);
  if (e.venue) meta.push(`<span class="mi">${ic('pin', 's')}${esc(e.venue)}</span>`);

  const chips = [];
  if (ph === 'hold') chips.push(`<span class="chip warn">${ic('hold', 's')}Hold${e.holdUntil ? ' · ' + shortDate(e.holdUntil) + ' tak' : ''}</span>`);
  if (ph === 'cancelled') chips.push('<span class="chip bad">Cancel / Reject</span>');

  const pn = (e.programs || []).map(p => p.name).filter(Boolean);
  if (pn.length) pn.slice(0, 3).forEach(n => chips.push(`<span class="chip pri">${esc(n)}</span>`));
  else if (e.title && e.type) chips.push(`<span class="chip pri">${esc(e.type)}</span>`);

  const sv = svcOf(e);
  if (sv.length) chips.push(`<span class="chip">${ic('camera', 's')}${sv.join(' · ')}</span>`);
  if (!e.date) chips.push('<span class="chip">Tareekh nahi</span>');

  if (incoming) chips.push(`<span class="chip">${ic('inn', 's')}${esc(nameOf(e, me))} ki taraf se</span>`);
  if (e.kind === 'received' && isStudioPartner(e, me, team) && e.fromName) {
    chips.push(`<span class="chip">${ic('inn', 's')}${esc(e.fromName)}</span>`);
  }

  const crew = crewOf(e);
  if (crew.length && !incoming) chips.push(`<span class="chip">${ic('person', 's')}${esc(crew.join(', '))}</span>`);
  if (isOut(e, me, team) && e.inviteeEmail) chips.push(`<span class="chip">${esc(e.inviteeEmail)}</span>`);

  if (incoming) {
    chips.push(st === 'accepted' ? '<span class="chip ok">Qubool</span>' : st === 'declined' ? '<span class="chip bad">Radd</span>' : '<span class="chip warn">Jawab baqi</span>');
  } else if (isOut(e, me, team) && e.inviteeEmail) {
    chips.push(st === 'accepted' ? '<span class="chip ok">Studio ne qubool ki</span>' : st === 'declined' ? '<span class="chip bad">Studio ne radd ki</span>' : '<span class="chip warn">Jawab ka intezar</span>');
  }

  /* Balance chips: both income & crossing/hire payables */
  if (e.kind === 'given') {
    const outRem = crossOutDue(e), outTot = crossOutTotal(e);
    if (outTot > 0 || e.feePaid) {
      chips.push(outRem > 0 ? `<span class="chip bad">${ic('money', 's')}Dena ${rs(outRem)}</span>` : `<span class="chip ok">${ic('check', 's')}Studio Ada</span>`);
    }
    if (e.clientTotal > 0) {
      const inRem = incomeDue(e, me, team);
      const margin = e.clientTotal - outTot;
      chips.push(inRem > 0 ? `<span class="chip warn">Client Baqi ${rs(inRem)}</span>` : `<span class="chip ok">Client Clear</span>`);
      chips.push(`<span class="chip pri">Margin ${rs(margin)}</span>`);
    }
  } else {
    const incTot = incomeTotal(e);
    if (incTot > 0 || isPaid(e, me, team)) {
      const bal = incomeDue(e, me, team);
      chips.push(bal > 0 ? `<span class="chip warn">${ic('money', 's')}Baqi ${rs(bal)}</span>` : `<span class="chip ok">${ic('check', 's')}Paid</span>`);
    }
  }

  const hireRem = hiresOf(e).reduce((s, h, ix) => s + hireDue(e, ix, h), 0);
  if (hireRem > 0) chips.push(`<span class="chip bad">Hire baqi ${rs(hireRem)}</span>`);

  const btn = [];
  if (acts) {
    if (incoming && st !== 'accepted') btn.push(`<button class="btn-s fill" data-ans="accepted" data-id="${e.id}">Qubool</button>`);
    if (incoming && st !== 'declined' && !(ph === 'hold' && st === 'accepted')) btn.push(`<button class="btn-s tonal" data-ans="declined" data-id="${e.id}">Radd</button>`);
    if (ph === 'hold' && canPhase(e, me, team)) btn.push(`<button class="btn-s fill" data-ph="confirmed" data-id="${e.id}">Done</button>`, `<button class="btn-s tonal" data-ph="cancelled" data-id="${e.id}">Reject</button>`);
  }

  return `<div class="item k-${e.kind}${past || off ? ' past' : ''}${ph === 'hold' ? ' hold' : ''}" style="--i:${Math.min(i, 8)}" data-open="${e.id}">
    <div class="lead">${lead}</div>
    <div class="ibody">
      <div class="t">${esc(titleOf(e))}</div>
      ${studioTag(e, me, team)}
      ${meta.length ? `<div class="m">${meta.join('')}</div>` : ''}
      ${chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}
      ${e.createdAt ? `<div class="stamp">Entry: ${esc(nameOf(e, me))} · ${fmtStamp(e.createdAt)}</div>` : ''}
      ${btn.length ? `<div class="acts">${btn.join('')}</div>` : ''}
    </div>
    <span class="chev">${ic('chev')}</span>
  </div>`;
}

export const list = (l, acts = true, ctx = {}) => l.map((e, i) => evItem(e, i, acts, false, ctx)).join('');

const hhmm = t => { const x = t12(t).split(' '); return `<b>${x[0]}</b><small>${x[1]}</small>`; };

function roleLine(e, me, team) {
  const b = [], crew = hiresOf(e).map(h => h.name).filter(Boolean);
  if (isTeam(e, me, team)) {
    b.push(`<span class="mi">${ic('person', 's')}${esc(nameOf(e, me))} ${e.kind === 'given' ? 'ne crossing di' : e.kind === 'received' ? 'ne crossing li' : 'ne event dala'}</span>`);
  } else if (isOut(e, me, team)) {
    b.push(`<span class="mi">${ic('out', 's')}${esc(e.assigned || e.inviteeEmail || 'Studio')} ko cross kiya</span>`);
  } else if (isPersonal(e, me, team)) {
    b.push(`<span class="mi">${ic('person', 's')}${crew.length ? 'Crew: ' + esc(crew.join(', ')) : 'Apna studio event'}</span>`);
  } else {
    const f = e.fromName || (!isMine(e, me) ? nameOf(e, me) : '');
    b.push(`<span class="mi">${ic('inn', 's')}Crossing${f ? ' · ' + esc(f) : ''}</span>`);
    if (crew.length) b.push(`<span class="mi">${ic('person', 's')}Hire: ${esc(crew.join(', '))}</span>`);
  }
  return b.join('');
}

function agendaRow(e, i, ctx) {
  const { me, team } = ctx;
  const ph = phaseOf(e);
  const ph1 = isStudioPartner(e, me, team) ? (e.assignedPhone || (hiresOf(e)[0] || {}).phone || e.clientPhone || '') : '';
  const c = [];
  if (ph === 'hold') c.push(`<span class="chip warn">${ic('hold', 's')}Hold${e.holdUntil ? ' · ' + shortDate(e.holdUntil) + ' tak' : ''}</span>`);
  const sv = svcOf(e); if (sv.length) c.push(`<span class="chip">${sv.join(' · ')}</span>`);
  if (isIn(e, me) && !isMine(e, me) && !isStudioPartner(e, me, team)) {
    c.push(e.status === 'accepted' ? '<span class="chip ok">Qubool</span>' : '<span class="chip warn">Jawab ka intezar</span>');
  }
  return `<div class="item k-${e.kind}${ph === 'hold' ? ' hold' : ''}" style="--i:${Math.min(i, 8)}" data-open="${e.id}">
    <div class="lead">${e.start ? hhmm(e.start) : ic('cal')}</div>
    <div class="ibody">
      <div class="t">${esc(titleOf(e))}</div>
      ${studioTag(e, me, team)}
      <div class="m">${roleLine(e, me, team)}</div>
      ${e.venue ? `<div class="m"><span class="mi">${ic('pin', 's')}${esc(e.venue)}</span></div>` : ''}
      ${c.length ? `<div class="chips">${c.join('')}</div>` : ''}
      ${pendingIn(e, me) ? `<div class="acts"><button class="btn-s fill" data-ans="accepted" data-id="${e.id}">Qubool</button><button class="btn-s tonal" data-ans="declined" data-id="${e.id}">Radd</button></div>` : ''}
      ${ph1 ? `<div class="acts"><a class="btn-s tonal" href="tel:${telNum(ph1)}">${ic('call', 's')}Call</a><a class="btn-s tonal" href="https://wa.me/${intl(ph1)}">${ic('chat', 's')}WhatsApp</a></div>` : ''}
    </div>
    <span class="chev">${ic('chev')}</span>
  </div>`;
}

const byTime = l => [...l].sort((a, b) => (a.start || '99') < (b.start || '99') ? -1 : 1);

function agendaHtml(ctx) {
  const { events } = ctx;
  const t = today(), all = events.filter(e => live(e) && e.date);
  const td = byTime(all.filter(e => e.date === t));
  const end = ymd(new Date(Date.now() + 7 * 864e5));
  const nx = all.filter(e => e.date > t && e.date <= end).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  let n = 0;
  let h = sec('Aaj ka Schedule', `<span class="badge-pill">${td.length} event${td.length === 1 ? '' : 's'}</span>`)
    + (td.length ? td.map(e => agendaRow(e, n++, ctx)).join('') : empty('check', 'Aaj koi event nahi — din khali hai'));
  if (nx.length) {
    const g = {};
    nx.forEach(e => (g[e.date] = g[e.date] || []).push(e));
    h += sec('Agle 7 Din') + Object.keys(g).map(d => `<div class="dayhd">${fmtDate(d)}</div>` + byTime(g[d]).map(e => agendaRow(e, n++, ctx)).join('')).join('');
  }
  return h;
}

export const agendaSet = (events, me, team) => events.filter(e => live(e) && (attending(e, me, team) || pendingIn(e, me) || isTeam(e, me, team)));

export function statItems(k, events, me, team) {
  const t = today(), wk = ymd(new Date(Date.now() + 6 * 864e5)), ag = agendaSet(events, me, team);
  if (k === 'today') return ['Aaj ke events', sortUp(ag.filter(e => e.date === t && phaseOf(e) !== 'hold'))];
  if (k === 'week') return ['Is hafte ke events', sortUp(ag.filter(e => e.date && e.date >= t && e.date <= wk && phaseOf(e) !== 'hold'))];
  if (k === 'cross') return ['Meri crossing', sortUp(events.filter(e => isIn(e, me) && live(e) && phaseOf(e) !== 'hold' && isUp(e)))];
  return ['Hold par dates', sortUp(events.filter(e => live(e) && phaseOf(e) === 'hold' && isUp(e)))];
}

function payDueHtml(events, me, team) {
  const t = today();
  const L = events
    .filter(e => isStudioPartner(e, me, team) && live(e) && phaseOf(e) !== 'hold' && e.date && e.date <= t && incomeDue(e, me, team) > 0)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!L.length) return '';
  return `<div class="payd">
    <div class="pdh">${ic('money', 's')}<b>Baqi Payment (Due)</b><span>${rs(L.reduce((x, e) => x + incomeDue(e, me, team), 0))}</span></div>
    ${L.slice(0, 4).map(e => `<div class="pdr" data-open="${e.id}">
      <div><b>${esc(titleOf(e))}</b><small>${esc(studioOf(e) || e.client || '')} · ${shortDate(e.date)}</small></div>
      <span class="pa">${rs(incomeDue(e, me, team))}</span>
      <button class="btn-s fill" data-payadd="${e.id}|${e.kind === 'received' ? 'studio_in' : 'client'}|0">+ Pay</button>
    </div>`).join('')}
    ${L.length > 4 ? `<div class="pdm" data-v="khata">+${L.length - 4} aur · Khata mein dekhein</div>` : ''}
  </div>`;
}

export function rDash(ctx) {
  const { events, me, team, pastQ, latestUpdate } = ctx;
  const t = today(), agenda = agendaSet(events, me, team);
  const wk = ymd(new Date(Date.now() + 6 * 864e5)), ym = t.slice(0, 7);
  const inc = sortUp(events.filter(e => isIn(e, me) && live(e) && phaseOf(e) !== 'hold' && isUp(e)));
  const holds = sortUp(events.filter(e => live(e) && phaseOf(e) === 'hold' && isUp(e)));
  const pend = events.filter(e => pendingIn(e, me));
  const nx = sortUp(agenda.filter(e => isUp(e) && phaseOf(e) !== 'hold')).find(e => e.date);
  const ma = acct(events, e => !!e.date && e.date.slice(0, 7) === ym, me, team);
  const past = pastQ().length;

  const stat = (n, l, c, i, k) =>
    `<div class="stat tap s${i}" data-stat="${k}" style="--i:${i}"><b style="color:${c}" data-n="${n}">${n}</b><span>${l}</span></div>`;

  return `${teamStrip(me, team)}
    ${latestUpdate ? `<button class="alert upd-ban" data-act="updshow">${ic('rocket')}<span>Naya App Update (Build ${latestUpdate.n}) tayar hai — Download karein</span>${ic('chev')}</button>` : ''}
    <div class="stats">
      ${stat(agenda.filter(e => e.date === t && phaseOf(e) !== 'hold').length, 'Aaj ke events', 'var(--primary)', 0, 'today')}
      ${stat(agenda.filter(e => e.date && e.date >= t && e.date <= wk && phaseOf(e) !== 'hold').length, 'Is hafte', 'var(--ink)', 1, 'week')}
      ${stat(inc.length, 'Crossing mili', 'var(--out)', 2, 'cross')}
      ${stat(holds.length, 'Hold dates', 'var(--warn)', 3, 'hold')}
    </div>
    ${past ? `<button class="alert" data-act="pastask">${ic('check')}<span>${past} guzre hue events: Confirm ya Cancel karein</span>${ic('chev')}</button>` : ''}
    ${pend.length ? `<button class="alert" data-v="cross">${ic('bell')}<span>${pend.length} crossing invite ka jawab baqi hai</span>${ic('chev')}</button>` : ''}
    ${payDueHtml(events, me, team)}
    ${nx ? `<div class="hero" data-open="${nx.id}">
      <div class="hero-top"><small>AGLA EVENT</small><span class="h-c">${ic('clock', 's')}${countdown(nx)}</span></div>
      <div class="h-t">${esc(titleOf(nx))}</div>
      <div class="h-m">${fmtDate(nx.date)}${nx.start ? ' · ' + t12(nx.start) : ''}${nx.venue ? ' · ' + esc(nx.venue) : ''}</div>
    </div>` : ''}
    ${agendaHtml(ctx)}
    ${(ma.earn || ma.cost) ? `<div class="money" data-v="khata">
      <div class="mh">${ic('wallet', 's')}<span>Is Mahine (${MONTHS[new Date().getMonth()]}) ka Hisab</span><span class="link">Khata &rarr;</span></div>
      <div class="mg">
        <div><b>${rs(ma.earn)}</b><span>Kamai</span></div>
        <div><b style="color:var(--ok)">${rs(ma.got)}</b><span>Mil chuka</span></div>
        <div><b style="color:var(--warn)">${rs(ma.due)}</b><span>Baqi milna</span></div>
      </div>
    </div>` : ''}
    ${holds.length ? sec('Hold par Dates (Partners Alert)', holds.length > 3 ? '<button class="link" data-v="cross" data-cf="hold">Sab dekho</button>' : '') + list(holds.slice(0, 3), true, ctx) : ''}
    ${sec('Active Crossing (Jahan Jana Hai)', inc.length > 4 ? '<button class="link" data-v="cross">Sab dekho</button>' : '')}
    ${inc.length ? list(inc.slice(0, 4), true, ctx) : empty('swap', 'Abhi koi crossing nahi aayi')}`;
}

export function crossList(ctx) {
  const { events, me, team, qs, crossF } = ctx;
  const q = qs.cross.trim().toLowerCase(), f = e => !q || hay(e).includes(q);
  const base = crossF === 'in' ? events.filter(e => isIn(e, me))
    : crossF === 'out' ? events.filter(e => isOut(e, me, team))
    : crossF === 'hold' ? events.filter(e => phaseOf(e) === 'hold')
    : events.filter(e => isIn(e, me) || isOut(e, me, team));
  const { up, past, off } = split(base.filter(f));
  const msg = crossF === 'in' ? 'Koi crossing nahi mili'
    : crossF === 'out' ? 'Abhi kisi ko crossing nahi di'
    : crossF === 'hold' ? 'Koi date hold par nahi hai'
    : 'Abhi koi crossing nahi';
  return `${up.length ? list(up, true, ctx) : empty(crossF === 'in' ? 'inn' : crossF === 'out' ? 'out' : 'hold', q ? 'Koi nateeja nahi mila' : msg)}
    ${past.length ? sec('Guzre Hue') + past.map((e, i) => evItem(e, i, false, true, ctx)).join('') : ''}
    ${off.length ? sec('Cancel / Radd') + list(off, false, ctx) : ''}`;
}

export function rCross(ctx) {
  const { events, me, team, qs, crossF } = ctx;
  const inn = events.filter(e => isIn(e, me) && live(e)).length;
  const out = events.filter(e => isOut(e, me, team) && live(e)).length;
  const hd = events.filter(e => phaseOf(e) === 'hold' && live(e) && isUp(e)).length;
  const b = (k, l, n) => `<button data-cf="${k}" class="${crossF === k ? 'on' : ''}">${l} (${n})</button>`;
  return `<div class="seg">${b('in', 'Mili', inn)}${b('out', 'Di', out)}${b('hold', 'Hold', hd)}${b('all', 'Sab', inn + out)}</div>
    ${searchBar(qs.cross, 'Studio, event ya jagah dhoondein')}
    <div id="lst">${crossList(ctx)}</div>`;
}

export function mineList(ctx) {
  const { events, me, team, qs } = ctx;
  const q = qs.mine.trim().toLowerCase();
  const { up, past, off } = split(events.filter(e => isPersonal(e, me, team) && (!q || hay(e).includes(q))));
  const by = {};
  up.forEach(e => {
    const k = crewOf(e).join(', ') || 'Studio Team (Apne)';
    (by[k] = by[k] || []).push(e);
  });
  let n = 0;
  return `${up.length ? Object.entries(by).map(([k, arr]) => sec(`${esc(k)} (${arr.length})`) + arr.map(e => evItem(e, n++, true, false, ctx)).join('')).join('') : '<div style="height:10px"></div>' + empty('camera', q ? 'Koi nateeja nahi mila' : 'Abhi koi apna event nahi — + Naya event se dalen')}
    ${past.length ? sec('Guzre Hue') + past.map((e, i) => evItem(e, i, false, true, ctx)).join('') : ''}
    ${off.length ? sec('Cancel Hue') + list(off, false, ctx) : ''}`;
}

export const rMine = ctx =>
  `${searchBar(ctx.qs.mine, 'Client, program, crew ya jagah dhoondein')}
   <div class="sub-hint">Apne studio events — client aur hired crew ke hisab ke sath.</div>
   <div id="lst">${mineList(ctx)}</div>`;

export function rCal(ctx) {
  const { events, calMonth, calSel } = ctx;
  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  const first = (new Date(y, m, 1).getDay() + 6) % 7, total = new Date(y, m + 1, 0).getDate(), t = today();
  let cells = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="dn">${d}</div>`).join('') + '<div class="day out"></div>'.repeat(first);
  for (let d = 1; d <= total; d++) {
    const k = ymd(new Date(y, m, d)), l = events.filter(e => e.date === k && live(e));
    const hasHold = l.some(e => phaseOf(e) === 'hold');
    const hasGiven = l.some(e => e.kind === 'given');
    const cls = l.length ? (hasHold ? ' busy mix' : hasGiven ? ' busy outd' : ' busy') : '';
    cells += `<button class="day${cls}${k === t ? ' today' : ''}${k === calSel ? ' sel' : ''}" data-day="${k}">${d}</button>`;
  }
  const sel = calSel ? sortUp(events.filter(e => e.date === calSel && live(e))) : [];
  const ym = ymd(new Date(y, m, 1)).slice(0, 7);
  const mon = sortUp(events.filter(e => e.date && e.date.slice(0, 7) === ym && live(e)));
  let n = 0, last = '';
  const monHtml = mon.length
    ? mon.map(e => { const hd = e.date !== last ? `<div class="dayhd">${fmtDate(e.date)}</div>` : ''; last = e.date; return hd + evItem(e, n++, true, false, ctx); }).join('')
    : empty('calm', 'Is mahine koi event ya crossing nahi');

  return `<div class="cal">
      <div class="cal-h">
        <button class="icon-btn" data-nav="-1" aria-label="Pichla mahina">${ic('left')}</button>
        <span>${MONTHS[m]} ${y}</span>
        <button class="icon-btn" data-nav="1" aria-label="Agla mahina">${ic('right')}</button>
      </div>
      <div class="grid">${cells}</div>
      <div class="legend">
        <span><i style="background:var(--primary)"></i>Pakki</span>
        <span><i style="background:var(--warn)"></i>Hold</span>
        <span><i style="background:var(--out)"></i>Crossing Di</span>
      </div>
      <div class="swipehint">Mahina badalne ke liye swipe karein · Tareekh tap karke event add karein</div>
    </div>
    ${calSel ? sec(fmtDate(calSel), `<button class="btn-s fill" data-adddate="${calSel}">${ic('add', 's')}Add Event</button>`)
      + (sel.length ? list(sel, true, ctx) : `<div class="empty">${ic('check', 'big')}<div>Ye tareekh khali hai — booking ya hold nahi</div></div>`) : ''}
    ${sec(`${MONTHS[m]} ${y} ke Events (${mon.length})`)}${monHtml}`;
}

/* ================= Professional Khata View ================= */
function khRight(st) {
  const p = [];
  if (st.recv > 0 && st.owe > 0) {
    const net = st.recv - st.owe;
    p.push(`<span class="kl">${net >= 0 ? 'Net Milna' : 'Net Dena'}</span><b class="${net >= 0 ? 'warn' : 'bad'}">${rs(Math.abs(net))}</b>`);
    p.push(`<small class="ks">L:${rs(st.recv)} · D:${rs(st.owe)}</small>`);
  } else if (st.recv > 0) {
    p.push(`<span class="kl">Milna baqi</span><b class="warn">${rs(st.recv)}</b>`);
    if (st.recvUp > 0 && st.recvDue > 0) p.push(`<small class="ks">Due ${rs(st.recvDue)}</small>`);
  } else if (st.owe > 0) {
    p.push(`<span class="kl">Dena baqi</span><b class="bad">${rs(st.owe)}</b>`);
    if (st.oweUp > 0 && st.oweDue > 0) p.push(`<small class="ks">Due ${rs(st.oweDue)}</small>`);
  } else if (st.pend > 0) {
    p.push(`<span class="kl">Rate baqi</span><b class="warn">${st.pend} event</b>`);
  } else {
    p.push(`<span class="kl">Hisab</span><b class="ok">Saaf</b>`);
  }
  return p.join('');
}

const roleBadges = roles => [...roles].map(r => r === 'from' ? 'Crossing In' : r === 'to' ? 'Crossing Out' : r === 'hired' ? 'Hire' : 'Client').join(' · ');

export function khataList(ctx) {
  const { events, studios, me, team, qs, curKt } = ctx;
  const q = qs.khata.trim().toLowerCase(), kt = curKt;
  const L = khCat(kt, events, studios, me, team).filter(o => !q || o.name.toLowerCase().includes(q) || (o.phone || '').includes(q));
  if (!L.length) {
    return empty('wallet', q ? 'Koi party nahi mili'
      : kt === 'studio' ? 'Abhi koi studio khata nahi. Crossing banayen ya "+ Naya Khata" dabayen.'
      : kt === 'hire' ? 'Abhi kisi ko hire nahi kiya. Event mein Hire section mein naam dalen.'
      : kt === 'client' ? 'Abhi koi client khata nahi. Apne Event mein client ka naam aur package dalen.'
      : 'Abhi koi khata entry nahi.');
  }
  return L.map((o, i) => `<button class="kcard" style="--i:${Math.min(i, 8)}" data-kh="${esc(o.key)}">
    <span class="avatar sm">${esc(o.name.charAt(0).toUpperCase())}</span>
    <div class="kb">
      <b>${esc(o.name)}</b>
      <small>${esc(roleBadges(o.roles))} · ${o.st.live} event${o.st.cancel ? ' · ' + o.st.cancel + ' cancel' : ''}</small>
    </div>
    <div class="kr">${khRight(o.st)}</div>
  </button>`).join('');
}

function chartHtml(events, me, team) {
  const series = sixMonthSeries(events, me, team);
  const max = Math.max(1, ...series.map(x => Math.max(x.earn, x.cost)));
  if (!series.some(x => x.earn || x.cost)) return '';
  return `<div class="chart-card">
    <div class="ch-head">
      <span>${ic('chart', 's')} 6-Mahine Cashflow</span>
      <button class="link" data-act="summary">Full Summary &rarr;</button>
    </div>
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

export function rKhata(ctx) {
  const { events, studios, me, team, accp, curKt } = ctx;
  const L = khataData(events, studios, me, team);
  const tr = L.reduce((x, o) => x + o.st.recv, 0);
  const to = L.reduce((x, o) => x + o.st.owe, 0);
  const trDue = L.reduce((x, o) => x + o.st.recvDue, 0);
  const toDue = L.reduce((x, o) => x + o.st.oweDue, 0);

  const t = today(), ym = ymOf(0), pm = ymOf(1), yr = t.slice(0, 4);
  const inP = e => accp === 'all' || (!!e.date && (accp === 'month' ? e.date.slice(0, 7) === ym : accp === 'prev' ? e.date.slice(0, 7) === pm : e.date.slice(0, 4) === yr));
  const a = acct(events, inP, me, team);
  const profit = a.earn - a.cost;
  const lbl = (ACCP.find(x => x[0] === accp) || ACCP[0])[1];

  const badgeN = k => khCat(k, events, studios, me, team).filter(o => o.st.recv > 0 || o.st.owe > 0).length;
  const ktabs = KTAB.map(([k, l]) => {
    const n = badgeN(k);
    return `<button data-ktab="${k}" class="${curKt === k ? 'on' : ''}">${l}${n ? `<b class="kn">${n}</b>` : ''}</button>`;
  }).join('');

  return `<div class="acc-p">${ACCP.map(([k, l]) => `<button data-accp="${k}" class="${accp === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="big">
      <div class="big-top"><small>NET MUNAFA (${esc(lbl).toUpperCase()})</small><button class="big-btn" data-act="summary">${ic('chart', 's')}Summary</button></div>
      <b>${profit < 0 ? '-' : ''}${rs(Math.abs(profit))}</b>
      <div class="bm"><span>Kamai <b>${rs(a.earn)}</b></span><span>Kharcha <b>${rs(a.cost)}</b></span><span>${a.n} events</span></div>
    </div>
    <div class="stats s3" style="margin-top:10px">
      <div class="stat"><b class="sm" style="color:var(--ok)">${rs(a.got)}</b><span>Mil chuka</span></div>
      <div class="stat"><b class="sm" style="color:var(--warn)">${rs(a.due)}</b><span>Baqi milna (${esc(lbl)})</span></div>
      <div class="stat"><b class="sm" style="color:var(--bad)">${rs(a.paid)}</b><span>Maine diya</span></div>
      <div class="stat"><b class="sm">${rs(a.owe)}</b><span>Dena baqi (${esc(lbl)})</span></div>
    </div>
    ${chartHtml(events, me, team)}
    ${sec('Kul Open Balances (Sab Events)', `<button class="link" data-act="newst">${ic('add', 's')}Naya Khata</button>`)}
    <div class="stats">
      <div class="stat"><b style="color:var(--warn)">${rs(tr)}</b><span>Total Milna Baqi${trDue < tr ? ` (Due: ${rs(trDue)})` : ''}</span></div>
      <div class="stat"><b style="color:var(--bad)">${rs(to)}</b><span>Total Dena Baqi${toDue < to ? ` (Due: ${rs(toDue)})` : ''}</span></div>
    </div>
    <div class="ktabs" id="ktabs">${ktabs}</div>
    ${searchBar(ctx.qs.khata, 'Studio, crew ya client ka naam dhoondein')}
    <div id="lst">${khataList(ctx)}</div>`;
}
