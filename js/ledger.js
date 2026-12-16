import { MS, MONTHS, findNum, fmtDate, rs, today } from './utils.js';
import {
  crossOutDue, crossOutPaid, crossOutTotal, hireDue, hirePaid, hiresOf,
  incomeDue, incomeGot, incomeTotal, isIn, isStudioPartner,
  live, payOK, phaseOf, studioOf, titleOf
} from './model.js';

export const ACCP = [['month', 'Is mahine'], ['prev', 'Pichla mahina'], ['year', 'Is saal'], ['all', 'Sab']];

export const KROLE = {
  from: 'Crossing Mili (Studio)',
  to: 'Crossing Di (Studio)',
  hired: 'Hire Kiya (Crew)',
  client: 'Client Booking'
};

export const khKey = n => String(n || '').trim().toLowerCase();

export const ymOf = (back = 0) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - back);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
};

export function khStat(o, me, team = []) {
  const st = {
    live: 0, cancel: 0, hold: 0, upcoming: 0,
    recv: 0, recvGot: 0, upRecv: 0, upOwe: 0,
    owe: 0, owePaid: 0,
    pend: 0
  };
  o.items.forEach(({ e, role, idx }) => {
    if (!live(e)) { st.cancel++; return; }
    st.live++;
    const ph = phaseOf(e);
    if (ph === 'hold') { st.hold++; return; }

    /* Jab tak event date na guzray aur "Hua" confirm na ho, khate mein debit nahi hoga */
    if (!payOK(e)) {
      st.upcoming++;
      if (role === 'hired') st.upOwe += hireDue(e, idx, hiresOf(e)[idx] || {});
      else if (role === 'to') st.upOwe += crossOutDue(e);
      else st.upRecv += incomeDue(e, me, team);
      return;
    }

    if (role === 'hired') {
      const h = hiresOf(e)[idx] || {};
      const fee = Number(h.fee) || 0;
      const pd = hirePaid(e, idx, h);
      const rem = hireDue(e, idx, h);
      st.owePaid += pd;
      if (rem > 0) st.owe += rem;
      else if (!fee && !h.paid) st.pend++;
      return;
    }

    if (role === 'to') {
      const fee = crossOutTotal(e);
      const pd = crossOutPaid(e);
      const rem = crossOutDue(e);
      st.owePaid += pd;
      if (rem > 0) st.owe += rem;
      else if (!fee && !e.feePaid) st.pend++;
      return;
    }

    /* role === 'from' (Studio Receivable) ya 'client' (Client Receivable) */
    const tot = incomeTotal(e);
    const gt = incomeGot(e, me, team);
    const rem = incomeDue(e, me, team);
    st.recvGot += gt;
    if (rem > 0) st.recv += rem;
    else if (!tot && !(e.paid || (me && e.paidBy && e.paidBy[me.email]))) st.pend++;
  });
  st.net = st.recv - st.owe;
  return st;
}

export function khataData(events, studios, me, team = []) {
  const map = new Map();
  for (const x of studios) {
    const k = khKey(x.name);
    if (k && !map.has(k)) {
      map.set(k, { key: k, name: x.name.trim(), phone: x.phone || '', roles: new Set([x.role || 'from']), items: [], sid: x.id, lastFee: 0 });
    }
  }
  const add = (name, phone, role, e, idx, feeHint = 0) => {
    name = String(name || '').trim();
    if (!name) return;
    const k = khKey(name);
    let o = map.get(k);
    if (!o) {
      o = { key: k, name, phone: '', roles: new Set(), items: [], lastFee: 0 };
      map.set(k, o);
    }
    if (phone && !o.phone) o.phone = phone;
    if (feeHint > 0 && !o.lastFee) o.lastFee = feeHint;
    o.roles.add(role);
    o.items.push({ e, role, idx });
  };

  for (const e of events) {
    if (isStudioPartner(e, me, team)) {
      if (e.kind === 'received') {
        const st = studioOf(e);
        if (st) add(st, findNum(e.fromContact || '') || e.fromContact || '', 'from', e, null, e.total || e.crossFee || 0);
      }
      if (e.kind === 'personal' && e.client) {
        add(e.client, e.clientPhone || findNum(e.client), 'client', e, null, e.total || 0);
      }
      if (e.kind === 'given') {
        if (e.assigned) add(e.assigned, e.assignedPhone || '', 'to', e, null, e.crossFee || 0);
        if (e.client && (e.clientTotal > 0)) add(e.client, e.clientPhone || findNum(e.client), 'client', e, null, e.clientTotal);
      }
      hiresOf(e).forEach((h, i) => add(h.name, h.phone, 'hired', e, i, h.fee || 0));
    } else if (isIn(e, me)) {
      add(e.ownerName || e.ownerEmail, '', 'from', e, null, e.total || e.crossFee || 0);
    }
  }

  const L = [...map.values()];
  L.forEach(o => {
    o.items.sort((a, b) => (b.e.date || '') < (a.e.date || '') ? -1 : 1);
    o.st = khStat(o, me, team);
  });
  return L.sort((a, b) => (b.st.owe + b.st.recv) - (a.st.owe + a.st.recv) || a.name.localeCompare(b.name));
}

/* Tabs top par: Studios | Hire | Clients | Sab */
export const KTAB = [['studio', 'Studios'], ['hire', 'Hire'], ['client', 'Clients'], ['all', 'Sab']];
export const KGRP = {
  studio: ['from', 'to'],
  hire: ['hired'],
  client: ['client'],
  all: ['from', 'to', 'hired', 'client']
};

