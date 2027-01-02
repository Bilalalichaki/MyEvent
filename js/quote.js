import { getLang } from './i18n.js';
import { assertSafeImage } from './imgsafe.js';
import { $, ask, esc, fmtDate, ic, jget, lsGet, lsSet, num, rs, today, toast } from './utils.js';
import { Pdf, prepPdfImage } from './pdf.js';

/* ================= Defaults & Storage ================= */
export const DEFAULT_PRICES = {
  photo: 15000,
  video: 18000,
  drone: 12000,
  gimbal: 5000,
  lights: 6000,
  liveStream: 20000,
  commercialShoot: 25000,
  femaleExtra: 3000,
  usb: 2500,
  albumSimple: 15000,
  albumFancy: 30000,
  highlight: 10000,
  fullEdit: 8000,
  rawFootage: 5000,
  cloudGallery: 3000,
  frames: 4000,
  socialReels: 12000,
  sameDayEdit: 15000
};

export const GEAR_TYPES = [
  { key: 'photo', label: 'Photo Camera', sub: 'Still Photography Camera & Photographer' },
  { key: 'video', label: 'Video Camera', sub: 'Cinema / 4K Videography Camera & Operator' },
  { key: 'drone', label: 'Drone (Aerial)', sub: '4K Aerial Drone Coverage & Pilot' },
  { key: 'gimbal', label: 'Gimbal / Stabilizer', sub: 'Ronin / Motorized Gimbal Operator' },
  { key: 'lights', label: 'Studio Lighting', sub: 'LED / Strobe Pro Lighting Setup' },
  { key: 'liveStream', label: 'Live / LED Setup', sub: 'Live Streaming / Multi-Cam Switcher' },
  { key: 'commercialShoot', label: 'Commercial Unit', sub: 'Brand / Product / Commercial Crew' }
];

export const ADDON_DEFS = [
  { key: 'highlight', label: 'Cinematic Highlight / Teaser', cat: 'all' },
  { key: 'fullEdit', label: 'Full Event 4K Video Edit', cat: 'all' },
  { key: 'socialReels', label: 'Social Media Reels Pack', cat: 'all' },
  { key: 'sameDayEdit', label: 'Same-Day Edit (SDE)', cat: 'all' },
  { key: 'cloudGallery', label: 'Online Cloud Photo Gallery', cat: 'all' },
  { key: 'rawFootage', label: 'Complete Raw Footage Delivery', cat: 'all' },
  { key: 'frames', label: 'Framed Prints Package', cat: 'all' },
  { key: 'commercialShoot', label: 'Commercial Licensing & Creative Direction', cat: 'commercial' }
];

export const DEFAULT_TERMS = [
  '50% advance booking deposit required to reserve event dates.',
  'Remaining 50% balance is payable on or before the event day.',
  'Final edited photographs, albums, and films are delivered within 25-35 working days.',
  'Drone coverage is subject to venue permissions, weather, and safe flying conditions.',
  'Quotation is valid for 15 days from the date of issue.'
].join('\n');

const cfgKey = me => 'me_qcfg_' + ((me && me.email) || 'local');
const quotesKey = me => 'me_quotes_' + ((me && me.email) || 'local');

export function getQuoteCfg(me) {
  const saved = jget(cfgKey(me), {}) || {};
  const fallbackPhone = lsGet('me_phone', '') || '';
  return {
    studioName: (saved.studioName || (me && me.studio) || '').trim(),
    tagline: saved.tagline !== undefined ? saved.tagline : 'Capturing the moments that make your event memorable.',
    address: saved.address || '',
    phone: saved.phone !== undefined ? saved.phone : fallbackPhone,
    email: saved.email !== undefined ? saved.email : ((me && me.email) || ''),
    facebook: saved.facebook || '',
    instagram: saved.instagram || '',
    tiktok: saved.tiktok || '',
    terms: saved.terms !== undefined ? saved.terms : DEFAULT_TERMS,
    logo: saved.logo || '',
    templateImg: saved.templateImg || '',
    templateMode: saved.templateMode || (saved.templateImg ? 'custom' : 'builtin'),
    templateTheme: saved.templateTheme || 'maroon',
    customShowHeader: saved.customShowHeader !== false,
    customTopPad: Number(saved.customTopPad) || 125,
    showItemPrices: !!saved.showItemPrices,
    commType: saved.commType === 'rs' ? 'rs' : 'pct',
    commVal: Math.max(0, Number(saved.commVal) || 0),
    prices: { ...DEFAULT_PRICES, ...(saved.prices || {}) }
  };
}

export function saveQuoteCfg(me, cfg) {
  lsSet(cfgKey(me), JSON.stringify(cfg));
}

const NUM_KEYS = new Set(['qty', 'days', 'unitPrice', 'price', 'discount', 'amount', 'amt']);
function cleanNums(o) {
  if (Array.isArray(o)) { o.forEach(cleanNums); return o; }
  if (o && typeof o === 'object') {
    for (const k of Object.keys(o)) {
      if (NUM_KEYS.has(k) && typeof o[k] !== 'number') o[k] = Number(o[k]) || 0;
      else cleanNums(o[k]);
    }
  }
  return o;
}

export function loadQuotes(me) {
  const list = jget(quotesKey(me), []);
  return Array.isArray(list) ? list.map(cleanNums) : [];
}

export function saveQuotes(me, list) {
  lsSet(quotesKey(me), JSON.stringify(list));
}

export function upsertQuote(me, q) {
  if (!q.snap) { const c = getQuoteCfg(me); q.snap = { commType: c.commType, commVal: c.commVal }; } /* commission quote par freeze */
  const list = loadQuotes(me);
  const idx = list.findIndex(x => x.id === q.id);
  const next = idx >= 0 ? list.map(x => x.id === q.id ? q : x) : [q, ...list];
  saveQuotes(me, next);
  return next;
}

export function deleteQuote(me, id) {
  const next = loadQuotes(me).filter(x => x.id !== id);
  saveQuotes(me, next);
  return next;
}

export function nextQuoteNo(me) {
  const yr = String(new Date().getFullYear());
  const re = new RegExp(`^QT-${yr}-(\\d+)$`, 'i');
  const maxN = loadQuotes(me).reduce((mx, x) => {
    const m = re.exec(String(x && x.quoteNo || '').trim());
    return m ? Math.max(mx, Number(m[1]) || 0) : mx;
  }, 0);
  return `QT-${yr}-${String(Math.max(maxN, loadQuotes(me).length) + 1).padStart(3, '0')}`;
}

