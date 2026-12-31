/**
 * MyEvent Staging RBAC, Input Validation, and Strict Monitor Projection
 * Roles:
 *  - admin: Platform admin (approvals, plans, config, error logs, full event oversight)
 *  - owner: Studio owner (and studio partner/member for studio operations)
 *  - monitor: Assigned events ONLY, strict read-only safe projection (NO payments, phones, notes)
 */

export const VALID_ROLES = new Set(['admin', 'owner', 'member', 'monitor']);
export const VALID_KINDS = new Set(['personal', 'received', 'given']);
export const VALID_PHASES = new Set(['confirmed', 'hold', 'cancelled']);
export const VALID_STATUSES = new Set(['', 'pending', 'accepted', 'declined']);
export const VALID_STUDIO_ROLES = new Set(['from', 'to', 'client', 'hired']);

export const EVENT_ALLOWED_KEYS = [
  'id', 'title', 'type', 'types', 'block', 'date', 'start', 'end', 'venue', 'venueMap',
  'groom', 'bride', 'brideSide', 'groomSide', 'client', 'clientPhone', 'kind', 'ownerEmail', 'ownerName',
  'assigned', 'assignedPhone', 'fromName', 'fromContact', 'inviteeEmail',
  'status', 'notes', 'checks', 'remind', 'total', 'clientTotal', 'advance',
  'crossFee', 'payments', 'programs', 'services', 'gender', 'hires',
  'hiredName', 'hiredPhone', 'hiredFee', 'hiredPaid', 'phase', 'holdUntil',
  'watchers', 'monitors', 'studio', 'paid', 'feePaid', 'paidBy', 'cancelledAt',
  'happened', 'deletedAt', 'deletedBy', 'lastBy', 'lastByName',
  'createdAt', 'updatedAt', 'teamEmails', 'members'
];

const EVENT_ALLOWED_SET = new Set(EVENT_ALLOWED_KEYS);

const INVITEE_PATCH_KEYS = new Set([
  'status', 'phase', 'paidBy', 'updatedAt', 'cancelledAt', 'payments', 'advance', 'paid', 'happened'
]);

export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function normalizeEmail(v) {
  return typeof v === 'string' ? v.trim().toLowerCase() : '';
}

export function normalizeEmailList(list, maxLen = 30) {
  if (!Array.isArray(list)) return [];
  const out = [];
  const seen = new Set();
  for (const item of list) {
    const em = normalizeEmail(typeof item === 'string' ? item : '');
    if (!em || !em.includes('@') || em.length > 150) continue;
    if (!seen.has(em)) {
      seen.add(em);
      out.push(em);
      if (out.length >= maxLen) break;
    }
  }
  return out;
}

export function canonicalRole(raw) {
  const r = String(raw || '').trim().toLowerCase();
  if (r === 'admin') return 'admin';
  if (r === 'monitor') return 'monitor';
  if (r === 'member') return 'member';
  if (r === 'owner' || r === 'user' || r === '') return 'owner';
  return 'owner';
}

export function parseAdminEmails(env = {}) {
  const raw = String(env.ADMIN_EMAILS || '');
  return new Set(
    raw
      .split(',')
      .map(s => s.trim().toLowerCase())
      .filter(s => s.includes('@'))
  );
}

/**
 * Resolves effective caller role. Least privilege:
 * - Admin ONLY via configured ADMIN_EMAILS or Firebase custom claim (admin: true / role: 'admin')
 *   or trusted DB record role === 'admin'.
 * - Monitor if DB role === 'monitor' OR Firebase claim role === 'monitor' (cannot escalate).
 */
export function resolveCallerRole(authUser, dbUser, env = {}) {
  const admins = parseAdminEmails(env);
  if (admins.has(authUser.email) || authUser.claimAdmin) {
    return 'admin';
  }
  const dbRole = dbUser ? canonicalRole(dbUser.role) : '';
  const claimRole = authUser.claimRole ? canonicalRole(authUser.claimRole) : '';
  if (dbRole === 'monitor' || claimRole === 'monitor') return 'monitor';
  if (dbRole === 'admin') return 'admin';
  if (dbRole === 'member' || claimRole === 'member') return 'member';
  return 'owner';
}

export function planInfo(p, nowMs = Date.now()) {
  if (!p) return { state: 'none', until: 0, days: 0 };
  const plan = p.plan || '';
  if (!plan) return { state: 'legacy', until: 0, days: 0 };
  const until = Number(plan === 'trial' ? p.trialEnd : p.paidUntil) || 0;
  const days = Math.max(0, Math.ceil((until - nowMs) / 86400000));
  if (until > nowMs) return { state: plan === 'trial' ? 'trial' : 'paid', until, days };
  return { state: 'expired', until, days: 0 };
}

