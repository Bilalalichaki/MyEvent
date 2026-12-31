/* MyEvent backend (Cloud Functions, 2nd gen). NOT deployed until the owner approves (Blaze plan needed).
   Passwords never pass through Firestore: Firebase Auth stores them only as salted scrypt hashes.
   Every check below runs on the server, so a modified app cannot skip it. */
'use strict';
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();

const MEMBER_DOMAIN = '@member.myevent.app';
const OPTS = { region: 'us-central1', maxInstances: 5, enforceAppCheck: false };

const clean = v => String(v == null ? '' : v).trim();
const strongPw = p => typeof p === 'string' && p.length >= 8 && p.length <= 128 && /[A-Za-z]/.test(p) && /\d/.test(p);

/* caller must be a signed-in, approved studio owner (not a member account, not blocked/expired) */
async function requireOwner(req) {
  const t = req.auth && req.auth.token;
  if (!t || !t.email) throw new HttpsError('unauthenticated', 'Login zaroori hai');
  const owner = t.email.toLowerCase();
  if (owner.endsWith(MEMBER_DOMAIN)) throw new HttpsError('permission-denied', 'Member account ye kaam nahi kar sakta');
  const snap = await db.doc('users/' + owner).get();
  const u = snap.exists ? snap.data() : null;
  if (!u || u.status !== 'approved') throw new HttpsError('permission-denied', 'Account approved nahi hai');
  const now = Date.now();
  const planOk = owner === 'bilalalichaki@gmail.com'
    || (u.plan === 'paid' && Number(u.paidUntil) > now)
    || (u.plan === 'trial' && Number(u.trialEnd) > now);
  if (!planOk) throw new HttpsError('permission-denied', 'Plan active nahi hai');
  return { owner, u };
}

exports.createMember = onCall(OPTS, async req => {
  const { owner, u } = await requireOwner(req);
  const name = clean(req.data && req.data.name).slice(0, 80);
  const username = clean(req.data && req.data.username).toLowerCase();
  const pass = req.data && req.data.pass;
  if (!name) throw new HttpsError('invalid-argument', 'Naam likhein');
  if (!/^[a-z0-9._]{3,20}$/.test(username)) throw new HttpsError('invalid-argument', 'Username 3-20 harf: a-z, 0-9, . ya _');
  if (!strongPw(pass)) throw new HttpsError('invalid-argument', 'Password 8+ harf, harf aur number');
  const team = Array.isArray(u.team) ? u.team : [];
  if (team.length >= 30) throw new HttpsError('resource-exhausted', 'Team limit poori ho gayi');

  const email = username + MEMBER_DOMAIN;
  const uref = db.doc('usernames/' + username);
  if ((await uref.get()).exists) throw new HttpsError('already-exists', 'Ye username kisi aur ne le liya hai');

  let rec;
  try {
    rec = await admin.auth().createUser({ email, password: pass, displayName: name, emailVerified: true });
  } catch (er) {
    if (er.code === 'auth/email-already-exists') throw new HttpsError('already-exists', 'Ye username kisi aur ne le liya hai');
    throw new HttpsError('internal', 'Account nahi ban saka');
  }
  try {
    const batch = db.batch();
    batch.set(db.doc('users/' + email), {
      email, name, username, studio: clean(u.studio).slice(0, 120), role: 'member', status: 'approved',
      createdAt: new Date().toISOString(),
      team: [{ email: owner, name: clean(u.name).slice(0, 80), username: clean(u.username) }]
    });
    batch.set(uref, { email });
    await batch.commit();
  } catch {
    await admin.auth().deleteUser(rec.uid).catch(() => {});
    throw new HttpsError('internal', 'Account nahi ban saka');
  }
  return { email, name, username };
});

/* Owner sets a new password for one of THEIR members (members have no email inbox for a reset link). */
exports.resetMemberPassword = onCall(OPTS, async req => {
  const { owner } = await requireOwner(req);
  const email = clean(req.data && req.data.email).toLowerCase();
  const pass = req.data && req.data.pass;
  if (!email.endsWith(MEMBER_DOMAIN)) throw new HttpsError('invalid-argument', 'Sirf member account');
  if (!strongPw(pass)) throw new HttpsError('invalid-argument', 'Password 8+ harf, harf aur number');
  const m = await db.doc('users/' + email).get();
  const d = m.exists ? m.data() : null;
  const first = d && Array.isArray(d.team) && d.team[0] && clean(d.team[0].email).toLowerCase();
  if (!d || d.role !== 'member' || first !== owner) throw new HttpsError('permission-denied', 'Ye aap ka member nahi hai');
  try {
    const rec = await admin.auth().getUserByEmail(email);
    await admin.auth().updateUser(rec.uid, { password: pass });
    await admin.auth().revokeRefreshTokens(rec.uid); /* purane login sessions band */
  } catch {
    throw new HttpsError('internal', 'Password badal nahi saka');
  }
  return { ok: true };
});