export function defaultQuote(me, cfg) {
  const p = cfg.prices;
  return {
    id: 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    quoteNo: nextQuoteNo(me),
    category: 'wedding',
    clientName: '',
    clientPhone: '',
    eventTitle: '',
    pkgSubtitle: '',
    dailyHours: '',
    eventDate: today(),
    days: 1,
    venue: '',
    notes: '',
    gear: [
      { id: 'g1', type: 'photo', gender: 'male', qty: 1, days: 1, unitPrice: p.photo },
      { id: 'g2', type: 'video', gender: 'male', qty: 1, days: 1, unitPrice: p.video }
    ],
    usb: { on: true, qty: 1, unitPrice: p.usb, label: 'Custom Wooden/Crystal USB Drive' },
    album: { on: true, type: 'fancy', qty: 1, sheets: 40, unitPrice: p.albumFancy },
    addons: ADDON_DEFS.map(a => ({
      key: a.key,
      label: a.label,
      on: a.key === 'highlight' || a.key === 'cloudGallery',
      qty: 1,
      unitPrice: p[a.key] || 0
    })),
    customItems: [],
    discount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

/* ================= Persuasive Deliverables Copy & Pricing Math ================= */
const plur = (n, one, many) => n > 1 ? many : one;

function buildGearCopy(g) {
  const qty = Math.max(1, Number(g.qty) || 1);
  const days = Math.max(1, Number(g.days) || 1);
  const gen = g.gender === 'female' ? 'Female ' : g.gender === 'male' ? 'Male ' : '';
  const genLow = gen.toLowerCase();
  const genTag = gen ? gen.toUpperCase() : '';
  const dTxt = `${days} ${plur(days, 'day', 'days')}`;
  const dCap = `${days} ${plur(days, 'Day', 'Days')}`;
  const dUp = `${days} ${plur(days, 'DAY', 'DAYS')}`;

  switch (g.type) {
    case 'photo':
      return {
        title: 'Event Photography',
        desc: `Professional high-resolution still photography coverage by ${qty} dedicated ${genLow}${plur(qty, 'photographer', 'photographers')} across ${days > 1 ? 'all ' : ''}${dTxt}, capturing candid emotions, portraits, and key highlights with full color grading.`,
        tag: `${qty} ${genTag}${plur(qty, 'PHOTOGRAPHER', 'PHOTOGRAPHERS')} | ${dUp} | COLOR-GRADED PHOTOS`,
        sum: `${qty} ${gen}${plur(qty, 'Photographer', 'Photographers')} for ${dCap}`,
        qtyLabel: `${qty} x ${days}d`
      };
    case 'video':
      return {
        title: 'Event Video Coverage',
        desc: `On-site 4K cinematic videography by ${qty} experienced ${genLow}${plur(qty, 'videographer', 'videographers')} across ${dTxt}. Coverage timings and key stage/ritual priorities will be coordinated and mutually decided with the client.`,
        tag: `${qty} ${genTag}4K VIDEO ${plur(qty, 'UNIT', 'UNITS')} | ${dUp} | CINEMA COVERAGE`,
        sum: `${qty} Video ${plur(qty, 'Unit', 'Units')} for ${dCap}`,
        qtyLabel: `${qty} x ${days}d`
      };
    case 'drone':
      return {
        title: 'Aerial Drone Coverage',
        desc: `Cinematic 4K aerial video coverage and sweeping venue establishing shots for ${dTxt} by ${qty} certified ${genLow}${plur(qty, 'pilot', 'pilots')}, subject to venue permissions, weather, and safe flying conditions.`,
        tag: `${dUp} OF DRONE COVERAGE | 4K AERIAL VISUALS`,
        sum: `${dCap} Drone Coverage`,
        qtyLabel: `${qty} x ${days}d`
      };
    case 'gimbal':
      return {
        title: 'Stabilized Gimbal Motion Unit',
        desc: `Motorized gimbal stabilizer coverage by ${qty} trained ${genLow}${plur(qty, 'operator', 'operators')} for smooth, cinematic tracking shots, dynamic entries, and theatrical stage movement across ${dTxt}.`,
        tag: `${qty} GIMBAL ${plur(qty, 'UNIT', 'UNITS')} | ${dUp} | SMOOTH MOTION SHOTS`,
        sum: `Gimbal Motion Unit (${dCap})`,
        qtyLabel: `${qty} x ${days}d`
      };
    case 'lights':
      return {
        title: 'Pro Studio & Stage Lighting',
        desc: `High-CRI professional LED and strobe lighting setup arranged over ${dTxt} for crisp, studio-balanced portraits, natural skin tones, and clean indoor/night visuals.`,
        tag: `${qty} LIGHTING ${plur(qty, 'SETUP', 'SETUPS')} | ${dUp} | PRO ILLUMINATION`,
        sum: `Pro Studio Lighting (${dCap})`,
        qtyLabel: `${qty} x ${days}d`
      };
    case 'liveStream':
      return {
        title: 'Live Multi-Cam / LED Screen Feed',
        desc: `Real-time multi-camera switcher feed configured for venue LED screens or live broadcast streaming across ${dTxt}, giving guests a crystal-clear view of every stage moment.`,
        tag: `${qty} LIVE ${plur(qty, 'SWITCHER', 'SWITCHERS')} | ${dUp} | REAL-TIME FEED`,
        sum: `Live Multi-Cam Feed (${dCap})`,
        qtyLabel: `${qty} x ${days}d`
      };
    case 'commercialShoot':
      return {
        title: 'Commercial Production Crew',
        desc: `End-to-end commercial photography & film unit for ${dTxt} with lighting direction, clean product/brand framing, and polished campaign-ready visual output.`,
        tag: `${qty} COMMERCIAL ${plur(qty, 'CREW', 'CREWS')} | ${dUp} | BRAND PRODUCTION`,
        sum: `Commercial Crew (${dCap})`,
        qtyLabel: `${qty} x ${days}d`
      };
    default:
      return {
        title: `${g.type || 'Camera'} Coverage`,
        desc: `Dedicated ${genLow}studio equipment coverage across ${dTxt}, coordinated to capture every key moment cleanly.`,
        tag: `${qty} ${plur(qty, 'UNIT', 'UNITS')} | ${dUp}`,
        sum: `${qty}x ${g.type || 'Unit'} (${dCap})`,
        qtyLabel: `${qty} x ${days}d`
      };
  }
}

const ADDON_COPY = {
  highlight: {
    title: 'Final Event Highlights Film',
    desc: 'One professionally edited cinematic highlights film weaving together the finest emotions, music, and signature moments from your coverage.',
    tag: '1 FINAL EVENT HIGHLIGHTS FILM | 4K MASTER',
    sum: '1 Final Highlights Film'
  },
  fullEdit: {
    title: 'Full Event 4K Video Edit',
    desc: 'Complete chronological full-length 4K video edit covering ceremonies, speeches, and key moments with clean audio balancing and color grading.',
    tag: 'FULL-LENGTH 4K FEATURE EDIT | COLOR GRADED',
    sum: 'Full Event 4K Video Edit'
  },
  socialReels: {
    title: 'Social Media Reels & Teasers',
    desc: 'Engaging vertical teaser reels crafted specifically for Instagram, TikTok, and WhatsApp sharing with modern pacing and music sync.',
    tag: 'VERTICAL SOCIAL TEASERS & REELS | HD READY',
    sum: 'Social Media Reels Pack'
  },
  sameDayEdit: {
    title: 'Same-Day Edit (SDE)',
    desc: 'Express on-site editing of key event highlights ready for same-evening screening or immediate social sharing.',
    tag: 'ON-SITE SAME-DAY EDIT | EXPRESS DELIVERY',
    sum: 'Same-Day Edit (SDE)'
  },
  cloudGallery: {
    title: 'Online Cloud Photo Gallery',
    desc: 'Private, high-speed online gallery link so you and your guests or team can easily view, select, and download full-resolution edited photos.',
    tag: 'ONLINE HD PHOTO GALLERY | EASY DOWNLOAD',
    sum: 'Online Cloud Photo Gallery'
  },
  rawFootage: {
    title: 'Complete Unedited Raw Archive',
    desc: 'Full transfer of original unedited camera photo and video files in native resolution upon final balance settlement.',
    tag: '100% RAW PHOTO & VIDEO ARCHIVE',
    sum: 'Complete Raw Footage Archive'
  },
  frames: {
    title: 'Framed Portraits Package',
    desc: 'Museum-grade portrait enlargements finished in ready-to-hang luxury frames crafted for display.',
    tag: 'READY-TO-HANG FRAMED PRINTS',
    sum: 'Framed Prints Package'
  },
  commercialShoot: {
    title: 'Commercial Licensing & Creative Direction',
    desc: 'Complete commercial usage rights, moodboard planning, lighting direction, and brand-consistent color finishing for campaigns and ads.',
    tag: 'COMMERCIAL USAGE RIGHTS | CREATIVE DIRECTION',
    sum: 'Commercial Usage & Direction'
  }
};

export function rawLineItems(q) {
  const items = [];
  (q.gear || []).forEach(g => {
    const qty = Math.max(1, Number(g.qty) || 1);
    const days = Math.max(1, Number(g.days) || 1);
    const unit = Math.max(0, Number(g.unitPrice) || 0);
    const copy = buildGearCopy(g);
    items.push({
      title: copy.title,
      desc: copy.desc,
      tag: copy.tag,
      sum: copy.sum,
      meta: `${qty} ${plur(qty, 'Unit', 'Units')} x ${days} ${plur(days, 'Day', 'Days')}`,
      qtyLabel: copy.qtyLabel,
      baseAmt: qty * days * unit
    });
  });

  if (q.usb && q.usb.on) {
    const qty = Math.max(1, Number(q.usb.qty) || 1);
    const amt = qty * Math.max(0, Number(q.usb.unitPrice) || 0);
    const lbl = q.usb.label || 'Custom Wooden/Crystal USB Drive';
    items.push({
      title: 'Custom USB Presentation Delivery',
      desc: `All finalized color-graded photographs and edited 4K films safely delivered on ${qty} ${lbl} in a protective presentation box.`,
      tag: `${qty} ${plur(qty, 'CUSTOM USB DRIVE', 'CUSTOM USB DRIVES')} | COMPLETE DIGITAL ARCHIVE`,
      sum: `${qty} Custom USB ${plur(qty, 'Drive', 'Drives')}`,
      meta: lbl,
      qtyLabel: `${qty} Pc`,
      baseAmt: amt
    });
  }

  if (q.album && q.album.on) {
    const qty = Math.max(1, Number(q.album.qty) || 1);
    const sheets = Number(q.album.sheets) || 40;
    const isSimple = q.album.type === 'simple';
    const amt = qty * Math.max(0, Number(q.album.unitPrice) || 0);
    items.push({
      title: isSimple ? 'Classic Hardcover Photo Album' : 'Signature Luxury Photobook Album',
      desc: `Custom curated & designed ${sheets}-sheet (${sheets * 2}-page) ${isSimple ? 'classic lay-flat' : 'luxury velvet/metallic acrylic'} photo album printed on archival-grade paper with durable binding.`,
      tag: `${qty} ${isSimple ? 'CLASSIC' : 'FANCY LUXURY'} ${plur(qty, 'ALBUM', 'ALBUMS')} | ${sheets} SHEETS (${sheets * 2} PAGES)`,
      sum: `${qty} ${isSimple ? 'Classic' : 'Fancy Luxury'} ${plur(qty, 'Album', 'Albums')} (${sheets} Sheets)`,
      meta: `${sheets} Sheets (${sheets * 2} Pages)`,
      qtyLabel: `${qty} ${plur(qty, 'Album', 'Albums')}`,
      baseAmt: amt
    });
  }

  (q.addons || []).filter(a => a.on).forEach(a => {
    const qty = Math.max(1, Number(a.qty) || 1);
    const amt = qty * Math.max(0, Number(a.unitPrice) || 0);
    const c = ADDON_COPY[a.key] || {
      title: a.label,
      desc: 'Professionally produced studio deliverable edited, color-graded, and quality-checked before final handover.',
      tag: `${String(a.label || '').toUpperCase()} | INCLUDED`,
      sum: a.label
    };
    items.push({
      title: c.title,
      desc: c.desc,
      tag: c.tag,
      sum: c.sum,
      meta: 'Included Deliverable',
      qtyLabel: `${qty}`,
      baseAmt: amt
    });
  });

  (q.customItems || []).filter(c => c.label && (Number(c.unitPrice) || 0) >= 0).forEach(c => {
    const qty = Math.max(1, Number(c.qty) || 1);
    const amt = qty * Math.max(0, Number(c.unitPrice) || 0);
    items.push({
      title: c.label,
      desc: c.meta || 'Tailored studio deliverable included as part of your complete event coverage package.',
      tag: `${String(c.label).toUpperCase()} | ${qty} ${plur(qty, 'UNIT', 'UNITS')}`,
      sum: qty > 1 ? `${qty}x ${c.label}` : c.label,
      meta: c.meta || 'Custom Package Deliverable',
      qtyLabel: `${qty}`,
      baseAmt: amt
    });
  });

  return items;
}

export function calcQuoteTotals(q, cfg) {
  const raw = rawLineItems(q);
  const baseTotal = raw.reduce((s, it) => s + it.baseAmt, 0);
  const cc = q.snap || cfg;
  const commVal = Math.max(0, Number(cc.commVal) || 0);
  const commAmt = cc.commType === 'rs' ? Math.round(commVal) : Math.round(baseTotal * commVal / 100);
  const grossClient = baseTotal + commAmt;
  const discount = Math.min(grossClient, Math.max(0, Number(q.discount) || 0));
  const netClient = Math.max(0, grossClient - discount);

  /* Bake hidden commission proportionally across line items; never shown to client unless showItemPrices is explicitly enabled */
  const items = raw.map(it => ({ ...it, clientAmt: it.baseAmt }));
  if (commAmt > 0 && items.length) {
    if (baseTotal > 0) {
      let distributed = 0;
      let maxIdx = 0;
      items.forEach((it, idx) => {
        if (it.baseAmt > items[maxIdx].baseAmt) maxIdx = idx;
        const share = Math.round(commAmt * (it.baseAmt / baseTotal));
        it.clientAmt = it.baseAmt + share;
        distributed += share;
      });
      items[maxIdx].clientAmt += (commAmt - distributed);
    } else {
      items[0].clientAmt += commAmt;
    }
  }
  return { baseTotal, commAmt, grossClient, discount, netClient, items };
}

/* ================= Image Compression Helper ================= */
export function readCompressedImage(file, maxW = 1200, maxH = 1680, asPng = false, maxBytes = 0) {
  return assertSafeImage(file).then(() => new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('Could not read image'));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => reject(new Error('Invalid image file'));
      im.onload = () => {
        const drawScaled = (mw, mh, mime, q) => {
          const sc = Math.min(1, mw / (im.width || 1), mh / (im.height || 1));
          const w = Math.max(1, Math.round((im.width || 1) * sc));
          const h = Math.max(1, Math.round((im.height || 1) * sc));
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          const cx = cv.getContext('2d');
          if (mime === 'image/jpeg') { cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, w, h); }
          cx.drawImage(im, 0, 0, w, h);
          return cv.toDataURL(mime, q);
        };
        let data = drawScaled(maxW, maxH, asPng ? 'image/png' : 'image/jpeg', 0.80);
        if (maxBytes > 0 && data.length > maxBytes) {
          if (asPng) {
            for (const q of [0.86, 0.72, 0.56]) {
              const wp = drawScaled(maxW, maxH, 'image/webp', q);
              if (wp.startsWith('data:image/webp') && wp.length <= maxBytes) { data = wp; break; }
            }
          }
          if (data.length > maxBytes) {
            for (const [f, q] of [[0.9, 0.74], [0.75, 0.68], [0.6, 0.6], [0.45, 0.55]]) {
              const cand = drawScaled(Math.round(maxW * f), Math.round(maxH * f), asPng ? 'image/png' : 'image/jpeg', q);
              data = cand;
              if (data.length <= maxBytes) break;
            }
            if (data.length > maxBytes) {
              for (const [f, q] of [[0.65, 0.72], [0.5, 0.6]]) {
                const cand = drawScaled(Math.round(maxW * f), Math.round(maxH * f), 'image/jpeg', q);
                data = cand;
                if (data.length <= maxBytes) break;
              }
            }
          }
        }
        resolve(data);
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }));
}