export function khCat(k, events, studios, me, team = [], pre = null) {
  const g = KGRP[k] || KGRP.studio, out = [];
  const all = pre || khataData(events, studios, me, team);
  for (const o of all) {
    const items = o.items.filter(x => g.includes(x.role));
    if (!items.length && !((k === 'studio' || k === 'all') && o.sid && !o.items.length)) continue;
    out.push({ ...o, items, st: khStat({ items }, me, team) });
  }
  return out.sort((a, b) => (b.st.owe + b.st.recv) - (a.st.owe + a.st.recv) || a.name.localeCompare(b.name));
}

/* Hero card ke liye alag alag balances (Studio Receivable vs Client Remaining vs Hire Payable) */
export function khataBreakdown(events, studios, me, team = [], pre = null) {
  const all = pre || khataData(events, studios, me, team);
  const stud = khCat('studio', events, studios, me, team, all);
  const hire = khCat('hire', events, studios, me, team, all);
  const cli = khCat('client', events, studios, me, team, all);
  return {
    studioRecv: stud.reduce((s, o) => s + o.st.recv, 0),
    studioOwe: stud.reduce((s, o) => s + o.st.owe, 0),
    clientRecv: cli.reduce((s, o) => s + o.st.recv, 0),
    hireOwe: hire.reduce((s, o) => s + o.st.owe, 0),
    upcomingCount: stud.reduce((s, o) => s + o.st.upcoming, 0) + cli.reduce((s, o) => s + o.st.upcoming, 0)
  };
}

export function acct(events, inP, me, team = []) {
  const r = { earn: 0, got: 0, cost: 0, paid: 0, n: 0, due: 0, owe: 0 };
  events.filter(e => isStudioPartner(e, me, team) && live(e) && phaseOf(e) !== 'hold' && payOK(e) && inP(e)).forEach(e => {
    r.n++;
    const inc = incomeTotal(e);
    const gt = incomeGot(e, me, team);
    const remIn = incomeDue(e, me, team);
    r.earn += inc;
    r.got += Math.min(inc || gt, gt);
    r.due += remIn;

    if (e.kind === 'given') {
      const c = crossOutTotal(e);
      const pd = crossOutPaid(e);
      r.cost += c;
      r.paid += Math.min(c || pd, pd);
      r.owe += crossOutDue(e);
    }

    hiresOf(e).forEach((h, i) => {
      const f = Number(h.fee) || 0;
      const pd = hirePaid(e, i, h);
      r.cost += f;
      r.paid += Math.min(f || pd, pd);
      r.owe += hireDue(e, i, h);
    });
  });
  return r;
}

export function sixMonthSeries(events, me, team = []) {
  const out = [];
  for (let b = 5; b >= 0; b--) {
    const ym = ymOf(b);
    const a = acct(events, e => !!e.date && e.date.slice(0, 7) === ym, me, team);
    out.push({
      ym,
      label: MS[Number(ym.slice(5)) - 1],
      fullLabel: MONTHS[Number(ym.slice(5)) - 1] + ' ' + ym.slice(0, 4),
      earn: a.earn,
      cost: a.cost,
      profit: a.earn - a.cost
    });
  }
  return out;
}

export function partySuggestions(events, studios, me, team = []) {
  return khataData(events, studios, me, team).map(o => ({
    name: o.name,
    phone: o.phone || '',
    roles: [...o.roles],
    lastFee: o.lastFee || 0,
    count: o.items.length
  }));
}

export function recentVenues(events) {
  const seen = new Map();
  for (const e of events) {
    const v = String(e.venue || '').trim();
    if (!v) continue;
    const k = v.toLowerCase();
    seen.set(k, { name: v, count: (seen.get(k)?.count || 0) + 1 });
  }
  return [...seen.values()].sort((a, b) => b.count - a.count).map(x => x.name).slice(0, 20);
}

export function formatKhataStatement(o, me, team = []) {
  const studio = (me && me.studio) ? me.studio : 'MyEvent Studio';
  const lines = [
    `*${studio} — Khata Statement*`,
    `Party: *${o.name}*${o.phone ? ' (' + o.phone + ')' : ''}`,
    `Date: ${fmtDate(today())}`,
    ''
  ];
  const liveItems = o.items.filter(({ e }) => live(e) && phaseOf(e) !== 'hold' && payOK(e));
  if (!liveItems.length) {
    lines.push('Abhi koi due event nahi.');
  } else {
    liveItems.forEach(({ e, role, idx }, n) => {
      const dt = e.date ? fmtDate(e.date) : 'Tareekh tay nahi';
      let tot = 0, paid = 0, rem = 0, tag = '';
      if (role === 'hired') {
        const h = hiresOf(e)[idx] || {};
        tot = Number(h.fee) || 0; paid = hirePaid(e, idx, h); rem = hireDue(e, idx, h);
        tag = 'Hire';
      } else if (role === 'to') {
        tot = crossOutTotal(e); paid = crossOutPaid(e); rem = crossOutDue(e);
        tag = 'Maine Di';
      } else {
        tot = incomeTotal(e); paid = incomeGot(e, me, team); rem = incomeDue(e, me, team);
        tag = role === 'from' ? 'Crossing' : 'Event';
      }
      lines.push(`${n + 1}. *${titleOf(e)}* [${tag}]`);
      lines.push(`   ${dt}${e.venue ? ' · ' + e.venue : ''}`);
      lines.push(`   Kul: ${rs(tot)} | Ada: ${rs(paid)} | Baqi: *${rs(rem)}*`);
    });
  }
  lines.push('');
  if (o.st.recv > 0) lines.push(`*Kul Milna Baqi:* ${rs(o.st.recv)}`);
  if (o.st.owe > 0) lines.push(`*Kul Dena Baqi:* ${rs(o.st.owe)}`);
  if (o.st.recv === 0 && o.st.owe === 0) lines.push('*Hisab Saaf Hai*');
  return lines.join('\n');
}
