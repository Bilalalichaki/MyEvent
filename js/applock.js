import { $, NATIVE, Plug, ask, esc, jget, lsDel, lsGet, lsSet, toast } from './utils.js';

/* ================= Bank-Style 4-Digit PIN & Biometric Lock ================= */
const lockKey = me => 'me_lock_' + ((me && me.email) || 'local');
const failKey = me => 'me_lock_fail_' + ((me && me.email) || 'local');

let locked = false;
let bgAt = 0;
let bypassUntil = 0;
let activeResolver = null;
let activePromise = null;
let bioCache = null;
let cancelFn = null;

export function handleLockBack() {
  if (!locked) return false;
  if (typeof cancelFn === 'function') cancelFn();
  return true;
}

export function pauseAutoLock(ms = 20000) {
  bypassUntil = Math.max(bypassUntil, Date.now() + ms);
}

export function isAppLocked() {
  return locked;
}

/* Cold-start grace: app band kar ke 'timeout' (jaise 30 sec) ke andar dobara kholo to PIN dobara nahi mangta.
   Unlock hone ke dauran har 4 sec "active" waqt likha jata hai; background mein jate hi ruk jata hai. */
const BEAT = 'me_lock_beat';
let appActive = true;
export function setAppActive(v) { appActive = !!v; }
export function beatActive(me) {
  if (!appActive || locked || !me || !me.email) return;
  lsSet(BEAT, JSON.stringify({ e: me.email, t: Date.now() }));
}
export function clearBeat() { lsDel(BEAT); }
export function canSkipColdLock(me) {
  if (!me || !me.email) return false;
  const cfg = getLockCfg(me);
  if (!cfg.enabled || cfg.timeoutSec <= 0) return false;
  const r = jget(BEAT, null);
  return !!(r && r.e === me.email && Date.now() - r.t >= 0 && Date.now() - r.t < cfg.timeoutSec * 1000);
}

export function noteAppBackground() {
  if (Date.now() < bypassUntil) return;
  bgAt = Date.now();
}

export function getLockCfg(me) {
  const s = jget(lockKey(me), {}) || {};
  return {
    enabled: !!s.enabled && (!!s.pinHash || s.bio === true),
    bio: s.bio !== false,
    pinHash: String(s.pinHash || ''),
    salt: String(s.salt || ''),
    timeoutSec: Math.max(0, Number(s.timeoutSec) || 0),
    dismissedSetup: !!s.dismissedSetup
  };
}

export function saveLockCfg(me, cfg, syncCloud = true) {
  if (!me || !me.email) return;
  lsSet(lockKey(me), JSON.stringify({
    enabled: !!cfg.enabled && (!!cfg.pinHash || cfg.bio === true),
    bio: cfg.bio !== false,
    pinHash: String(cfg.pinHash || ''),
    salt: String(cfg.salt || ''),
    timeoutSec: Math.max(0, Number(cfg.timeoutSec) || 0),
    dismissedSetup: !!cfg.dismissedSetup
  }));
  if (syncCloud) window.dispatchEvent(new Event('me-settings-dirty'));
}

export function clearLockCfg(me) {
  if (!me || !me.email) return;
  lsSet(lockKey(me), JSON.stringify({ enabled: false, bio: true, pinHash: '', salt: '', timeoutSec: 0, dismissedSetup: true }));
  lsSet(failKey(me), JSON.stringify({ n: 0, until: 0 }));
}