/* ================= Quotation Builder Draft State ================= */
export let QBUF = null;
export function setQBuf(q) { QBUF = q; }

/* ================= Quotation Tab View ================= */
export function rQuote(ctx) {
  const cfg = getQuoteCfg(ctx.me);
  const all = loadQuotes(ctx.me);
  const f = ctx.qFilter || 'all';

  return `<div class="qt-top">
      <button class="btn qt-new" data-qact="new">${ic('add', 's')}<span>New Quotation</span></button>
      <button class="btn-tonal qt-set" data-qact="settings">${ic('sliders', 's')}<span>Settings</span></button>
    </div>
    <div class="dcard qt-info-strip">
      <div class="qt-brand-mini">
        ${cfg.logo ? `<img class="qt-logo-sm" src="${esc(cfg.logo)}" alt="Logo">` : `<div class="avatar sm">${esc((cfg.studioName || 'S').charAt(0).toUpperCase())}</div>`}
        <div>
          <b>${esc(cfg.studioName || 'Set Studio Branding')}</b>
          <small>${cfg.templateMode === 'custom' && cfg.templateImg ? (getLang() === 'en' ? 'Custom Picture Active' : 'Custom Tasveer Active') : `Style: ${cfg.templateTheme.toUpperCase()}`} · ${getLang() === 'en' ? 'Comm' : 'Commission'}: ${cfg.commVal ? (cfg.commType === 'pct' ? cfg.commVal + '%' : rs(cfg.commVal)) : (getLang() === 'en' ? 'None' : 'Nahi')} · ${cfg.showItemPrices ? 'Item Prices ON' : (getLang() === 'en' ? 'Single Package Price' : 'Ek Package Price')}</small>
        </div>
      </div>
      <button class="btn-s tonal" data-qact="settings">Configure</button>
    </div>
    <div class="seg" style="margin-bottom:10px">
      <button type="button" data-qflt="all" class="${f === 'all' ? 'on' : ''}">All (${all.length})</button>
      <button type="button" data-qflt="wedding" class="${f === 'wedding' ? 'on' : ''}">Wedding</button>
      <button type="button" data-qflt="commercial" class="${f === 'commercial' ? 'on' : ''}">Commercial</button>
    </div>
    <div class="search">${ic('search')}<input id="qQuoteIn" type="search" placeholder="Client, quote # ya venue dhoondein..." value="${esc(ctx.qs.quote || '')}"></div>
    <div id="quoteList">${rQuoteList(ctx, cfg, all)}</div>`;
}

export function rQuoteList(ctx, cfg = getQuoteCfg(ctx.me), all = loadQuotes(ctx.me)) {
  const f = ctx.qFilter || 'all';
  const q = String(ctx.qs.quote || '').trim().toLowerCase();
  const filtered = all.filter(it => {
    if (f !== 'all' && it.category !== f) return false;
    if (!q) return true;
    return [it.quoteNo, it.clientName, it.clientPhone, it.eventTitle, it.venue].join(' ').toLowerCase().includes(q);
  });

  return `
      ${filtered.length ? filtered.map(it => {
        const tot = calcQuoteTotals(it, cfg);
        const gearTxt = (it.gear || []).map(g => `${g.qty}x ${g.type === 'photo' ? 'Photo' : g.type === 'video' ? 'Video' : g.type === 'drone' ? 'Drone' : g.type}`).join(' · ') || 'Custom Package';
        const extras = [
          it.usb && it.usb.on ? 'USB' : '',
          it.album && it.album.on ? `${it.album.qty || 1} ${it.album.type === 'simple' ? 'Simple' : 'Fancy'} Album` : ''
        ].filter(Boolean).join(' · ');
        return `<div class="dcard qt-card">
          <div class="uhead">
            <div class="t">${esc(it.clientName || 'Unnamed Client')} <span class="muted" style="font-weight:500">· ${esc(it.quoteNo || '')}</span></div>
            <span class="chip ${it.category === 'commercial' ? 'pri' : 'ok'}">${it.category === 'commercial' ? 'Commercial' : 'Wedding'}</span>
          </div>
          <div class="muted" style="font-size:12.5px;margin-top:3px">${esc(it.eventTitle || 'Event Coverage')} · ${it.days || 1} ${(it.days || 1) > 1 ? 'Days' : 'Day'}${it.eventDate ? ' · ' + esc(it.eventDate) : ''}</div>
          <div class="chips" style="margin-top:7px">
            <span class="chip">${esc(gearTxt)}</span>
            ${extras ? `<span class="chip">${esc(extras)}</span>` : ''}
            ${tot.commAmt > 0 ? `<span class="chip warn">Private Comm: ${rs(tot.commAmt)}</span>` : ''}
          </div>
          <div class="qt-tot-row">
            <span>Total Package Quotation</span>
            <b>${rs(tot.netClient)}</b>
          </div>
          <div class="acts" style="margin-top:8px">
            <button class="btn-s fill" data-qact="preview" data-id="${esc(it.id)}">Preview &amp; PDF</button>
            <button class="btn-s tonal" data-qact="edit" data-id="${esc(it.id)}">Edit</button>
            <button class="btn-s tonal" data-qact="dup" data-id="${esc(it.id)}">Copy</button>
            <button class="btn-s tonal bad" data-qact="del" data-id="${esc(it.id)}">Delete</button>
          </div>
        </div>`;
      }).join('') : `<div class="empty" style="padding:36px 16px">
        <div style="font-weight:700;font-size:15px;margin-bottom:6px">No Quotations Yet</div>
        <div class="muted" style="margin-bottom:14px">Client ke liye tayar English shaadi aur commercial quotations banayein: poora scope of work, studio logo aur single package price ke saath.</div>
        <button class="btn" style="max-width:240px;margin:0 auto" data-qact="new">+ Create Quotation</button>
      </div>`}
    `;
}