export function checkAccountAccess(userRecord, ownerRecord, role, nowMs = Date.now()) {
  if (role === 'admin') return { ok: true, status: 'approved' };
  if (!userRecord) {
    return { ok: false, status: 'pending', code: 'account_pending', message: 'Account setup is pending' };
  }
  const st = userRecord.status || 'approved';
  if (st === 'rejected') {
    return { ok: false, status: 'rejected', code: 'account_rejected', message: 'Account request was rejected' };
  }
  if (st !== 'approved') {
    return { ok: false, status: st, code: 'account_pending', message: 'Account approval or trial activation is required' };
  }
  const planSource = (role === 'member' || role === 'monitor') && userRecord.ownerEmail
    ? ownerRecord
    : userRecord;
  if ((role === 'member' || role === 'monitor') && userRecord.ownerEmail) {
    if (!ownerRecord || (ownerRecord.status || 'approved') !== 'approved') {
      return { ok: false, status: 'expired', code: 'owner_inactive', message: 'Studio owner account is not active' };
    }
  }
  const pi = planInfo(planSource, nowMs);
  if (pi.state === 'expired') {
    return { ok: false, status: 'expired', code: 'plan_expired', message: 'Studio trial or plan has expired' };
  }
  return { ok: true, status: 'approved', plan: pi };
}

/**
 * Strips phone numbers from free-text fields for Monitor projection while preserving
 * dates (YYYY-MM-DD), times (HH:MM), years (2026), and short numbers (Hall 2, Street 14).
 */
export function scrubPhones(value) {
  if (value == null) return '';
  let text = String(value);
  if (!text) return '';

  // Protect ISO dates like 2026-12-31
  const dates = [];
  text = text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, m => {
    const token = `__MYEV_DATE_${dates.length}__`;
    dates.push(m);
    return token;
  });

  // Remove international (+92 300 1234567, 0092-300-1234567) and local (0300-1234567, 03001234567, (021) 3581-2345) phones
  text = text.replace(/(?:\+|00)\d{1,3}[\s.-]?(?:\(?\d{2,5}\)?[\s.-]?){1,4}\d{2,5}/g, ' ');
  text = text.replace(/\(?0\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,5}/g, ' ');
  text = text.replace(/(?<!\d)(?:\d[\s.-]?){8,15}(?!\d)/g, m => {
    const digits = m.replace(/\D/g, '');
    return digits.length >= 7 ? ' ' : m;
  });

  // Restore protected ISO dates
  text = text.replace(/__MYEV_DATE_(\d+)__/g, (_, idx) => dates[Number(idx)] || '');

  // Clean orphaned delimiters / spaces left after removal
  return text
    .replace(/,\s*,+/g, ',')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s\-·|,:/]+|[\s\-·|,:/]+$/g, '')
    .trim();
}

const str = (v, max = 5000) => (v == null ? '' : String(v).slice(0, max));

function normHire(h) {
  if (!h || typeof h !== 'object') return null;
  const rawTypes = Array.isArray(h.types)
    ? h.types.filter(t => ['photo', 'video', 'drone'].includes(t))
    : (['photo', 'video', 'drone'].includes(h.type) ? [h.type] : []);
  return {
    name: str(h.name, 150),
    phone: str(h.phone, 40),
    type: rawTypes[0] || (['photo', 'video', 'drone'].includes(h.type) ? h.type : ''),
    types: rawTypes,
    male: !!h.male,
    female: !!h.female,
    fee: Number(h.fee) || 0,
    advance: Number(h.advance) || 0,
    paid: !!h.paid
  };
}

function normProgram(p) {
  if (!p || typeof p !== 'object') return null;
  const name = str(p.name, 120).trim();
  if (!name) return null;
  return {
    name,
    photo: !!p.photo,
    video: !!p.video,
    drone: !!p.drone,
    male: !!p.male,
    female: !!p.female
  };
}

function normPayment(p) {
  if (!p || typeof p !== 'object') return null;
  return {
    id: str(p.id, 80),
    target: str(p.target, 30),
    targetIdx: p.targetIdx == null ? null : Number(p.targetIdx) || 0,
    amount: Math.max(0, Number(p.amount) || 0),
    date: str(p.date, 30),
    method: str(p.method, 40) || 'Cash',
    note: str(p.note, 300),
    batch: str(p.batch, 80),
    batchAmt: Number(p.batchAmt) || 0,
    by: normalizeEmail(p.by || ''),
    byName: str(p.byName, 120)
  };
}

