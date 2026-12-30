import { MONTHS, MS, esc, fmtDate, fmtStamp, ic, mapUrl, rs, shortDate, t12, telNum, intl, today, weekRange, ymd } from './utils.js';
import { ADMIN_EMAIL, tr } from './i18n.js';
import {
  VERB, attending, canPhase, countdown, crewOf, crossOutDue, crossOutTotal,
  hay, hireDue, hiresOf, incomeDue, incomeGot, incomeTotal, isIn, isMine, isOut, isPaid,
  isPersonal, isStudioPartner, isTeam, isUp, actorOf, live, nameOf, payOK, pendingIn,
  phaseOf, sideLabel, sortDesc, sortUp, split, studioOf, svcOf, titleOf
} from './model.js';
import { KTAB, khCat, khataBreakdown, khataData } from './ledger.js';

export const sec = (t, r = '') => `<div class="sec"><span>${t}</span>${r}</div>`;
export const empty = (icon, text) => `<div class="empty">${icon ? `<span class="em-ic">${ic(icon, 's')}</span>` : ''}<div>${text}</div></div>`;
export const searchBar = (v, ph = 'Naam, jagah, studio ya client dhoondein') =>
  `<div class="search">${ic('search')}<input id="qIn" type="search" placeholder="${ph}" value="${esc(v)}"></div>`;

const avatarOf = (n, cls = 'sm') => `<span class="avatar ${cls}">${esc(String(n || '?').trim().charAt(0).toUpperCase())}</span>`;