/* ================= Quotation Builder Sheet (English) ================= */
function gearRowsHtml(q) {
  const list = q.gear || [];
  if (!list.length) return '<p class="hint">No cameras or drones added yet. Tap "+ Add Camera / Gear" below.</p>';
  return list.map((g, i) => {
    const tLabel = (GEAR_TYPES.find(t => t.key === g.type) || {}).label || g.type;
    const genLabel = g.gender === 'female' ? 'Female' : g.gender === 'male' ? 'Male' : 'Any';
    const sub = (Number(g.qty) || 1) * (Number(g.days) || 1) * (Number(g.unitPrice) || 0);
    return `<div class="qt-gear-row pop">
      <div class="qt-gr-top">
        <div>
          <b>${esc(tLabel)}</b>
          <small>${esc(genLabel)} Operator · ${g.qty} Unit(s) × ${g.days} Day(s)</small>
        </div>
        <div class="qt-gr-amt">${rs(sub)}</div>
        <button type="button" class="icon-btn x" data-qact="rmgear" data-i="${i}" aria-label="Remove">${ic('close')}</button>
      </div>
      <div class="qt-gr-ctrl">
        <label>Qty <input type="number" min="1" max="20" class="qt-mini" data-qgear="${i}|qty" value="${g.qty}"></label>
        <label>Days <input type="number" min="1" max="30" class="qt-mini" data-qgear="${i}|days" value="${g.days}"></label>
        <label>Gender
          <select class="qt-mini-sel" data-qgear="${i}|gender">
            <option value="male" ${g.gender === 'male' ? 'selected' : ''}>Male</option>
            <option value="female" ${g.gender === 'female' ? 'selected' : ''}>Female</option>
            <option value="any" ${g.gender === 'any' ? 'selected' : ''}>Any</option>
          </select>
        </label>
        <label>Rate (Rs) <input type="number" min="0" class="qt-mini" data-qgear="${i}|unitPrice" value="${g.unitPrice}"></label>
      </div>
    </div>`;
  }).join('');
}

function customRowsHtml(q) {
  const list = q.customItems || [];
  if (!list.length) return '';
  return list.map((c, i) => `<div class="qt-cust-row">
    <input type="text" placeholder="Custom deliverable title" data-qcust="${i}|label" value="${esc(c.label || '')}">
    <input type="number" min="1" style="width:62px" placeholder="Qty" data-qcust="${i}|qty" value="${c.qty || 1}">
    <input type="number" min="0" style="width:96px" placeholder="Price" data-qcust="${i}|unitPrice" value="${c.unitPrice || 0}">
    <button type="button" class="icon-btn x" data-qact="rmcust" data-i="${i}" aria-label="Remove">${ic('close')}</button>
  </div>`).join('');
}

export function refreshQuoteBuilderTotals(ctx) {
  if (!QBUF) return;
  const cfg = getQuoteCfg(ctx.me);
  const tot = calcQuoteTotals(QBUF, cfg);
  const box = $('#qtPrivateBox');
  if (box) {
    box.innerHTML = `
      <div class="drow"><span>Base Equipment &amp; Deliverables</span><b>${rs(tot.baseTotal)}</b></div>
      <div class="drow"><span>My Commission (Hidden from Client PDF)</span><b style="color:var(--warn)">${rs(tot.commAmt)}</b></div>
      ${tot.discount > 0 ? `<div class="drow"><span>Discount</span><b style="color:var(--bad)">-${rs(tot.discount)}</b></div>` : ''}
      <div class="drow" style="border-top:1px solid var(--line);padding-top:8px;margin-top:4px">
        <b>Total Package Quotation (Client View)</b>
        <b style="color:var(--primary);font-size:16px">${rs(tot.netClient)}</b>
      </div>`;
  }
}

export function showQuoteForm(existing, ctx, openSheetFn, closeBtnHtml) {
  const cfg = getQuoteCfg(ctx.me);
  QBUF = existing ? JSON.parse(JSON.stringify(existing)) : defaultQuote(ctx.me, cfg);
  if (!Array.isArray(QBUF.addons)) QBUF.addons = defaultQuote(ctx.me, cfg).addons;
  if (!Array.isArray(QBUF.customItems)) QBUF.customItems = [];
  if (!QBUF.usb) QBUF.usb = { on: true, qty: 1, unitPrice: cfg.prices.usb, label: 'Custom Wooden/Crystal USB Drive' };
  if (!QBUF.album) QBUF.album = { on: true, type: 'fancy', qty: 1, sheets: 40, unitPrice: cfg.prices.albumFancy };

  const q = QBUF;
  const cat = q.category === 'commercial' ? 'commercial' : 'wedding';

  openSheetFn(`<div class="sh-head">${closeBtnHtml}<div class="sh-title">${existing ? 'Edit Quotation' : 'New Quotation'} (${esc(q.quoteNo)})</div></div>
    <div class="sh-body">
      <div class="seg" id="qCatSeg" style="margin-top:0">
        <button type="button" data-qcat="wedding" class="${cat === 'wedding' ? 'on' : ''}">Wedding / Event</button>
        <button type="button" data-qcat="commercial" class="${cat === 'commercial' ? 'on' : ''}">Commercial / Brand</button>
      </div>

      <div class="sec"><span>Client &amp; Event Details</span></div>
      <label class="f"><span>Client Name</span><input id="qfClient" value="${esc(q.clientName || '')}" placeholder="e.g. Mr. Usman / Fasana Expo"></label>
      <div class="two">
        <label class="f"><span>Client Phone</span><input id="qfPhone" type="tel" value="${esc(q.clientPhone || '')}" placeholder="03xx xxxxxxx"></label>
        <label class="f"><span>Event Days</span>
          <div class="qt-step">
            <button type="button" data-qact="daysm">-</button>
            <input id="qfDays" type="number" min="1" max="30" value="${q.days || 1}">
            <button type="button" data-qact="daysp">+</button>
          </div>
        </label>
      </div>
      <label class="f"><span>Event / Project Title</span><input id="qfTitle" value="${esc(q.eventTitle || '')}" placeholder="${cat === 'commercial' ? 'e.g. 4-Day Expo Brand Coverage' : 'e.g. Mehndi, Barat & Walima Coverage'}"></label>
      <div class="two">
        <label class="f"><span>Package Subtitle (Optional)</span><input id="qfSub" value="${esc(q.pkgSubtitle || '')}" placeholder="Auto: e.g. 2-Day Event Package"></label>
        <label class="f"><span>Daily Coverage Hours (Optional)</span><input id="qfHours" value="${esc(q.dailyHours || '')}" placeholder="e.g. Full Event / 6 Hours per day"></label>
      </div>
      <div class="two">
        <label class="f"><span>Event Date</span><input id="qfDate" type="date" value="${esc(q.eventDate || '')}"></label>
        <label class="f"><span>Venue / City</span><input id="qfVenue" value="${esc(q.venue || '')}" placeholder="Hall, Expo Centre or City"></label>
      </div>

      <div class="sec"><span>Cameras, Drone &amp; Crew</span><button type="button" class="btn-s fill" data-qact="addgear">+ Add Camera / Gear</button></div>
      <div id="qtGearBox">${gearRowsHtml(q)}</div>

      <div class="sec"><span>USB &amp; Albums</span></div>
      <div class="dcard">
        <div class="row-sw"><div class="tx"><b>Include USB Flash Drive</b><small>Edited photos &amp; videos on custom USB</small></div><label class="sw"><input type="checkbox" id="qfUsbOn" ${q.usb.on ? 'checked' : ''}><i></i></label></div>
        <div id="qfUsbWrap" class="${q.usb.on ? '' : 'hidden'}" style="margin-top:8px">
          <div class="two">
            <label class="f"><span>USB Quantity</span><input id="qfUsbQty" type="number" min="1" max="20" value="${q.usb.qty || 1}"></label>
            <label class="f"><span>USB Price (Rs)</span><input id="qfUsbPrice" type="number" min="0" value="${q.usb.unitPrice}"></label>
          </div>
          <label class="f"><span>USB Description</span><input id="qfUsbLbl" value="${esc(q.usb.label || 'Custom Wooden/Crystal USB Drive')}"></label>
        </div>
      </div>

      <div class="dcard" style="margin-top:8px">
        <div class="row-sw"><div class="tx"><b>Include Photo Album</b><small>Select Simple or Fancy album &amp; quantity</small></div><label class="sw"><input type="checkbox" id="qfAlbOn" ${q.album.on ? 'checked' : ''}><i></i></label></div>
        <div id="qfAlbWrap" class="${q.album.on ? '' : 'hidden'}" style="margin-top:8px">
          <div class="seg" style="margin-top:0">
            <button type="button" data-qalb="simple" class="${q.album.type === 'simple' ? 'on' : ''}">Simple Album</button>
            <button type="button" data-qalb="fancy" class="${q.album.type === 'fancy' ? 'on' : ''}">Fancy Album</button>
          </div>
          <div class="two" style="margin-top:6px">
            <label class="f"><span>Albums Qty</span><input id="qfAlbQty" type="number" min="1" max="20" value="${q.album.qty || 1}"></label>
            <label class="f"><span>Album Price (Rs)</span><input id="qfAlbPrice" type="number" min="0" value="${q.album.unitPrice}"></label>
          </div>
          <label class="f"><span>Sheets (Pages = 2x)</span><input id="qfAlbSheets" type="number" min="10" max="120" value="${q.album.sheets || 40}"></label>
        </div>
      </div>

      <div class="sec"><span>Deliverables &amp; Commercial Options</span></div>
      <div class="dcard">
        ${(q.addons || []).map((a, i) => `<div class="qt-addon-row">
          <label class="ck sm" style="flex:1;min-height:36px"><input type="checkbox" data-qaddon="${i}|on" ${a.on ? 'checked' : ''}><span>${esc(a.label)}</span></label>
          <input type="number" min="0" class="qt-mini" style="width:92px" data-qaddon="${i}|unitPrice" value="${a.unitPrice}">
        </div>`).join('')}
      </div>

      <div class="sec"><span>Custom Deliverables</span><button type="button" class="btn-s tonal" data-qact="addcust">+ Add Custom</button></div>
      <div id="qtCustBox">${customRowsHtml(q)}</div>

      <div class="sec"><span>Discount &amp; Client Note</span></div>
      <div class="two">
        <label class="f"><span>Courtesy Discount (Rs)</span><input id="qfDisc" type="number" min="0" value="${q.discount || 0}"></label>
        <label class="f"><span>Quote Number</span><input id="qfNo" value="${esc(q.quoteNo || '')}"></label>
      </div>
      <label class="f"><span>Package Note (Printed Below Total)</span><textarea id="qfNotes" rows="2" placeholder="Optional: timings coordination, travel or special instructions...">${esc(q.notes || '')}</textarea></label>

      <div class="sec"><span>Private Calculation (Hidden from Client PDF)</span></div>
      <div class="dcard" id="qtPrivateBox"></div>

      <div class="two" style="margin-top:12px">
        <button type="button" class="btn-tonal" style="margin-top:0" data-qact="save">Save Draft</button>
        <button type="button" class="btn" style="margin-top:0" data-qact="finish">Finish &amp; Preview PDF</button>
      </div>
    </div>`, 'full');
  refreshQuoteBuilderTotals(ctx);
}