export function normalizeEvent(raw, existing = null) {
  const e = raw && typeof raw === 'object' ? raw : {};
  const rawKind = e.kind === 'crossing' ? 'given' : (e.kind || (existing && existing.kind) || 'personal');
  const kind = VALID_KINDS.has(rawKind) ? rawKind : 'personal';
  const rawPhase = e.phase || (existing && existing.phase) || 'confirmed';
  const phase = VALID_PHASES.has(rawPhase) ? rawPhase : 'confirmed';
  const rawStatus = e.status !== undefined ? e.status : (existing ? existing.status : '');
  const status = VALID_STATUSES.has(rawStatus) ? rawStatus : '';

  const hiresSrc = Array.isArray(e.hires) && e.hires.length
    ? e.hires
    : (e.hiredName ? [{ name: e.hiredName, phone: e.hiredPhone || '', fee: e.hiredFee || 0, advance: 0, paid: !!e.hiredPaid }] : []);

  const ownerEmail = normalizeEmail(existing ? existing.ownerEmail : e.ownerEmail);
  const inviteeEmail = normalizeEmail(e.inviteeEmail !== undefined ? e.inviteeEmail : (existing && existing.inviteeEmail));
  const teamEmails = normalizeEmailList(
    [ownerEmail, ...(Array.isArray(e.teamEmails) ? e.teamEmails : (existing ? existing.teamEmails || [] : []))],
    30
  );
  const watchers = normalizeEmailList(
    e.watchers !== undefined ? e.watchers : (existing ? existing.watchers || [] : []),
    30
  );
  const monitors = normalizeEmailList(
    e.monitors !== undefined ? e.monitors : (existing ? existing.monitors || [] : []),
    30
  );
  const members = normalizeEmailList([
    ownerEmail,
    ...teamEmails,
    inviteeEmail,
    ...watchers,
    ...monitors,
    ...(Array.isArray(e.members) ? e.members : [])
  ], 50);

  const programs = Array.isArray(e.programs)
    ? e.programs.map(normProgram).filter(Boolean).slice(0, 50)
    : [];

  const payments = Array.isArray(e.payments)
    ? e.payments.map(normPayment).filter(Boolean).slice(0, 200)
    : [];

  const paidBy = {};
  if (e.paidBy && typeof e.paidBy === 'object' && !Array.isArray(e.paidBy)) {
    for (const [k, v] of Object.entries(e.paidBy).slice(0, 30)) {
      const em = normalizeEmail(k);
      if (em) paidBy[em] = !!v;
    }
  }

  const checks = {};
  if (e.checks && typeof e.checks === 'object' && !Array.isArray(e.checks)) {
    for (const [k, v] of Object.entries(e.checks).slice(0, 30)) {
      checks[str(k, 80)] = !!v;
    }
  }

  const svc = e.services && typeof e.services === 'object' && !Array.isArray(e.services) ? e.services : {};
  const gen = e.gender && typeof e.gender === 'object' && !Array.isArray(e.gender) ? e.gender : {};

  return {
    id: str(e.id, 120),
    title: str(e.title, 300),
    type: str(e.type, 120),
    types: Array.isArray(e.types) ? e.types.map(x => str(x, 80)).filter(Boolean).slice(0, 30) : [],
    block: !!e.block,
    date: str(e.date, 30),
    start: str(e.start, 20),
    end: str(e.end, 20),
    venue: str(e.venue, 500),
    venueMap: str(e.venueMap, 120),
    groom: str(e.groom, 150),
    bride: str(e.bride, 150),
    brideSide: !!e.brideSide,
    groomSide: !!e.groomSide,
    client: str(e.client, 200),
    clientPhone: str(e.clientPhone, 40),
    kind,
    ownerEmail,
    ownerName: str(e.ownerName, 150),
    assigned: str(e.assigned, 150),
    assignedPhone: str(e.assignedPhone, 40),
    fromName: str(e.fromName, 150),
    fromContact: str(e.fromContact, 150),
    inviteeEmail,
    status,
    notes: str(e.notes, 5000),
    checks,
    remind: e.remind !== false,
    total: Number(e.total) || 0,
    clientTotal: Number(e.clientTotal) || 0,
    advance: Number(e.advance) || 0,
    crossFee: Number(e.crossFee) || 0,
    payments,
    programs,
    services: { photo: !!svc.photo, video: !!svc.video, drone: !!svc.drone },
    gender: { male: !!gen.male, female: !!gen.female },
    hires: hiresSrc.map(normHire).filter(Boolean).slice(0, 50),
    hiredName: '',
    hiredPhone: '',
    hiredFee: 0,
    hiredPaid: false,
    phase,
    holdUntil: str(e.holdUntil, 30),
    watchers,
    monitors,
    studio: str(e.studio, 150),
    paid: !!e.paid,
    feePaid: !!e.feePaid,
    paidBy,
    cancelledAt: str(e.cancelledAt, 60),
    happened: !!e.happened,
    deletedAt: str(e.deletedAt, 60),
    deletedBy: normalizeEmail(e.deletedBy || ''),
    lastBy: normalizeEmail(e.lastBy || ''),
    lastByName: str(e.lastByName, 150),
    createdAt: str(existing ? existing.createdAt : e.createdAt, 60),
    updatedAt: str(e.updatedAt, 60),
    teamEmails,
    members
  };
}

