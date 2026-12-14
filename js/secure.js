/* Password hide/show + strength meter, aur username availability suggestions */
export function pwScore(p) {
  p = String(p || '');
  if (!p) return { n: 0, label: '', color: '' };
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  if (/^(.)\1+$/.test(p) || /^(123456|1234567|12345678|password|password1|qwerty|qwerty123|111111|000000|abc123|abcd1234)$/i.test(p)) s = 0;
  if (p.length < 6) s = Math.min(s, 1);
  const n = s <= 1 ? 1 : s <= 3 ? 2 : 3;
  return { n, label: ['', 'Kamzor', 'Theek', 'Mazboot'][n], color: ['', '#dc2626', '#d97706', '#16a34a'][n] };
}

export const EYE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';

/* input ko password-style banata hai: aankh ka button aur (meter=true to) strength bar */
export function attachPw(input, meter) {
  if (!input || input.dataset.pw) return;
  input.dataset.pw = '1';
  input.type = 'password';
  const wrap = document.createElement('div');
  wrap.className = 'pwwrap';
  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);
  const eye = document.createElement('button');
  eye.type = 'button'; eye.className = 'pweye'; eye.setAttribute('aria-label', 'Password dikhao'); eye.innerHTML = EYE;
  eye.onclick = () => { input.type = input.type === 'password' ? 'text' : 'password'; eye.classList.toggle('on', input.type === 'text'); };
  wrap.appendChild(eye);
  if (meter) {
    const m = document.createElement('div');
    m.className = 'pwm'; m.innerHTML = '<i></i><i></i><i></i><span></span>';
    wrap.parentNode.insertBefore(m, wrap.nextSibling);
    const upd = () => {
      const r = pwScore(input.value);
      m.querySelectorAll('i').forEach((b, k) => { b.style.background = k < r.n ? r.color : ''; });
      const sp = m.querySelector('span'); sp.textContent = r.label; sp.style.color = r.color;
    };
    input.addEventListener('input', upd); upd();
  }
}

const rnd = n => String(Math.floor(Math.random() * 10 ** n)).padStart(n, '0');
export function userCandidates(base) {
  base = String(base || '').toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 14) || 'user';
  const set = new Set();
  [rnd(2), rnd(3), rnd(3), '_' + rnd(2), rnd(2) + '', '.' + rnd(2)].forEach(x => set.add(base + x));
  return [...set];
}

/* taken ho to 3 available suggestions (Facebook / Instagram jaisa) */
export async function suggestUsernames(base, isFree) {
  const c = userCandidates(base);
  const ok = await Promise.all(c.map(x => isFree(x).then(v => v ? x : null).catch(() => null)));
  return ok.filter(Boolean).slice(0, 3);
}