export function redrawQuoteGearAndCust(ctx) {
  if (!QBUF) return;
  const gb = $('#qtGearBox'); if (gb) gb.innerHTML = gearRowsHtml(QBUF);
  const cb = $('#qtCustBox'); if (cb) cb.innerHTML = customRowsHtml(QBUF);
  refreshQuoteBuilderTotals(ctx);
}

/* ================= + Add Camera / Gear Popup ================= */
export function openAddGearModal(ctx) {
  if (!QBUF) return;
  const cfg = getQuoteCfg(ctx.me);
  const state = { type: 'photo', gender: 'male', qty: 1, days: QBUF.days || 1 };
  const d = $('#dlg');
  const draw = () => {
    const base = cfg.prices[state.type] || 0;
    const fExtra = state.gender === 'female' ? (cfg.prices.femaleExtra || 0) : 0;
    const unit = base + fExtra;
    const tot = unit * state.qty * state.days;
    d.innerHTML = `<div class="dlg pop qt-gear-dlg">
      <p style="margin:0 0 10px"><b>Add Camera / Equipment</b></p>
      <div class="qt-lbl">Select Type</div>
      <div class="qt-type-grid">
        ${GEAR_TYPES.map(t => `<button type="button" class="qt-pill ${state.type === t.key ? 'on' : ''}" data-gmtype="${t.key}">${esc(t.label)}</button>`).join('')}
      </div>
      <div class="qt-lbl" style="margin-top:10px">Operator Gender</div>
      <div class="pcard" style="margin:0;padding:6px 12px">
        <div class="pck">
          <label class="ck sm"><input type="checkbox" data-gmgen="male" ${state.gender === 'male' ? 'checked' : ''}><span>Male</span></label>
          <label class="ck sm"><input type="checkbox" data-gmgen="female" ${state.gender === 'female' ? 'checked' : ''}><span>Female</span></label>
          <label class="ck sm"><input type="checkbox" data-gmgen="any" ${state.gender === 'any' ? 'checked' : ''}><span>Any</span></label>
        </div>
      </div>
      <div class="two" style="margin-top:10px">
        <div>
          <div class="qt-lbl">How Many Cameras?</div>
          <div class="qt-step">
            <button type="button" data-gmqty="-1">-</button>
            <input id="gmQty" type="number" min="1" max="20" value="${state.qty}">
            <button type="button" data-gmqty="1">+</button>
          </div>
        </div>
        <div>
          <div class="qt-lbl">For Days</div>
          <div class="qt-step">
            <button type="button" data-gmdays="-1">-</button>
            <input id="gmDays" type="number" min="1" max="30" value="${state.days}">
            <button type="button" data-gmdays="1">+</button>
          </div>
        </div>
      </div>
      <div class="drow" style="margin-top:12px;padding-top:8px;border-top:1px solid var(--line)">
        <span class="muted">Internal Unit: ${rs(unit)}/day</span>
        <b style="color:var(--primary)">${rs(tot)}</b>
      </div>
      <div class="dlg-b" style="margin-top:10px">
        <button type="button" class="btn-text" data-gmact="cancel">Cancel</button>
        <button type="button" class="btn-text strong" data-gmact="add">Add to Quote</button>
      </div>
    </div>`;
  };
  draw();
  d.classList.remove('hidden');
  d.onclick = ev => {
    const b = ev.target.closest('[data-gmtype],[data-gmgen],[data-gmqty],[data-gmdays],[data-gmact]');
    if (!b) return;
    if (b.dataset.gmtype) { state.type = b.dataset.gmtype; return draw(); }
    if (b.dataset.gmgen) { state.gender = b.dataset.gmgen; return draw(); }
    if (b.dataset.gmqty) { state.qty = Math.max(1, Math.min(20, state.qty + Number(b.dataset.gmqty))); return draw(); }
    if (b.dataset.gmdays) { state.days = Math.max(1, Math.min(30, state.days + Number(b.dataset.gmdays))); return draw(); }
    if (b.dataset.gmact === 'cancel') { d.classList.add('hidden'); d.onclick = null; return; }
    if (b.dataset.gmact === 'add') {
      const qv = Math.max(1, Number($('#gmQty')?.value) || state.qty);
      const dv = Math.max(1, Number($('#gmDays')?.value) || state.days);
      const unit = (cfg.prices[state.type] || 0) + (state.gender === 'female' ? (cfg.prices.femaleExtra || 0) : 0);
      QBUF.gear = [...(QBUF.gear || []), { id: 'g' + Date.now().toString(36), type: state.type, gender: state.gender, qty: qv, days: dv, unitPrice: unit }];
      d.classList.add('hidden'); d.onclick = null;
      redrawQuoteGearAndCust(ctx);
    }
  };
}

