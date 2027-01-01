/* Roles: owner / admin / monitor.
   - owner  : studio owner (full access, assigns roles)
   - admin  : studio partner with full event + money access, cannot change team/roles
   - monitor: read-only view of all events and crossing (evView projection: no client phone, no money, no notes), never sees raw events/studios/backups
   A missing or unknown role means NO extra privilege (legacy teammate stays as before). */

export const ROLES = ['admin', 'monitor'];
export const roleName = r => r === 'admin' ? 'Admin' : r === 'monitor' ? 'Monitor' : 'Role nahi chuna';
export const roleInfo = r => r === 'admin'
  ? 'Events, payment, khata aur quotation dekh aur badal sakta hai. Team aur role nahi badal sakta.'
  : r === 'monitor'
    ? 'Saare events aur crossing dekh sakta hai (kis se li, kis ko di, crew, program). Client ka phone, paisa, khata ya quotation nahi.'
    : 'Purana access chal raha hai. Admin ya Monitor chun lein.';
/* Roles (Admin/Monitor) are switched off: every teammate works as a plain member and sees the owner's data. */
export const ROLES_ON = false;
export const cleanRole = r => ROLES_ON && ROLES.includes(r) ? r : '';

export const monitorSet = team => new Set((team || []).filter(t => cleanRole(t.role) === 'monitor').map(t => t.email));
export const adminList = team => (team || []).filter(t => cleanRole(t.role) === 'admin').map(t => t.email);

/* strip anything that looks like a phone number (7+ digits, with spaces/dashes/+); ISO dates are kept */
const PHONE_RE = /\+?\d[\d\s\-()]{5,}\d/g;
export const stripPhones = s => String(s == null ? '' : s)
  .replace(PHONE_RE, m => (/^\d{4}-\d{2}-\d{2}$/.test(m.trim()) || m.replace(/\D/g, '').length < 7) ? m : '')
  .replace(/\s{2,}/g, ' ').trim();
const s = (v, n) => stripPhones(v).slice(0, n);
const raw = (v, n) => String(v == null ? '' : v).slice(0, n);

export const VIEW_KEYS = ['id', 'owner', 'admins', 'viewers', 'title', 'type', 'kind', 'date', 'start', 'end',
  'venue', 'venueMap', 'phase', 'programs', 'updatedAt',
  'client', 'groom', 'bride', 'brideSide', 'groomSide', 'ownerName', 'createdByName', 'studioName', 'crew', 'svc', 'status', 'holdUntil'];
/* keys an admin may patch (everything except identity and access lists) */
export const VIEW_PATCH_KEYS = VIEW_KEYS.filter(k => !['id', 'owner', 'admins', 'viewers'].includes(k));

import { svcOf, crewOf } from './model.js';

/* Allowlisted schedule projection of an event. No client, phone, notes, money, hires, crew. */
export function buildView(ev, { admins = [], viewers = [] } = {}) {
  const programs = (Array.isArray(ev.programs) ? ev.programs : []).slice(0, 50).map(p => {
    const o = { name: s(p && p.name, 80) };
    if (p && p.time) o.time = raw(p.time, 20);
    if (p && p.start) o.start = raw(p.start, 20);
    if (p && p.end) o.end = raw(p.end, 20);
    return o;
  });
  return {
    id: ev.id,
    owner: ev.ownerEmail,
    admins: [...new Set(admins)].slice(0, 30),
    viewers: [...new Set(viewers)].slice(0, 30),
    title: s(ev.title || ev.type || 'Event', 300),
    type: s(ev.type, 120),
    kind: ['personal', 'received', 'given'].includes(ev.kind) ? ev.kind : 'personal',
    date: raw(ev.date, 30),
    start: raw(ev.start, 20),
    end: raw(ev.end, 20),
    venue: s(ev.venue, 500),
    venueMap: raw(ev.venueMap, 300),
    phase: ['confirmed', 'hold', 'cancelled'].includes(ev.phase) ? ev.phase : 'confirmed',
    programs,
    updatedAt: ev.updatedAt || new Date().toISOString(),
    client: s(ev.client, 120),
    groom: s(ev.groom, 120),
    bride: s(ev.bride, 120),
    brideSide: !!ev.brideSide,
    groomSide: !!ev.groomSide,
    ownerName: s(ev.ownerName, 120),
    createdByName: s(ev.createdByName, 120),
    studioName: s(ev.kind === 'received' ? ev.fromName : ev.studio, 120),
    crew: crewOf(ev).slice(0, 30).map(x => s(x, 80)).filter(Boolean),
    svc: svcOf(ev).slice(0, 8),
    status: ['pending', 'accepted', 'declined'].includes(ev.status) ? ev.status : '',
    holdUntil: raw(ev.holdUntil, 30)
  };
}

/* Canonical JSON: map keys sorted, because Firestore returns map keys in alphabetical order. Without this a saved view never
   equals the freshly built one and the owner's device would rewrite it again and again. */
const canon = x => Array.isArray(x) ? x.map(canon)
  : (x && typeof x === 'object') ? Object.keys(x).sort().reduce((o, k) => { if (x[k] !== undefined) o[k] = canon(x[k]); return o; }, {})
    : x;
export const viewSig = v => JSON.stringify(VIEW_KEYS.map(k => v[k] === undefined ? null : canon(v[k])));

/* Split a big update into small chunks (rules cap expressions per write). Audit fields go in every chunk. */
const AUDIT = new Set(['updatedAt', 'lastBy', 'lastByName']);
export function splitPatch(patch, max = 8) {
  const keys = Object.keys(patch).filter(k => !AUDIT.has(k));
  if (keys.length <= max) return [patch];
  const audit = {};
  Object.keys(patch).forEach(k => { if (AUDIT.has(k)) audit[k] = patch[k]; });
  const out = [];
  for (let i = 0; i < keys.length; i += max) {
    const c = { ...audit };
    keys.slice(i, i + max).forEach(k => { c[k] = patch[k]; });
    out.push(c);
  }
  return out;
}
