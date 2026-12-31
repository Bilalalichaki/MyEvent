import { assertSafeImage } from './imgsafe.js';
/* Background picture: pick, preview, apply */
import { lsGet, lsSet, lsDel } from './utils.js';

const K = { lum: 'me_bg_lum', img: 'me_bg', dim: 'me_bg_dim', blur: 'me_bg_blur', txt: 'me_bg_txt', glass: 'me_bg_glass' };

const safeBgUrl = u => /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(String(u || '')) ? u : '';

export function bgLoad() {
  let img = '';
  try { img = safeBgUrl(localStorage.getItem(K.img) || ''); } catch { /* ignore */ }
  return {
    img,
    dim: +lsGet(K.dim, 35), blur: +lsGet(K.blur, 0),
    lum: lsGet(K.lum, ''), txt: lsGet(K.txt, 'auto'), glass: String(lsGet(K.glass, '1')) !== '0'
  };
}

export function bgSave(c) {
  try {
    const img = safeBgUrl(c.img);
    if (!img) return false;
    localStorage.setItem(K.img, img);
    lsSet(K.lum, String(c.lum === undefined ? '' : c.lum)); lsSet(K.dim, String(c.dim)); lsSet(K.blur, String(c.blur));
    lsSet(K.txt, c.txt); lsSet(K.glass, c.glass ? '1' : '0');
    return true;
  } catch { return false; }
}

export function bgClear() { Object.values(K).forEach(k => { try { lsDel(k); } catch { /* ignore */ } }); }

/* single source of truth for colours (used by app + preview) */
export function bgPalette(c, th) {
  const forced = c.txt !== 'auto';
  const lum = c.lum !== '' && c.lum !== undefined && !isNaN(+c.lum) ? +c.lum : (th === 'light' ? 0.8 : 0.2);
  const a = Math.max(0, Math.min(80, c.dim)) / 100;
  /* picture ki roshni (dim ke baad) dekh kar likhai ka rang khud chunna */
  let darkText;
  if (c.txt === 'dark') darkText = true;
  else if (c.txt === 'light') darkText = false;
  else darkText = lum > 0.5;
  const dim = darkText ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
  const out = { dim, tone: true, forced, auto: !forced };
  if (darkText) Object.assign(out, { ink: '#12161c', muted: '#3d4651', card: 'rgba(255,255,255,.78)', card2: 'rgba(255,255,255,.58)', line: 'rgba(18,22,28,.14)' });
  else Object.assign(out, { ink: '#f4f6f8', muted: '#c3cad2', card: th === 'jet' ? 'rgba(8,8,8,.72)' : 'rgba(18,21,27,.72)', card2: 'rgba(40,44,52,.58)', line: 'rgba(255,255,255,.16)' });
  if (!c.glass && !forced) { out.card = darkText ? '#ffffff' : (th === 'jet' ? '#0a0a0a' : '#16191f'); out.card2 = darkText ? '#eceae2' : '#20242c'; }
  return out;
}

export function applyBg(th) {
  const h = document.documentElement, s = h.style;
  const c = bgLoad();
  ['--bgimg', '--bgblur', '--bgdim', '--bgink', '--bgmuted', '--bgcard', '--bgcard2', '--bgline'].forEach(p => s.removeProperty(p));
  delete h.dataset.bg; delete h.dataset.bgx; delete h.dataset.bgink;
  if (!c.img) return;
  const p = bgPalette(c, th || h.dataset.theme || 'dark');
  s.setProperty('--bgimg', `url("${c.img}")`);
  s.setProperty('--bgblur', c.blur + 'px');
  s.setProperty('--bgdim', p.dim);
  h.dataset.bg = '1';
  s.setProperty('--bgcard', p.card); s.setProperty('--bgcard2', p.card2);
  h.dataset.bgx = '1';
  s.setProperty('--bgink', p.ink); s.setProperty('--bgmuted', p.muted); s.setProperty('--bgline', p.line);
  h.dataset.bgink = '1';
}

/* read a gallery file -> compressed JPEG dataURL */
export function bgReadFile(file, max = 1280) {
  return assertSafeImage(file).then(() => new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = () => rej(new Error('read'));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => rej(new Error('img'));
      im.onload = () => {
        const r = Math.min(1, max / Math.max(im.width, im.height));
        const w = Math.round(im.width * r), hh = Math.round(im.height * r);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
        cv.getContext('2d').drawImage(im, 0, 0, w, hh);
        let lum = 0.5;
        try {
          const sm = document.createElement('canvas'); sm.width = 24; sm.height = 24;
          const sx = sm.getContext('2d'); sx.drawImage(cv, 0, 0, 24, 24);
          const d = sx.getImageData(0, 0, 24, 24).data; let t = 0;
          for (let i = 0; i < d.length; i += 4) t += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
          lum = t / (d.length / 4);
        } catch { /* ignore */ }
        res({ data: cv.toDataURL('image/jpeg', 0.78), lum });
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }));
}
