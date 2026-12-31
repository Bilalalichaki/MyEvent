/**
 * Firebase Auth RS256 ID Token Verification using Web Crypto API (Zero Dependencies)
 * Compatible with Cloudflare Workers Free Plan and Node.js 22+.
 */

const GOOGLE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const MIN_REFRESH_INTERVAL_MS = 30_000;
const DEFAULT_MAX_AGE_MS = 3_600_000;
const MAX_CACHE_TTL_MS = 21_600_000;

export class AuthError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
    this.code = code;
  }
}

function base64UrlToBytes(input) {
  if (typeof input !== 'string' || !/^[A-Za-z0-9_-]+$/.test(input)) {
    throw new AuthError(401, 'invalid_token', 'Malformed token encoding');
  }
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function decodeJwtJson(part) {
  const bytes = base64UrlToBytes(part);
  const json = new TextDecoder().decode(bytes);
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not object');
    }
    return parsed;
  } catch {
    throw new AuthError(401, 'invalid_token', 'Malformed JWT JSON payload');
  }
}

function parseMaxAgeMs(cacheControlHeader) {
  if (!cacheControlHeader) return DEFAULT_MAX_AGE_MS;
  const m = /max-age=(\d+)/i.exec(String(cacheControlHeader));
  if (!m) return DEFAULT_MAX_AGE_MS;
  const sec = Number(m[1]);
  if (!Number.isFinite(sec) || sec <= 0) return DEFAULT_MAX_AGE_MS;
  return Math.min(MAX_CACHE_TTL_MS, sec * 1000);
}

export function createFirebaseVerifier(deps = {}) {
  const fetchImpl = deps.fetch || ((...args) => fetch(...args));
  const nowSecFn = deps.nowSec || (() => Math.floor(Date.now() / 1000));
  const customJwksLoader = deps.jwksLoader || null;

  let cachedKeys = new Map();
  let cacheExpiresAt = 0;
  let lastFetchAt = 0;

  async function importKeysFromJwks(jwks) {
    const list = Array.isArray(jwks && jwks.keys) ? jwks.keys : [];
    const next = new Map();
    for (const jwk of list) {
      if (!jwk || !jwk.kid || jwk.kty !== 'RSA') continue;
      const cryptoKey = await crypto.subtle.importKey(
        'jwk',
        jwk,
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify']
      );
      next.set(jwk.kid, cryptoKey);
    }
    return next;
  }

  async function loadKeys(forceRefresh = false) {
    const nowMs = nowSecFn() * 1000;
    if (!forceRefresh && cachedKeys.size > 0 && nowMs < cacheExpiresAt) {
      return cachedKeys;
    }
    if (forceRefresh && nowMs - lastFetchAt < MIN_REFRESH_INTERVAL_MS && cachedKeys.size > 0) {
      return cachedKeys;
    }

    lastFetchAt = nowMs;

    if (customJwksLoader) {
      const res = await customJwksLoader();
      const jwks = res && res.keys ? res : { keys: [] };
      cachedKeys = await importKeysFromJwks(jwks);
      cacheExpiresAt = nowMs + DEFAULT_MAX_AGE_MS;
      return cachedKeys;
    }

    const resp = await fetchImpl(GOOGLE_JWKS_URL, {
      headers: { Accept: 'application/json' }
    });
    if (!resp.ok) {
      if (cachedKeys.size > 0) return cachedKeys;
      throw new AuthError(503, 'jwks_unavailable', 'Unable to fetch Firebase public signing keys');
    }
    const jwks = await resp.json();
    cachedKeys = await importKeysFromJwks(jwks);
    const maxAgeMs = parseMaxAgeMs(resp.headers && resp.headers.get && resp.headers.get('cache-control'));
    cacheExpiresAt = nowMs + maxAgeMs;
    return cachedKeys;
  }

  async function getKeyById(kid) {
    let keys = await loadKeys(false);
    let key = keys.get(kid);
    if (!key) {
      keys = await loadKeys(true);
      key = keys.get(kid);
    }
    return key || null;
  }

  return async function verifyFirebaseIdToken(request, env = {}) {
    const projectId = String(env.FIREBASE_PROJECT_ID || '').trim();
    if (!projectId) {
      throw new AuthError(
        503,
        'auth_not_configured',
        'FIREBASE_PROJECT_ID is not configured on this staging Worker.'
      );
    }

    const authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || '';
    const m = /^Bearer\s+([^\s]+)$/i.exec(authHeader.trim());
    if (!m) {
      throw new AuthError(401, 'missing_token', 'Authorization Bearer token is required');
    }
    const token = m[1];
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new AuthError(401, 'invalid_token', 'JWT must have 3 segments');
    }

    const [hdrPart, payPart, sigPart] = parts;
    const header = decodeJwtJson(hdrPart);
    const payload = decodeJwtJson(payPart);

    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      throw new AuthError(401, 'invalid_token', 'Unsupported JWT algorithm or missing key ID');
    }

    const key = await getKeyById(header.kid);
    if (!key) {
      throw new AuthError(401, 'unknown_key', 'Firebase signing key ID not recognized');
    }

    const signedBytes = new TextEncoder().encode(`${hdrPart}.${payPart}`);
    const sigBytes = base64UrlToBytes(sigPart);
    const validSig = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sigBytes, signedBytes);
    if (!validSig) {
      throw new AuthError(401, 'invalid_signature', 'Invalid Firebase ID token signature');
    }

    const nowSec = nowSecFn();
    const expectedIss = `https://securetoken.google.com/${projectId}`;

    if (payload.aud !== projectId) {
      throw new AuthError(401, 'invalid_audience', 'Firebase token audience mismatch');
    }
    if (payload.iss !== expectedIss) {
      throw new AuthError(401, 'invalid_issuer', 'Firebase token issuer mismatch');
    }
    if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
      throw new AuthError(401, 'invalid_subject', 'Invalid Firebase subject claim');
    }
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
      throw new AuthError(401, 'token_expired', 'Firebase ID token has expired');
    }
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) {
      throw new AuthError(401, 'invalid_iat', 'Firebase ID token issued-at time is invalid');
    }
    if (typeof payload.auth_time !== 'number' || payload.auth_time > nowSec + 60) {
      throw new AuthError(401, 'invalid_auth_time', 'Firebase ID token auth_time is invalid');
    }

    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    if (!email || !email.includes('@')) {
      throw new AuthError(401, 'missing_email', 'Authenticated Firebase account has no email');
    }

    const internalAlias = /@(member|monitor)\.myevent\.app$/i.test(email);
    const requireVerified = String(env.REQUIRE_VERIFIED_EMAIL || 'false').toLowerCase() === 'true';
    const emailVerified = payload.email_verified === true || internalAlias;
    if (requireVerified && !emailVerified) {
      throw new AuthError(403, 'email_not_verified', 'Please verify your email address before continuing');
    }

    const rawClaimRole = typeof payload.role === 'string' ? payload.role.trim().toLowerCase() : '';
    const claimAdmin = payload.admin === true || rawClaimRole === 'admin';

    return {
      uid: payload.sub,
      email,
      emailVerified,
      name: typeof payload.name === 'string' ? payload.name.trim() : '',
      claimAdmin,
      claimRole: rawClaimRole,
      provider: (payload.firebase && payload.firebase.sign_in_provider) || 'password'
    };
  };
}