export async function hashPin(pin, salt) {
  const msg = `${salt}:${pin}:myevent_v1`;
  try {
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(msg));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch { /* fallback below */ }
  let h1 = 2166136261, h2 = 0x9e3779b9;
  for (let i = 0; i < msg.length; i++) {
    const c = msg.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 2246822519) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

export async function verifyPinValue(me, pin) {
  const cfg = getLockCfg(me);
  if (!cfg.pinHash || !cfg.salt) return false;
  const h = await hashPin(String(pin || ''), cfg.salt);
  return h === cfg.pinHash;
}

export async function bioCheck(force = false) {
  if (!force && bioCache) return bioCache;
  const AU = NATIVE && Plug('ApkUpdater');
  if (!AU || typeof AU.biometricStatus !== 'function') {
    bioCache = { available: false };
    return bioCache;
  }
  try {
    const r = await AU.biometricStatus();
    bioCache = { available: !!(r && r.available), code: r && r.code };
  } catch {
    bioCache = { available: false };
  }
  return bioCache;
}

export async function bioPrompt(subtitle = '') {
  const AU = NATIVE && Plug('ApkUpdater');
  if (!AU || typeof AU.biometricPrompt !== 'function') return { ok: false };
  pauseAutoLock(35000);
  try {
    const r = await AU.biometricPrompt({
      title: 'Unlock MyEvent',
      subtitle: subtitle || 'Verify fingerprint or face to open your studio',
      negative: 'Use 4-Digit PIN'
    });
    return { ok: !!(r && r.ok), code: r && r.code, error: r && r.error };
  } catch {
    return { ok: false };
  }
}

const FINGER_SVG = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 11a2 2 0 0 1 2 2c0 2.5-.5 4.8-1.5 7M9.5 18.5c.8-1.8 1-3.6 1-5.5a1.5 1.5 0 0 1 3 0M6.8 16.5A9 9 0 0 1 6 13a6 6 0 0 1 12 0c0 1.4-.2 2.8-.6 4.1M4.5 12a7.5 7.5 0 0 1 15 0c0 1-.1 2-.3 3M8.2 5.4A8.5 8.5 0 0 1 19 10"/></svg>';
const SHIELD_SVG = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><rect x="9" y="11" width="6" height="5" rx="1"/><path d="M10 11V9a2 2 0 1 1 4 0v2"/></svg>';

function hideOverlay() {
  locked = false;
  cancelFn = null;
  const ov = $('#appLock');
  if (ov) { ov.classList.add('hidden'); ov.innerHTML = ''; }
  document.body.classList.remove('app-locked');
}

function getFailState(me) {
  const s = jget(failKey(me), { n: 0, until: 0 });
  return { n: Number(s.n) || 0, until: Number(s.until) || 0 };
}

function setFailState(me, st) {
  lsSet(failKey(me), JSON.stringify(st));
}

export async function requireUnlock(me, opts = {}) {
  if (!me || !me.email) return true;
  const cfg = getLockCfg(me);
  if (!cfg.enabled) return true;
  if (!cfg.pinHash) {
    if (cfg.bio) {
      const bioSt = await bioCheck();
      if (bioSt.available) {
        const r = await bioPrompt((me.studio || me.name || 'MyEvent Studio').trim());
        return !!(r && r.ok);
      }
    }
    return false;
  }
  if (locked && activePromise) return activePromise;

  locked = true;
  document.body.classList.add('app-locked');
  const ov = $('#appLock');
  if (!ov) { hideOverlay(); return true; }

  const bioSt = cfg.bio ? await bioCheck() : { available: false };
  const studio = (me.studio || me.name || 'MyEvent Studio').trim();
  let digits = '';
  let timer = 0;

  activePromise = new Promise(resolve => {
    activeResolver = resolve;

    const finish = ok => {
      clearInterval(timer);
      hideOverlay();
      activeResolver = null;
      activePromise = null;
      bgAt = 0;
      resolve(ok);
    };
    cancelFn = opts.allowBack ? () => finish(false) : null;

    ov.innerHTML = `<div class="lock-card" id="lockCard">
      <div class="lock-mark">${SHIELD_SVG}</div>
      <div class="lock-studio">${esc(studio)}</div>
      <div class="lock-title">Enter 4-Digit PIN</div>
      <div class="lock-sub">${esc(me.email)}</div>
      <div class="lock-dots" id="lockDots" aria-label="PIN progress"><i></i><i></i><i></i><i></i></div>
      <div class="lock-msg" id="lockMsg"></div>
      <div class="lock-pad" id="lockPad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" class="lk-key" data-lk="${n}">${n}</button>`).join('')}
        ${bioSt.available ? `<button type="button" class="lk-key bio" data-lk="bio" aria-label="Biometric">${FINGER_SVG}</button>` : '<span></span>'}
        <button type="button" class="lk-key" data-lk="0">0</button>
        <button type="button" class="lk-key act" data-lk="back" aria-label="Backspace">&#9003;</button>
      </div>
      ${opts.allowBack ? '' : '<button type="button" class="linkbtn lock-forgot" data-lk="forgot">PIN bhool gaye? Logout karein</button>'}
    </div>`;
    ov.classList.remove('hidden');

    const syncPad = (msg = '', shake = false) => {
      const fs = getFailState(me);
      const waitSec = fs.until > Date.now() ? Math.ceil((fs.until - Date.now()) / 1000) : 0;
      const dots = ov.querySelectorAll('#lockDots i');
      dots.forEach((d, i) => d.classList.toggle('on', i < digits.length));
      const mEl = $('#lockMsg');
      if (mEl) mEl.textContent = waitSec > 0 ? `Zyada ghalat koshish — ${waitSec}s baad try karein` : (msg || (bioSt.available ? 'Fingerprint ya PIN se unlock karein' : 'Apna 4-digit PIN darj karein'));
      ov.querySelectorAll('.lk-key[data-lk]').forEach(b => {
        if (b && b.dataset && /^\d$/.test(b.dataset.lk)) b.disabled = waitSec > 0;
      });
      const card = $('#lockCard');
      if (card) {
        card.classList.remove('shake');
        if (shake) { void card.offsetWidth; card.classList.add('shake'); }
      }
    };

    const startCooldownTick = () => {
      clearInterval(timer);
      timer = setInterval(() => {
        const fs = getFailState(me);
        if (fs.until <= Date.now()) {
          clearInterval(timer);
          setFailState(me, { n: 0, until: 0 });
          syncPad('Ab dobara try kar sakte hain');
        } else {
          syncPad();
        }
      }, 1000);
    };

    const tryBio = async () => {
      if (!bioSt.available || !locked) return;
      const r = await bioPrompt(studio);
      if (r && r.ok) {
        setFailState(me, { n: 0, until: 0 });
        finish(true);
      }
    };

    const submitPin = async () => {
      const ok = await verifyPinValue(me, digits);
      if (ok) {
        setFailState(me, { n: 0, until: 0 });
        finish(true);
        return;
      }
      digits = '';
      const fs = getFailState(me);
      const n = fs.n + 1;
      const until = n >= 5 ? Date.now() + 30000 : 0;
      setFailState(me, { n, until });
      syncPad(n >= 5 ? '' : `Ghalat PIN (${5 - n} koshish baqi)`, true);
      if (until) startCooldownTick();
    };

    ov.onclick = async ev => {
      const b = ev.target.closest('[data-lk]');
      if (!b) return;
      const k = b.dataset.lk;
      if (k === 'cancel') {
        finish(false);
        return;
      }
      if (k === 'forgot') {
        if (await ask('Account se logout karke dobara login karein ge taake naya PIN laga sakein?', 'Logout', 'Nahi')) {
          clearLockCfg(me);
          finish(false);
          if (typeof opts.onForgotLogout === 'function') opts.onForgotLogout();
        }
        return;
      }
      if (k === 'bio') return tryBio();
      const fs = getFailState(me);
      if (fs.until > Date.now()) return;
      if (k === 'back') {
        if (digits.length) { digits = digits.slice(0, -1); syncPad(); }
        return;
      }
      if (/^\d$/.test(k) && digits.length < 4) {
        digits += k;
        syncPad();
        if (digits.length === 4) setTimeout(() => submitPin(), 90);
      }
    };

    syncPad();
    if (getFailState(me).until > Date.now()) startCooldownTick();
    else if (bioSt.available && opts.autoBio !== false) setTimeout(() => tryBio(), 220);
  });
  return activePromise;
}

export async function openPinSetup(me, opts = {}) {
  if (!me || !me.email) return false;
  const ov = $('#appLock');
  if (!ov) return false;

  const bioSt = await bioCheck();
  const cfg = getLockCfg(me);
  let step = opts.verifyFirst && cfg.enabled ? 'verify' : 'enter';
  let firstPin = '';
  let digits = '';
  let enableBio = bioSt.available ? cfg.bio : false;

  locked = true;
  document.body.classList.add('app-locked');

  return new Promise(resolve => {
    const finish = ok => {
      hideOverlay();
      resolve(ok);
    };
    cancelFn = () => finish(false);

    ov.innerHTML = `<div class="lock-card" id="lockCard">
      <div class="lock-mark">${SHIELD_SVG}</div>
      <div class="lock-studio">${esc((me.studio || me.name || 'MyEvent').trim())}</div>
      <div class="lock-title" id="lockTitle"></div>
      <div class="lock-sub" id="lockSub"></div>
      <div class="lock-dots" id="lockDots"><i></i><i></i><i></i><i></i></div>
      <div class="lock-msg" id="lockMsg"></div>
      ${bioSt.available ? `<label class="lock-bio-tog" id="lkBioWrap"><input type="checkbox" id="lkBioChk" ${enableBio ? 'checked' : ''}><span>${FINGER_SVG} Fingerprint / Biometric unlock bhi ON rakhein</span></label>` : ''}
      <div class="lock-pad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" class="lk-key" data-ls="${n}">${n}</button>`).join('')}
        <span></span>
        <button type="button" class="lk-key" data-ls="0">0</button>
        <button type="button" class="lk-key act" data-ls="back" aria-label="Backspace">&#9003;</button>
      </div>
      ${opts.allowSkip ? `<button type="button" class="linkbtn lock-forgot" data-ls="skip">${opts.skipLabel || 'Abhi Nahi (Baad mein Settings se lagayein)'}</button>` : '<button type="button" class="linkbtn lock-forgot" data-ls="cancel">Cancel</button>'}
    </div>`;
    ov.classList.remove('hidden');
    const chk = $('#lkBioChk');
    if (chk) chk.onchange = () => { enableBio = chk.checked; };

    const syncSetup = (msg = '', shake = false) => {
      const title = step === 'verify'
        ? 'Purana 4-Digit PIN Likhein'
        : step === 'enter'
          ? 'Naya 4-Digit PIN Set Karein'
          : 'Confirm 4-Digit PIN';
      const sub = step === 'verify'
        ? 'Security verify karne ke liye apna mojooda PIN darj karein'
        : step === 'enter'
          ? 'App kholne ke liye apna 4-number ka secret PIN chunein'
          : 'Yehi 4-digit PIN dobara likhein';
      const tEl = $('#lockTitle'); if (tEl) tEl.textContent = title;
      const sEl = $('#lockSub'); if (sEl) sEl.textContent = sub;
      const mEl = $('#lockMsg'); if (mEl) mEl.textContent = msg;
      const bw = $('#lkBioWrap'); if (bw) bw.classList.toggle('hidden', step === 'verify');
      ov.querySelectorAll('#lockDots i').forEach((d, i) => d.classList.toggle('on', i < digits.length));
      const card = $('#lockCard');
      if (card) {
        card.classList.remove('shake');
        if (shake) { void card.offsetWidth; card.classList.add('shake'); }
      }
    };

    const advance = async () => {
      if (step === 'verify') {
        if (await verifyPinValue(me, digits)) {
          if (opts.onlyVerify) return finish(true);
          digits = ''; step = 'enter';
          return syncSetup('Ab naya 4-digit PIN set karein');
        }
        digits = '';
        return syncSetup('Purana PIN ghalat hai', true);
      }
      if (step === 'enter') {
        firstPin = digits; digits = ''; step = 'confirm';
        return syncSetup();
      }
      if (digits !== firstPin) {
        digits = ''; firstPin = ''; step = 'enter';
        return syncSetup('PIN match nahi hua — dobara likhein', true);
      }
      const salt = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      const pinHash = await hashPin(digits, salt);
      saveLockCfg(me, {
        ...cfg,
        enabled: true,
        bio: bioSt.available ? enableBio : false,
        pinHash,
        salt,
        dismissedSetup: true
      });
      toast('4-Digit App Lock save ho gaya');
      finish(true);
    };

    ov.onclick = ev => {
      const b = ev.target.closest('[data-ls]');
      if (!b) return;
      const k = b.dataset.ls;
      if (k === 'skip') {
        saveLockCfg(me, { ...cfg, dismissedSetup: true }, false);
        return finish(false);
      }
      if (k === 'cancel') return finish(false);
      if (k === 'back') { if (digits.length) { digits = digits.slice(0, -1); syncSetup(); } return; }
      if (/^\d$/.test(k) && digits.length < 4) {
        digits += k;
        syncSetup();
        if (digits.length === 4) setTimeout(() => advance(), 90);
      }
    };

    syncSetup();
  });
}

export function shouldLockOnResume(me) {
  if (!me || !me.email || locked) return false;
  if (Date.now() < bypassUntil) return false;
  const cfg = getLockCfg(me);
  if (!cfg.enabled || (!cfg.pinHash && !cfg.bio)) return false;
  if (!bgAt) return false;
  return (Date.now() - bgAt) >= cfg.timeoutSec * 1000;
}
