import { today, dayDiff, t12, findNum, normPhone } from './utils.js';

export const hiresOf = e => (e.hires && e.hires.length)
  ? e.hires
  : (e.hiredName ? [{ name: e.hiredName, phone: e.hiredPhone || '', fee: e.hiredFee || 0, advance: 0, paid: !!e.hiredPaid }] : []);

const VALID_KINDS = new Set(['personal', 'received', 'given']);
const VALID_PHASES = new Set(['confirmed', 'hold', 'cancelled']);

export const norm = e => {
  const k = e.kind === 'crossing' ? 'given' : (e.kind || 'personal');
  const ph = e.phase || 'confirmed';
  return {
  ...e,
  kind: VALID_KINDS.has(k) ? k : 'personal',
  phase: VALID_PHASES.has(ph) ? ph : 'confirmed',
  watchers: e.watchers || [],
  teamEmails: e.teamEmails || [],
  payments: Array.isArray(e.payments) ? e.payments : [],
  total: Number(e.total) || 0,
  clientTotal: Number(e.clientTotal) || 0,
  advance: Number(e.advance) || 0,
  paid: !!e.paid,
  crossFee: Number(e.crossFee) || 0,
  feePaid: !!e.feePaid,
  studio: e.studio || '',
  hires: hiresOf(e).map(h => ({
    name: h.name || '',
    phone: h.phone || '',
    type: ['photo', 'video', 'drone'].includes(h.type) ? h.type : '',
    fee: Number(h.fee) || 0,
    advance: Number(h.advance) || 0,
    paid: !!h.paid
  })),
  programs: e.programs || [],
  services: e.services || {},
  gender: e.gender || {},
  clientPhone: e.clientPhone || '',
  groom: e.groom || '',
  bride: e.bride || '',
  happened: e.happened === true || !!e.paid,
  deletedAt: e.deletedAt || ''
  };
};

export const phaseOf = e => e.phase || 'confirmed';
export const titleOf = e => e.title || e.type || 'Event';
export const isMine = (e, me) => !!me && e.ownerEmail === me.email;

/* Dono partners (owner + team) edit, hold, pay aur delete kar sakte hain */
export const isStudioPartner = (e, me, team = []) => {
  if (!me) return false;
  if (e.ownerEmail === me.email) return true;
  if ((e.teamEmails || []).includes(me.email)) return true;
  if (team.some(t => t.email === e.ownerEmail) && e.inviteeEmail !== me.email) return true;
  return false;
};

export const canEdit = (e, me, team = []) => isStudioPartner(e, me, team);
export const canDelete = (e, me, team = []) => isStudioPartner(e, me, team);

export const isIn = (e, me) => e.kind === 'received'
  ? isMine(e, me) || isStudioPartner(e, me)
  : (!!me && e.inviteeEmail === me.email && !isMine(e, me));

export const isOut = (e, me, team = []) => isStudioPartner(e, me, team) && e.kind === 'given';
export const isPersonal = (e, me, team = []) => isStudioPartner(e, me, team) && e.kind === 'personal';
export const isTeam = (e, me, team = []) => !isStudioPartner(e, me, team) && !isIn(e, me);

export const live = e => phaseOf(e) !== 'cancelled' && !(e.status === 'declined' && e.kind !== 'personal');
export const pendingIn = (e, me) => !!me && e.inviteeEmail === me.email && !isMine(e, me) && live(e) && (!e.status || e.status === 'pending');
export const attending = (e, me, team = []) => isPersonal(e, me, team) || isStudioPartner(e, me, team) || (isIn(e, me) && e.status === 'accepted');
export const canPhase = (e, me, team = []) => isStudioPartner(e, me, team) || (isIn(e, me) && e.status === 'accepted');

export const nameOf = (e, me) => (me && e.ownerEmail === me.email) ? 'Aap' : (e.ownerName || e.ownerEmail);
export const studioOf = e => ((e.kind === 'received' ? e.fromName : e.studio) || '').trim();
export const crewOf = e => [...hiresOf(e).map(h => h.name).filter(Boolean), ...(e.assigned ? [e.assigned] : [])];
export const svcOf = e => {
  const L = e.kind === 'personal' ? (e.programs || []) : [e.services || {}];
  const f = k => L.some(p => p[k]);
  return [f('photo') && 'Photo', f('video') && 'Video', f('drone') && 'Drone', f('male') && 'Male', f('female') && 'Female'].filter(Boolean);
};

export const VERB = { personal: 'ne event dala', received: 'ne crossing li', given: 'ne crossing di' };

/* Khata debit rule: jab tak event ki tareekh guzar na jaye aur "Hua" confirm na ho, khate mein debit nahi hoga */
export const payOK = e => !e.date || (e.date < today() && !!e.happened);

