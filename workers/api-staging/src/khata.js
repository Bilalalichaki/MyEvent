/**
 * Server-side Payment & Khata (Ledger) helpers matching MyEvent js/model.js & js/ledger.js
 * Strictly restricted to Owner / Studio Partner / Admin (Monitors get 403).
 */

import { ApiError, normalizeEmail } from './rbac.js';

export function todayYmd(now = new Date()) {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isLiveEvent(e) {
  return (e.phase || 'confirmed') !== 'cancelled' && !(e.status === 'declined' && e.kind !== 'personal');
}

export function payOK(e, todayStr = todayYmd()) {
  return !e.date || (e.date < todayStr && !!e.happened);
}

export function payTx(e, target, idx = null) {
  return (e.payments || []).filter(
    p => p.target === target && (idx === null || idx === undefined || Number(p.targetIdx) === Number(idx))
  );
}

export function incomeTotal(e) {
  if (e.kind === 'given') return Number(e.clientTotal) || 0;
  return Number(e.total) || Number(e.crossFee) || 0;
}

export function incomeGot(e) {
  const tot = incomeTotal(e);
  if (e.kind === 'given') {
    const txs = payTx(e, 'client').reduce((s, p) => s + (Number(p.amount) || 0), 0);
    return e.paid ? Math.max(tot, txs) : txs;
  }
  const target = e.kind === 'received' ? 'studio_in' : 'client';
  const txs = payTx(e, target).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const base = Math.max(txs, Number(e.advance) || 0);
  return e.paid ? Math.max(tot, base) : base;
}

export const incomeDue = e => Math.max(0, incomeTotal(e) - incomeGot(e));

export function crossOutTotal(e) {
  return e.kind === 'given' ? (Number(e.crossFee) || 0) : 0;
}

export function crossOutPaid(e) {
  if (e.kind !== 'given') return 0;
  const tot = crossOutTotal(e);
  const txs = payTx(e, 'studio_out').reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const base = Math.max(txs, Number(e.advance) || 0);
  return e.feePaid ? Math.max(tot, base) : base;
}

export const crossOutDue = e => Math.max(0, crossOutTotal(e) - crossOutPaid(e));

export function hirePaid(e, idx, h) {
  const item = h || (e.hires || [])[idx] || {};
  const fee = Number(item.fee) || 0;
  const txs = payTx(e, 'hire', idx).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const base = Math.max(txs, Number(item.advance) || 0);
  return item.paid ? Math.max(fee, base) : base;
}

export function hireDue(e, idx, h) {
  const item = h || (e.hires || [])[idx] || {};
  return Math.max(0, (Number(item.fee) || 0) - hirePaid(e, idx, item));
}

export function applyPaymentToEvent(ev, body, actor, nowIso = new Date().toISOString()) {
  const amount = Number(body && body.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ApiError(400, 'invalid_amount', 'Payment amount must be a positive number');
  }
  const target = String((body && body.target) || (ev.kind === 'given' ? 'studio_out' : ev.kind === 'received' ? 'studio_in' : 'client')).trim();
  if (!['client', 'studio_in', 'studio_out', 'hire'].includes(target)) {
    throw new ApiError(400, 'invalid_target', 'target must be client, studio_in, studio_out, or hire');
  }
  const targetIdx = target === 'hire' ? (Number(body && body.targetIdx) || 0) : null;
  if (target === 'hire' && (!Array.isArray(ev.hires) || !ev.hires[targetIdx])) {
    throw new ApiError(400, 'invalid_hire_index', 'Referenced hire entry does not exist on this event');
  }

  const payments = [...(ev.payments || [])];
  if (payments.length >= 200) {
    throw new ApiError(400, 'payments_limit', 'Maximum 200 payment transactions per event reached');
  }

  const newTx = {
    id: String((body && body.id) || `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`),
    target,
    targetIdx,
    amount,
    date: String((body && body.date) || nowIso.slice(0, 10)).slice(0, 30),
    method: String((body && body.method) || 'Cash').slice(0, 40),
    note: String((body && body.note) || '').slice(0, 300),
    batch: String((body && body.batch) || '').slice(0, 80),
    batchAmt: Number(body && body.batchAmt) || 0,
    by: normalizeEmail(actor.email),
    byName: String(actor.name || actor.email).slice(0, 120)
  };
  payments.push(newTx);

  return recomputeEventPaymentTotals({ ...ev, payments, updatedAt: nowIso }, target, targetIdx);
}

export function removePaymentFromEvent(ev, payId, nowIso = new Date().toISOString()) {
  const tx = (ev.payments || []).find(p => p.id === payId);
  if (!tx) {
    throw new ApiError(404, 'payment_not_found', 'Payment transaction not found');
  }
  const payments = (ev.payments || []).filter(p => p.id !== payId);
  return recomputeEventPaymentTotals({ ...ev, payments, updatedAt: nowIso }, tx.target, tx.targetIdx);
}

function recomputeEventPaymentTotals(ev, target, targetIdx) {
  const sumFor = (tg, ix = null) =>
    (ev.payments || [])
      .filter(p => p.target === tg && (ix === null || Number(p.targetIdx) === Number(ix)))
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);

  const next = { ...ev };
  if (target === 'hire') {
    const idx = Number(targetIdx) || 0;
    const h = (next.hires || [])[idx] || {};
    const tot = Number(h.fee) || 0;
    const paidSum = sumFor('hire', idx);
    next.hires = (next.hires || []).map((item, i) =>
      i === idx ? { ...item, advance: paidSum, paid: tot > 0 ? paidSum >= tot : !!item.paid } : item
    );
  } else if (target === 'studio_out') {
    const tot = crossOutTotal(next);
    const paidSum = sumFor('studio_out');
    next.advance = paidSum;
    next.feePaid = tot > 0 ? paidSum >= tot : false;
  } else if (target === 'client' && next.kind === 'given') {
    const tot = incomeTotal(next);
    const paidSum = sumFor('client');
    next.paid = tot > 0 ? paidSum >= tot : false;
  } else {
    const tot = incomeTotal(next);
    const paidSum = sumFor(target);
    next.advance = paidSum;
    next.paid = tot > 0 ? paidSum >= tot : false;
  }
  return next;
}

