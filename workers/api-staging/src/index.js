/**
 * MyEvent Staging Backend API — Cloudflare Worker (Free Plan)
 * Supports:
 *  - Firebase Auth RS256 ID token verification (Web Crypto API, zero dependencies)
 *  - Owner / Admin / Monitor RBAC with strict allowlisted read-only Monitor projection
 *  - Cloudflare D1 Free Plan storage (auto-initializes schema on cold start)
 *  - Isolated Memory storage injection for deterministic offline tests
 */

import { AuthError, createFirebaseVerifier } from './auth.js';
import {
  ApiError,
  canonicalRole,
  checkAccountAccess,
  effectiveEventAccess,
  normalizeEmail,
  normalizeEmailList,
  normalizeEvent,
  canPatchEvent,
  planInfo,
  projectEventForCaller,
  resolveCallerRole,
  roleCapabilities,
  VALID_ROLES,
  VALID_STUDIO_ROLES,
  validateEventPayload
} from './rbac.js';
import {
  applyPaymentToEvent,
  computeKhataSummary,
  removePaymentFromEvent
} from './khata.js';
import { createD1Storage } from './storage-d1.js';
import { buildIsolatedSeedDataset } from './seed.js';

const API_VERSION = '1.0.0-staging';

function corsHeaders(request, env = {}) {
  const allowedRaw = String(env.ALLOWED_ORIGINS || '*').trim();
  const reqOrigin = request.headers.get('origin') || '';
  let allowOrigin = '*';

  if (allowedRaw !== '*') {
    const allowed = allowedRaw
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    if (reqOrigin && allowed.includes(reqOrigin)) {
      allowOrigin = reqOrigin;
    } else if (allowed.length) {
      allowOrigin = allowed[0];
    }
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-App-Build',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
}

function jsonResponse(data, status = 200, request = null, env = {}) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...(request ? corsHeaders(request, env) : {})
  };
  return new Response(JSON.stringify(data), { status, headers });
}

async function readJsonBody(request) {
  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (ct && !ct.includes('application/json')) {
    throw new ApiError(415, 'unsupported_media_type', 'Content-Type must be application/json');
  }
  const text = await request.text();
  if (!text) return {};
  if (text.length > 512_000) {
    throw new ApiError(413, 'payload_too_large', 'Request body exceeds 512KB limit');
  }
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not object');
    }
    return parsed;
  } catch {
    throw new ApiError(400, 'invalid_json', 'Malformed JSON body');
  }
}

function assertNotMonitor(caller) {
  if (caller.role === 'monitor') {
    throw new ApiError(
      403,
      'forbidden_monitor_readonly',
      'Monitor role is strictly read-only and limited to safe assigned event details.'
    );
  }
}

function requireAdmin(caller) {
  if (caller.role !== 'admin') {
    throw new ApiError(403, 'forbidden_admin_only', 'Admin permissions are required for this endpoint');
  }
}

function safeUserProfile(u, roleOverride = null) {
  if (!u) return null;
  const role = roleOverride || canonicalRole(u.role);
  return {
    email: normalizeEmail(u.email),
    name: String(u.name || ''),
    studio: String(u.studio || ''),
    username: String(u.username || ''),
    phone: role === 'monitor' ? '' : String(u.phone || ''),
    lang: String(u.lang || 'ur'),
    role,
    status: String(u.status || 'pending'),
    plan: String(u.plan || ''),
    trialEnd: Number(u.trialEnd) || 0,
    paidUntil: Number(u.paidUntil) || 0,
    ownerEmail: normalizeEmail(u.ownerEmail || ''),
    createdAt: String(u.createdAt || ''),
    updatedAt: String(u.updatedAt || '')
  };
}