/* ================= Payment Ledger Helpers ================= */
export const payTx = (e, target, idx = null) => (e.payments || []).filter(p =>
  p.target === target && (idx === null || idx === undefined || Number(p.targetIdx) === Number(idx))
);

export const isPaid = (e, me, team = []) => isStudioPartner(e, me, team)
  ? !!e.paid
  : !!(me && e.paidBy && e.paidBy[me.email]);

/* Client / Received Crossing Income Side (KABHI hire kharcha is se minus nahi hota) */
export function incomeTotal(e) {
  if (e.kind === 'given') return Number(e.clientTotal) || 0;
  return Number(e.total) || Number(e.crossFee) || 0;
}

export function incomeGot(e, me, team = []) {
  const tot = incomeTotal(e);
  if (e.kind === 'given') {
    const txs = payTx(e, 'client').reduce((s, p) => s + (Number(p.amount) || 0), 0);
    return e.paid ? Math.max(tot, txs) : txs;
  }
  const target = e.kind === 'received' ? 'studio_in' : 'client';
  const txs = payTx(e, target).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const base = Math.max(txs, Number(e.advance) || 0);
  return isPaid(e, me, team) ? Math.max(tot, base) : base;
}

export const incomeDue = (e, me, team = []) => Math.max(0, incomeTotal(e) - incomeGot(e, me, team));

/* Given Crossing Payable Side (Third-party Studio) */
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

/* Hire / Crew Payable Side */
export function hirePaid(e, idx, h) {
  const item = h || hiresOf(e)[idx] || {};
  const fee = Number(item.fee) || 0;
  const txs = payTx(e, 'hire', idx).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const base = Math.max(txs, Number(item.advance) || 0);
  return item.paid ? Math.max(fee, base) : base;
}

export function hireDue(e, idx, h) {
  const item = h || hiresOf(e)[idx] || {};
  return Math.max(0, (Number(item.fee) || 0) - hirePaid(e, idx, item));
}

export const got = (e, me, team = []) => incomeGot(e, me, team);
export const due = (e, me, team = []) => incomeDue(e, me, team);

export const isUp = e => !e.date || e.date >= today();
export const key = e => e.date ? e.date + ' ' + (e.start || '00:00') : '9999';
export const sortUp = l => [...l].sort((a, b) => key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
export const sortDesc = l => [...l].sort((a, b) => key(a) < key(b) ? 1 : key(a) > key(b) ? -1 : 0);
export const split = l => ({
  up: sortUp(l.filter(e => live(e) && isUp(e))),
  past: sortDesc(l.filter(e => live(e) && !isUp(e))),
  off: sortDesc(l.filter(e => !live(e)))
});

export const hay = e => [
  e.title, e.type, e.venue, e.client, e.clientPhone, e.groom, e.bride, e.assigned, e.assignedPhone,
  e.fromName, e.fromContact, e.ownerName, e.studio,
  (e.programs || []).map(p => p.name).join(' '),
  hiresOf(e).map(h => h.name + ' ' + (h.phone || '')).join(' ')
].join(' ').toLowerCase();

export function overlap(a, b) {
  if (!a.start || !b.start) return true;
  const e1 = a.end || '23:59', e2 = b.end || '23:59';
  return a.start < e2 && b.start < e1;
}

export function crewClashes(events, date, start, end, excludeId, name, phone = '') {
  if (!date || (!name && !phone)) return [];
  const kn = String(name || '').trim().toLowerCase();
  const kp = normPhone(phone);
  return events.filter(ev => {
    if (ev.id === excludeId || ev.date !== date || !live(ev)) return false;
    if (!overlap({ start, end }, ev)) return false;
    return hiresOf(ev).some(h => {
      const hn = String(h.name || '').trim().toLowerCase();
      const hp = normPhone(h.phone);
      return (kn && hn === kn) || (kp.length >= 7 && hp === kp);
    }) || (ev.kind === 'given' && kn && String(ev.assigned || '').trim().toLowerCase() === kn);
  });
}

export function countdown(e) {
  if (!e.date) return '';
  const n = dayDiff(e);
  if (n < 0) return 'Guzar gaya';
  if (n === 0) {
    if (e.start) {
      const ms = new Date(`${e.date}T${e.start}`) - Date.now();
      if (ms > 0) {
        const h = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4);
        return h ? `${h}h ${m}m baqi` : `${m}m baqi`;
      }
    }
    return 'Aaj hai';
  }
  return n === 1 ? 'Kal' : `${n} din baqi`;
}

export function clientPhoneOf(e) {
  return e.clientPhone || findNum(e.client);
}