/* ================= Quotation Settings Sheet ================= */
export function showQuoteSettings(ctx, openSheetFn, closeBtnHtml) {
  const cfg = getQuoteCfg(ctx.me);
  const fld = (id, lbl, val, attrs = '') => `<label class="f"><span>${lbl}</span><input id="${id}" value="${esc(val)}" ${attrs}></label>`;
  const pf = (k, lbl) => `<label class="f"><span>${lbl}</span><input id="qp_${k}" type="number" min="0" value="${cfg.prices[k] ?? 0}"></label>`;

  openSheetFn(`<div class="sh-head">${closeBtnHtml}<div class="sh-title">Quotation Settings</div></div>
    <div class="sh-body">
      <div class="sec"><span>Studio Branding &amp; Logo</span></div>
      <div class="dcard qt-logo-card">
        <div class="qt-brand-mini">
          ${cfg.logo ? `<img class="qt-logo-lg" id="qsLogoPrev" src="${esc(cfg.logo)}" alt="Logo">` : `<div class="avatar big" id="qsLogoEmpty">${esc((cfg.studioName || 'S').charAt(0).toUpperCase())}</div>`}
          <div>
            <b>Studio Logo</b>
            <small>Automatically prints on your quotation PDF</small>
          </div>
        </div>
        <div class="acts" style="margin-top:10px">
          <button type="button" class="btn-s fill" data-qact="picklogo">${ic('img', 's')} Upload Logo</button>
          ${cfg.logo ? `<button type="button" class="btn-s tonal bad" data-qact="clrlogo">Remove Logo</button>` : ''}
        </div>
        <input type="file" id="qsLogoFile" accept="image/*" class="hidden">
      </div>
      ${fld('qsName', 'Studio Name', cfg.studioName, 'placeholder="e.g. JK Photographers"')}
      ${fld('qsTag', 'Footer Tagline (Italic)', cfg.tagline, 'placeholder="Capturing the moments that make your event memorable."')}
      ${fld('qsAddr', 'Studio Address', cfg.address, 'placeholder="Shop/Office address, City"')}
      <div class="two">
        ${fld('qsPhone', 'Contact Number', cfg.phone, 'type="tel" placeholder="03xx xxxxxxx"')}
        ${fld('qsEmail', 'Studio Email', cfg.email, 'type="email" placeholder="studio@email.com"')}
      </div>
      ${fld('qsFb', 'Facebook Page', cfg.facebook, 'placeholder="fb.com/yourstudio or page name"')}
      <div class="two">
        ${fld('qsIg', 'Instagram ID', cfg.instagram, 'placeholder="@yourstudio"')}
        ${fld('qsTt', 'TikTok Page ID', cfg.tiktok, 'placeholder="@yourstudio"')}
      </div>

      <div class="sec"><span>Template &amp; Custom Letterhead Picture</span></div>
      <div class="seg" id="qsTplMode" style="margin-top:0">
        <button type="button" data-qtplm="builtin" class="${cfg.templateMode !== 'custom' ? 'on' : ''}">Built-in Editorial</button>
        <button type="button" data-qtplm="custom" class="${cfg.templateMode === 'custom' ? 'on' : ''}">Custom Picture</button>
      </div>
      <div id="qsBuiltinBox" class="${cfg.templateMode === 'custom' ? 'hidden' : ''}" style="margin-top:8px">
        <div class="qt-type-grid">
          <button type="button" data-qtplt="maroon" class="qt-pill ${cfg.templateTheme === 'maroon' ? 'on' : ''}">Royal Maroon</button>
          <button type="button" data-qtplt="emerald" class="qt-pill ${cfg.templateTheme === 'emerald' ? 'on' : ''}">Emerald Gold</button>
          <button type="button" data-qtplt="obsidian" class="qt-pill ${cfg.templateTheme === 'obsidian' ? 'on' : ''}">Obsidian Gold</button>
          <button type="button" data-qtplt="ivory" class="qt-pill ${cfg.templateTheme === 'ivory' ? 'on' : ''}">Ivory Teal</button>
        </div>
      </div>
      <div id="qsCustomBox" class="${cfg.templateMode === 'custom' ? '' : 'hidden'}" style="margin-top:8px">
        <div class="dcard">
          ${cfg.templateImg ? `<img src="${esc(cfg.templateImg)}" class="qt-tpl-prev" alt="Template Preview">` : '<p class="hint" style="margin:0">Upload your studio letterhead / quotation template picture (A4 portrait works best). All quotation deliverables &amp; package total will be written neatly on top of it.</p>'}
          <div class="acts" style="margin-top:10px">
            <button type="button" class="btn-s fill" data-qact="picktpl">${ic('img', 's')} ${cfg.templateImg ? 'Change Picture' : 'Upload Picture'}</button>
            ${cfg.templateImg ? `<button type="button" class="btn-s tonal bad" data-qact="clrtpl">Remove</button>` : ''}
          </div>
          <input type="file" id="qsTplFile" accept="image/*" class="hidden">
          <div class="row-sw" style="margin-top:10px"><div class="tx"><b>Print Studio Header &amp; Logo on Picture</b><small>Turn OFF if your picture already has your printed studio header</small></div><label class="sw"><input type="checkbox" id="qsCustHdr" ${cfg.customShowHeader ? 'checked' : ''}><i></i></label></div>
          <label class="f"><span>Top Content Start (Header Space)</span>
            <select id="qsTopPad">
              <option value="70" ${cfg.customTopPad <= 80 ? 'selected' : ''}>Top (70pt - Minimal Header)</option>
              <option value="125" ${cfg.customTopPad > 80 && cfg.customTopPad <= 150 ? 'selected' : ''}>Standard (125pt)</option>
              <option value="175" ${cfg.customTopPad > 150 ? 'selected' : ''}>Tall Letterhead (175pt)</option>
            </select>
          </label>
        </div>
      </div>

      <div class="sec"><span>Client Price Display</span></div>
      <div class="dcard">
        <div class="row-sw">
          <div class="tx">
            <b>Show Individual Item Prices on PDF</b>
            <small>Keep OFF (Recommended): shows only ONE Total Package Price so client focuses on deliverables &amp; value</small>
          </div>
          <label class="sw"><input type="checkbox" id="qsShowItemPrices" ${cfg.showItemPrices ? 'checked' : ''}><i></i></label>
        </div>
      </div>

      <div class="sec"><span>Hidden Commission (Private)</span></div>
      <div class="dcard">
        <p class="hint" style="margin-top:0">Automatically baked into the Total Package Price. Never shown or mentioned on the client PDF.</p>
        <div class="two">
          <label class="f"><span>Commission Type</span>
            <select id="qsCommType">
              <option value="pct" ${cfg.commType === 'pct' ? 'selected' : ''}>Percentage (%)</option>
              <option value="rs" ${cfg.commType === 'rs' ? 'selected' : ''}>Fixed Amount (Rs)</option>
            </select>
          </label>
          <label class="f"><span>Commission Value</span><input id="qsCommVal" type="number" min="0" value="${cfg.commVal}"></label>
        </div>
      </div>

      <div class="sec"><span>Fixed Equipment &amp; Album Prices (Rs)</span></div>
      <div class="two">
        ${pf('photo', 'Photo Camera / day')}
        ${pf('video', 'Video Camera / day')}
        ${pf('drone', 'Drone / day')}
        ${pf('femaleExtra', 'Female Operator Extra / day')}
        ${pf('gimbal', 'Gimbal / day')}
        ${pf('lights', 'Studio Lights / day')}
        ${pf('liveStream', 'Live / LED Setup / day')}
        ${pf('commercialShoot', 'Commercial Shoot / day')}
        ${pf('usb', 'Custom USB Drive')}
        ${pf('albumSimple', 'Simple Album')}
        ${pf('albumFancy', 'Fancy Album')}
        ${pf('highlight', 'Highlight / Teaser')}
        ${pf('fullEdit', 'Full 4K Edit')}
        ${pf('socialReels', 'Social Media Reels')}
        ${pf('sameDayEdit', 'Same-Day Edit')}
        ${pf('cloudGallery', 'Cloud Gallery')}
        ${pf('rawFootage', 'Raw Footage')}
        ${pf('frames', 'Photo Frames')}
      </div>

      <div class="sec"><span>Terms &amp; Conditions (Optional on PDF)</span></div>
      <label class="f"><textarea id="qsTerms" rows="4">${esc(cfg.terms)}</textarea></label>

      <button type="button" class="btn" data-qact="saveset" style="margin-top:12px">Save Quotation Settings</button>
    </div>`, 'full');
}

/* ================= Editorial Package Helpers ================= */
const n0 = v => Math.round(Number(v) || 0).toLocaleString('en-US');

function packageSubtitle(q) {
  if (q.pkgSubtitle && q.pkgSubtitle.trim()) return q.pkgSubtitle.trim();
  const d = Math.max(1, Number(q.days) || 1);
  if (q.eventTitle && q.eventTitle.trim()) return `${d}-Day ${q.eventTitle.trim()} Package`;
  return q.category === 'commercial' ? `${d}-Day Commercial Event Coverage Package` : `${d}-Day Event Coverage Package`;
}

function defaultClientNote(q) {
  if (q.notes && q.notes.trim()) return q.notes.trim();
  const hasDrone = (q.gear || []).some(g => g.type === 'drone');
  return 'Note: Coverage timings and sequence will be finalized in coordination with the client.' +
    (hasDrone ? ' Drone coverage is subject to venue permissions, weather, and suitable flying conditions.' : '');
}