export function computeKhataSummary(events, todayStr = todayYmd()) {
  const summary = {
    liveEvents: 0,
    confirmedDebitEvents: 0,
    upcomingEvents: 0,
    incomeTotal: 0,
    incomeReceived: 0,
    incomeDue: 0,
    upcomingIncomeDue: 0,
    crossingOutTotal: 0,
    crossingOutPaid: 0,
    crossingOutDue: 0,
    hireTotal: 0,
    hirePaid: 0,
    hireDue: 0,
    upcomingPayableDue: 0,
    items: []
  };

  for (const ev of events) {
    if (ev.deletedAt || !isLiveEvent(ev)) continue;
    if ((ev.phase || 'confirmed') === 'hold') continue;
    summary.liveEvents++;

    const debited = payOK(ev, todayStr);
    const incTot = incomeTotal(ev);
    const incGot = incomeGot(ev);
    const incRem = incomeDue(ev);

    const outTot = crossOutTotal(ev);
    const outPd = crossOutPaid(ev);
    const outRem = crossOutDue(ev);

    const hires = ev.hires || [];
    const hTot = hires.reduce((s, h) => s + (Number(h.fee) || 0), 0);
    const hPd = hires.reduce((s, h, i) => s + hirePaid(ev, i, h), 0);
    const hRem = hires.reduce((s, h, i) => s + hireDue(ev, i, h), 0);

    if (debited) {
      summary.confirmedDebitEvents++;
      summary.incomeTotal += incTot;
      summary.incomeReceived += incGot;
      summary.incomeDue += incRem;
      summary.crossingOutTotal += outTot;
      summary.crossingOutPaid += outPd;
      summary.crossingOutDue += outRem;
      summary.hireTotal += hTot;
      summary.hirePaid += hPd;
      summary.hireDue += hRem;
    } else {
      summary.upcomingEvents++;
      summary.upcomingIncomeDue += incRem;
      summary.upcomingPayableDue += outRem + hRem;
    }

    summary.items.push({
      eventId: ev.id,
      title: ev.title,
      date: ev.date,
      kind: ev.kind,
      debited,
      incomeTotal: incTot,
      incomeReceived: incGot,
      incomeDue: incRem,
      payableDue: outRem + hRem
    });
  }

  summary.totalReceivableDue = summary.incomeDue;
  summary.totalPayableDue = summary.crossingOutDue + summary.hireDue;
  summary.netBalance = summary.totalReceivableDue - summary.totalPayableDue;
  return summary;
}
