/* Background picture: pick, preview, apply */
import { lsGet, lsSet, lsDel } from './utils.js';

const K = { img: 'me_bg', dim: 'me_bg_dim', blur: 'me_bg_blur', txt: 'me_bg_txt', glass: 'me_bg_glass' };

export function bgLoad() {
  let img = '';
  try { img = localStorage.getItem(K.img) || ''; } catch { /* ignore */ }
  return {
    img,
    dim: +lsGet(K.dim, 35), blur: +lsGet(K.blur, 0),
    txt: lsGet(K.txt, 'auto'), glass: String(lsGet(K.glass, '1')) !== '0'
  };
}

export function bgSave(c) {
  try {
    localStorage.setItem(K.img, c.img);
    lsSet(K.dim, String(c.dim)); lsSet(K.blur, String(c.blur));
    lsSet(K.txt, c.txt); lsSet(K.glass, c.glass ? '1' : '0');
    return true;
  } catch { return false; }
}

export function bgClear() { Object.values(K).forEach(k => { try { lsDel(k); } catch { /* ignore */ } }); }

/* single source of truth for colours (used by app + preview) */
export function bgPalette(c, th) {
  const lightTheme = th === 'light';
  const darkText = c.txt === 'dark' || (c.txt === 'auto' && lightTheme);
  const forced = c.txt !== 'auto';
  const useGlass = forced || c.glass;
  const a = Math.max(0, Math.min(80, c.dim)) / 100;
  const dim = darkText ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
  const out = { dim, tone: forced || useGlass };
  if (darkText) Object.assign(out, { ink: '#12161c', muted: '#3d4651', card: 'rgba(255,255,255,.74)', card2: 'rgba(255,255,255,.55)', line: 'rgba(18,22,28,.14)' });
  else Object.assign(out, { ink: '#f4f6f8', muted: '#c3cad2', card: th === 'jet' ? 'rgba(8,8,8,.68)' : 'rgba(18,21,27,.68)', card2: 'rgba(40,44,52,.55)', line: 'rgba(255,255,255,.16)' });
  if (!forced && !useGlass) { out.tone = false; }
  if (!forced) { delete out.ink; delete out.muted; delete out.line; out.keepText = true; }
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
  if (p.tone) {
    s.setProperty('--bgcard', p.card); s.setProperty('--bgcard2', p.card2);
    h.dataset.bgx = '1';
    if (!p.keepText) {
      s.setProperty('--bgink', p.ink); s.setProperty('--bgmuted', p.muted); s.setProperty('--bgline', p.line);
      h.dataset.bgink = '1';
    }
  }
}

/* read a gallery file -> compressed JPEG dataURL */
export function bgReadFile(file, max = 1280) {
  return new Promise((res, rej) => {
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
        res(cv.toDataURL('image/jpeg', 0.78));
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