/* ================= Visual Preview Sheet & PDF Export ================= */
export function showQuotePreview(q, ctx, openSheetFn, closeBtnHtml) {
  const cfg = getQuoteCfg(ctx.me);
  const tot = calcQuoteTotals(q, cfg);
  const studio = (cfg.studioName || (ctx.me && ctx.me.studio) || 'Studio').trim();
  const d = Math.max(1, Number(q.days) || 1);
  const subTitle = packageSubtitle(q);
  const hoursTxt = (q.dailyHours && q.dailyHours.trim()) || 'Full Event Coverage';
  const venueTxt = (q.venue && q.venue.trim()) || 'To be finalized with client';
  const dateTxt = q.eventDate ? fmtDate(q.eventDate) : 'Date Flexible';
  const socials = [
    cfg.phone || '',
    cfg.facebook ? `FB: ${cfg.facebook}` : '',
    cfg.instagram ? `IG: ${cfg.instagram}` : '',
    cfg.tiktok ? `TikTok: ${cfg.tiktok}` : ''
  ].filter(Boolean).join(' · ');
  const sumItems = tot.items.map(it => it.sum || it.title);
  if (!sumItems.some(s => /event coverage/i.test(s))) sumItems.push(`${d} ${plur(d, 'Day', 'Days')} Event Coverage`);
  const thCls = cfg.templateMode === 'custom' && cfg.templateImg ? `has-bg th-${cfg.templateTheme}` : `th-${cfg.templateTheme}`;

  openSheetFn(`<div class="sh-head">${closeBtnHtml}<div class="sh-title">Quotation Preview · ${esc(q.quoteNo)}</div></div>
    <div class="sh-body">
      <div class="qt-paper ${thCls}" ${cfg.templateMode === 'custom' && cfg.templateImg ? `style="background-image:url('${esc(cfg.templateImg)}')"` : ''}>
        <div class="qt-paper-in qt-ed">
          <div class="qt-ed-top">
            <div class="qt-ed-brand">
              ${cfg.logo ? `<img src="${esc(cfg.logo)}" class="qt-ed-logo" alt="Logo">` : ''}
              <div>
                <div class="qt-ed-studio">${esc(studio.toUpperCase())}</div>
                ${socials ? `<div class="qt-ed-soc">${esc(socials)}</div>` : ''}
              </div>
            </div>
            <div class="qt-ed-ref">
              <b>${esc(q.quoteNo || 'QT-001')}</b>
              <small>${esc(fmtDate((q.createdAt || '').slice(0, 10) || today()))}</small>
            </div>
          </div>

          <h2 class="qt-ed-title">${q.category === 'commercial' ? 'Commercial Coverage' : 'Event Coverage'}<br>Quotation</h2>
          <div class="qt-ed-sub">${esc(subTitle)}</div>

          <div class="qt-ed-grid">
            <div><small>PREPARED FOR</small><b>${esc(q.clientName || 'Valued Client')}</b>${q.clientPhone ? `<span>${esc(q.clientPhone)}</span>` : ''}</div>
            <div><small>EVENT DURATION</small><b>${d} ${d > 1 ? 'consecutive days' : 'day'}</b><span>${esc(dateTxt)}</span></div>
            <div><small>EVENT VENUE</small><b>${esc(venueTxt)}</b></div>
            <div><small>COVERAGE SCHEDULE</small><b>${esc(hoursTxt)}</b>${q.eventTitle ? `<span>${esc(q.eventTitle)}</span>` : ''}</div>
          </div>

          <div class="qt-ed-sec">SCOPE OF WORK &amp; DELIVERABLES</div>
          <div class="qt-ed-list">
            ${tot.items.map((it, idx) => `<div class="qt-ed-card">
              <div class="qt-ed-num">${String(idx + 1).padStart(2, '0')}</div>
              <div class="qt-ed-body">
                <div class="qt-ed-ctop">
                  <b>${esc(it.title)}</b>
                  ${cfg.showItemPrices ? `<span class="qt-ed-iprice">PKR ${n0(it.clientAmt)}</span>` : ''}
                </div>
                <p>${esc(it.desc)}</p>
                <div class="qt-ed-tag">${esc(it.tag)}</div>
              </div>
            </div>`).join('')}
          </div>

          <div class="qt-ed-sec">PACKAGE SUMMARY</div>
          <div class="qt-ed-sumgrid">
            ${sumItems.map(s => `<div>${esc(s)}</div>`).join('')}
          </div>

          ${tot.discount > 0 ? `<div class="qt-ed-disc"><span>Standard Package Value: PKR ${n0(tot.grossClient)}</span><b>Courtesy Discount: -PKR ${n0(tot.discount)}</b></div>` : ''}
          <div class="qt-ed-total">
            <span>TOTAL PACKAGE QUOTATION</span>
            <b>PKR ${n0(tot.netClient)}</b>
          </div>

          <div class="qt-ed-note">${esc(defaultClientNote(q))}</div>
          ${cfg.tagline ? `<div class="qt-ed-tagline">${esc(cfg.tagline)}</div>` : ''}
          <div class="qt-ed-foot">
            <span>${esc(studio.toUpperCase())} | ${q.category === 'commercial' ? 'COMMERCIAL COVERAGE' : 'EVENT COVERAGE'}</span>
            <span>${esc(cfg.phone || cfg.instagram || 'QUOTATION')}</span>
          </div>
        </div>
      </div>

      <button type="button" class="btn" data-qact="sharepdf" data-id="${esc(q.id)}" style="margin-top:12px">${ic('share', 's')} Share PDF to Client</button>
      <div class="two" style="margin-top:8px">
        <button type="button" class="btn-tonal" style="margin-top:0" data-qact="sharewa" data-id="${esc(q.id)}">WhatsApp Text</button>
        <button type="button" class="btn-tonal" style="margin-top:0" data-qact="edit" data-id="${esc(q.id)}">Edit Quote</button>
      </div>
    </div>`, 'full');
}

/* ================= Editorial & Custom Picture PDF Builder ================= */
const THEMES_PDF = {
  maroon: { primary: [110, 28, 30], accent: [176, 150, 108], soft: [246, 242, 234], softLine: [222, 214, 198] },
  emerald: { primary: [11, 79, 71], accent: [194, 152, 52], soft: [241, 247, 245], softLine: [204, 224, 218] },
  obsidian: { primary: [24, 28, 36], accent: [196, 158, 64], soft: [244, 245, 247], softLine: [214, 218, 224] },
  ivory: { primary: [15, 118, 110], accent: [130, 168, 164], soft: [242, 248, 247], softLine: [205, 224, 222] }
};

