/**
 * Isolated In-Memory Storage Adapter for automated tests & local dry-run verification.
 * Mirrors the exact contract and query semantics of storage-d1.js.
 */

import { canonicalRole, normalizeEmail, normalizeEmailList, normalizeEvent } from './rbac.js';

export function createMemoryStorage() {
  const users = new Map();
  const events = new Map();
  const studios = new Map();
  const notifs = new Map();
  const errors = new Map();
  let appConfig = {
    minBuild: 0,
    maintenanceOn: false,
    maintenanceMsg: '',
    flags: { quote: true, drive: true, signup: true, backup: true }
  };

  return {
    kind: 'memory',

    async init() {},

    async getUser(email) {
      const u = users.get(normalizeEmail(email));
      return u ? structuredClone(u) : null;
    },

    async upsertUser(user) {
      const em = normalizeEmail(user.email);
      const doc = {
        ...structuredClone(user),
        email: em,
        role: canonicalRole(user.role),
        ownerEmail: normalizeEmail(user.ownerEmail || '')
      };
      users.set(em, doc);
      return structuredClone(doc);
    },

    async listUsers(limit = 200) {
      const lim = Math.min(500, Math.max(1, Number(limit) || 200));
      return [...users.values()]
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
        .slice(0, lim)
        .map(u => structuredClone(u));
    },

    async listMonitorsByOwner(ownerEmail) {
      const oe = normalizeEmail(ownerEmail);
      return [...users.values()]
        .filter(u => u.role === 'monitor' && u.ownerEmail === oe)
        .map(u => structuredClone(u));
    },

    async deleteUser(email) {
      users.delete(normalizeEmail(email));
    },

    async getEvent(id) {
      const ev = events.get(String(id));
      return ev ? normalizeEvent(structuredClone(ev)) : null;
    },

    async listEventsForUser(caller, filters = {}) {
      const lim = Math.min(200, Math.max(1, Number(filters.limit) || 100));
      const me = normalizeEmail(caller.email);
      let list = [...events.values()].map(e => normalizeEvent(structuredClone(e)));

      if (!filters.includeDeleted) {
        list = list.filter(e => !e.deletedAt);
      }
      if (filters.date) list = list.filter(e => e.date === String(filters.date));
      if (filters.from) list = list.filter(e => e.date >= String(filters.from));
      if (filters.to) list = list.filter(e => e.date <= String(filters.to));
      if (filters.phase) list = list.filter(e => e.phase === String(filters.phase));
      if (filters.kind) list = list.filter(e => e.kind === String(filters.kind));

      if (caller.role !== 'admin') {
        if (caller.role === 'monitor') {
          list = list.filter(e => !e.deletedAt && (e.monitors || []).includes(me));
        } else {
          list = list.filter(
            e =>
              e.ownerEmail === me ||
              (e.teamEmails || []).includes(me) ||
              e.inviteeEmail === me ||
              (!e.deletedAt && (e.monitors || []).includes(me))
          );
        }
      }

      list.sort((a, b) => {
        const d = String(a.date || '').localeCompare(String(b.date || ''));
        return d !== 0 ? d : String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
      });
      return list.slice(0, lim);
    },

    async saveEvent(ev) {
      const doc = normalizeEvent(structuredClone(ev));
      events.set(doc.id, doc);
      return structuredClone(doc);
    },

    async deleteEvent(id) {
      events.delete(String(id));
    },

    async getStudio(id) {
      const s = studios.get(String(id));
      return s ? structuredClone(s) : null;
    },

    async listStudiosForUser(caller) {
      const me = normalizeEmail(caller.email);
      return [...studios.values()]
        .filter(s => caller.role === 'admin' || s.owner === me || (s.teamEmails || []).includes(me))
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
        .slice(0, 200)
        .map(s => structuredClone(s));
    },

    async saveStudio(st) {
      const doc = {
        ...structuredClone(st),
        owner: normalizeEmail(st.owner),
        teamEmails: normalizeEmailList([st.owner, ...(st.teamEmails || [])], 30)
      };
      studios.set(doc.id, doc);
      return structuredClone(doc);
    },

    async deleteStudio(id) {
      studios.delete(String(id));
    },

    async listNotifsForUser(email, limit = 100) {
      const me = normalizeEmail(email);
      return [...notifs.values()]
        .filter(n => n.to === me)
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
        .slice(0, limit)
        .map(n => structuredClone(n));
    },

    async saveNotif(n) {
      const doc = { ...structuredClone(n), to: normalizeEmail(n.to), from: normalizeEmail(n.from), read: !!n.read };
      notifs.set(doc.id, doc);
      return structuredClone(doc);
    },

    async markNotifsRead(email, ids) {
      const me = normalizeEmail(email);
      for (const id of ids) {
        const n = notifs.get(String(id));
        if (n && n.to === me) n.read = true;
      }
    },

    async getConfig() {
      return structuredClone(appConfig);
    },

    async saveConfig(cfg) {
      appConfig = structuredClone(cfg);
      return structuredClone(appConfig);
    },

    async listErrors(limit = 60) {
      return [...errors.values()]
        .sort((a, b) => String(b.ts || '').localeCompare(String(a.ts || '')))
        .slice(0, limit)
        .map(e => structuredClone(e));
    },

    async saveError(item) {
      errors.set(String(item.id), structuredClone(item));
      return structuredClone(item);
    },

    async deleteError(id) {
      errors.delete(String(id));
    },

    async clearErrors() {
      errors.clear();
    },

    async clearAll() {
      users.clear();
      events.clear();
      studios.clear();
      notifs.clear();
      errors.clear();
      appConfig = {
        minBuild: 0,
        maintenanceOn: false,
        maintenanceMsg: '',
        flags: { quote: true, drive: true, signup: true, backup: true }
      };
    }
  };
}
