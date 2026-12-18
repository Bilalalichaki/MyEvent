/* Login page: password ke dots tar par latakte hain; kamzor password "thrown out" hota hai */
import { pwScore } from './secure.js';

const COMMON = new Set(['123456', '1234567', '12345678', '123456789', '1234567890', 'password', 'password1', 'qwerty', 'qwerty123',
  '111111', '000000', 'abc123', 'abcd1234', 'iloveyou', 'admin123', 'welcome1', 'pakistan', 'pakistan123', 'allah123', '12341234',
  '11111111', 'asdfghjkl', '1q2w3e4r', 'karachi123', 'lahore123']);
export const pwCommon = p => {
  const s = String(p || '').toLowerCase();
  return !!s && (/^(.)\1+$/.test(s) || COMMON.has(s) || /^(0123456|1234567|abcdefg|qwertyu|asdfghj)/.test(s));
};

const EYE = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const Y0 = 17, R = 4.2;

export function attachWire(input, getMode) {
  const label = input.closest('label');
  const box = document.createElement('div'); box.className = 'pwfx';
  input.parentNode.insertBefore(box, input);
  box.innerHTML = '<svg class="pwsvg"><path class="wire"/></svg><div class="pwdots"></div><b class="pwcr"></b>';
  box.appendChild(input);
  const eye = document.createElement('button');
  eye.type = 'button'; eye.className = 'pweye2'; eye.setAttribute('aria-label', 'Password dikhao'); eye.innerHTML = EYE;
  box.appendChild(eye);
  const hint = document.createElement('div'); hint.className = 'pwhint';
  (label || box).insertAdjacentElement('afterend', hint);
  const path = box.querySelector('.wire'), layer = box.querySelector('.pwdots'), cr = box.querySelector('.pwcr');
  let sag = 24, tgt = 24, raf = 0;

  const W = () => box.clientWidth || 300;
  function place() {
    const w = W();
    path.setAttribute('d', `M 6 ${Y0} Q ${w / 2} ${Y0 + 2 * sag} ${w - 6} ${Y0}`);
    const ds = [...layer.children].filter(d => !d.classList.contains('out') && !d.classList.contains('fly'));
    const avail = w - 70, step = Math.min(12, avail / Math.max(ds.length, 1));
    ds.forEach((d, i) => {
      const x = 16 + i * step, u = x / w;
      d.style.left = (x - R) + 'px'; d.style.top = (Y0 + 4 * sag * u * (1 - u) - R) + 'px';
    });
    if (ds.length) { const x = 16 + (ds.length - 1) * step, u = x / w; cr.style.left = (x + 9) + 'px'; cr.style.top = (Y0 + 4 * sag * u * (1 - u) - 9) + 'px'; }
    else { cr.style.left = '16px'; cr.style.top = (Y0 - 9) + 'px'; }
  }
  function tick() {
    sag += (tgt - sag) * 0.22;
    if (Math.abs(tgt - sag) < 0.15) sag = tgt;
    place();
    raf = sag === tgt ? 0 : requestAnimationFrame(tick);
  }
  function state() {
    const v = input.value, up = getMode() === 'up';
    let s = 12, col = 'rgba(255,255,255,.5)', msg = '', tone = '';
    if (up) {
      if (!v) { s = 26; col = '#ef5350'; msg = 'Kam az kam 8 harf; harf aur number mila kar likhein.'; }
      else if (pwCommon(v)) { s = 26; col = '#ef5350'; msg = 'Aam pattern. Lambai, symbols se behtar hai.'; tone = 'bad'; }
      else {
        const r = pwScore(v);
        if (v.length < 8 || r.n === 1) { s = 21; col = '#ef5350'; msg = v.length < 8 ? `Kamzor. Kam az kam 8 harf chahiye (${8 - v.length} aur).` : 'Kamzor. Thora lamba karein, harf aur number mila dein.'; tone = 'bad'; }
        else if (r.n === 2) { s = 12; col = '#f5b83d'; msg = 'Theek hai. Ek lafz aur barha dein.'; tone = 'mid'; }
        else { s = 3; col = '#34d17c'; msg = 'Mazboot password.'; tone = 'ok'; }
      }
    }
    tgt = s; path.style.stroke = col; box.style.setProperty('--wc', col);
    hint.textContent = msg; hint.className = 'pwhint ' + tone;
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function sync() {
    const want = Math.min(input.value.length, 40);
    let have = [...layer.children].filter(d => !d.classList.contains('out') && !d.classList.contains('fly'));
    while (have.length < want) { const d = document.createElement('i'); d.className = 'd in'; layer.appendChild(d); have.push(d); }
    while (have.length > want) { const d = have.pop(); d.classList.add('out'); setTimeout(() => d.remove(), 180); }
    state(); place();
  }
  input.addEventListener('input', sync);
  input.addEventListener('focus', () => box.classList.add('focus'));
  input.addEventListener('blur', () => box.classList.remove('focus'));
  eye.onclick = () => { const show = input.type === 'password'; input.type = show ? 'text' : 'password'; box.classList.toggle('show', show); eye.classList.toggle('on', show); };
  if (window.ResizeObserver) new ResizeObserver(() => place()).observe(box);
  sync();

  return {
    refresh() { sync(); },
    reset() { input.value = ''; sync(); },
    /* kamzor password: dots udd kar bahar */
    throwOut(msg) {
      [...layer.children].forEach(d => {
        d.classList.remove('in'); d.style.setProperty('--dx', ((Math.random() - 0.5) * 520) + 'px'); d.style.setProperty('--dy', ((Math.random() - 0.5) * 560) + 'px');
        d.classList.add('fly'); setTimeout(() => d.remove(), 1000);
      });
      input.value = '';
      setTimeout(() => { state(); place(); if (msg) { hint.textContent = msg; hint.className = 'pwhint bad'; } }, 60);
      box.classList.add('shake'); setTimeout(() => box.classList.remove('shake'), 500);
    }
  };
}