function makeId(prefix) {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function createWorkerApp(deps = {}) {
  const verifyFirebaseIdToken = createFirebaseVerifier({
    fetch: deps.fetch,
    nowSec: deps.nowSec,
    jwksLoader: deps.jwksLoader
  });

  const nowMsFn = deps.nowMs || (() => Date.now());

  function getStorage(env) {
    if (deps.storage) return deps.storage;
    if (env && env.DB) return createD1Storage(env.DB);
    throw new ApiError(
      503,
      'storage_not_configured',
      'Cloudflare D1 binding "DB" is not configured. Bind a free D1 database in Cloudflare Dashboard.'
    );
  }

  async function authenticate(request, env, storage) {
    const authUser = await verifyFirebaseIdToken(request, env);
    let dbUser = await storage.getUser(authUser.email);
    const role = resolveCallerRole(authUser, dbUser, env);
    const nowIso = new Date(nowMsFn()).toISOString();

    if (!dbUser) {
      dbUser = await storage.upsertUser({
        email: authUser.email,
        name: authUser.name || authUser.email.split('@')[0],
        studio: '',
        username: '',
        phone: '',
        lang: 'ur',
        role,
        status: role === 'admin' ? 'approved' : 'pending',
        plan: '',
        trialEnd: 0,
        paidUntil: 0,
        ownerEmail: '',
        createdAt: nowIso,
        updatedAt: nowIso
      });
    } else if (role === 'admin' && dbUser.role !== 'admin') {
      dbUser = await storage.upsertUser({
        ...dbUser,
        role: 'admin',
        status: 'approved',
        updatedAt: nowIso
      });
    }

    const ownerUser =
      (role === 'member' || role === 'monitor') && dbUser.ownerEmail
        ? await storage.getUser(dbUser.ownerEmail)
        : null;

    const appConfig = await storage.getConfig();
    if (appConfig && appConfig.maintenanceOn && role !== 'admin') {
      throw new ApiError(
        503,
        'maintenance_mode',
        appConfig.maintenanceMsg || 'App maintenance is currently active.'
      );
    }

    const minBuild = Number((appConfig && appConfig.minBuild) || 0);
    const reqBuild = Number(request.headers.get('x-app-build') || 0);
    if (minBuild > 0 && reqBuild > 0 && reqBuild < minBuild && role !== 'admin') {
      throw new ApiError(426, 'update_required', 'A newer app version is required.');
    }

    return {
      uid: authUser.uid,
      email: authUser.email,
      name: dbUser.name || authUser.name || authUser.email.split('@')[0],
      studio: dbUser.studio || '',
      role,
      user: dbUser,
      ownerUser,
      appConfig
    };
  }

  function requireApprovedAccount(caller) {
    const access = checkAccountAccess(caller.user, caller.ownerUser, caller.role, nowMsFn());
    if (!access.ok) {
      throw new ApiError(403, access.code, access.message);
    }
    return access;
  }

  return {
    async fetch(request, env = {}) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: corsHeaders(request, env) });
      }

      const url = new URL(request.url);
      const path = url.pathname.replace(/\/+$/, '') || '/';
      const method = request.method.toUpperCase();

      try {
        // Public health check (exposes zero secrets or user data)
        if (method === 'GET' && (path === '/' || path === '/health')) {
          const hasDb = Boolean(deps.storage || (env && env.DB));
          const hasFirebase = Boolean(String((env && env.FIREBASE_PROJECT_ID) || '').trim());
          return jsonResponse(
            {
              ok: true,
              service: 'myevent-api-staging',
              version: API_VERSION,
              environment: String((env && env.ENVIRONMENT) || 'staging'),
              freePlanTarget: true,
              configured: {
                firebaseAuth: hasFirebase,
                database: hasDb,
                ready: hasFirebase && hasDb
              },
              roles: ['admin', 'owner', 'monitor']
            },
            200,
            request,
            env
          );
        }

        const storage = getStorage(env);
        const caller = await authenticate(request, env, storage);

        // Strict write guard for Monitor across ALL API routes
        if (caller.role === 'monitor' && method !== 'GET') {
          assertNotMonitor(caller);
        }

        // 1) App Config (safe read for any authenticated user)
        if (method === 'GET' && path === '/api/config') {
          return jsonResponse({ ok: true, config: caller.appConfig }, 200, request, env);
        }

        // 2) Caller Profile & Capabilities
        if (method === 'GET' && path === '/api/me') {
          const access = checkAccountAccess(caller.user, caller.ownerUser, caller.role, nowMsFn());
          const planSrc =
            (caller.role === 'member' || caller.role === 'monitor') && caller.ownerUser
              ? caller.ownerUser
              : caller.user;
          return jsonResponse(
            {
              ok: true,
              user: safeUserProfile(caller.user, caller.role),
              effectiveStatus: access.status,
              approved: access.ok,
              plan: caller.role === 'admin' ? null : planInfo(planSrc, nowMsFn()),
              capabilities: roleCapabilities(caller.role)
            },
            200,
            request,
            env
          );
        }

        // 3) Start 7-day free trial once (pending owner only)
        if (method === 'POST' && path === '/api/trial') {
          assertNotMonitor(caller);
          if (caller.role !== 'owner') {
            throw new ApiError(403, 'forbidden', 'Only studio owners can start a trial');
          }
          if (caller.user.status !== 'pending' || caller.user.plan) {
            throw new ApiError(409, 'trial_unavailable', 'Trial has already been used or account is not pending');
          }
          const now = nowMsFn();
          const updated = await storage.upsertUser({
            ...caller.user,
            status: 'approved',
            plan: 'trial',
            trialEnd: now + 7 * 86400000,
            updatedAt: new Date(now).toISOString()
          });
          return jsonResponse(
            { ok: true, user: safeUserProfile(updated, caller.role), plan: planInfo(updated, now) },
            200,
            request,
            env
          );
        }

        // Staging isolated seed route (strictly gated: non-prod + ALLOW_STAGING_SEED=true + Admin)
        if (method === 'POST' && path === '/api/staging/seed') {
          requireAdmin(caller);
          const isAllowed = String(env.ALLOW_STAGING_SEED || 'false').toLowerCase() === 'true';
          const isProd = String(env.ENVIRONMENT || 'staging').toLowerCase() === 'production';
          if (!isAllowed || isProd) {
            throw new ApiError(403, 'seed_disabled', 'Staging seed endpoint is disabled');
          }
          const body = await readJsonBody(request);
          if (body.reset) {
            await storage.clearAll();
          }
          const dataset = buildIsolatedSeedDataset(nowMsFn());
          for (const u of dataset.users) await storage.upsertUser(u);
          for (const ev of dataset.events) await storage.saveEvent(normalizeEvent(ev));
          for (const st of dataset.studios) await storage.saveStudio(st);
          // Re-ensure caller admin record remains approved
          await storage.upsertUser({ ...caller.user, role: 'admin', status: 'approved' });
          return jsonResponse(
            {
              ok: true,
              seeded: {
                users: dataset.users.length,
                events: dataset.events.length,
                studios: dataset.studios.length
              }
            },
            200,
            request,
            env
          );
        }

        // All operational routes require approved & active plan
        requireApprovedAccount(caller);

        // 4) Events Collection
        if (method === 'GET' && path === '/api/events') {
          const filters = {
            date: url.searchParams.get('date') || '',
            from: url.searchParams.get('from') || '',
            to: url.searchParams.get('to') || '',
            phase: url.searchParams.get('phase') || '',
            kind: url.searchParams.get('kind') || '',
            includeDeleted: caller.role === 'monitor' ? false : url.searchParams.get('includeDeleted') === '1',
            limit: url.searchParams.get('limit') || '100'
          };
          const rawEvents = await storage.listEventsForUser(caller, filters);
          const events = rawEvents
            .map(ev => projectEventForCaller(caller, ev))
            .filter(Boolean);
          return jsonResponse(
            {
              ok: true,
              role: caller.role,
              count: events.length,
              events
            },
            200,
            request,
            env
          );
        }

        if (method === 'POST' && path === '/api/events') {
          assertNotMonitor(caller);
          const body = await readJsonBody(request);
          validateEventPayload(body, false);
          const nowIso = new Date(nowMsFn()).toISOString();
          const ownerEmail =
            caller.role === 'admin' && body.ownerEmail
              ? normalizeEmail(body.ownerEmail)
              : caller.email;
          const id = body.id ? String(body.id).trim() : makeId('e');
          const existing = await storage.getEvent(id);
          if (existing) {
            throw new ApiError(409, 'event_exists', 'An event with this ID already exists');
          }
          const ev = normalizeEvent({
            ...body,
            id,
            ownerEmail,
            ownerName: body.ownerName || caller.name,
            studio: body.studio || caller.studio,
            lastBy: caller.email,
            lastByName: caller.name,
            createdAt: body.createdAt || nowIso,
            updatedAt: nowIso
          });
          await storage.saveEvent(ev);
          return jsonResponse(
            { ok: true, event: projectEventForCaller(caller, ev) },
            201,
            request,
            env
          );
        }

        // Single Event sub-routes: /api/events/:id(/monitors|/payments|/restore)
        const evMatch = /^\/api\/events\/([^/]+)(?:\/(monitors|payments|restore)(?:\/([^/]+))?)?$/.exec(path);
        if (evMatch) {
          const eventId = decodeURIComponent(evMatch[1]);
          const sub = evMatch[2] || '';
          const subId = evMatch[3] ? decodeURIComponent(evMatch[3]) : '';

          const ev = await storage.getEvent(eventId);
          if (!ev) {
            throw new ApiError(404, 'event_not_found', 'Event not found');
          }

          if (!sub) {
            if (method === 'GET') {
              const projected = projectEventForCaller(caller, ev);
              if (!projected) {
                if (caller.role === 'monitor' && ev.deletedAt) {
                  throw new ApiError(404, 'event_not_found', 'Event not found');
                }
                throw new ApiError(403, 'forbidden', 'You do not have access to this event');
              }
              return jsonResponse(
                { ok: true, role: caller.role, accessRole: projected.accessRole, event: projected },
                200,
                request,
                env
              );
            }

            if (method === 'PATCH' || method === 'PUT') {
              assertNotMonitor(caller);
              const body = await readJsonBody(request);
              validateEventPayload(body, true);
              const check = canPatchEvent(caller, ev, body);
              if (!check.allowed) {
                throw new ApiError(403, 'forbidden', check.reason || 'You cannot modify this event');
              }
              const nowIso = new Date(nowMsFn()).toISOString();
              const merged = normalizeEvent(
                {
                  ...ev,
                  ...body,
                  id: ev.id,
                  ownerEmail: ev.ownerEmail,
                  createdAt: ev.createdAt,
                  updatedAt: nowIso,
                  ...(check.access === 'owner' || check.access === 'admin'
                    ? { lastBy: caller.email, lastByName: caller.name }
                    : {})
                },
                ev
              );
              await storage.saveEvent(merged);
              return jsonResponse(
                { ok: true, event: projectEventForCaller(caller, merged) },
                200,
                request,
                env
              );
            }

            if (method === 'DELETE') {
              assertNotMonitor(caller);
              const access = effectiveEventAccess(caller, ev);
              if (access !== 'owner' && access !== 'admin') {
                throw new ApiError(403, 'forbidden', 'Only the event owner, studio partner, or admin can delete this event');
              }
              const purge = url.searchParams.get('purge') === '1';
              if (purge) {
                await storage.deleteEvent(ev.id);
                return jsonResponse({ ok: true, deleted: true, purged: true, id: ev.id }, 200, request, env);
              }
              const nowIso = new Date(nowMsFn()).toISOString();
              const soft = normalizeEvent({
                ...ev,
                deletedAt: nowIso,
                deletedBy: caller.email,
                updatedAt: nowIso,
                lastBy: caller.email,
                lastByName: caller.name
              }, ev);
              await storage.saveEvent(soft);
              return jsonResponse({ ok: true, deleted: true, purged: false, id: ev.id }, 200, request, env);
            }
          }

          if (sub === 'restore' && method === 'POST') {
            assertNotMonitor(caller);
            const access = effectiveEventAccess(caller, ev);
            if (access !== 'owner' && access !== 'admin') {
              throw new ApiError(403, 'forbidden', 'Only the event owner or admin can restore this event');
            }
            const nowIso = new Date(nowMsFn()).toISOString();
            const restored = normalizeEvent({
              ...ev,
              deletedAt: '',
              deletedBy: '',
              updatedAt: nowIso,
              lastBy: caller.email,
              lastByName: caller.name
            }, ev);
            await storage.saveEvent(restored);
            return jsonResponse({ ok: true, event: projectEventForCaller(caller, restored) }, 200, request, env);
          }

          if (sub === 'monitors' && method === 'PUT') {
            assertNotMonitor(caller);
            const access = effectiveEventAccess(caller, ev);
            if (access !== 'owner' && access !== 'admin') {
              throw new ApiError(403, 'forbidden', 'Only the event owner or admin can assign monitors');
            }
            const body = await readJsonBody(request);
            if (!Array.isArray(body.monitors)) {
              throw new ApiError(400, 'invalid_monitors', 'monitors must be an array of emails');
            }
            for (const rawEmail of body.monitors) {
              const em = normalizeEmail(rawEmail);
              if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em) || em.length > 150) {
                throw new ApiError(400, 'invalid_monitor_email', `Invalid monitor email: ${String(rawEmail)}`);
              }
            }
            const monitors = normalizeEmailList(body.monitors, 30);
            const nowIso = new Date(nowMsFn()).toISOString();
            const updated = normalizeEvent({
              ...ev,
              monitors,
              updatedAt: nowIso,
              lastBy: caller.email,
              lastByName: caller.name
            }, ev);
            await storage.saveEvent(updated);
            return jsonResponse(
              { ok: true, eventId: updated.id, monitors: updated.monitors, event: projectEventForCaller(caller, updated) },
              200,
              request,
              env
            );
          }

          if (sub === 'payments') {
            assertNotMonitor(caller);
            const access = effectiveEventAccess(caller, ev);
            if (access !== 'owner' && access !== 'admin' && access !== 'invitee') {
              throw new ApiError(403, 'forbidden', 'You cannot modify payments on this event');
            }
            if (method === 'POST' && !subId) {
              const body = await readJsonBody(request);
              if (access === 'invitee') {
                if (ev.status === 'declined') {
                  throw new ApiError(403, 'forbidden', 'Declined crossing cannot record payments');
                }
                if (body.target && !['studio_in', 'studio_out'].includes(body.target)) {
                  throw new ApiError(403, 'forbidden', 'Crossing invitee can only record crossing payments');
                }
              }
              const nowIso = new Date(nowMsFn()).toISOString();
              const nextEv = normalizeEvent(applyPaymentToEvent(ev, body, caller, nowIso), ev);
              await storage.saveEvent(nextEv);
              return jsonResponse(
                { ok: true, event: projectEventForCaller(caller, nextEv) },
                201,
                request,
                env
              );
            }
            if (method === 'DELETE' && subId) {
              if (access !== 'owner' && access !== 'admin') {
                throw new ApiError(403, 'forbidden', 'Only the event owner or admin can remove payments');
              }
              const nowIso = new Date(nowMsFn()).toISOString();
              const nextEv = normalizeEvent(removePaymentFromEvent(ev, subId, nowIso), ev);
              await storage.saveEvent(nextEv);
              return jsonResponse(
                { ok: true, event: projectEventForCaller(caller, nextEv) },
                200,
                request,
                env
              );
            }
          }
        }

        // 5) Khata Financial Summary (Owner / Admin ONLY; Monitor gets 403)
        if (method === 'GET' && path === '/api/khata') {
          assertNotMonitor(caller);
          const allEvents = await storage.listEventsForUser(caller, { includeDeleted: false, limit: 200 });
          const ledgerEvents = allEvents.filter(ev => {
            const acc = effectiveEventAccess(caller, ev);
            return acc === 'owner' || acc === 'admin' || acc === 'invitee';
          });
          const summary = computeKhataSummary(ledgerEvents, new Date(nowMsFn()).toISOString().slice(0, 10));
          return jsonResponse({ ok: true, khata: summary }, 200, request, env);
        }

        // 6) Studios Directory (Owner / Admin ONLY; contains phone numbers)
        if (path === '/api/studios' && method === 'GET') {
          assertNotMonitor(caller);
          const studios = await storage.listStudiosForUser(caller);
          return jsonResponse({ ok: true, count: studios.length, studios }, 200, request, env);
        }

        if (path === '/api/studios' && method === 'POST') {
          assertNotMonitor(caller);
          const body = await readJsonBody(request);
          const name = String(body.name || '').trim().slice(0, 150);
          if (!name) throw new ApiError(400, 'invalid_name', 'Studio/contact name is required');
          const role = VALID_STUDIO_ROLES.has(body.role) ? body.role : 'from';
          const id = body.id ? String(body.id).trim() : makeId('s');
          const existing = await storage.getStudio(id);
          if (existing && caller.role !== 'admin') {
            if (existing.owner !== caller.email && !(existing.teamEmails || []).includes(caller.email)) {
              throw new ApiError(403, 'forbidden', 'Cannot update another studio contact');
            }
          }
          const st = {
            id,
            owner: existing ? existing.owner : caller.email,
            teamEmails: normalizeEmailList([existing ? existing.owner : caller.email, ...(body.teamEmails || (existing ? existing.teamEmails : []) || [])], 30),
            name,
            role,
            phone: String(body.phone || '').trim().slice(0, 40),
            createdAt: existing ? existing.createdAt : new Date(nowMsFn()).toISOString()
          };
          await storage.saveStudio(st);
          return jsonResponse({ ok: true, studio: st }, existing ? 200 : 201, request, env);
        }

        const stMatch = /^\/api\/studios\/([^/]+)$/.exec(path);
        if (stMatch && method === 'DELETE') {
          assertNotMonitor(caller);
          const id = decodeURIComponent(stMatch[1]);
          const existing = await storage.getStudio(id);
          if (!existing) throw new ApiError(404, 'studio_not_found', 'Studio contact not found');
          if (caller.role !== 'admin' && existing.owner !== caller.email && !(existing.teamEmails || []).includes(caller.email)) {
            throw new ApiError(403, 'forbidden', 'Cannot delete another studio contact');
          }
          await storage.deleteStudio(id);
          return jsonResponse({ ok: true, deleted: true, id }, 200, request, env);
        }

        // 7) Studio Monitor Roster (Owner / Admin ONLY)
        if (path === '/api/monitors' && method === 'GET') {
          assertNotMonitor(caller);
          const list =
            caller.role === 'admin'
              ? (await storage.listUsers(200)).filter(u => canonicalRole(u.role) === 'monitor')
              : await storage.listMonitorsByOwner(caller.email);
          return jsonResponse(
            { ok: true, monitors: list.map(u => safeUserProfile(u, 'monitor')) },
            200,
            request,
            env
          );
        }

        if (path === '/api/monitors' && method === 'POST') {
          assertNotMonitor(caller);
          const body = await readJsonBody(request);
          const email = normalizeEmail(body.email);
          if (!email || !email.includes('@') || email.length > 150) {
            throw new ApiError(400, 'invalid_email', 'Valid monitor email is required');
          }
          if (email === caller.email) {
            throw new ApiError(400, 'invalid_target', 'You cannot register yourself as a monitor');
          }
          const existing = await storage.getUser(email);
          if (existing) {
            const exRole = canonicalRole(existing.role);
            if (exRole !== 'monitor') {
              throw new ApiError(409, 'user_role_conflict', 'Account already exists with a non-monitor role');
            }
            if (caller.role !== 'admin' && existing.ownerEmail && existing.ownerEmail !== caller.email) {
              throw new ApiError(403, 'forbidden', 'Monitor belongs to a different studio owner');
            }
          }
          const nowIso = new Date(nowMsFn()).toISOString();
          const ownerEmail =
            caller.role === 'admin' && body.ownerEmail
              ? normalizeEmail(body.ownerEmail)
              : caller.email;
          const doc = await storage.upsertUser({
            ...(existing || {}),
            email,
            name: String(body.name || (existing && existing.name) || email.split('@')[0]).slice(0, 120),
            studio: String(body.studio || caller.studio || (existing && existing.studio) || '').slice(0, 150),
            username: String(body.username || (existing && existing.username) || '').slice(0, 30),
            phone: String(body.phone || (existing && existing.phone) || '').slice(0, 40),
            role: 'monitor',
            status: 'approved',
            ownerEmail,
            createdAt: (existing && existing.createdAt) || nowIso,
            updatedAt: nowIso
          });
          return jsonResponse({ ok: true, monitor: safeUserProfile(doc, 'monitor') }, existing ? 200 : 201, request, env);
        }

        const monMatch = /^\/api\/monitors\/([^/]+)$/.exec(path);
        if (monMatch && method === 'DELETE') {
          assertNotMonitor(caller);
          const email = normalizeEmail(decodeURIComponent(monMatch[1]));
          const existing = await storage.getUser(email);
          if (!existing || canonicalRole(existing.role) !== 'monitor') {
            throw new ApiError(404, 'monitor_not_found', 'Monitor account not found');
          }
          if (caller.role !== 'admin' && existing.ownerEmail !== caller.email) {
            throw new ApiError(403, 'forbidden', 'Cannot remove monitor belonging to another studio');
          }
          await storage.deleteUser(email);
          return jsonResponse({ ok: true, deleted: true, email }, 200, request, env);
        }

        // 8) Notifications (Owner / Admin ONLY — prevents leakage via notification text)
        if (path === '/api/notifs' && method === 'GET') {
          assertNotMonitor(caller);
          const notifs = await storage.listNotifsForUser(caller.email, 100);
          return jsonResponse({ ok: true, notifs }, 200, request, env);
        }

        if (path === '/api/notifs/read' && method === 'POST') {
          assertNotMonitor(caller);
          const body = await readJsonBody(request);
          const ids = Array.isArray(body.ids) ? body.ids.map(String).slice(0, 100) : [];
          await storage.markNotifsRead(caller.email, ids);
          return jsonResponse({ ok: true }, 200, request, env);
        }

        // 9) Error reporting (Owner / Admin / Member only)
        if (path === '/api/errors' && method === 'POST') {
          assertNotMonitor(caller);
          const body = await readJsonBody(request);
          const msg = String(body.msg || '').trim().slice(0, 500);
          if (!msg) throw new ApiError(400, 'invalid_error', 'Error msg is required');
          const item = {
            id: String(body.id || makeId('err')).slice(0, 100),
            email: caller.email,
            studio: caller.studio,
            source: String(body.source || 'app').slice(0, 200),
            msg,
            stack: String(body.stack || '').slice(0, 1500),
            view: String(body.view || '').slice(0, 200),
            build: String(body.build || '').slice(0, 50),
            platform: String(body.platform || '').slice(0, 50),
            ts: new Date(nowMsFn()).toISOString(),
            resolved: false
          };
          await storage.saveError(item);
          return jsonResponse({ ok: true, id: item.id }, 201, request, env);
        }

        // 10) Admin Governance Routes (/api/admin/*)
        if (path.startsWith('/api/admin')) {
          requireAdmin(caller);

          if (method === 'GET' && path === '/api/admin/users') {
            const users = await storage.listUsers(300);
            return jsonResponse(
              { ok: true, count: users.length, users: users.map(u => safeUserProfile(u)) },
              200,
              request,
              env
            );
          }

          const adminUserMatch = /^\/api\/admin\/users\/([^/]+)(?:\/(role|approve|reject|grant-plan))?$/.exec(path);
          if (adminUserMatch) {
            const targetEmail = normalizeEmail(decodeURIComponent(adminUserMatch[1]));
            const action = adminUserMatch[2] || '';
            const target = await storage.getUser(targetEmail);
            if (!target && action !== 'role') {
              throw new ApiError(404, 'user_not_found', 'User not found');
            }
            const now = nowMsFn();
            const nowIso = new Date(now).toISOString();

            if (method === 'PATCH' && action === 'role') {
              const body = await readJsonBody(request);
              const nextRole = canonicalRole(body.role);
              if (!VALID_ROLES.has(nextRole)) {
                throw new ApiError(400, 'invalid_role', 'Role must be admin, owner, member, or monitor');
              }
              if (targetEmail === caller.email && nextRole !== 'admin') {
                throw new ApiError(400, 'cannot_demote_self', 'Admin cannot demote own account');
              }
              const updated = await storage.upsertUser({
                ...(target || { email: targetEmail, name: targetEmail.split('@')[0], createdAt: nowIso }),
                role: nextRole,
                status: target ? target.status : 'approved',
                ownerEmail: body.ownerEmail !== undefined ? normalizeEmail(body.ownerEmail) : ((target && target.ownerEmail) || ''),
                updatedAt: nowIso
              });
              return jsonResponse({ ok: true, user: safeUserProfile(updated, nextRole) }, 200, request, env);
            }

            if (method === 'POST' && action === 'approve') {
              const updated = await storage.upsertUser({
                ...target,
                status: 'approved',
                approvedBy: caller.email,
                approvedAt: nowIso,
                updatedAt: nowIso
              });
              return jsonResponse({ ok: true, user: safeUserProfile(updated) }, 200, request, env);
            }

            if (method === 'POST' && action === 'reject') {
              const updated = await storage.upsertUser({
                ...target,
                status: 'rejected',
                approvedBy: caller.email,
                approvedAt: nowIso,
                updatedAt: nowIso
              });
              return jsonResponse({ ok: true, user: safeUserProfile(updated) }, 200, request, env);
            }

            if (method === 'POST' && action === 'grant-plan') {
              const base = Math.max(now, target.plan === 'paid' ? Number(target.paidUntil) || 0 : 0);
              const updated = await storage.upsertUser({
                ...target,
                status: 'approved',
                plan: 'paid',
                paidUntil: base + 365 * 86400000,
                approvedBy: caller.email,
                approvedAt: nowIso,
                updatedAt: nowIso
              });
              return jsonResponse({ ok: true, user: safeUserProfile(updated) }, 200, request, env);
            }

            if (method === 'DELETE' && !action) {
              if (targetEmail === caller.email) {
                throw new ApiError(400, 'cannot_delete_self', 'Admin cannot delete own account');
              }
              await storage.deleteUser(targetEmail);
              return jsonResponse({ ok: true, deleted: true, email: targetEmail }, 200, request, env);
            }
          }

          if (method === 'PUT' && path === '/api/admin/config') {
            const body = await readJsonBody(request);
            const cur = await storage.getConfig();
            const next = {
              minBuild: Math.max(0, Number(body.minBuild ?? cur.minBuild) || 0),
              maintenanceOn: body.maintenanceOn !== undefined ? !!body.maintenanceOn : !!cur.maintenanceOn,
              maintenanceMsg: String(body.maintenanceMsg ?? cur.maintenanceMsg ?? '').slice(0, 500),
              flags: {
                ...(cur.flags || {}),
                ...(body.flags && typeof body.flags === 'object' ? body.flags : {})
              },
              updatedBy: caller.email,
              updatedAt: new Date(nowMsFn()).toISOString()
            };
            await storage.saveConfig(next);
            return jsonResponse({ ok: true, config: next }, 200, request, env);
          }

          if (method === 'GET' && path === '/api/admin/errors') {
            const errors = await storage.listErrors(100);
            return jsonResponse({ ok: true, count: errors.length, errors }, 200, request, env);
          }

          if (method === 'DELETE' && path === '/api/admin/errors') {
            await storage.clearErrors();
            return jsonResponse({ ok: true, cleared: true }, 200, request, env);
          }

          const errMatch = /^\/api\/admin\/errors\/([^/]+)$/.exec(path);
          if (method === 'DELETE' && errMatch) {
            await storage.deleteError(decodeURIComponent(errMatch[1]));
            return jsonResponse({ ok: true, deleted: true }, 200, request, env);
          }
        }

        throw new ApiError(404, 'not_found', `Route not found: ${method} ${path}`);
      } catch (err) {
        if (err instanceof AuthError || err instanceof ApiError) {
          return jsonResponse(
            {
              ok: false,
              error: err.code,
              message: err.message,
              ...(err.details ? { details: err.details } : {})
            },
            err.status,
            request,
            env
          );
        }
        return jsonResponse(
          {
            ok: false,
            error: 'internal_error',
            message: 'Unexpected server error'
          },
          500,
          request,
          env
        );
      }
    }
  };
}

export default createWorkerApp();
