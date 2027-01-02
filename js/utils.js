/* ================= Utilities, crisp line icons & UI primitives ================= */
export const $ = s => document.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
export const Plug = n => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[n]) || null;
if (NATIVE) document.documentElement.classList.add('native');

export const lsGet = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } };
export const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
export const lsDel = k => { try { localStorage.removeItem(k); } catch { /* ignore */ } };
export const jget = (k, d) => { try { return JSON.parse(lsGet(k, 'null')) ?? d; } catch { return d; } };

/* Crisp 24x24 Feather/Lucide-style SVG line icons (no chunky legacy fills) */
const PATHS = {
  cloud: '<path d="M7 18a4 4 0 0 1-.6-7.96A6 6 0 0 1 18 9.5 4.5 4.5 0 0 1 17.5 18z"/>',
  display: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  aperture: '<circle cx="12" cy="12" r="10"/><path d="M14.31 8l5.74 9.94M9.69 8h11.48M7.38 12l5.74-9.94M9.69 16L3.95 6.06M14.31 16H2.83M16.62 12l-5.74 9.94"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  calm: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
  home: '<path d="M3 10.5L12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 20v-9.5z"/><path d="M9 21.5V13h6v8.5"/>',
  swap: '<path d="M7 16l-4-4 4-4M3 12h13M17 8l4 4-4 4M21 12H8"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M18 6L6 18M6 6l12 12"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s-6.5-5.5-6.5-11a6.5 6.5 0 1 1 13 0c0 5.5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.2"/>',
  person: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"/>',
  chev: '<path d="M9 18l6-6-6-6"/>',
  left: '<path d="M15 18l-6-6 6-6"/>',
  right: '<path d="M9 18l6-6-6-6"/>',
  inn: '<path d="M19 5L5 19M5 9v10h10"/>',
  out: '<path d="M5 19L19 5M9 5h10v10"/>',
  call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"/>',
  search: '<circle cx="11" cy="11" r="7.5"/><path d="M21 21l-4.35-4.35"/>',
  money: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v6M18 9v6"/>',
  rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  wallet: '<path d="M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"/><path d="M16 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2"/><circle cx="17" cy="14" r="1.2"/>',
  hold: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
  chart: '<path d="M18 20V10M12 20V4M6 20v-6"/>',
  alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
  trash: '<path d="M3 6h18M8 6V4a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 4v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  quote: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  img: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
  bug: '<path d="M8 2l1.88 1.88M16 2l-1.88 1.88M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6z"/><path d="M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M6 17l-3 2M17.47 9c1.93-.2 3.53-1.9 3.53-4M18 13h4M18 17l3 2"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>'
};

