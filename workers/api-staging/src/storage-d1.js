/**
 * Cloudflare D1 Storage Adapter (Free Plan compatible)
 * Automatically runs idempotent CREATE TABLE IF NOT EXISTS on cold start
 * so phone users only need to bind an empty D1 database as `DB`.
 */

import { canonicalRole, normalizeEmail, normalizeEmailList, normalizeEvent } from './rbac.js';

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    email TEXT PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    studio TEXT NOT NULL DEFAULT '',
    username TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    lang TEXT NOT NULL DEFAULT 'ur',
    role TEXT NOT NULL DEFAULT 'owner',
    status TEXT NOT NULL DEFAULT 'pending',
    plan TEXT NOT NULL DEFAULT '',
    trial_end INTEGER NOT NULL DEFAULT 0,
    paid_until INTEGER NOT NULL DEFAULT 0,
    owner_email TEXT NOT NULL DEFAULT '',
    approved_by TEXT NOT NULL DEFAULT '',
    approved_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_owner_email ON users (owner_email)`,
  `CREATE INDEX IF NOT EXISTS idx_users_role ON users (role)`,
  `CREATE INDEX IF NOT EXISTS idx_users_status ON users (status)`,
  `CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'personal',
    phase TEXT NOT NULL DEFAULT 'confirmed',
    status TEXT NOT NULL DEFAULT '',
    event_date TEXT NOT NULL DEFAULT '',
    studio TEXT NOT NULL DEFAULT '',
    deleted_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT '',
    payload_json TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_events_owner_date ON events (owner_email, event_date)`,
  `CREATE INDEX IF NOT EXISTS idx_events_deleted ON events (deleted_at)`,
  `CREATE TABLE IF NOT EXISTS event_access (
    event_id TEXT NOT NULL,
    email TEXT NOT NULL,
    access_type TEXT NOT NULL,
    PRIMARY KEY (event_id, email, access_type)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_event_access_lookup ON event_access (email, access_type)`,
  `CREATE TABLE IF NOT EXISTS studios (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'from',
    phone TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT '',
    payload_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS studio_access (
    studio_id TEXT NOT NULL,
    email TEXT NOT NULL,
    PRIMARY KEY (studio_id, email)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_studio_access_email ON studio_access (email)`,
  `CREATE TABLE IF NOT EXISTS notifs (
    id TEXT PRIMARY KEY,
    to_email TEXT NOT NULL,
    from_email TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT '',
    read INTEGER NOT NULL DEFAULT 0,
    payload_json TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_notifs_to ON notifs (to_email, created_at)`,
  `CREATE TABLE IF NOT EXISTS app_config (
    doc_id TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS error_logs (
    id TEXT PRIMARY KEY,
    ts TEXT NOT NULL DEFAULT '',
    payload_json TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_error_logs_ts ON error_logs (ts)`
];

const initializedDbs = new WeakMap();

export function createD1Storage(db) {
  async function ensureInit() {
    if (!db) throw new Error('D1 binding DB is missing');
    let p = initializedDbs.get(db);
    if (!p) {
      p = (async () => {
        for (const sql of SCHEMA_STATEMENTS) {
          await db.prepare(sql).run();
        }
      })().catch(err => {
        initializedDbs.delete(db);
        throw err;
      });
      initializedDbs.set(db, p);
    }
    await p;
  }

  function accessRowsForEvent(ev) {
    const rows = [];
    const seen = new Set();
    const push = (email, type) => {
      const em = normalizeEmail(email);
      if (!em || !em.includes('@')) return;
      const key = `${em}|${type}`;
      if (seen.has(key)) return;
      seen.add(key);
      rows.push({ email: em, type });
    };
    push(ev.ownerEmail, 'owner');
    for (const em of normalizeEmailList(ev.teamEmails || [], 30)) push(em, 'team');
    if (ev.inviteeEmail) push(ev.inviteeEmail, 'invitee');
    for (const em of normalizeEmailList(ev.watchers || [], 30)) push(em, 'watcher');
    for (const em of normalizeEmailList(ev.monitors || [], 30)) push(em, 'monitor');
    return rows;
  }

  return {
    kind: 'd1',

    async init() {
      await ensureInit();
    },

    async getUser(email) {
      await ensureInit();
      const row = await db
        .prepare('SELECT raw_json FROM users WHERE email = ?')
        .bind(normalizeEmail(email))
        .first();
      return row ? JSON.parse(row.raw_json) : null;
    },

    async upsertUser(user) {
      await ensureInit();
      const em = normalizeEmail(user.email);
      const doc = {
        ...user,
        email: em,
        role: canonicalRole(user.role),
        ownerEmail: normalizeEmail(user.ownerEmail || '')
      };
      await db
        .prepare(
          `INSERT OR REPLACE INTO users
           (email, name, studio, username, phone, lang, role, status, plan, trial_end, paid_until, owner_email, approved_by, approved_at, created_at, updated_at, raw_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          doc.email,
          String(doc.name || ''),
          String(doc.studio || ''),
          String(doc.username || ''),
          String(doc.phone || ''),
          String(doc.lang || 'ur'),
          doc.role,
          String(doc.status || 'pending'),
          String(doc.plan || ''),
          Number(doc.trialEnd) || 0,
          Number(doc.paidUntil) || 0,
          doc.ownerEmail,
          String(doc.approvedBy || ''),
          String(doc.approvedAt || ''),
          String(doc.createdAt || ''),
          String(doc.updatedAt || ''),
          JSON.stringify(doc)
        )
        .run();
      return doc;
    },

    async listUsers(limit = 200) {
      await ensureInit();
      const lim = Math.min(500, Math.max(1, Number(limit) || 200));
      const res = await db
        .prepare('SELECT raw_json FROM users ORDER BY created_at DESC LIMIT ?')
        .bind(lim)
        .all();
      return (res.results || []).map(r => JSON.parse(r.raw_json));
    },

    async listMonitorsByOwner(ownerEmail) {
      await ensureInit();
      const res = await db
        .prepare(`SELECT raw_json FROM users WHERE role = 'monitor' AND owner_email = ? ORDER BY created_at DESC LIMIT 200`)
        .bind(normalizeEmail(ownerEmail))
        .all();
      return (res.results || []).map(r => JSON.parse(r.raw_json));
    },

    async deleteUser(email) {
      await ensureInit();
      await db.prepare('DELETE FROM users WHERE email = ?').bind(normalizeEmail(email)).run();
    },

    async getEvent(id) {
      await ensureInit();
      const row = await db
        .prepare('SELECT payload_json FROM events WHERE id = ?')
        .bind(String(id))
        .first();
      return row ? normalizeEvent(JSON.parse(row.payload_json)) : null;
    },

    async listEventsForUser(caller, filters = {}) {
      await ensureInit();
      const lim = Math.min(200, Math.max(1, Number(filters.limit) || 100));
      const where = [];
      const params = [];

      if (!filters.includeDeleted) {
        where.push(`(e.deleted_at IS NULL OR e.deleted_at = '')`);
      }
      if (filters.date) {
        where.push('e.event_date = ?');
        params.push(String(filters.date));
      }
      if (filters.from) {
        where.push('e.event_date >= ?');
        params.push(String(filters.from));
      }
      if (filters.to) {
        where.push('e.event_date <= ?');
        params.push(String(filters.to));
      }
      if (filters.phase) {
        where.push('e.phase = ?');
        params.push(String(filters.phase));
      }
      if (filters.kind) {
        where.push('e.kind = ?');
        params.push(String(filters.kind));
      }

      let sql;
      if (caller.role === 'admin') {
        const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
        sql = `SELECT e.payload_json FROM events e ${w} ORDER BY e.event_date ASC, e.updated_at DESC LIMIT ?`;
        params.push(lim);
      } else if (caller.role === 'monitor') {
        where.push('a.email = ?');
        where.push(`a.access_type = 'monitor'`);
        sql = `SELECT DISTINCT e.payload_json
               FROM events e
               INNER JOIN event_access a ON a.event_id = e.id
               WHERE ${where.join(' AND ')}
               ORDER BY e.event_date ASC, e.updated_at DESC
               LIMIT ?`;
        params.push(normalizeEmail(caller.email), lim);
      } else {
        where.push('a.email = ?');
        where.push(`a.access_type IN ('owner', 'team', 'invitee', 'monitor')`);
        sql = `SELECT DISTINCT e.payload_json
               FROM events e
               INNER JOIN event_access a ON a.event_id = e.id
               WHERE ${where.join(' AND ')}
               ORDER BY e.event_date ASC, e.updated_at DESC
               LIMIT ?`;
        params.push(normalizeEmail(caller.email), lim);
      }

      const res = await db.prepare(sql).bind(...params).all();
      return (res.results || []).map(r => normalizeEvent(JSON.parse(r.payload_json)));
    },

    async saveEvent(ev) {
      await ensureInit();
      const doc = normalizeEvent(ev);
      const accessRows = accessRowsForEvent(doc);
      const stmts = [
        db
          .prepare(
            `INSERT OR REPLACE INTO events
             (id, owner_email, kind, phase, status, event_date, studio, deleted_at, created_at, updated_at, payload_json)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            doc.id,
            doc.ownerEmail,
            doc.kind,
            doc.phase,
            doc.status,
            doc.date,
            doc.studio,
            doc.deletedAt,
            doc.createdAt,
            doc.updatedAt,
            JSON.stringify(doc)
          ),
        db.prepare('DELETE FROM event_access WHERE event_id = ?').bind(doc.id),
        ...accessRows.map(a =>
          db
            .prepare('INSERT OR IGNORE INTO event_access (event_id, email, access_type) VALUES (?, ?, ?)')
            .bind(doc.id, a.email, a.type)
        )
      ];
      await db.batch(stmts);
      return doc;
    },

    async deleteEvent(id) {
      await ensureInit();
      await db.batch([
        db.prepare('DELETE FROM event_access WHERE event_id = ?').bind(String(id)),
        db.prepare('DELETE FROM events WHERE id = ?').bind(String(id))
      ]);
    },

    async getStudio(id) {
      await ensureInit();
      const row = await db.prepare('SELECT payload_json FROM studios WHERE id = ?').bind(String(id)).first();
      return row ? JSON.parse(row.payload_json) : null;
    },

    async listStudiosForUser(caller) {
      await ensureInit();
      if (caller.role === 'admin') {
        const res = await db.prepare('SELECT payload_json FROM studios ORDER BY name ASC LIMIT 200').all();
        return (res.results || []).map(r => JSON.parse(r.payload_json));
      }
      const res = await db
        .prepare(
          `SELECT DISTINCT s.payload_json
           FROM studios s
           INNER JOIN studio_access sa ON sa.studio_id = s.id
           WHERE sa.email = ?
           ORDER BY s.name ASC LIMIT 200`
        )
        .bind(normalizeEmail(caller.email))
        .all();
      return (res.results || []).map(r => JSON.parse(r.payload_json));
    },

    async saveStudio(st) {
      await ensureInit();
      const doc = {
        ...st,
        owner: normalizeEmail(st.owner),
        teamEmails: normalizeEmailList([st.owner, ...(st.teamEmails || [])], 30)
      };
      const emails = normalizeEmailList([doc.owner, ...doc.teamEmails], 31);
      await db.batch([
        db
          .prepare(
            `INSERT OR REPLACE INTO studios (id, owner_email, name, role, phone, created_at, payload_json)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            doc.id,
            doc.owner,
            String(doc.name || ''),
            String(doc.role || 'from'),
            String(doc.phone || ''),
            String(doc.createdAt || ''),
            JSON.stringify(doc)
          ),
        db.prepare('DELETE FROM studio_access WHERE studio_id = ?').bind(doc.id),
        ...emails.map(em =>
          db.prepare('INSERT OR IGNORE INTO studio_access (studio_id, email) VALUES (?, ?)').bind(doc.id, em)
        )
      ]);
      return doc;
    },

    async deleteStudio(id) {
      await ensureInit();
      await db.batch([
        db.prepare('DELETE FROM studio_access WHERE studio_id = ?').bind(String(id)),
        db.prepare('DELETE FROM studios WHERE id = ?').bind(String(id))
      ]);
    },

    async listNotifsForUser(email, limit = 100) {
      await ensureInit();
      const res = await db
        .prepare('SELECT payload_json FROM notifs WHERE to_email = ? ORDER BY created_at DESC LIMIT ?')
        .bind(normalizeEmail(email), Math.min(200, Math.max(1, Number(limit) || 100)))
        .all();
      return (res.results || []).map(r => JSON.parse(r.payload_json));
    },

    async saveNotif(n) {
      await ensureInit();
      const doc = {
        ...n,
        to: normalizeEmail(n.to),
        from: normalizeEmail(n.from),
        read: !!n.read
      };
      await db
        .prepare(
          `INSERT OR REPLACE INTO notifs (id, to_email, from_email, created_at, read, payload_json)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .bind(doc.id, doc.to, doc.from, String(doc.createdAt || ''), doc.read ? 1 : 0, JSON.stringify(doc))
        .run();
      return doc;
    },

    async markNotifsRead(email, ids) {
      await ensureInit();
      const me = normalizeEmail(email);
      const stmts = [];
      for (const id of ids) {
        const row = await db
          .prepare('SELECT payload_json FROM notifs WHERE id = ? AND to_email = ?')
          .bind(String(id), me)
          .first();
        if (row) {
          const doc = { ...JSON.parse(row.payload_json), read: true };
          stmts.push(
            db
              .prepare('UPDATE notifs SET read = 1, payload_json = ? WHERE id = ? AND to_email = ?')
              .bind(JSON.stringify(doc), String(id), me)
          );
        }
      }
      if (stmts.length) await db.batch(stmts);
    },

    async getConfig() {
      await ensureInit();
      const row = await db.prepare(`SELECT payload_json FROM app_config WHERE doc_id = 'app'`).first();
      return row
        ? JSON.parse(row.payload_json)
        : { minBuild: 0, maintenanceOn: false, maintenanceMsg: '', flags: { quote: true, drive: true, signup: true, backup: true } };
    },

    async saveConfig(cfg) {
      await ensureInit();
      await db
        .prepare(`INSERT OR REPLACE INTO app_config (doc_id, payload_json) VALUES ('app', ?)`)
        .bind(JSON.stringify(cfg))
        .run();
      return cfg;
    },

    async listErrors(limit = 60) {
      await ensureInit();
      const res = await db
        .prepare('SELECT payload_json FROM error_logs ORDER BY ts DESC LIMIT ?')
        .bind(Math.min(200, Math.max(1, Number(limit) || 60)))
        .all();
      return (res.results || []).map(r => JSON.parse(r.payload_json));
    },

    async saveError(item) {
      await ensureInit();
      await db
        .prepare('INSERT OR REPLACE INTO error_logs (id, ts, payload_json) VALUES (?, ?, ?)')
        .bind(String(item.id), String(item.ts || ''), JSON.stringify(item))
        .run();
      return item;
    },

    async deleteError(id) {
      await ensureInit();
      await db.prepare('DELETE FROM error_logs WHERE id = ?').bind(String(id)).run();
    },

    async clearErrors() {
      await ensureInit();
      await db.prepare('DELETE FROM error_logs').run();
    },

    async clearAll() {
      await ensureInit();
      await db.batch([
        db.prepare('DELETE FROM event_access'),
        db.prepare('DELETE FROM events'),
        db.prepare('DELETE FROM studio_access'),
        db.prepare('DELETE FROM studios'),
        db.prepare('DELETE FROM notifs'),
        db.prepare('DELETE FROM error_logs'),
        db.prepare('DELETE FROM app_config'),
        db.prepare('DELETE FROM users')
      ]);
    }
  };
}