export function validateEventPayload(body, isUpdate = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'invalid_json', 'Request body must be a JSON object');
  }
  const unknownKeys = Object.keys(body).filter(k => !EVENT_ALLOWED_SET.has(k));
  if (unknownKeys.length) {
    throw new ApiError(400, 'unknown_fields', `Unsupported event fields: ${unknownKeys.join(', ')}`);
  }
  if (!isUpdate) {
    if (body.title != null && typeof body.title !== 'string') {
      throw new ApiError(400, 'invalid_title', 'Event title must be a string');
    }
    if (typeof body.title === 'string' && body.title.length > 300) {
      throw new ApiError(400, 'invalid_title', 'Event title must be <= 300 characters');
    }
  }
  if (body.kind !== undefined && body.kind !== 'crossing' && !VALID_KINDS.has(body.kind)) {
    throw new ApiError(400, 'invalid_kind', 'Invalid event kind');
  }
  if (body.phase !== undefined && body.phase !== null && !VALID_PHASES.has(body.phase)) {
    throw new ApiError(400, 'invalid_phase', 'Invalid event phase');
  }
  if (body.status !== undefined && body.status !== null && !VALID_STATUSES.has(body.status)) {
    throw new ApiError(400, 'invalid_status', 'Invalid crossing status');
  }
  if (body.notes !== undefined && body.notes !== null && (typeof body.notes !== 'string' || body.notes.length > 5000)) {
    throw new ApiError(400, 'invalid_notes', 'Notes must be a string <= 5000 chars');
  }
  if (body.venue !== undefined && body.venue !== null && (typeof body.venue !== 'string' || body.venue.length > 500)) {
    throw new ApiError(400, 'invalid_venue', 'Venue must be a string <= 500 chars');
  }
  for (const numField of ['total', 'clientTotal', 'advance', 'crossFee']) {
    if (body[numField] !== undefined && body[numField] !== null && (typeof body[numField] !== 'number' || !Number.isFinite(body[numField]) || body[numField] < 0)) {
      throw new ApiError(400, 'invalid_amount', `${numField} must be a non-negative number`);
    }
  }
}

/**
 * Determines caller's effective access level on a single event.
 * Returns: 'admin' | 'owner' | 'invitee' | 'monitor' | 'none'
 */
export function effectiveEventAccess(caller, event) {
  if (!caller || !event) return 'none';
  if (caller.role === 'admin') return 'admin';

  const me = caller.email;
  const monitors = normalizeEmailList(event.monitors || [], 30);

  // Account-level monitor can NEVER escalate to owner/invitee even if listed in teamEmails/members
  if (caller.role === 'monitor') {
    if (event.deletedAt) return 'none';
    return monitors.includes(me) ? 'monitor' : 'none';
  }

  const ownerEmail = normalizeEmail(event.ownerEmail);
  const teamEmails = normalizeEmailList(event.teamEmails || [], 30);
  if (ownerEmail === me || teamEmails.includes(me)) {
    return 'owner';
  }

  const inviteeEmail = normalizeEmail(event.inviteeEmail);
  if (inviteeEmail && inviteeEmail === me) {
    return 'invitee';
  }

  if (monitors.includes(me) && !event.deletedAt) {
    return 'monitor';
  }

  return 'none';
}

