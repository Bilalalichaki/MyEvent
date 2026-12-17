/* Trial / Package (plan) ka hisab. Owner ka plan poori studio (team) par lagta hai. */
import { ADMIN_EMAIL } from './i18n.js';

export const TRIAL_DAYS = 7;
export const YEAR_DAYS = 365;
export const DAY = 86400000;
export const WA_NUM = '923222058525';

/* state: legacy (purana user, koi plan nahi) | trial | paid | expired | none */
export function planInfo(p, now = Date.now()) {
  if (!p) return { state: 'none', until: 0, days: 0 };
  const plan = p.plan || '';
  if (!plan) return { state: 'legacy', until: 0, days: 0 };
  const until = Number(plan === 'trial' ? p.trialEnd : p.paidUntil) || 0;
  const days = Math.max(0, Math.ceil((until - now) / DAY));
  if (until > now) return { state: plan === 'trial' ? 'trial' : 'paid', until, days };
  return { state: 'expired', until, days: 0 };
}

/* Asal status: approved | pending | rejected | expired. Member ka plan us ke owner se aata hai. */
export function effStatus(p, ownerP) {
  const st = p.status || 'approved';
  if (st !== 'approved') return st;
  const src = (p.role === 'member' && ownerP) ? ownerP : p;
  return planInfo(src).state === 'expired' ? 'expired' : 'approved';
}

export const ownerEmailOf = p => (p && p.role === 'member' && Array.isArray(p.team) && p.team[0] && p.team[0].email) ? String(p.team[0].email).toLowerCase() : '';

export const planLabel = i => i.state === 'trial' ? `Free Trial · ${i.days} din baqi`
  : i.state === 'paid' ? `Active · ${i.days} din baqi`
  : i.state === 'expired' ? 'Khatam' : i.state === 'legacy' ? 'Purana account' : '—';

/* Admin ko kin accounts par kaam karna hai: naya pending, ya trial/plan khatam */
export const needsAction = u => !!u && u.email !== ADMIN_EMAIL && u.role !== 'member'
  && ((u.status || 'approved') === 'pending' || ((u.status || 'approved') === 'approved' && planInfo(u).state === 'expired'));