function studioTag(e, me) {
  const st = (e.kind === 'given' && !studioOf(e)) ? (e.assigned || '') : studioOf(e);
  if (!st) return '';
  const actor = actorOf(e, me);
  return `<div class="stu">${ic('wallet', 's')}<b>${esc(st)}</b><span><i>${esc(actor)}</i> <em>${VERB[e.kind] || VERB.personal}</em></span></div>`;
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
  const side = sideLabel(e);
  if (side) chips.push(`<span class="chip pri">${esc(side)}</span>`);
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

  const debited = payOK(e);
  if (e.kind === 'given') {
    const outRem = crossOutDue(e), outTot = crossOutTotal(e);
    if (outTot > 0 || e.feePaid) {
      chips.push(outRem > 0 ? `<span class="chip mny ${debited ? 'bad' : ''}">${ic('money', 's')}${debited ? 'Dena ' : 'Rate '}${rs(outRem)}</span>` : `<span class="chip ok">${ic('check', 's')}Studio Ada</span>`);
    }
    if (e.clientTotal > 0) {
      const inRem = incomeDue(e, me, team);
      const margin = e.clientTotal - outTot;
      chips.push(inRem > 0 ? `<span class="chip ${debited ? 'warn' : ''}">Client ${rs(inRem)}</span>` : `<span class="chip ok">Client Clear</span>`);
      chips.push(`<span class="chip pri">Margin ${rs(margin)}</span>`);
    }
  } else {
    const incTot = incomeTotal(e);
    if (incTot > 0 || isPaid(e, me, team)) {
      const bal = incomeDue(e, me, team);
      chips.push(bal > 0 ? `<span class="chip mny ${debited ? 'warn' : ''}">${ic('money', 's')}${debited ? 'Baqi ' : 'Milna '}${rs(bal)}</span>` : `<span class="chip ok">${ic('check', 's')}Paid</span>`);
    }
  }

  const hireRem = hiresOf(e).reduce((s, h, ix) => s + hireDue(e, ix, h), 0);
  if (hireRem > 0) chips.push(`<span class="chip ${debited ? 'bad' : ''}">Hire ${rs(hireRem)}</span>`);
  if (!debited && ph !== 'hold' && live(e)) chips.push('<span class="chip">Khata: event ke baad</span>');

  const btn = [];
  if (acts) {
    const eid = esc(e.id);
    if (incoming && st !== 'accepted') btn.push(`<button class="btn-s fill" data-ans="accepted" data-id="${eid}">Qubool</button>`);
    if (incoming && st !== 'declined' && !(ph === 'hold' && st === 'accepted')) btn.push(`<button class="btn-s tonal" data-ans="declined" data-id="${eid}">Radd</button>`);
    if (ph === 'hold' && canPhase(e, me, team)) btn.push(`<button class="btn-s fill" data-ph="confirmed" data-id="${eid}">Done</button>`, `<button class="btn-s tonal" data-ph="cancelled" data-id="${eid}">Reject</button>`);
  }

  /* Chota card: sirf zaroori chips (hold/cancel, jawab, paisa). Baqi tafseel card kholne par. */
  const keep = chips.filter(c => /class="chip (warn|bad|ok|mny)/.test(c));
  const hired = !incoming && hiresOf(e).length > 0 && live(e);
  const showStuTop = !!studioOf(e) && (e.kind === 'received' || e.kind === 'given');
  const autoT = showStuTop && String(e.title || '').trim() === studioOf(e) + ' ki crossing';
  return `<div class="item k-${esc(e.kind)}${past || off ? ' past' : ''}${ph === 'hold' ? ' hold' : ''}" style="--i:${Math.min(i, 8)}" data-open="${esc(e.id)}">
    <div class="leadw"><div class="lead">${lead}</div>${hired ? '<span class="hbadge">HIRED</span>' : ''}</div>
    <div class="ibody">
      ${showStuTop ? studioTag(e, me) : ''}
      ${(crew.length && !incoming) ? `<div class="t">${esc(crew.join(', '))}</div>${autoT ? '' : `<div class="t2">${ic('camera', 's')}${esc(titleOf(e))}</div>`}` : (autoT && showStuTop ? '' : `<div class="t">${esc(titleOf(e))}</div>`)}
      ${showStuTop ? '' : studioTag(e, me)}
      ${meta.length ? `<div class="m">${meta.join('')}</div>` : ''}
      ${keep.length ? `<div class="chips">${keep.join('')}</div>` : ''}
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
    b.push(`<span class="mi">${ic('person', 's')}<i>${esc(actorOf(e, me))}</i> <em>${e.kind === 'given' ? 'ne crossing di' : e.kind === 'received' ? 'ne crossing li' : 'ne event dala'}</em></span>`);
  } else if (isOut(e, me, team)) {
    b.push(`<span class="mi">${ic('out', 's')}${esc(e.assigned || e.inviteeEmail || 'Studio')} ko cross kiya</span>`);
  } else if (isPersonal(e, me, team)) {
    b.push(`<span class="mi">${ic('person', 's')}${crew.length ? 'Hire: ' + esc(crew.join(', ')) : 'Apna studio event'}</span>`);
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
  const showStuTop = !!studioOf(e) && (e.kind === 'received' || e.kind === 'given');
  return `<div class="item k-${esc(e.kind)}${ph === 'hold' ? ' hold' : ''}" style="--i:${Math.min(i, 8)}" data-open="${esc(e.id)}">
    <div class="lead">${e.start ? hhmm(e.start) : ic('cal')}</div>
    <div class="ibody">
      ${showStuTop ? studioTag(e, me) : ''}
      <div class="t">${esc(titleOf(e))}</div>
      ${showStuTop ? '' : studioTag(e, me)}
      <div class="m">${roleLine(e, me, team)}</div>
      ${e.venue ? `<div class="m"><span class="mi">${ic('pin', 's')}${esc(e.venue)}</span></div>` : ''}
      ${c.length ? `<div class="chips">${c.join('')}</div>` : ''}
      ${pendingIn(e, me) ? `<div class="acts"><button class="btn-s fill" data-ans="accepted" data-id="${esc(e.id)}">Qubool</button><button class="btn-s tonal" data-ans="declined" data-id="${esc(e.id)}">Radd</button></div>` : ''}
      ${ph1 ? `<div class="acts"><a class="btn-s tonal" href="tel:${telNum(ph1)}">${ic('call', 's')}Call</a><a class="btn-s tonal" href="https://wa.me/${intl(ph1)}">${ic('chat', 's')}WhatsApp</a></div>` : ''}
    </div>
    <span class="chev">${ic('chev')}</span>
  </div>`;
}

const byTime = l => [...l].sort((a, b) => (a.start || '99') < (b.start || '99') ? -1 : 1);

function todayHtml(ctx) {
  const { events } = ctx;
  const t = today(), td = byTime(events.filter(e => live(e) && e.date === t));
  const actBtn = td.length ? `<button class="link" data-act="roster" data-rdate="${t}">${ic('share', 's')}Duty Roster</button> ` : '';
  return sec(tr('today_schedule'), `${actBtn}<span class="badge-pill">${td.length}</span>`)
    + (td.length ? td.map((e, i) => agendaRow(e, i, ctx)).join('') : empty('check', tr('no_today')));
}

function upcoming7Html(ctx) {
  const { events } = ctx;
  const t = today(), end = ymd(new Date(Date.now() + 7 * 864e5));
  const nx = events.filter(e => live(e) && e.date && e.date > t && e.date <= end).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  if (!nx.length) return '';
  let n = 0;
  const g = {};
  nx.forEach(e => (g[e.date] = g[e.date] || []).push(e));
  return sec(tr('next_7_days')) + Object.keys(g).map(d => `<div class="dayhd">${fmtDate(d)}</div>` + byTime(g[d]).map(e => agendaRow(e, n++, ctx)).join('')).join('');
}

export const agendaSet = (events, me, team) => events.filter(e => live(e) && (attending(e, me, team) || pendingIn(e, me) || isTeam(e, me, team)));

export function statItems(k, events, me, team) {
  const t = today(), [wm, wk] = weekRange(), ag = agendaSet(events, me, team);
  if (k === 'today') return [tr('today_events'), sortUp(ag.filter(e => e.date === t && phaseOf(e) !== 'hold'))];
  if (k === 'week') return [tr('this_week'), sortUp(ag.filter(e => e.date && e.date >= wm && e.date <= wk && phaseOf(e) !== 'hold'))];
  if (k === 'cross') return [tr('cross_in'), sortUp(events.filter(e => isIn(e, me) && live(e) && phaseOf(e) !== 'hold' && isUp(e)))];
  return [tr('hold_dates'), sortUp(events.filter(e => live(e) && phaseOf(e) === 'hold' && isUp(e)))];
}

function payDueHtml(events, me, team) {
  const base = events.filter(e => isStudioPartner(e, me, team) && live(e) && phaseOf(e) !== 'hold' && payOK(e) && (e.kind === 'received' || e.kind === 'personal'));
  const L = base.filter(e => incomeDue(e, me, team) > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  const R = base.filter(e => !incomeTotal(e) && !e.paid && !incomeGot(e, me, team)).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!L.length && !R.length) return '';
  const tgt = e => e.kind === 'received' ? 'studio_in' : 'client';
  const rowLabels = e => {
    const party = studioOf(e) || e.assigned || e.client || '';
    const t = titleOf(e);
    if (!party) return { top: t, sub: '' };
    const cleanSub = (e.type && t.toLowerCase().startsWith(party.toLowerCase())) ? e.type : (t.toLowerCase() === party.toLowerCase() ? (e.type || 'Event') : t);
    return { top: party, sub: cleanSub };
  };
  return `<div class="payd">
    <div class="pdh">${ic('money', 's')}<b>Baqi Payment (Due)</b><span>${rs(L.reduce((x, e) => x + incomeDue(e, me, team), 0))}</span></div>
    ${L.slice(0, 4).map(e => {
      const { top, sub } = rowLabels(e);
      return `<div class="pdr" data-open="${esc(e.id)}">
      <div><b>${esc(top)}</b><small>${sub ? esc(sub) + ' · ' : ''}${shortDate(e.date)}</small></div>
      <span class="pa">${rs(incomeDue(e, me, team))}</span>
      <button class="btn-s fill" data-payadd="${esc(e.id)}|${tgt(e)}|0">Payment Mili</button>
    </div>`;
    }).join('')}
    ${L.length > 4 ? `<div class="pdm" data-v="khata">+${L.length - 4} aur · Khata mein dekhein</div>` : ''}
    ${R.slice(0, 3).map(e => {
      const { top, sub } = rowLabels(e);
      return `<div class="pdr" data-open="${esc(e.id)}">
      <div><b>${esc(top)}</b><small>${sub ? esc(sub) + ' · ' : ''}${shortDate(e.date)} · Rate likha nahi</small></div>
      <span class="pa" style="color:var(--warn,#b45309)">Rate?</span>
      <button class="btn-s tonal" data-open="${esc(e.id)}">Rate likhein</button>
    </div>`;
    }).join('')}
  </div>`;
}

function hisabHtml(ctx) {
  const { events, studios, me, team } = ctx;
  const T = [['all', 'Sab'], ['client', 'Client'], ['studio', 'Studio'], ['hire', 'Hire']];
  const k = ctx.dashKt || 'all';
  const L = khCat(k, events, studios, me, team);
  const recv = L.reduce((s, o) => s + o.st.recv, 0), owe = L.reduce((s, o) => s + o.st.owe, 0);
  const upR = L.reduce((s, o) => s + o.st.upRecv, 0), upO = L.reduce((s, o) => s + o.st.upOwe, 0);
  const curYm = today().slice(0, 7);
  const monEvs = events.filter(e => live(e) && phaseOf(e) !== 'hold' && e.date && e.date.slice(0, 7) === curYm && isStudioPartner(e, me, team) && (e.kind === 'personal' || e.kind === 'received'));
  const monBooked = monEvs.reduce((s, e) => s + incomeTotal(e), 0);
  const monGot = monEvs.reduce((s, e) => s + incomeGot(e, me, team), 0);
  const top = L.filter(o => o.st.recv > 0 || o.st.owe > 0).slice(0, 4);
  return `<div class="money hisab">
    <div class="mh">${ic('wallet', 's')}<span>Hisab &amp; Monthly Snapshot</span><button class="link" data-v="khata">${tr('nav_khata')} &rarr;</button></div>
    <div class="seg dkt">${T.map(([x, l]) => `<button type="button" data-dkt="${x}" class="${k === x ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="mg two">
      <div><b style="color:var(--warn)">${rs(recv)}</b><span>Milna baqi</span></div>
      <div><b style="color:var(--bad)">${rs(owe)}</b><span>Dena baqi</span></div>
    </div>
    ${monEvs.length ? `<div class="mrev"><span>Is Mahine (${monEvs.length} events)</span><b>Booked ${rs(monBooked)} · Collected ${rs(monGot)}</b></div>` : ''}
    ${(upR || upO) ? `<div class="hint" style="margin:6px 2px 0">Aane wale events ke baad: ${upR ? 'Milna ' + rs(upR) : ''}${upR && upO ? ' · ' : ''}${upO ? 'Dena ' + rs(upO) : ''}</div>` : ''}
    ${top.length ? `<div class="hsl">${top.map(o => `<button type="button" class="hsr" data-kh="${esc(o.key)}"><span class="hsn">${esc(o.name)}</span><span class="hsa ${o.st.owe > 0 && !o.st.recv ? 'bad' : ''}">${o.st.recv > 0 ? 'Milna ' + rs(o.st.recv) : ''}${o.st.recv > 0 && o.st.owe > 0 ? ' · ' : ''}${o.st.owe > 0 ? 'Dena ' + rs(o.st.owe) : ''}</span></button>`).join('')}</div>` : '<div class="hint" style="margin:8px 2px 0">Koi baqi hisab nahi</div>'}
  </div>`;
}

export function rDash(ctx) {
  const { events, studios, me, team, pastQ, latestUpdate, pendingUsers = [] } = ctx;
  const t = today(), agenda = agendaSet(events, me, team);
  const [wm, wk] = weekRange();
  const inc = sortUp(events.filter(e => isIn(e, me) && live(e) && phaseOf(e) !== 'hold' && isUp(e)));
  const holds = sortUp(events.filter(e => live(e) && phaseOf(e) === 'hold' && isUp(e)));
  const pend = events.filter(e => pendingIn(e, me));
  const nx = sortUp(agenda.filter(e => isUp(e) && e.date > t && phaseOf(e) !== 'hold')).find(e => e.date);
  const past = pastQ().length;

  const stat = (n, l, c, i, k) =>
    `<div class="stat tap s${i}" data-stat="${k}" style="--i:${i}"><b style="color:${c}" data-n="${n}">${n}</b><span>${l}</span></div>`;

  return `${me.email === ADMIN_EMAIL && pendingUsers.length ? `<button class="alert upd-ban" data-act="approvals">${ic('users')}<span>${pendingUsers.length} account par aap ki approval / plan ka intezar hai</span>${ic('chev')}</button>` : ''}
    ${ctx.planBan ? `<button class="alert upd-ban" data-act="buyplan">${ic('rocket')}<span>${ctx.planBan}</span>${ic('chev')}</button>` : ''}
    ${latestUpdate ? `<button class="alert upd-ban" data-act="updshow">${ic('rocket')}<span>Update Build ${latestUpdate.n} tayar hai — Download karein</span>${ic('chev')}</button>` : ''}
    ${past ? `<button class="alert" data-act="pastask">${ic('check')}<span>${past} ${tr('past_ask')}</span>${ic('chev')}</button>` : ''}
    ${pend.length ? `<button class="alert" data-v="cross">${ic('bell')}<span>${pend.length} crossing invite ka jawab baqi hai</span>${ic('chev')}</button>` : ''}
    ${todayHtml(ctx)}
    <div class="stats" style="margin-top:10px">
      ${stat(agenda.filter(e => e.date === t && phaseOf(e) !== 'hold').length, tr('today_events'), 'var(--primary)', 0, 'today')}
      ${stat(agenda.filter(e => e.date && e.date >= wm && e.date <= wk && phaseOf(e) !== 'hold').length, tr('this_week'), 'var(--ink)', 1, 'week')}
      ${stat(inc.length, tr('cross_in'), 'var(--out)', 2, 'cross')}
      ${stat(holds.length, tr('hold_dates'), 'var(--warn)', 3, 'hold')}
    </div>
    ${payDueHtml(events, me, team)}
    ${nx ? `<div class="hero" data-open="${esc(nx.id)}">
      <div class="hero-top"><small>${tr('next_event')}</small><span class="h-c">${ic('clock', 's')}${countdown(nx)}</span></div>
      ${studioOf(nx) && (nx.kind === 'received' || nx.kind === 'given') ? `<div class="hero-stu">${esc(studioOf(nx))}</div>` : ''}
      <div class="hero-row"><div class="h-t">${esc(titleOf(nx))}</div><span class="hero-arr">${ic('chev', 's')}</span></div>
      <div class="h-m">${fmtDate(nx.date)}${nx.start ? ' · ' + t12(nx.start) : ''}${nx.venue ? ' · ' + esc(nx.venue) : ''}</div>
      ${heroQuick(nx)}
    </div>` : ''}
    ${upcoming7Html(ctx)}
    ${hisabHtml(ctx)}
    ${holds.length ? sec('Hold par Dates (Partners Alert)', holds.length > 3 ? '<button class="link" data-v="cross" data-cf="hold">Sab dekho</button>' : '') + list(holds.slice(0, 3), true, ctx) : ''}
    ${sec('Active Crossing (Jahan Jana Hai)', inc.length > 4 ? '<button class="link" data-v="cross">Sab dekho</button>' : '')}
    ${inc.length ? list(inc.slice(0, 4), true, ctx) : empty('swap', 'Abhi koi crossing nahi aayi')}`;
}

function heroQuick(e) {
  const ph = [e.clientPhone, e.assignedPhone, e.fromContact].map(x => telNum(findNumSafe(x))).find(x => x.replace(/\D/g, '').length >= 7) || '';
  const hasMap = e.venue || e.venueMap;
  if (!ph && !hasMap) return '';
  return `<div class="hero-q">${ph ? `<a class="hq" href="tel:${esc(ph)}">${ic('call', 's')}Call</a>` : ''}${hasMap ? `<a class="hq" target="_blank" rel="noopener" href="${esc(mapUrl(e.venue, e.venueMap))}">${ic('pin', 's')}Map</a>` : ''}</div>`;
}
const findNumSafe = x => { const m = String(x || '').match(/\+?\d[\d\s-]{6,}\d/); return m ? m[0] : ''; };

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
  return `<div class="seg">${b('all', tr('tab_all'), inn + out)}${b('in', tr('tab_mili'), inn)}${b('out', tr('tab_di'), out)}${b('hold', tr('tab_hold'), hd)}</div>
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
    const hasHire = l.some(e => hiresOf(e).length);
    const hasBlock = l.some(e => e.block);
    const hasOwn = l.some(e => !e.block && e.kind !== 'given' && phaseOf(e) !== 'hold' && !hiresOf(e).length);
    const dots = [hasOwn && 'var(--primary)', hasHold && 'var(--warn)', hasGiven && 'var(--out)', hasHire && '#0ea5e9', hasBlock && '#94a3b8'].filter(Boolean);
    cells += `<button class="day${dots.length ? ' busy' : ''}${hasBlock ? ' blocked' : ''}${k === t ? ' today' : ''}${k === calSel ? ' sel' : ''}" data-day="${k}">${d}${dots.length ? `<span class="dots">${dots.slice(0, 4).map(c => `<i style="background:${c}"></i>`).join('')}</span>` : ''}</button>`;
  }
  const sel = calSel ? sortUp(events.filter(e => e.date === calSel && live(e))) : [];
  const ym = ymd(new Date(y, m, 1)).slice(0, 7);
  const mon = sortUp(events.filter(e => e.date && e.date.slice(0, 7) === ym && live(e)));
  let n = 0, last = '';
  const monHtml = mon.length
    ? mon.map(e => { const hd = e.date !== last ? `<div class="dayhd">${fmtDate(e.date)}</div>` : ''; last = e.date; return hd + evItem(e, n++, true, false, ctx); }).join('')
    : empty('calm', 'Is mahine koi event ya crossing nahi');

  const now = new Date(), curMon = y === now.getFullYear() && m === now.getMonth();
  return `<div class="cal">
      <div class="cal-h">
        <button class="icon-btn" data-nav="-1" aria-label="Pichla mahina">${ic('left')}</button>
        <div class="cal-ht"><span>${MONTHS[m]} ${y}</span>${curMon ? '' : `<button type="button" class="cal-today-btn" data-nav="0">Today</button>`}</div>
        <button class="icon-btn" data-nav="1" aria-label="Agla mahina">${ic('right')}</button>
      </div>
      <div class="grid">${cells}</div>
      <div class="legend">
        <span><i style="background:var(--primary)"></i>Pakki</span>
        <span><i style="background:var(--warn)"></i>Hold</span>
        <span><i style="background:var(--out)"></i>Maine Di</span>
        <span><i style="background:#0ea5e9"></i>Hire</span>
        <span><i style="background:#94a3b8"></i>Date band</span>
      </div>
    </div>
    ${calSel ? sec(fmtDate(calSel), `<button class="btn-s fill" data-adddate="${calSel}">${ic('add', 's')}Add Event</button>`)
      + (sel.length ? list(sel, true, ctx) : `<div class="empty">${ic('check', 'big')}<div>Ye tareekh khali hai — booking ya hold nahi</div></div>`) : ''}
    ${sec(`${MONTHS[m]} ${y} ke Events (${mon.length})`)}${monHtml}`;
}

/* ================= Professional Khata View (Top Tabs + Clean Breakdown Hero) ================= */
function khRight(st) {
  const p = [];
  if (st.recv > 0 && st.owe > 0) {
    const nt = st.recv - st.owe;
    p.push(nt === 0
      ? `<span class="kl">Hisab barabar</span><b class="ok">Rs 0</b><small class="ks">Milna ${rs(st.recv)} · Dena ${rs(st.owe)}</small>`
      : `<span class="kl">${nt > 0 ? 'Net milna' : 'Net dena'}</span><b class="${nt > 0 ? 'warn' : 'bad'}">${rs(Math.abs(nt))}</b><small class="ks">Milna ${rs(st.recv)} − Dena ${rs(st.owe)}</small>`);
  } else if (st.recv > 0) {
    p.push(`<span class="kl">Milna baqi</span><b class="warn">${rs(st.recv)}</b>`);
  } else if (st.owe > 0) {
    p.push(`<span class="kl">Dena baqi</span><b class="bad">${rs(st.owe)}</b>`);
  } else if (st.upcoming > 0) {
    p.push(`<span class="kl">Upcoming</span><b style="color:var(--primary)">${st.upcoming} event</b>`);
  } else if (st.pend > 0) {
    p.push(`<span class="kl">Rate baqi</span><b class="warn">${st.pend} event</b>`);
  } else {
    p.push(`<span class="kl">Hisab</span><b class="ok">Saaf</b>`);
  }
  if (st.upRecv > 0 || st.upOwe > 0) {
    p.push(`<small class="ks">Aane wala: ${st.upRecv > 0 ? 'Milna ' + rs(st.upRecv) : ''}${st.upRecv > 0 && st.upOwe > 0 ? ' · ' : ''}${st.upOwe > 0 ? 'Dena ' + rs(st.upOwe) : ''}</small>`);
  }
  return p.join('');
}

const roleBadges = roles => [...roles].map(r => r === 'from' ? 'Crossing Mili' : r === 'to' ? 'Maine Di' : r === 'hired' ? 'Hire' : 'Client').join(' · ');

export function khataList(ctx, pre = null) {
  const { events, studios, me, team, qs, curKt } = ctx;
  const q = qs.khata.trim().toLowerCase(), kt = curKt;
  const L = khCat(kt, events, studios, me, team, pre).filter(o => !q || o.name.toLowerCase().includes(q) || (o.phone || '').includes(q));
  if (!L.length) {
    return empty('wallet', q ? 'Koi party nahi mili'
      : kt === 'studio' ? 'Abhi koi studio khata nahi. Crossing banayen ya "+ Naya Contact" dabayen.'
      : kt === 'hire' ? 'Abhi kisi ko hire nahi kiya. Event mein Hire section mein naam dalen.'
      : kt === 'client' ? 'Abhi koi client khata nahi. Apne Event mein client ka naam aur package dalen.'
      : 'Abhi koi khata entry nahi.');
  }
  return L.map((o, i) => `<button class="kcard" style="--i:${Math.min(i, 8)}" data-kh="${esc(o.key)}">
    <span class="avatar sm">${esc(o.name.charAt(0).toUpperCase())}</span>
    <div class="kb">
      <b>${esc(o.name)}</b>
      <small>${esc(roleBadges(o.roles))} · ${o.st.live} event${o.st.upcoming ? ` · ${o.st.upcoming} upcoming` : ''}</small>
    </div>
    <div class="kr">${khRight(o.st)}</div>
  </button>`).join('');
}

export function rKhata(ctx) {
  const { events, studios, me, team, curKt } = ctx;
  const allKh = khataData(events, studios, me, team);
  const kb = khataBreakdown(events, studios, me, team, allKh);
  const totalRecv = kb.studioRecv + kb.clientRecv;

  const badgeN = k => khCat(k, events, studios, me, team, allKh).filter(o => o.st.recv > 0 || o.st.owe > 0).length;
  const ktabs = KTAB.map(([k, l]) => {
    const label = k === 'studio' ? tr('kh_studios') : k === 'hire' ? tr('kh_hire') : k === 'client' ? tr('kh_clients') : tr('kh_all');
    const n = badgeN(k);
    return `<button data-ktab="${k}" class="${curKt === k ? 'on' : ''}">${label}${n ? `<b class="kn">${n}</b>` : ''}</button>`;
  }).join('');

  return `<div class="ktabs top" id="ktabs">${ktabs}</div>
    <div class="big kh-hero">
      <div class="big-top">
        <small>${tr('kh_hero_lbl')}</small>
        <button class="big-btn" data-act="summary">${ic('chart', 's')}${tr('kh_summary_btn')}</button>
      </div>
      <b>${rs(totalRecv)}</b>
      <div class="kh-hero-grid">
        <div><span>${tr('kh_studio_recv')}</span><b style="color:#fde68a">${rs(kb.studioRecv)}</b></div>
        <div><span>${tr('kh_client_rem')}</span><b style="color:#a7f3d0">${rs(kb.clientRecv)}</b></div>
        <div><span>${tr('kh_hire_owe')}</span><b style="color:#fecdd3">${rs(kb.hireOwe)}</b></div>
      </div>
      ${kb.studioOwe > 0 ? `<div class="kh-hero-foot">Studios ko Dena Baqi (Maine Di): <b>${rs(kb.studioOwe)}</b></div>` : ''}
      ${kb.upcomingCount > 0 ? `<div class="kh-hero-foot">${kb.upcomingCount} upcoming event(s) — date guzarne ke baad khate mein debit honge</div>` : ''}
    </div>
    <div class="kh-toolbar">
      ${searchBar(ctx.qs.khata, 'Studio, hire ya client dhoondein')}
      <button class="btn-s fill kh-add-btn" data-act="newst">${ic('add', 's')}Naya</button>
    </div>
    <div id="lst">${khataList(ctx, allKh)}</div>`;
}
