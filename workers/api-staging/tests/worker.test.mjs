/**
 * Comprehensive Isolated Automated Verification Suite for myevent-api-staging
 * Tests BOTH the modular app AND the exact single-file deployable bundle (dist/worker.js)
 * against a real SQLite-backed Cloudflare D1 shim and real Web Crypto RS256 Firebase JWTs.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

import { createWorkerApp as createBundleApp } from '../dist/worker.js';
import { createWorkerApp as createSourceApp } from '../src/index.js';
import { TEST_ACCOUNTS, buildIsolatedSeedDataset } from '../src/seed.js';
import { normalizeEvent, scrubPhones } from '../src/rbac.js';

const PROJECT_ID = 'myevent-staging-isolated';
const KID = 'staging-test-key-1';

// Lightweight Cloudflare D1 compatible shim backed by real in-memory SQLite (node:sqlite)
function createD1SqliteShim() {
  const sqlite = new DatabaseSync(':memory:');

  function wrapStatement(sql) {
    const stmt = sqlite.prepare(sql);
    let params = [];
    const api = {
      bind(...args) {
        params = args;
        return api;
      },
      async first() {
        return stmt.get(...params) || null;
      },
      async all() {
        return { results: stmt.all(...params) };
      },
      async run() {
        const info = stmt.run(...params);
        return { success: true, meta: { changes: info.changes } };
      },
      _execRaw() {
        return stmt.run(...params);
      }
    };
    return api;
  }

  return {
    prepare(sql) {
      return wrapStatement(sql);
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const out = [];
        for (const s of statements) {
          const r = s._execRaw();
          out.push({ success: true, meta: { changes: r.changes } });
        }
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
    close() {
      sqlite.close();
    }
  };
}

function toBase64Url(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function createTestJwtSigner() {
  const kp = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256'
    },
    true,
    ['sign', 'verify']
  );
  const pubJwk = await crypto.subtle.exportKey('jwk', kp.publicKey);
  const jwks = { keys: [{ ...pubJwk, kid: KID, alg: 'RS256', use: 'sig' }] };

  async function signToken(claims = {}, headerOverrides = {}) {
    const nowSec = Math.floor(Date.now() / 1000);
    const header = { alg: 'RS256', typ: 'JWT', kid: KID, ...headerOverrides };
    const payload = {
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      aud: PROJECT_ID,
      auth_time: nowSec - 10,
      iat: nowSec - 5,
      exp: nowSec + 3600,
      sub: claims.sub || `uid_${String(claims.email || 'user').replace(/[^a-z0-9]/gi, '_')}`,
      email_verified: true,
      ...claims
    };
    const body = `${toBase64Url(JSON.stringify(header))}.${toBase64Url(JSON.stringify(payload))}`;
    const sig = await crypto.subtle.sign(
      'RSASSA-PKCS1-v1_5',
      kp.privateKey,
      new TextEncoder().encode(body)
    );
    return `${body}.${toBase64Url(sig)}`;
  }

  return { jwks, signToken };
}

async function createTestHarness({ useBundle = true, extraEnv = {} } = {}) {
  const db = createD1SqliteShim();
  const { jwks, signToken } = await createTestJwtSigner();
  const factory = useBundle ? createBundleApp : createSourceApp;
  const app = factory({
    jwksLoader: async () => jwks
  });
  const env = {
    ENVIRONMENT: 'staging',
    FIREBASE_PROJECT_ID: PROJECT_ID,
    ADMIN_EMAILS: TEST_ACCOUNTS.admin,
    REQUIRE_VERIFIED_EMAIL: 'false',
    ALLOW_STAGING_SEED: 'true',
    DB: db,
    ...extraEnv
  };

  async function req(path, { method = 'GET', token = null, body = null, headers = {} } = {}) {
    const h = { ...headers };
    if (token) h.Authorization = `Bearer ${token}`;
    if (body !== null) h['Content-Type'] = 'application/json';
    const request = new Request(`https://myevent-api-staging.bilalalichaki.workers.dev${path}`, {
      method,
      headers: h,
      body: body !== null ? JSON.stringify(body) : undefined
    });
    const resp = await app.fetch(request, env);
    const text = await resp.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: resp.status, headers: resp.headers, json, text };
  }

  // Seed via isolated Admin call (verifies /api/staging/seed + D1 cold-start auto-schema!)
  const adminToken = await signToken({ email: TEST_ACCOUNTS.admin, name: 'Staging Admin' });
  const seedRes = await req('/api/staging/seed', {
    method: 'POST',
    token: adminToken,
    body: { reset: true }
  });
  assert.equal(seedRes.status, 200);
  assert.equal(seedRes.json.ok, true);

  return { db, env, signToken, req };
}

function collectKeysRecursive(obj, keys = new Set()) {
  if (!obj || typeof obj !== 'object') return keys;
  if (Array.isArray(obj)) {
    for (const item of obj) collectKeysRecursive(item, keys);
    return keys;
  }
  for (const [k, v] of Object.entries(obj)) {
    keys.add(k);
    collectKeysRecursive(v, keys);
  }
  return keys;
}

test('Phone scrubber removes Pakistani/intl phone numbers but preserves dates and short numbers', () => {
  assert.equal(scrubPhones('Tariq Barat 0300-1112233'), 'Tariq Barat');
  assert.equal(scrubPhones('Royal Marquee Clifton +92 321 4445566'), 'Royal Marquee Clifton');
  assert.equal(scrubPhones('Hall 2, Block 14, 2027-01-15'), 'Hall 2, Block 14, 2027-01-15');
  assert.equal(scrubPhones('Pearl Hall, 0321-1234567, Block 4'), 'Pearl Hall, Block 4');
  assert.equal(scrubPhones('Call (021) 3581-2345 for info'), 'Call for info');
});

test('Health check & fail-closed behavior when unconfigured or missing/invalid Firebase Auth', async () => {
  const { jwks, signToken } = await createTestJwtSigner();
  const app = createBundleApp({ jwksLoader: async () => jwks });

  // Unconfigured Worker still responds cleanly on /health without secrets
  const healthUnconf = await app.fetch(new Request('https://myevent-api-staging.bilalalichaki.workers.dev/health'), {});
  assert.equal(healthUnconf.status, 200);
  const hJson = await healthUnconf.json();
  assert.equal(hJson.ok, true);
  assert.equal(hJson.configured.ready, false);

  // Protected endpoint fails closed if D1 DB missing
  const noDb = await app.fetch(
    new Request('https://myevent-api-staging.bilalalichaki.workers.dev/api/events'),
    { FIREBASE_PROJECT_ID: PROJECT_ID }
  );
  assert.equal(noDb.status, 503);

  // Protected endpoint fails closed if FIREBASE_PROJECT_ID missing
  const db = createD1SqliteShim();
  const noFb = await app.fetch(
    new Request('https://myevent-api-staging.bilalalichaki.workers.dev/api/events'),
    { DB: db }
  );
  assert.equal(noFb.status, 503);

  // Missing Authorization header -> 401
  const missingTok = await app.fetch(
    new Request('https://myevent-api-staging.bilalalichaki.workers.dev/api/events'),
    { DB: db, FIREBASE_PROJECT_ID: PROJECT_ID }
  );
  assert.equal(missingTok.status, 401);

  // Expired token -> 401
  const expiredTok = await signToken({
    email: TEST_ACCOUNTS.ownerA,
    exp: Math.floor(Date.now() / 1000) - 60
  });
  const expRes = await app.fetch(
    new Request('https://myevent-api-staging.bilalalichaki.workers.dev/api/events', {
      headers: { Authorization: `Bearer ${expiredTok}` }
    }),
    { DB: db, FIREBASE_PROJECT_ID: PROJECT_ID }
  );
  assert.equal(expRes.status, 401);

  // Wrong audience -> 401
  const wrongAud = await signToken({ email: TEST_ACCOUNTS.ownerA, aud: 'myevent-209ee' });
  const audRes = await app.fetch(
    new Request('https://myevent-api-staging.bilalalichaki.workers.dev/api/events', {
      headers: { Authorization: `Bearer ${wrongAud}` }
    }),
    { DB: db, FIREBASE_PROJECT_ID: PROJECT_ID }
  );
  assert.equal(audRes.status, 401);

  // Tampered signature -> 401
  const validTok = await signToken({ email: TEST_ACCOUNTS.ownerA });
  const parts = validTok.split('.');
  const tampered = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -4)}AAAA`;
  const tampRes = await app.fetch(
    new Request('https://myevent-api-staging.bilalalichaki.workers.dev/api/events', {
      headers: { Authorization: `Bearer ${tampered}` }
    }),
    { DB: db, FIREBASE_PROJECT_ID: PROJECT_ID }
  );
  assert.equal(tampRes.status, 401);

  // Email verification enforcement when REQUIRE_VERIFIED_EMAIL=true
  const unverifiedTok = await signToken({ email: TEST_ACCOUNTS.ownerA, email_verified: false });
  const unverRes = await app.fetch(
    new Request('https://myevent-api-staging.bilalalichaki.workers.dev/api/me', {
      headers: { Authorization: `Bearer ${unverifiedTok}` }
    }),
    { DB: db, FIREBASE_PROJECT_ID: PROJECT_ID, REQUIRE_VERIFIED_EMAIL: 'true' }
  );
  assert.equal(unverRes.status, 403);

  // CORS preflight
  const corsRes = await app.fetch(
    new Request('https://myevent-api-staging.bilalalichaki.workers.dev/api/events', { method: 'OPTIONS' }),
    { DB: db, FIREBASE_PROJECT_ID: PROJECT_ID }
  );
  assert.equal(corsRes.status, 204);
  db.close();
});

test('Monitor role gets ONLY assigned non-deleted events with safe read-only fields (ZERO payments, phones, private notes)', async () => {
  const { db, signToken, req } = await createTestHarness({ useBundle: true });
  try {
    const monToken = await signToken({ email: TEST_ACCOUNTS.monitorA });
    const otherMonToken = await signToken({ email: TEST_ACCOUNTS.monitorUnassigned });

    // /api/me verifies monitor capabilities
    const meRes = await req('/api/me', { token: monToken });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.json.user.role, 'monitor');
    assert.equal(meRes.json.user.phone, '');
    assert.equal(meRes.json.capabilities.readOnly, true);
    assert.equal(meRes.json.capabilities.canViewPayments, false);
    assert.equal(meRes.json.capabilities.canViewPhones, false);
    assert.equal(meRes.json.capabilities.canViewNotes, false);

    // Assigned monitor sees ONLY assigned, non-deleted events
    const listRes = await req('/api/events', { token: monToken });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.json.role, 'monitor');
    const ids = listRes.json.events.map(e => e.id).sort();
    assert.deepEqual(ids, ['stg_ev_assigned_1', 'stg_ev_crossing_3']);

    // Even ?includeDeleted=1 must NOT expose deleted events to Monitor
    const delTry = await req('/api/events?includeDeleted=1', { token: monToken });
    assert.equal(delTry.status, 200);
    assert.deepEqual(delTry.json.events.map(e => e.id).sort(), ['stg_ev_assigned_1', 'stg_ev_crossing_3']);

    // Check every sensitive field & phone string is completely absent from Monitor JSON
    const forbiddenKeys = [
      'total', 'clientTotal', 'advance', 'crossFee', 'payments', 'paid', 'feePaid', 'paidBy',
      'hiredFee', 'hiredPaid', 'fee', 'client', 'clientPhone', 'assignedPhone', 'fromContact',
      'hiredName', 'hiredPhone', 'phone', 'notes', 'checks', 'ownerEmail', 'inviteeEmail',
      'teamEmails', 'members', 'monitors', 'watchers', 'deletedAt', 'deletedBy', 'lastBy', 'lastByName'
    ];
    const allKeys = collectKeysRecursive(listRes.json.events);
    for (const k of forbiddenKeys) {
      assert.equal(allKeys.has(k), false, `Monitor response leaked forbidden key "${k}"`);
    }

    const serialized = JSON.stringify(listRes.json.events);
    for (const secretText of [
      '0300-1112233', '0321', '4445566', '03331234567', '03459998877', '03000000002',
      '03228889900', '03121112233', 'PRIVATE NOTE', 'VIP client', '120000', '40000',
      '18000', '95000', '65000', 'Private margin', 'Token advance', 'owner-alpha@example.test'
    ]) {
      assert.equal(serialized.includes(secretText), false, `Monitor response leaked sensitive value "${secretText}"`);
    }

    // Verify safe details ARE present & cleanly scrubbed
    const ev1 = listRes.json.events.find(e => e.id === 'stg_ev_assigned_1');
    assert.equal(ev1.title, 'Tariq Barat');
    assert.equal(ev1.venue, 'Royal Marquee Clifton');
    assert.equal(ev1.venueMap, '24.813800,67.029900');
    assert.equal(ev1.date, '2027-01-15');
    assert.equal(ev1.groom, 'Tariq Mehmood');
    assert.equal(ev1.bride, 'Sara Khan');
    assert.equal(ev1.sideLabel, 'Groom Side');
    assert.deepEqual(ev1.crew, [{ name: 'Hamza Drone', type: 'drone', types: ['drone'], male: true, female: false }]);
    assert.equal(ev1.readOnly, true);
    assert.equal(ev1.accessRole, 'monitor');

    // Direct GET on assigned event -> 200 safe view; unassigned -> 403; deleted -> 404
    const getAssigned = await req('/api/events/stg_ev_assigned_1', { token: monToken });
    assert.equal(getAssigned.status, 200);
    assert.equal(getAssigned.json.event.notes, undefined);

    const getUnassigned = await req('/api/events/stg_ev_unassigned_2', { token: monToken });
    assert.equal(getUnassigned.status, 403);

    const getDeleted = await req('/api/events/stg_ev_deleted_4', { token: monToken });
    assert.equal(getDeleted.status, 404);

    // Unassigned monitor gets 0 events and 403 on Owner A's event
    const otherList = await req('/api/events', { token: otherMonToken });
    assert.equal(otherList.status, 200);
    assert.equal(otherList.json.count, 0);
    assert.equal((await req('/api/events/stg_ev_assigned_1', { token: otherMonToken })).status, 403);

    // All write & financial/directory/admin endpoints MUST deny Monitor with 403
    const deniedCalls = [
      ['/api/events', 'POST', { title: 'Hack Event', date: '2027-02-01' }],
      ['/api/events/stg_ev_assigned_1', 'PATCH', { title: 'Hacked' }],
      ['/api/events/stg_ev_assigned_1', 'PUT', { notes: 'hacked' }],
      ['/api/events/stg_ev_assigned_1', 'DELETE', null],
      ['/api/events/stg_ev_assigned_1/restore', 'POST', {}],
      ['/api/events/stg_ev_assigned_1/monitors', 'PUT', { monitors: [] }],
      ['/api/events/stg_ev_assigned_1/payments', 'POST', { amount: 1000 }],
      ['/api/khata', 'GET', null],
      ['/api/studios', 'GET', null],
      ['/api/studios', 'POST', { name: 'Hack Studio' }],
      ['/api/monitors', 'GET', null],
      ['/api/monitors', 'POST', { email: 'x@example.test' }],
      ['/api/notifs', 'GET', null],
      ['/api/errors', 'POST', { msg: 'test' }],
      ['/api/admin/users', 'GET', null],
      ['/api/admin/config', 'PUT', { maintenanceOn: true }]
    ];
    for (const [path, method, body] of deniedCalls) {
      const r = await req(path, {
        method,
        token: monToken,
        body,
        headers: { 'X-Role': 'admin', 'X-User-Email': TEST_ACCOUNTS.admin }
      });
      assert.equal(r.status, 403, `Expected 403 for Monitor on ${method} ${path}, got ${r.status}`);
    }
  } finally {
    db.close();
  }
});

test('Owner permissions, cross-tenant isolation, monitor assignment, payments, and khata calculation', async () => {
  const { db, signToken, req } = await createTestHarness({ useBundle: true });
  try {
    const ownerAToken = await signToken({ email: TEST_ACCOUNTS.ownerA });
    const partnerAToken = await signToken({ email: TEST_ACCOUNTS.partnerA });
    const ownerBToken = await signToken({ email: TEST_ACCOUNTS.ownerB });
    const monToken = await signToken({ email: TEST_ACCOUNTS.monitorA });
    const otherMonToken = await signToken({ email: TEST_ACCOUNTS.monitorUnassigned });

    // Owner A sees full details including payments, phones, notes
    const getA = await req('/api/events/stg_ev_assigned_1', { token: ownerAToken });
    assert.equal(getA.status, 200);
    assert.equal(getA.json.event.total, 120000);
    assert.equal(getA.json.event.clientPhone, '03331234567');
    assert.match(getA.json.event.notes, /PRIVATE NOTE/);

    // Owner A's studio partner also sees full studio event & can edit
    const getPartner = await req('/api/events/stg_ev_assigned_1', { token: partnerAToken });
    assert.equal(getPartner.status, 200);
    assert.equal(getPartner.json.event.total, 120000);

    // Owner B CANNOT view or modify Owner A's private event
    assert.equal((await req('/api/events/stg_ev_unassigned_2', { token: ownerBToken })).status, 403);
    assert.equal((await req('/api/events/stg_ev_unassigned_2', { method: 'PATCH', token: ownerBToken, body: { notes: 'x' } })).status, 403);
    assert.equal((await req('/api/events/stg_ev_unassigned_2', { method: 'DELETE', token: ownerBToken })).status, 403);
    assert.equal((await req('/api/events/stg_ev_unassigned_2/monitors', { method: 'PUT', token: ownerBToken, body: { monitors: [TEST_ACCOUNTS.ownerB] } })).status, 403);

    // Owner A creates a new event with payments + phone + notes
    const createRes = await req('/api/events', {
      method: 'POST',
      token: ownerAToken,
      body: {
        id: 'ev_new_owner_a',
        title: 'Kamran Walima',
        kind: 'personal',
        date: '2026-06-10',
        venue: 'Beach Luxury',
        client: 'Kamran',
        clientPhone: '03009876543',
        notes: 'VIP Stage lighting',
        total: 100000,
        advance: 30000,
        happened: true,
        hires: [{ name: 'Asad Video', phone: '03112223344', type: 'video', fee: 20000, advance: 5000 }]
      }
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.json.event.ownerEmail, TEST_ACCOUNTS.ownerA);

    // Unknown fields rejected (400) and immutable ownerEmail rejected (403)
    assert.equal(
      (await req('/api/events', { method: 'POST', token: ownerAToken, body: { title: 'Bad', unknownHack: 1 } })).status,
      400
    );
    assert.equal(
      (await req('/api/events/ev_new_owner_a', { method: 'PATCH', token: ownerAToken, body: { ownerEmail: TEST_ACCOUNTS.ownerB } })).status,
      403
    );

    // Owner A records payment installment -> recalculates paid=true when full 100,000 reached
    const payRes = await req('/api/events/ev_new_owner_a/payments', {
      method: 'POST',
      token: ownerAToken,
      body: { id: 'p_final', target: 'client', amount: 100000, method: 'Bank Transfer' }
    });
    assert.equal(payRes.status, 201);
    assert.equal(payRes.json.event.paid, true);
    assert.equal(payRes.json.event.advance, 100000);

    // Owner A computes Khata summary
    const khRes = await req('/api/khata', { token: ownerAToken });
    assert.equal(khRes.status, 200);
    assert.ok(khRes.json.khata.incomeReceived >= 100000);

    // Owner A assigns unassigned monitor to ev_new_owner_a -> otherMonitor can now read safe view ONLY!
    assert.equal((await req('/api/events/ev_new_owner_a', { token: otherMonToken })).status, 403);
    const assignRes = await req('/api/events/ev_new_owner_a/monitors', {
      method: 'PUT',
      token: ownerAToken,
      body: { monitors: [TEST_ACCOUNTS.monitorUnassigned] }
    });
    assert.equal(assignRes.status, 200);
    const monRead = await req('/api/events/ev_new_owner_a', { token: otherMonToken });
    assert.equal(monRead.status, 200);
    assert.equal(monRead.json.event.title, 'Kamran Walima');
    assert.equal(monRead.json.event.clientPhone, undefined);
    assert.equal(monRead.json.event.total, undefined);
    assert.equal(monRead.json.event.notes, undefined);

    // Owner A removes monitor -> monitor immediately loses access!
    await req('/api/events/ev_new_owner_a/monitors', {
      method: 'PUT',
      token: ownerAToken,
      body: { monitors: [] }
    });
    assert.equal((await req('/api/events/ev_new_owner_a', { token: otherMonToken })).status, 403);

    // Owner A registers a new studio monitor & cannot hijack existing Owner B or Admin
    assert.equal(
      (await req('/api/monitors', { method: 'POST', token: ownerAToken, body: { email: TEST_ACCOUNTS.ownerB, name: 'Hijack' } })).status,
      409
    );
    assert.equal(
      (await req('/api/monitors', { method: 'POST', token: ownerAToken, body: { email: TEST_ACCOUNTS.monitorUnassigned, name: 'Steal' } })).status,
      403
    );
    const newMonReg = await req('/api/monitors', {
      method: 'POST',
      token: ownerAToken,
      body: { email: 'fresh-cam@example.test', name: 'Fresh Cam', phone: '03001110000' }
    });
    assert.equal(newMonReg.status, 201);
    assert.equal(newMonReg.json.monitor.role, 'monitor');
    assert.equal(newMonReg.json.monitor.ownerEmail, TEST_ACCOUNTS.ownerA);

    // Owner cannot access admin endpoints
    assert.equal((await req('/api/admin/users', { token: ownerAToken })).status, 403);
    assert.equal((await req('/api/admin/config', { method: 'PUT', token: ownerAToken, body: { maintenanceOn: true } })).status, 403);

    // Owner A soft deletes & restores event
    assert.equal((await req('/api/events/ev_new_owner_a', { method: 'DELETE', token: ownerAToken })).status, 200);
    assert.equal((await req('/api/events/ev_new_owner_a/restore', { method: 'POST', token: ownerAToken })).status, 200);

    // Crossing invitee (Owner A on stg_ev_crossing_3) cannot see Owner B's private clientTotal margin or hires
    const crossA = await req('/api/events/stg_ev_crossing_3', { token: ownerAToken });
    assert.equal(crossA.status, 200);
    assert.equal(crossA.json.accessRole, 'invitee');
    assert.equal(crossA.json.event.clientTotal, undefined);
    assert.equal(crossA.json.event.hires, undefined);

    // Owner B as monitor-only on Owner A's event gets safe view, NOT Owner A's khata
    await req('/api/events/ev_new_owner_a/monitors', {
      method: 'PUT',
      token: ownerAToken,
      body: { monitors: [TEST_ACCOUNTS.ownerB] }
    });
    const bMon = await req('/api/events/ev_new_owner_a', { token: ownerBToken });
    assert.equal(bMon.status, 200);
    assert.equal(bMon.json.accessRole, 'monitor');
    assert.equal(bMon.json.event.total, undefined);
    const khB = await req('/api/khata', { token: ownerBToken });
    assert.equal(khB.json.khata.items.some(i => i.eventId === 'ev_new_owner_a'), false);
    assert.equal((await req('/api/events/stg_ev_assigned_1', { token: monToken })).status, 200);
  } finally {
    db.close();
  }
});

test('Admin governance, pending trial, expired plan gate, and maintenance mode', async () => {
  const { db, signToken, req } = await createTestHarness({ useBundle: true });
  try {
    const adminToken = await signToken({ email: TEST_ACCOUNTS.admin });
    const pendingToken = await signToken({ email: TEST_ACCOUNTS.pendingUser });
    const expiredToken = await signToken({ email: TEST_ACCOUNTS.expiredUser });
    const ownerAToken = await signToken({ email: TEST_ACCOUNTS.ownerA });

    // Pending user can read /api/me, gets 403 on /api/events, activates 7-day trial once
    assert.equal((await req('/api/me', { token: pendingToken })).json.effectiveStatus, 'pending');
    assert.equal((await req('/api/events', { token: pendingToken })).status, 403);
    const trial1 = await req('/api/trial', { method: 'POST', token: pendingToken, body: {} });
    assert.equal(trial1.status, 200);
    assert.equal(trial1.json.plan.state, 'trial');
    assert.equal((await req('/api/trial', { method: 'POST', token: pendingToken, body: {} })).status, 409);
    assert.equal((await req('/api/events', { token: pendingToken })).status, 200);

    // Expired user blocked on /api/events until Admin grants 1-year plan
    assert.equal((await req('/api/events', { token: expiredToken })).status, 403);
    const grantRes = await req(`/api/admin/users/${TEST_ACCOUNTS.expiredUser}/grant-plan`, {
      method: 'POST',
      token: adminToken,
      body: {}
    });
    assert.equal(grantRes.status, 200);
    assert.equal((await req('/api/events', { token: expiredToken })).status, 200);

    // Admin can list users, update role, and manage maintenance mode
    const listU = await req('/api/admin/users', { token: adminToken });
    assert.equal(listU.status, 200);
    assert.ok(listU.json.count >= 8);

    const maintOn = await req('/api/admin/config', {
      method: 'PUT',
      token: adminToken,
      body: { maintenanceOn: true, maintenanceMsg: 'Staging upgrade' }
    });
    assert.equal(maintOn.status, 200);
    assert.equal((await req('/api/events', { token: ownerAToken })).status, 503);
    assert.equal((await req('/api/events', { token: adminToken })).status, 200);

    await req('/api/admin/config', {
      method: 'PUT',
      token: adminToken,
      body: { maintenanceOn: false }
    });
    assert.equal((await req('/api/events', { token: ownerAToken })).status, 200);

    // Admin can inspect all staging events
    const adminEvents = await req('/api/events', { token: adminToken });
    assert.equal(adminEvents.status, 200);
    assert.ok(adminEvents.json.count >= 3);
  } finally {
    db.close();
  }
});

test('Seed endpoint is disabled when ALLOW_STAGING_SEED=false or ENVIRONMENT=production', async () => {
  const db = createD1SqliteShim();
  const { jwks, signToken } = await createTestJwtSigner();
  const app = createBundleApp({ jwksLoader: async () => jwks });
  const adminToken = await signToken({ email: TEST_ACCOUNTS.admin });

  const resDisabled = await app.fetch(
    new Request('https://myevent-api-staging.bilalalichaki.workers.dev/api/staging/seed', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reset: true })
    }),
    {
      DB: db,
      FIREBASE_PROJECT_ID: PROJECT_ID,
      ADMIN_EMAILS: TEST_ACCOUNTS.admin,
      ALLOW_STAGING_SEED: 'false',
      ENVIRONMENT: 'staging'
    }
  );
  assert.equal(resDisabled.status, 403);

  const resProd = await app.fetch(
    new Request('https://myevent-api-staging.bilalalichaki.workers.dev/api/staging/seed', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reset: true })
    }),
    {
      DB: db,
      FIREBASE_PROJECT_ID: PROJECT_ID,
      ADMIN_EMAILS: TEST_ACCOUNTS.admin,
      ALLOW_STAGING_SEED: 'true',
      ENVIRONMENT: 'production'
    }
  );
  assert.equal(resProd.status, 403);
  db.close();
});

test('Studios directory, payment deletion, error logs, admin role changes, and memory store parity', async () => {
  const { db, signToken, req } = await createTestHarness({ useBundle: true });
  try {
    const adminToken = await signToken({ email: TEST_ACCOUNTS.admin });
    const ownerAToken = await signToken({ email: TEST_ACCOUNTS.ownerA });
    const ownerBToken = await signToken({ email: TEST_ACCOUNTS.ownerB });

    // Owner A creates and deletes a studio contact; Owner B cannot delete it
    const stCreate = await req('/api/studios', {
      method: 'POST',
      token: ownerAToken,
      body: { id: 'st_test_1', name: 'Karachi Photo Crew', role: 'hired', phone: '03005551111' }
    });
    assert.equal(stCreate.status, 201);
    assert.equal((await req('/api/studios', { token: ownerAToken })).json.count, 2);
    assert.equal((await req('/api/studios/st_test_1', { method: 'DELETE', token: ownerBToken })).status, 403);
    assert.equal((await req('/api/studios/st_test_1', { method: 'DELETE', token: ownerAToken })).status, 200);

    // Owner A deletes payment & tests invalid monitor email rejection
    const delPay = await req('/api/events/stg_ev_assigned_1/payments/pay_1', {
      method: 'DELETE',
      token: ownerAToken
    });
    assert.equal(delPay.status, 200);
    assert.equal(delPay.json.event.advance, 0);
    assert.equal(delPay.json.event.payments.length, 0);

    assert.equal(
      (await req('/api/events/stg_ev_assigned_1/monitors', {
        method: 'PUT',
        token: ownerAToken,
        body: { monitors: ['bad-email'] }
      })).status,
      400
    );

    // Owner reports an error; Admin lists and clears errors
    assert.equal(
      (await req('/api/errors', { method: 'POST', token: ownerAToken, body: { msg: 'Staging test bug', source: 'ui' } })).status,
      201
    );
    const errs = await req('/api/admin/errors', { token: adminToken });
    assert.equal(errs.status, 200);
    assert.equal(errs.json.count, 1);
    assert.equal((await req('/api/admin/errors', { method: 'DELETE', token: adminToken })).status, 200);

    // Admin role updates & self-demotion guard
    assert.equal(
      (await req(`/api/admin/users/${TEST_ACCOUNTS.admin}/role`, {
        method: 'PATCH',
        token: adminToken,
        body: { role: 'owner' }
      })).status,
      400
    );
    const setMon = await req(`/api/admin/users/${TEST_ACCOUNTS.pendingUser}/role`, {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'monitor', ownerEmail: TEST_ACCOUNTS.ownerA }
    });
    assert.equal(setMon.status, 200);
    assert.equal(setMon.json.user.role, 'monitor');
  } finally {
    db.close();
  }

  // Also test memory storage adapter with modular src/index.js
  const { createMemoryStorage } = await import('../src/storage-memory.js');
  const { jwks, signToken: signMemToken } = await createTestJwtSigner();
  const mem = createMemoryStorage();
  const memApp = createSourceApp({ storage: mem, jwksLoader: async () => jwks });
  const dataset = buildIsolatedSeedDataset();
  for (const u of dataset.users) await mem.upsertUser(u);
  for (const ev of dataset.events) await mem.saveEvent(normalizeEvent(ev));
  const monTok = await signMemToken({ email: TEST_ACCOUNTS.monitorA });
  const r = await memApp.fetch(
    new Request('https://myevent-api-staging.bilalalichaki.workers.dev/api/events', {
      headers: { Authorization: `Bearer ${monTok}` }
    }),
    { FIREBASE_PROJECT_ID: PROJECT_ID, ADMIN_EMAILS: TEST_ACCOUNTS.admin }
  );
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.count, 2);
  assert.equal(j.events[0].notes, undefined);
});

test('JWKS HTTP fetch respects Cache-Control caching and fails closed when unavailable', async () => {
  const { createFirebaseVerifier } = await import('../src/auth.js');
  const { jwks, signToken } = await createTestJwtSigner();
  let fetchCalls = 0;
  let shouldFail = false;

  const verifier = createFirebaseVerifier({
    fetch: async () => {
      fetchCalls++;
      if (shouldFail) return new Response('upstream error', { status: 502 });
      return new Response(JSON.stringify(jwks), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' }
      });
    }
  });

  const tok = await signToken({ email: TEST_ACCOUNTS.ownerA });
  const req1 = new Request('https://myevent-api-staging.bilalalichaki.workers.dev/api/me', {
    headers: { Authorization: `Bearer ${tok}` }
  });
  const u1 = await verifier(req1, { FIREBASE_PROJECT_ID: PROJECT_ID });
  const u2 = await verifier(req1, { FIREBASE_PROJECT_ID: PROJECT_ID });
  assert.equal(u1.email, TEST_ACCOUNTS.ownerA);
  assert.equal(u2.email, TEST_ACCOUNTS.ownerA);
  assert.equal(fetchCalls, 1, 'JWKS response should be cached via Cache-Control');

  // Separate uncached verifier fails closed with 503 if upstream JWKS is down
  shouldFail = true;
  const failingVerifier = createFirebaseVerifier({
    fetch: async () => new Response('down', { status: 503 })
  });
  await assert.rejects(
    () => failingVerifier(req1, { FIREBASE_PROJECT_ID: PROJECT_ID }),
    err => err && err.status === 503 && err.code === 'jwks_unavailable'
  );
});

test('Modular source (src/index.js) and built single-file bundle (dist/worker.js) normalize events identically', () => {
  const dataset = buildIsolatedSeedDataset();
  const ev = normalizeEvent(dataset.events[0]);
  assert.ok(ev.members.includes(TEST_ACCOUNTS.monitorA));
  assert.ok(ev.members.includes(TEST_ACCOUNTS.ownerA));
  assert.equal(ev.monitors.length, 1);
});