export function canPatchEvent(caller, event, patchBody) {
  const access = effectiveEventAccess(caller, event);
  if (access === 'none' || access === 'monitor') return { allowed: false, access };

  if (access === 'admin' || access === 'owner') {
    if (
      patchBody.ownerEmail !== undefined &&
      normalizeEmail(patchBody.ownerEmail) !== normalizeEmail(event.ownerEmail)
    ) {
      return { allowed: false, access, reason: 'ownerEmail is immutable' };
    }
    if (
      patchBody.createdAt !== undefined &&
      event.createdAt &&
      String(patchBody.createdAt) !== String(event.createdAt)
    ) {
      return { allowed: false, access, reason: 'createdAt is immutable' };
    }
    return { allowed: true, access };
  }

  // Crossing invitee (mirrors firestore.rules lines 398-410)
  if (access === 'invitee') {
    if (event.status === 'declined') {
      return { allowed: false, access, reason: 'Declined crossing cannot be modified by invitee' };
    }
    const keys = Object.keys(patchBody);
    const bad = keys.filter(k => !INVITEE_PATCH_KEYS.has(k));
    if (bad.length) {
      return { allowed: false, access, reason: `Invitee cannot modify: ${bad.join(', ')}` };
    }
    if (patchBody.paidBy !== undefined) {
      const oldPaidBy = event.paidBy || {};
      const nextPaidBy = patchBody.paidBy || {};
      const touched = new Set([
        ...Object.keys(oldPaidBy).filter(k => oldPaidBy[k] !== nextPaidBy[k]),
        ...Object.keys(nextPaidBy).filter(k => oldPaidBy[k] !== nextPaidBy[k])
      ]);
      for (const k of touched) {
        if (normalizeEmail(k) !== caller.email) {
          return { allowed: false, access, reason: 'Invitee can only update own paidBy entry' };
        }
      }
    }
    return { allowed: true, access };
  }

  return { allowed: false, access };
}

/**
 * Safe, read-only projection for Monitor role.
 * Strict allowlist + phone scrubbing:
 *  - NO payments (total, clientTotal, advance, crossFee, payments, paid, feePaid, paidBy, hires.fee/advance/paid)
 *  - NO phone numbers (clientPhone, assignedPhone, fromContact, hires.phone, scrubbed text)
 *  - NO private notes (notes, block notes, checklist notes)
 *  - NO internal studio emails (ownerEmail, inviteeEmail, teamEmails, members, watchers, monitors)
 */
export function toMonitorEventView(ev) {
  const safePrograms = (ev.programs || []).map(p => ({
    name: scrubPhones(p.name || ''),
    photo: !!p.photo,
    video: !!p.video,
    drone: !!p.drone,
    male: !!p.male,
    female: !!p.female
  })).filter(p => p.name);

  const safeCrew = (ev.hires || []).map(h => ({
    name: scrubPhones(h.name || ''),
    type: str(h.type, 20),
    types: Array.isArray(h.types) ? h.types.filter(t => ['photo', 'video', 'drone'].includes(t)) : [],
    male: !!h.male,
    female: !!h.female
  })).filter(h => h.name || h.type || h.types.length);

  const rawVenueMap = String(ev.venueMap || '').trim();
  const safeVenueMap = /^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(rawVenueMap)
    ? rawVenueMap
    : (/^https:\/\/(?:maps\.google\.com|www\.google\.com\/maps|maps\.app\.goo\.gl)\//i.test(rawVenueMap)
      ? scrubPhones(rawVenueMap)
      : '');

  const sideLabel = [ev.brideSide && 'Bride Side', ev.groomSide && 'Groom Side']
    .filter(Boolean)
    .join(' · ');

  const fallbackTitle = safePrograms.map(p => p.name).join(' + ') || ev.type || 'Assigned Event';
  const cleanTitle = ev.block
    ? 'Date band'
    : (scrubPhones(ev.title || '') || scrubPhones(fallbackTitle) || 'Assigned Event');

  return {
    id: ev.id,
    title: cleanTitle,
    type: scrubPhones(ev.type || ''),
    types: Array.isArray(ev.types) ? ev.types.map(t => scrubPhones(t)).filter(Boolean) : [],
    block: !!ev.block,
    kind: ev.kind,
    date: ev.date || '',
    start: ev.start || '',
    end: ev.end || '',
    venue: scrubPhones(ev.venue || ''),
    venueMap: safeVenueMap,
    groom: scrubPhones(ev.groom || ''),
    bride: scrubPhones(ev.bride || ''),
    brideSide: !!ev.brideSide,
    groomSide: !!ev.groomSide,
    sideLabel,
    programs: safePrograms,
    services: {
      photo: !!(ev.services && ev.services.photo),
      video: !!(ev.services && ev.services.video),
      drone: !!(ev.services && ev.services.drone)
    },
    gender: {
      male: !!(ev.gender && ev.gender.male),
      female: !!(ev.gender && ev.gender.female)
    },
    crew: safeCrew,
    studio: scrubPhones(ev.studio || ''),
    fromName: ev.kind === 'received' ? scrubPhones(ev.fromName || '') : '',
    assigned: ev.kind === 'given' ? scrubPhones(ev.assigned || '') : '',
    ownerName: scrubPhones(ev.ownerName || ''),
    phase: ev.phase || 'confirmed',
    holdUntil: ev.phase === 'hold' ? (ev.holdUntil || '') : '',
    status: ev.status || '',
    happened: !!ev.happened,
    remind: ev.remind !== false,
    createdAt: ev.createdAt || '',
    updatedAt: ev.updatedAt || '',
    accessRole: 'monitor',
    readOnly: true
  };
}