export async function buildQuotePdf(q, cfg, me) {
  const tot = calcQuoteTotals(q, cfg);
  const pdf = new Pdf(595, 842);
  const L = 44, R = 551, W = R - L, PH = 842;
  const INK = [28, 30, 34], BODY = [72, 76, 84], MUTE = [116, 120, 128];
  const th = THEMES_PDF[cfg.templateTheme] || THEMES_PDF.maroon;
  const useCustom = cfg.templateMode === 'custom' && !!cfg.templateImg;
  const studio = (cfg.studioName || (me && me.studio) || 'Photography Studio').trim();
  const d = Math.max(1, Number(q.days) || 1);

  const bgPrep = useCustom ? await prepPdfImage(cfg.templateImg, 1240, 1754, '#ffffff', 0.86) : null;
  const logoPrep = cfg.logo ? await prepPdfImage(cfg.logo, 260, 260, '#ffffff', 0.92) : null;

  let y = 0, page = 1;

  const drawPageChrome = isFirst => {
    if (bgPrep) {
      pdf.img(bgPrep, 0, 0, 595, 842);
      const topY = isFirst ? (cfg.customShowHeader ? 24 : Math.max(52, cfg.customTopPad || 125)) : 30;
      pdf.box(L - 12, topY, W + 24, PH - topY - 30, [255, 255, 255], th.softLine, 0.6, 0.93);
      y = topY + 18;
    } else {
      y = isFirst ? 28 : 40;
    }

    if (isFirst) {
      if (!useCustom || cfg.customShowHeader) {
        let tx = L;
        if (logoPrep) {
          const lh = 32, lw = Math.min(62, lh * (logoPrep.w / logoPrep.h));
          pdf.img(logoPrep, L, y - 4, lw, lh);
          tx = L + lw + 10;
        }
        pdf.text(studio.toUpperCase(), tx, y + 7, { size: 9.5, bold: true, color: th.primary });
        const contactParts = [cfg.phone, cfg.email, cfg.address].filter(Boolean).join('  |  ');
        if (contactParts) pdf.text(contactParts, tx, y + 17, { size: 7.0, color: MUTE });
        const socParts = [cfg.facebook && ('FB: ' + cfg.facebook), cfg.instagram && ('IG: ' + cfg.instagram), cfg.tiktok && ('TikTok: ' + cfg.tiktok)].filter(Boolean).join('  |  ');
        if (socParts) pdf.text(socParts, tx, y + 26, { size: 7.0, color: th.primary });

        pdf.text(q.quoteNo || 'QT-001', R, y + 7, { size: 8.5, bold: true, color: MUTE, align: 'r' });
        pdf.text(fmtDate((q.createdAt || '').slice(0, 10) || today()), R, y + 17, { size: 7.2, color: MUTE, align: 'r' });
        y += logoPrep || socParts || contactParts ? 38 : 22;
      } else {
        pdf.text(q.quoteNo || 'QT-001', R, y + 7, { size: 8.5, bold: true, color: MUTE, align: 'r' });
        pdf.text(fmtDate((q.createdAt || '').slice(0, 10) || today()), R, y + 17, { size: 7.2, color: MUTE, align: 'r' });
        y += 22;
      }

      const bigTitle = q.category === 'commercial' ? 'Commercial Coverage' : 'Event Coverage';
      pdf.text(bigTitle, L, y + 12, { size: 23.5, bold: true, serif: true, color: INK });
      pdf.text('Quotation', L, y + 36, { size: 23.5, bold: true, serif: true, color: INK });
      y += 49;
      pdf.text(packageSubtitle(q), L, y, { size: 9.2, color: BODY });
      y += 12;
    } else {
      pdf.text(`${studio.toUpperCase()}  |  ${q.quoteNo || 'QUOTATION'}`, L, y, { size: 8.5, bold: true, color: th.primary });
      pdf.line(L, y + 6, R, y + 6, th.softLine, 0.7);
      y += 20;
    }
  };

  const need = h => {
    if (y + h > PH - 48) {
      page++;
      pdf.add();
      drawPageChrome(false);
    }
  };

  drawPageChrome(true);

  /* 2x2 Warm Editorial Info Grid */
  const rowH = 34, halfW = W / 2;
  const infoAlpha = useCustom ? 0.92 : 1;
  pdf.box(L, y, W, rowH * 2, th.soft, th.softLine, 0.6, infoAlpha);
  pdf.line(L + halfW, y, L + halfW, y + rowH * 2, th.softLine, 0.6);
  pdf.line(L, y + rowH, R, y + rowH, th.softLine, 0.6);

  const cell = (cx, cy, lbl, val, sub = '') => {
    pdf.text(lbl, cx + 10, cy + 12, { size: 7.0, bold: true, color: th.primary });
    const vLines = pdf.wrap(val, halfW - 20, 9.0, false);
    pdf.text(vLines[0] || '', cx + 10, cy + 23, { size: 9.0, color: INK });
    if (sub) pdf.text(sub, cx + 10, cy + 31, { size: 7.0, color: MUTE });
  };
  cell(L, y, 'EVENT VENUE', (q.venue && q.venue.trim()) || 'To be finalized with client');
  cell(L + halfW, y, 'EVENT DURATION', `${d} ${d > 1 ? 'consecutive days' : 'day'}` + (q.eventDate ? `  (${fmtDate(q.eventDate)})` : ''));
  cell(L, y + rowH, 'PREPARED FOR', q.clientName || 'Valued Client', q.clientPhone || '');
  cell(L + halfW, y + rowH, 'COVERAGE SCHEDULE', (q.dailyHours && q.dailyHours.trim()) || q.eventTitle || 'Full Event Coverage');
  y += rowH * 2 + 13;

  /* Scope of Work & Deliverables */
  pdf.text('SCOPE OF WORK & DELIVERABLES', L, y, { size: 8.6, bold: true, color: th.primary });
  y += 8;

  if (!tot.items.length) {
    pdf.text('Custom photography & videography package as discussed.', L, y + 12, { size: 9, color: BODY });
    y += 22;
  } else {
    tot.items.forEach((it, idx) => {
      const textMaxW = cfg.showItemPrices ? W - 128 : W - 62;
      const dLines = pdf.wrap(it.desc || '', textMaxW, 8.0, false);
      const tLines = pdf.wrap(it.tag || '', textMaxW, 6.8, true);
      const cardH = Math.max(40, 15 + dLines.length * 9.5 + tLines.length * 8.2 + 5);
      need(cardH + 5);

      pdf.box(L, y, W, cardH, [255, 255, 255], th.softLine, 0.55, useCustom ? 0.94 : 1);
      pdf.rect(L, y, 40, cardH, th.primary);
      pdf.text(String(idx + 1).padStart(2, '0'), L + 20, y + cardH / 2 + 4, { size: 12, bold: true, color: [255, 255, 255], align: 'c' });

      const tx = L + 50;
      pdf.text(it.title, tx, y + 12.5, { size: 9.5, bold: true, color: INK });
      if (cfg.showItemPrices) {
        pdf.text('PKR ' + n0(it.clientAmt), R - 10, y + 12.5, { size: 9.2, bold: true, color: th.primary, align: 'r' });
      }
      let dy = y + 22.5;
      dLines.forEach(ln => { pdf.text(ln, tx, dy, { size: 8.0, color: BODY }); dy += 9.5; });
      dy += 1.5;
      tLines.forEach(ln => { pdf.text(ln, tx, dy, { size: 6.8, bold: true, color: th.primary }); dy += 8.2; });
      y += cardH + 4;
    });
  }

  /* Package Summary 2-Column Highlight Grid */
  const sumItems = tot.items.map(it => it.sum || it.title);
  if (!sumItems.some(s => /event coverage/i.test(s))) sumItems.push(`${d} ${plur(d, 'Day', 'Days')} Event Coverage`);
  const sumRows = Math.ceil(sumItems.length / 2);
  const sRowH = 19;
  const sumBoxH = sumRows * sRowH;

  need(sumBoxH + 86);
  y += 8;
  pdf.text('PACKAGE SUMMARY', L, y, { size: 8.6, bold: true, color: th.primary });
  y += 7;
  pdf.box(L, y, W, sumBoxH, th.soft, th.softLine, 0.55, infoAlpha);
  pdf.line(L + halfW, y, L + halfW, y + sumBoxH, th.softLine, 0.55);
  for (let r = 1; r < sumRows; r++) {
    pdf.line(L, y + r * sRowH, R, y + r * sRowH, th.softLine, 0.55);
  }
  sumItems.forEach((txt, i) => {
    const colIdx = i % 2;
    const rowIdx = Math.floor(i / 2);
    const sx = L + colIdx * halfW + 10;
    const sy = y + rowIdx * sRowH + 12.5;
    const clipped = pdf.wrap(txt, halfW - 18, 8.1, true)[0] || txt;
    pdf.text(clipped, sx, sy, { size: 8.1, bold: true, color: INK });
  });
  y += sumBoxH + 10;

  /* Single Total Package Quotation Box (No Commission Mentioned) */
  if (tot.discount > 0) {
    pdf.text(`Package Value: PKR ${n0(tot.grossClient)}   |   Courtesy Discount Applied: -PKR ${n0(tot.discount)}`, R, y + 6, { size: 7.8, bold: true, color: th.primary, align: 'r' });
    y += 12;
  }
  pdf.box(L, y, W, 34, th.soft, th.accent, 1.1, infoAlpha);
  pdf.text('TOTAL PACKAGE QUOTATION', L + 14, y + 20.5, { size: 9.0, bold: true, color: BODY });
  pdf.text('PKR ' + n0(tot.netClient), R - 14, y + 21.5, { size: 17, bold: true, color: INK, align: 'r' });
  y += 45;

  /* Note */
  const noteLines = pdf.wrap(defaultClientNote(q), W, 7.6, false);
  need(noteLines.length * 10 + 26);
  noteLines.forEach(ln => { pdf.text(ln, L, y, { size: 7.6, color: MUTE }); y += 10; });

  /* Optional Terms (Compact) */
  const termLines = String(cfg.terms || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (termLines.length) {
    need(termLines.length * 9.5 + 24);
    y += 6;
    pdf.text('TERMS & CONDITIONS', L, y, { size: 7.5, bold: true, color: th.primary });
    y += 10;
    termLines.forEach(ln => {
      const wLines = pdf.wrap('- ' + ln, W - 4, 7.2);
      wLines.forEach(wl => { need(12); pdf.text(wl, L + 2, y, { size: 7.2, color: MUTE }); y += 9.5; });
    });
  }

  /* Centered Italic Studio Tagline */
  if (cfg.tagline && cfg.tagline.trim()) {
    need(26);
    y += 12;
    pdf.text(cfg.tagline.trim(), L + W / 2, y, { size: 10.5, italic: true, serif: true, color: th.primary, align: 'c' });
  }

  /* Clean Bottom Footer on All Pages */
  const totalPages = page;
  pdf.pages.forEach((ops, idx) => {
    pdf.ops = ops;
    pdf.line(L, PH - 38, R, PH - 38, th.accent, 0.7);
    pdf.text(`${studio.toUpperCase()}  |  ${q.category === 'commercial' ? 'COMMERCIAL COVERAGE' : 'EVENT COVERAGE'}`, L, PH - 24, { size: 7.5, color: MUTE });
    const rightTxt = totalPages > 1
      ? `${[cfg.phone, cfg.instagram].filter(Boolean).join(' | ') || 'QUOTATION'}  ·  Page ${idx + 1}/${totalPages}`
      : ([cfg.phone, cfg.instagram || cfg.facebook].filter(Boolean).join('  |  ') || 'QUOTATION');
    pdf.text(rightTxt, R, PH - 24, { size: 7.5, color: MUTE, align: 'r' });
  });

  return pdf;
}

export function buildQuoteWhatsappText(q, cfg, me) {
  const tot = calcQuoteTotals(q, cfg);
  const studio = (cfg.studioName || (me && me.studio) || 'Studio').trim();
  const lines = [
    `*${studio.toUpperCase()}* — ${q.category === 'commercial' ? 'Commercial Coverage' : 'Event Coverage'} Quotation (${q.quoteNo || ''})`,
    `_${packageSubtitle(q)}_`,
    '',
    `*Prepared For:* ${q.clientName || 'Valued Client'}`,
    q.venue ? `*Venue:* ${q.venue}` : '',
    q.eventDate ? `*Date:* ${fmtDate(q.eventDate)} (${q.days || 1} ${(q.days || 1) > 1 ? 'Days' : 'Day'})` : `*Duration:* ${q.days || 1} ${(q.days || 1) > 1 ? 'Days' : 'Day'}`,
    '',
    '*Scope of Work & Deliverables:*',
    ...tot.items.map((it, i) => {
      const pricePart = cfg.showItemPrices ? ` — PKR ${n0(it.clientAmt)}` : '';
      return `${String(i + 1).padStart(2, '0')}. *${it.title}*${pricePart}\n    _${it.sum || it.meta}_`;
    }),
    '',
    tot.discount > 0 ? `Courtesy Discount Applied: -PKR ${n0(tot.discount)}` : '',
    `*TOTAL PACKAGE QUOTATION: PKR ${n0(tot.netClient)}*`,
    '',
    cfg.tagline ? `_${cfg.tagline}_` : '',
    cfg.phone ? `Contact: ${cfg.phone}` : ''
  ].filter(x => x !== null && x !== undefined);
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