export const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[n] || PATHS.cal}</svg>`;
export const waIc = (cls = '') => `<svg class="i wa ${cls}" viewBox="0 0 24 24" fill="#25D366" stroke="none" role="img" aria-label="WhatsApp"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>`;
export const hydrate = () => document.querySelectorAll('i[data-ic]').forEach(el => { el.outerHTML = ic(el.dataset.ic); });

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const TYPES = ['Nikah', 'Mehndi', 'Barat', 'Walima', 'Pre-wedding shoot', 'Engagement', 'Bridal portrait', 'Dosra event'];
export const CHECKS = ['Camera + lenses', 'Extra batteries', 'Memory cards', 'Flash / lights', 'Drone', 'Gimbal / video', 'Shot list (couple, family)', 'Ring aur dress details', 'Advance / payment', 'Backup storage'];
export const PAY_METHODS = ['Cash', 'JazzCash', 'EasyPaisa', 'Bank Transfer'];

export const KINDS = {
  personal: { label: 'Apna Event', sub: 'Client ka personal event (khata auto banega)', icon: 'camera' },
  received: { label: 'Crossing (Mujhe Mili)', sub: 'Third-party studio ne humein date/kaam diya', icon: 'inn' },
  given: { label: 'Crossing (Maine Di)', sub: 'Busy date par third-party studio ko event diya', icon: 'out' }
};

export const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => ymd(new Date());
export const fmtDate = d => { if (!d) return ''; const x = new Date(d + 'T00:00'); return isNaN(x) ? d : `${DAYS[x.getDay()]}, ${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}`; };
export const shortDate = d => { if (!d) return ''; const x = new Date(d + 'T00:00'); return isNaN(x) ? d : `${x.getDate()} ${MS[x.getMonth()]}`; };
export const t12 = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; };
export const fmtStamp = iso => { const x = new Date(iso); if (isNaN(x)) return ''; return `${x.getDate()} ${MS[x.getMonth()]} ${x.getFullYear()}, ${t12(`${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`)}`; };
export const dayDiff = e => Math.round((new Date(e.date + 'T00:00') - new Date(today() + 'T00:00')) / 864e5);

export const num = v => Math.max(0, parseInt(String(v || '').replace(/[^\d]/g, ''), 10) || 0);
export const rs = n => 'Rs ' + Number(n || 0).toLocaleString('en-US');
export const normPhone = s => String(s || '').replace(/\D/g, '').slice(-10);
export const telNum = s => String(s || '').replace(/[^\d+]/g, '');
export const intl = s => { let d = String(s || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); else if (d.startsWith('0')) d = '92' + d.slice(1); return d; };
export const findNum = s => ((/(\+?\d[\d\s\-()]{8,}\d)/.exec(s || '')) || [])[1] || '';
export const cleanUser = v => { v = String(v || '').trim().toLowerCase().replace(/^@/, ''); return /^[a-z0-9._]{3,20}$/.test(v) ? v : ''; };
export const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

let toastT = 0;
export function toast(m, opts = null) {
  const t = $('#toast'); if (!t) return;
  clearTimeout(toastT);
  if (opts && typeof opts.undo === 'function') {
    t.innerHTML = `<span class="tmsg">${esc(m)}</span><button type="button" class="tundo">${esc(opts.undoLbl || 'Undo')}</button>`;
    const ub = t.querySelector('.tundo');
    if (ub) ub.onclick = () => {
      clearTimeout(toastT);
      t.classList.add('hidden');
      opts.undo();
    };
    t.classList.remove('hidden');
    toastT = setTimeout(() => t.classList.add('hidden'), opts.ms || 4800);
    return;
  }
  t.textContent = m;
  t.classList.remove('hidden');
  toastT = setTimeout(() => t.classList.add('hidden'), (opts && opts.ms) || 3000);
}

export function clearFieldErrs(root = document) {
  root.querySelectorAll('.ferr').forEach(el => el.remove());
  root.querySelectorAll('.bad-in').forEach(el => el.classList.remove('bad-in'));
}

export function fieldErr(elOrId, msg) {
  const el = typeof elOrId === 'string' ? $(elOrId.startsWith('#') ? elOrId : '#' + elOrId) : elOrId;
  if (!el) return toast(msg);
  clearFieldErrs(el.closest('.sh-body, .auth-card, form') || document);
  el.classList.add('bad-in');
  const host = el.closest('.pwwrap') || el;
  const er = document.createElement('div');
  er.className = 'ferr';
  er.textContent = msg;
  host.insertAdjacentElement('afterend', er);
  const clr = () => { el.classList.remove('bad-in'); er.remove(); el.removeEventListener('input', clr); el.removeEventListener('change', clr); };
  el.addEventListener('input', clr);
  el.addEventListener('change', clr);
  try { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch { /* ignore */ }
  return false;
}

let askPending = null;
export function ask(text, ok = 'Haan', cancel = 'Nahi') {
  if (askPending) { const r = askPending; askPending = null; r(false); }
  return new Promise(res => {
    askPending = res;
    const d = $('#dlg');
    d.innerHTML = `<div class="dlg pop"><p>${text}</p><div class="dlg-b"><button class="btn-text" data-d="0">${cancel}</button><button class="btn-text strong" data-d="1">${ok}</button></div></div>`;
    d.classList.remove('hidden');
    d.onclick = ev => {
      const b = ev.target.closest('[data-d]');
      if (!b) return;
      d.classList.add('hidden'); d.onclick = null; askPending = null;
      res(b.dataset.d === '1');
    };
  });
}

export function haptic(type = 'light') {
  try {
    const H = Plug('Haptics');
    if (H && H.impact) H.impact({ style: type === 'heavy' ? 'MEDIUM' : 'LIGHT' }).catch(() => {});
  } catch { /* ignore */ }
}

export const mapUrl = (v, pin = '') => {
  const p = String(pin || '').trim();
  const q = /^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(p) ? p : String(v || '').trim();
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
};

/* Is hafte ki hadd: Monday se Sunday tak */
export const weekRange = () => {
  const d = new Date(); d.setHours(12, 0, 0, 0);
  const back = (d.getDay() + 6) % 7;
  const mon = new Date(d.getTime() - back * 864e5), sun = new Date(mon.getTime() + 6 * 864e5);
  return [ymd(mon), ymd(sun)];
};
