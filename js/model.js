import { today, dayDiff, t12, findNum, normPhone } from './utils.js';

export const hiresOf = e => (e.hires && e.hires.length)
  ? e.hires
  : (e.hiredName ? [{ name: e.hiredName, phone: e.hiredPhone || '', fee: e.hiredFee || 0, advance: 0, paid: !!e.hiredPaid }] : []);

const VALID_KINDS = new Set(['personal', 'received', 'given']);
const VALID_PHASES = new Set(['confirmed', 'hold', 'cancelled']);
const str = v => (v == null ? '' : String(v));

const normHire = h => {
  const types = Array.isArray(h.types) ? h.types.filter(t => ['photo', 'video', 'drone'].includes(t)) : (['photo', 'video', 'drone'].includes(h.type) ? [h.type] : []);
  return {
    name: str(h.name),
    phone: str(h.phone),
    type: types[0] || (['photo', 'video', 'drone'].includes(h.type) ? h.type : ''),
    types,
    male: !!h.male,
    female: !!h.female,
    fee: Number(h.fee) || 0,
    advance: Number(h.advance) || 0,
    paid: !!h.paid
  };
};

export const norm = e => {
  const k = e.kind === 'crossing' ? 'given' : (e.kind || 'personal');
  const ph = e.phase || 'confirmed';
  const st = ['pending', 'accepted', 'declined'].includes(e.status) ? e.status : '';
  return {
    id: str(e.id),
    title: str(e.title),
    type: str(e.type),
    block: !!e.block,
    date: str(e.date),
    start: str(e.start),
    end: str(e.end),
    venue: str(e.venue),
    venueMap: str(e.venueMap),
    groom: str(e.groom),
    bride: str(e.bride),
    brideSide: !!e.brideSide,
    groomSide: !!e.groomSide,
    client: str(e.client),
    clientPhone: str(e.clientPhone),
    kind: VALID_KINDS.has(k) ? k : 'personal',
    ownerEmail: str(e.ownerEmail).toLowerCase(),
    ownerName: str(e.ownerName),
    assigned: str(e.assigned),
    assignedPhone: str(e.assignedPhone),
    fromName: str(e.fromName),
    fromContact: str(e.fromContact),
    inviteeEmail: str(e.inviteeEmail).toLowerCase(),
    status: st,
    notes: str(e.notes),
    checks: (e.checks && typeof e.checks === 'object' && !Array.isArray(e.checks)) ? e.checks : {},
    remind: e.remind !== false,
    total: Number(e.total) || 0,
    clientTotal: Number(e.clientTotal) || 0,
    advance: Number(e.advance) || 0,
    crossFee: Number(e.crossFee) || 0,
    payments: Array.isArray(e.payments) ? e.payments : [],
    programs: Array.isArray(e.programs) ? e.programs : [],
    services: (e.services && typeof e.services === 'object' && !Array.isArray(e.services)) ? e.services : {},
    gender: (e.gender && typeof e.gender === 'object' && !Array.isArray(e.gender)) ? e.gender : {},
    hires: hiresOf(e).map(normHire),
    hiredName: '',
    hiredPhone: '',
    hiredFee: 0,
    hiredPaid: false,
    phase: VALID_PHASES.has(ph) ? ph : 'confirmed',
    holdUntil: str(e.holdUntil),
    watchers: Array.isArray(e.watchers) ? e.watchers : [],
    studio: str(e.studio),
    paid: !!e.paid,
    feePaid: !!e.feePaid,
    paidBy: (e.paidBy && typeof e.paidBy === 'object' && !Array.isArray(e.paidBy)) ? e.paidBy : {},
    cancelledAt: str(e.cancelledAt),
    happened: e.happened === true || (e.happened !== false && !!e.paid && (!str(e.date) || str(e.date) < today())),
    deletedAt: str(e.deletedAt),
    deletedBy: str(e.deletedBy),
    lastBy: str(e.lastBy).toLowerCase(),
    lastByName: str(e.lastByName),
    createdBy: str(e.createdBy),
    createdByName: str(e.createdByName),
    createdAt: str(e.createdAt),
    updatedAt: str(e.updatedAt),
    teamEmails: Array.isArray(e.teamEmails) ? e.teamEmails.filter(Boolean).map(x => String(x).toLowerCase()) : [],
    members: Array.isArray(e.members) ? e.members.filter(Boolean).map(x => String(x).toLowerCase()) : []
  };
};

export const sanitizeEvent = norm;
export const sideLabel = e => [e && e.brideSide && 'Bride Side', e && e.groomSide && 'Groom Side'].filter(Boolean).join(' · ');

export const phaseOf = e => e.phase || 'confirmed';
export const titleOf = e => e.title || e.type || 'Event';
export const isMine = (e, me) => !!me && e.ownerEmail === me.email;

/* Owner aur team edit, hold aur pay kar sakte hain; delete sirf owner. */
export const isStudioPartner = (e, me, team = []) => {
  if (!me) return false;
  if (e.ownerEmail === me.email) return true;
  if ((e.teamEmails || []).includes(me.email)) return true;
  if (team.some(t => t.email === e.ownerEmail) && e.inviteeEmail !== me.email) return true;
  return false;
};

export const canEdit = (e, me, team = []) => isStudioPartner(e, me, team);
export const canDelete = (e, me) => isMine(e, me);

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

/* Kis ne event/crossing li: team member ne li ho to uska naam, warna Aap / owner ka naam */
export const actorOf = (e, me) => (e.createdByName && e.createdBy && (!me || e.createdBy !== me.email)) ? e.createdByName : nameOf(e, me);
export const nameOf = (e, me) => (me && e.ownerEmail === me.email) ? 'Aap' : (e.ownerName || e.ownerEmail);
export const studioOf = e => ((e.kind === 'received' ? e.fromName : e.studio) || '').trim();
export const crewOf = e => [...hiresOf(e).map(h => h.name).filter(Boolean), ...(e.assigned ? [e.assigned] : [])];
export const svcOf = e => {
  const L = e.kind === 'personal' ? (e.programs || []) : [e.services || {}, e.gender || {}];
  const hs = hiresOf(e);
  const f = k => L.some(p => p[k]) || hs.some(h => h[k] || h.type === k || (Array.isArray(h.types) && h.types.includes(k)));
  return [f('photo') && 'Photo', f('video') && 'Video', f('drone') && 'Drone', f('male') && 'Male', f('female') && 'Female'].filter(Boolean);
};

/* Kis ne kya kiya: asli actor (createdBy = login email, rules se verify) ka naam; purane records mein actor unknown ho to naam nahi banaya jata */
const ACT = {
  ur: { who: { personal: 'ne event dala', received: 'ne crossing li', given: 'ne crossing di' }, anon: { personal: 'Event dala gaya', received: 'Crossing li gayi', given: 'Crossing di gayi' } },
  en: { who: { personal: 'added the event', received: 'received the crossing', given: 'sent the crossing' }, anon: { personal: 'Event added', received: 'Crossing received', given: 'Crossing sent' } }
};
export const actionText = (e, lang = 'ur') => {
  const L = ACT[lang === 'en' ? 'en' : 'ur'], k = ACT.ur.who[e.kind] ? e.kind : 'personal';
  const n = e.createdBy && e.createdByName ? String(e.createdByName).trim() : '';
  return n ? { name: n, text: L.who[k] } : { name: '', text: L.anon[k] };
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
