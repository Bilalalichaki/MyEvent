/* Chhota PDF banane wala (koi bahari library nahi, offline chalta hai). Sirf text, lines aur rang. */
const W = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const clean = s => String(s == null ? '' : s)
  .replace(/[\u2013\u2014\u2212]/g, '-').replace(/[\u00b7\u2022]/g, '|').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')
  .replace(/\u2026/g, '...').replace(/\u00d7/g, 'x').replace(/\u00b0/g, ' deg').replace(/\u20b9/g, 'Rs ')
  .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
  .replace(/[\u06f0-\u06f9]/g, d => String(d.charCodeAt(0) - 0x06f0))
  .replace(/[\u00a0\u200b-\u200f]/g, ' ')
  .replace(/[^\x20-\x7e]/g, '');
export const textW = (s, size, bold = false, serif = false) => {
  let w = 0; for (const ch of clean(s)) w += (W[ch.charCodeAt(0) - 32] || 556);
  const scale = bold ? (serif ? 1.04 : 1.06) : (serif ? 0.96 : 1);
  return w * size / 1000 * scale;
};
const esc = s => clean(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
const col = c => c.map(v => (v / 255).toFixed(3)).join(' ');

const bytesToLatin1 = u => {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return s;
};

const dataUrlToBytes = dataUrl => {
  const b64 = String(dataUrl || '').split(',')[1] || '';
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
};

/* Image file / dataURL ko PDF ke liye crisp JPEG mein badalna (transparent PNG par white/tint background) */
export function prepPdfImage(dataUrl, maxW = 1200, maxH = 1680, bgColor = '#ffffff', quality = 0.86) {
  return new Promise(resolve => {
    if (!dataUrl || !String(dataUrl).startsWith('data:image/')) return resolve(null);
    const im = new Image();
    im.onload = () => {
      try {
        const sc = Math.min(1, maxW / (im.width || 1), maxH / (im.height || 1));
        const w = Math.max(1, Math.round((im.width || 1) * sc));
        const h = Math.max(1, Math.round((im.height || 1) * sc));
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        if (bgColor) { ctx.fillStyle = bgColor; ctx.fillRect(0, 0, w, h); }
        ctx.drawImage(im, 0, 0, w, h);
        const jpeg = cv.toDataURL('image/jpeg', quality);
        resolve({ bytes: dataUrlToBytes(jpeg), w, h });
      } catch { resolve(null); }
    };
    im.onerror = () => resolve(null);
    im.src = dataUrl;
  });
}

export class Pdf {
  constructor(w = 595, h = 842) { this.w = w; this.h = h; this.pages = []; this.images = []; this.alphas = []; this.add(); }
  add() { this.ops = []; this.pages.push(this.ops); }
  _gs(alpha) {
    const a = Math.max(0.05, Math.min(1, Number(alpha) || 1));
    let i = this.alphas.indexOf(a);
    if (i < 0) { i = this.alphas.length; this.alphas.push(a); }
    return `GS${i + 1}`;
  }
  rect(x, y, w, h, fill, alpha = 1) {
    const cmd = `${col(fill)} rg ${x.toFixed(2)} ${(this.h - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`;
    if (alpha < 0.999) {
      const gs = this._gs(alpha);
      this.ops.push(`q /${gs} gs ${cmd} Q`);
    } else this.ops.push(cmd);
  }
  box(x, y, w, h, fill, stroke, lw = 0.7, alpha = 1) {
    const p = `${x.toFixed(2)} ${(this.h - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`;
    const parts = [];
    if (fill) parts.push(`${col(fill)} rg ${p} f`);
    if (stroke) parts.push(`${col(stroke)} RG ${lw} w ${p} S`);
    const cmd = parts.join(' ');
    if (alpha < 0.999) {
      const gs = this._gs(alpha);
      this.ops.push(`q /${gs} gs ${cmd} Q`);
    } else this.ops.push(cmd);
  }
  line(x1, y1, x2, y2, c = [210, 214, 220], lw = 0.6) { this.ops.push(`${col(c)} RG ${lw} w ${x1.toFixed(2)} ${(this.h - y1).toFixed(2)} m ${x2.toFixed(2)} ${(this.h - y2).toFixed(2)} l S`); }
  img(prep, x, y, w, h) {
    if (!prep || !prep.bytes || !prep.w || !prep.h) return;
    const name = 'Im' + (this.images.length + 1);
    this.images.push({ name, bytes: prep.bytes, w: prep.w, h: prep.h });
    this.ops.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${(this.h - y - h).toFixed(2)} cm /${name} Do Q`);
  }
  text(s, x, y, { size = 9, bold = false, italic = false, serif = false, color = [30, 36, 46], align = 'l' } = {}) {
    const t = clean(s); if (!t) return;
    const w = textW(t, size, bold, serif);
    const px = align === 'r' ? x - w : align === 'c' ? x - w / 2 : x;
    const font = serif ? (italic ? 'F4' : 'F3') : (bold ? 'F2' : 'F1');
    this.ops.push(`BT ${col(color)} rg /${font} ${size} Tf ${px.toFixed(2)} ${(this.h - y).toFixed(2)} Td (${esc(t)}) Tj ET`);
  }
  /* Lambe text ko width mein tod do */
  wrap(s, maxW, size, bold = false, serif = false) {
    const words = clean(s).split(/\s+/).filter(Boolean), out = []; let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (textW(t, size, bold, serif) <= maxW) cur = t; else { if (cur) out.push(cur); cur = w; }
    }
    if (cur) out.push(cur);
    return out.length ? out : [''];
  }
  build() {
    const objs = [];
    const add = s => { objs.push(s); return objs.length; };
    const cat = add(''), pages = add('');
    const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const f3 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>');
    const f4 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Italic /Encoding /WinAnsiEncoding >>');
    const imRefs = this.images.map(im => {
      const raw = bytesToLatin1(im.bytes);
      const id = add(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${raw.length} >>\nstream\n${raw}\nendstream`);
      return `/${im.name} ${id} 0 R`;
    });
    const gsRefs = this.alphas.map((a, i) => {
      const id = add(`<< /Type /ExtGState /ca ${a.toFixed(2)} /CA ${a.toFixed(2)} >>`);
      return `/GS${i + 1} ${id} 0 R`;
    });
    const resExtra = [
      imRefs.length ? `/XObject << ${imRefs.join(' ')} >>` : '',
      gsRefs.length ? `/ExtGState << ${gsRefs.join(' ')} >>` : ''
    ].filter(Boolean).join(' ');
    const kids = [];
    this.pages.forEach(ops => {
      const body = ops.join('\n');
      const c = add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
      kids.push(add(`<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 ${this.w} ${this.h}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R /F4 ${f4} 0 R >> ${resExtra} >> /Contents ${c} 0 R >>`));
    });
    objs[cat - 1] = `<< /Type /Catalog /Pages ${pages} 0 R >>`;
    objs[pages - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
    let out = '%PDF-1.4\n'; const off = [];
    objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xr = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R >>\nstartxref\n${xr}\n%%EOF`;
    return out;
  }
  /* Latin-1 string -> bytes */
  bytes() { const s = this.build(), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; }
  base64() { const u = this.bytes(); let b = ''; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(b); }
}