/**
 * Crossing invitee projection (cannot see sender's internal hires fees, clientTotal, or monitor list).
 */
export function toInviteeEventView(ev, callerEmail) {
  return {
    id: ev.id,
    title: ev.title,
    type: ev.type,
    types: ev.types,
    date: ev.date,
    start: ev.start,
    end: ev.end,
    venue: ev.venue,
    venueMap: ev.venueMap,
    groom: ev.groom,
    bride: ev.bride,
    brideSide: ev.brideSide,
    groomSide: ev.groomSide,
    kind: ev.kind,
    ownerEmail: ev.ownerEmail,
    ownerName: ev.ownerName,
    studio: ev.studio,
    assigned: ev.assigned,
    inviteeEmail: ev.inviteeEmail,
    status: ev.status,
    phase: ev.phase,
    holdUntil: ev.holdUntil,
    services: ev.services,
    gender: ev.gender,
    programs: ev.programs,
    crossFee: ev.crossFee,
    advance: ev.advance,
    paid: ev.paid,
    paidBy: ev.paidBy && callerEmail ? { [callerEmail]: !!ev.paidBy[callerEmail] } : {},
    payments: (ev.payments || []).filter(p => p.target === 'studio_out' || p.target === 'studio_in'),
    happened: ev.happened,
    cancelledAt: ev.cancelledAt,
    notes: ev.notes,
    createdAt: ev.createdAt,
    updatedAt: ev.updatedAt,
    accessRole: 'invitee',
    readOnly: false
  };
}

export function toOwnerEventView(ev, accessRole = 'owner') {
  return {
    ...ev,
    accessRole,
    readOnly: false
  };
}

export function projectEventForCaller(caller, event) {
  const access = effectiveEventAccess(caller, event);
  if (access === 'none') return null;
  if (access === 'monitor') return toMonitorEventView(event);
  if (access === 'invitee') return toInviteeEventView(event, caller.email);
  return toOwnerEventView(event, access);
}

export function roleCapabilities(role) {
  if (role === 'admin') {
    return {
      canCreateEvent: true,
      canEditOwnEvents: true,
      canEditAnyEvent: true,
      canDeleteEvents: true,
      canViewPayments: true,
      canManagePayments: true,
      canViewPhones: true,
      canViewNotes: true,
      canManageMonitors: true,
      canViewKhata: true,
      canManageStudios: true,
      canAdminUsers: true,
      canManageConfig: true,
      canViewErrorLogs: true,
      readOnly: false
    };
  }
  if (role === 'owner' || role === 'member') {
    return {
      canCreateEvent: true,
      canEditOwnEvents: true,
      canEditAnyEvent: false,
      canDeleteEvents: true,
      canViewPayments: true,
      canManagePayments: true,
      canViewPhones: true,
      canViewNotes: true,
      canManageMonitors: true,
      canViewKhata: true,
      canManageStudios: true,
      canAdminUsers: false,
      canManageConfig: false,
      canViewErrorLogs: false,
      readOnly: false
    };
  }
  return {
    canCreateEvent: false,
    canEditOwnEvents: false,
    canEditAnyEvent: false,
    canDeleteEvents: false,
    canViewPayments: false,
    canManagePayments: false,
    canViewPhones: false,
    canViewNotes: false,
    canManageMonitors: false,
    canViewKhata: false,
    canManageStudios: false,
    canAdminUsers: false,
    canManageConfig: false,
    canViewErrorLogs: false,
    readOnly: true
  };
}
