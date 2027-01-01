/* Split a big event update into small chunks (Firestore rules cap the expression count per write). Audit fields go in every chunk. */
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
