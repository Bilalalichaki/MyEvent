import { $, ask, esc, fmtDate, ic, jget, lsGet, lsSet, num, rs, today, toast } from './utils.js';
import { Pdf, prepPdfImage, textW } from './pdf.js';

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
  '50% advance booking deposit required to lock event dates.',
  'Remaining 50% balance is payable on or before the event day.',
  'Final edited photos, albums, and videos are delivered within 25-35 working days.',
  'Outstation travel, accommodation, and drone permission charges (if applicable) are extra.',
  'Quotation is valid for 15 days from the date of issue.'
].join('\n');

const cfgKey = me => 'me_qcfg_' + ((me && me.email) || 'local');
const quotesKey = me => 'me_quotes_' + ((me && me.email) || 'local');

export function getQuoteCfg(me) {
  const saved = jget(cfgKey(me), {}) || {};
  const fallbackPhone = lsGet('me_phone', '') || '';
  return {
    studioName: (saved.studioName || (me && me.studio) || '').trim(),
    tagline: saved.tagline !== undefined ? saved.tagline : 'Wedding & Commercial Production',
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
    templateTheme: saved.templateTheme || 'emerald',
    customShowHeader: saved.customShowHeader !== false,
    customTopPad: Number(saved.customTopPad) || 125,
    commType: saved.commType === 'rs' ? 'rs' : 'pct',
    commVal: Math.max(0, Number(saved.commVal) || 0),
    prices: { ...DEFAULT_PRICES, ...(saved.prices || {}) }
  };
}

export function saveQuoteCfg(me, cfg) {
  lsSet(cfgKey(me), JSON.stringify(cfg));
}

export function loadQuotes(me) {
  const list = jget(quotesKey(me), []);
  return Array.isArray(list) ? list : [];
}

export function saveQuotes(me, list) {
  lsSet(quotesKey(me), JSON.stringify(list));
}

export function upsertQuote(me, q) {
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
  const n = loadQuotes(me).length + 1;
  const yr = new Date().getFullYear();
  return `QT-${yr}-${String(n).padStart(3, '0')}`;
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

/* ================= Pricing & Hidden Commission Math ================= */
const gearLabel = g => {
  const base = (GEAR_TYPES.find(t => t.key === g.type) || {}).label || g.type || 'Camera';
  const gen = g.gender === 'female' ? 'Female Operator' : g.gender === 'male' ? 'Male Operator' : 'Operator';
  return `${base} (${gen})`;
};

export function rawLineItems(q) {
  const items = [];
  (q.gear || []).forEach(g => {
    const qty = Math.max(1, Number(g.qty) || 1);
    const days = Math.max(1, Number(g.days) || 1);
    const unit = Math.max(0, Number(g.unitPrice) || 0);
    const amt = qty * days * unit;
    items.push({
      title: gearLabel(g),
      meta: `${qty} ${qty > 1 ? 'Units' : 'Unit'} x ${days} ${days > 1 ? 'Days' : 'Day'}`,
      qtyLabel: `${qty} x ${days}d`,
      baseAmt: amt
    });
  });
  if (q.usb && q.usb.on) {
    const qty = Math.max(1, Number(q.usb.qty) || 1);
    const amt = qty * Math.max(0, Number(q.usb.unitPrice) || 0);
    items.push({
      title: q.usb.label || 'Custom USB Flash Drive',
      meta: 'High-Speed USB Storage with Edited Media',
      qtyLabel: `${qty} Pc`,
      baseAmt: amt
    });
  }
  if (q.album && q.album.on) {
    const qty = Math.max(1, Number(q.album.qty) || 1);
    const kind = q.album.type === 'simple' ? 'Simple Photo Album' : 'Fancy Luxury Photo Album';
    const sheets = Number(q.album.sheets) || 0;
    const amt = qty * Math.max(0, Number(q.album.unitPrice) || 0);
    items.push({
      title: kind,
      meta: sheets ? `${sheets} Sheets (${sheets * 2} Pages) · Premium Print & Binding` : 'Premium Print & Binding',
      qtyLabel: `${qty} ${qty > 1 ? 'Albums' : 'Album'}`,
      baseAmt: amt
    });
  }
  (q.addons || []).filter(a => a.on).forEach(a => {
    const qty = Math.max(1, Number(a.qty) || 1);
    const amt = qty * Math.max(0, Number(a.unitPrice) || 0);
    items.push({
      title: a.label,
      meta: 'Deliverable / Production Add-on',
      qtyLabel: `${qty}`,
      baseAmt: amt
    });
  });
  (q.customItems || []).filter(c => c.label && (Number(c.unitPrice) || 0) >= 0).forEach(c => {
    const qty = Math.max(1, Number(c.qty) || 1);
    const amt = qty * Math.max(0, Number(c.unitPrice) || 0);
    items.push({
      title: c.label,
      meta: c.meta || 'Custom Package Item',
      qtyLabel: `${qty}`,
      baseAmt: amt
    });
  });
  return items;
}

export function calcQuoteTotals(q, cfg) {
  const raw = rawLineItems(q);
  const baseTotal = raw.reduce((s, it) => s + it.baseAmt, 0);
  const commVal = Math.max(0, Number(cfg.commVal) || 0);
  const commAmt = cfg.commType === 'rs' ? Math.round(commVal) : Math.round(baseTotal * commVal / 100);
  const grossClient = baseTotal + commAmt;
  const discount = Math.max(0, Number(q.discount) || 0);
  const netClient = Math.max(0, grossClient - discount);

  /* Bake hidden commission proportionally across line items so client PDF math adds up cleanly with zero mention of commission */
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
export function readCompressedImage(file, maxW = 1200, maxH = 1680, asPng = false) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('Could not read image'));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => reject(new Error('Invalid image file'));
      im.onload = () => {
        const sc = Math.min(1, maxW / (im.width || 1), maxH / (im.height || 1));
        const w = Math.max(1, Math.round((im.width || 1) * sc));
        const h = Math.max(1, Math.round((im.height || 1) * sc));
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const cx = cv.getContext('2d');
        cx.drawImage(im, 0, 0, w, h);
        const data = asPng ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.80);
        resolve(data);
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

/* ================= Quotation Builder Draft State ================= */
export let QBUF = null;
export function setQBuf(q) { QBUF = q; }

/* ================= Quotation Tab View ================= */
export function rQuote(ctx) {
  const cfg = getQuoteCfg(ctx.me);
  const all = loadQuotes(ctx.me);
  const f = ctx.qFilter || 'all';
  const q = String(ctx.qs.quote || '').trim().toLowerCase();
  const filtered = all.filter(it => {
    if (f !== 'all' && it.category !== f) return false;
    if (!q) return true;
    return [it.quoteNo, it.clientName, it.clientPhone, it.eventTitle, it.venue].join(' ').toLowerCase().includes(q);
  });

  return `<div class="qt-top">
      <button class="btn qt-new" data-qact="new">${ic('add', 's')}<span>New Quotation</span></button>
      <button class="btn-tonal qt-set" data-qact="settings">${ic('sliders', 's')}<span>Settings</span></button>
    </div>
    <div class="dcard qt-info-strip">
      <div class="qt-brand-mini">
        ${cfg.logo ? `<img class="qt-logo-sm" src="${esc(cfg.logo)}" alt="Logo">` : `<div class="avatar sm">${esc((cfg.studioName || 'S').charAt(0).toUpperCase())}</div>`}
        <div>
          <b>${esc(cfg.studioName || 'Set Studio Branding')}</b>
          <small>${cfg.templateMode === 'custom' && cfg.templateImg ? 'Custom Template Picture Active' : `Template: ${cfg.templateTheme.toUpperCase()}`} · Hidden Comm: ${cfg.commVal ? (cfg.commType === 'pct' ? cfg.commVal + '%' : rs(cfg.commVal)) : 'None'}</small>
        </div>
      </div>
      <button class="btn-s tonal" data-qact="settings">Configure</button>
    </div>
    <div class="seg" style="margin-bottom:10px">
      <button type="button" data-qflt="all" class="${f === 'all' ? 'on' : ''}">All (${all.length})</button>
      <button type="button" data-qflt="wedding" class="${f === 'wedding' ? 'on' : ''}">Wedding</button>
      <button type="button" data-qflt="commercial" class="${f === 'commercial' ? 'on' : ''}">Commercial</button>
    </div>
    <div class="search">${ic('search')}<input id="qQuoteIn" type="search" placeholder="Search client, quote #, venue..." value="${esc(ctx.qs.quote || '')}"></div>
    <div id="quoteList">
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
          <div class="muted" style="font-size:12.5px;margin-top:3px">${esc(it.eventTitle || 'Photography & Video Coverage')} · ${it.days || 1} ${(it.days || 1) > 1 ? 'Days' : 'Day'}${it.eventDate ? ' · ' + esc(it.eventDate) : ''}</div>
          <div class="chips" style="margin-top:7px">
            <span class="chip">${esc(gearTxt)}</span>
            ${extras ? `<span class="chip">${esc(extras)}</span>` : ''}
            ${tot.commAmt > 0 ? `<span class="chip warn">Private Comm: ${rs(tot.commAmt)}</span>` : ''}
          </div>
          <div class="qt-tot-row">
            <span>Client Package Total</span>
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
        <div class="muted" style="margin-bottom:14px">Build professional English wedding &amp; commercial quotations with your studio logo, fixed prices, and hidden commission.</div>
        <button class="btn" style="max-width:240px;margin:0 auto" data-qact="new">+ Create Quotation</button>
      </div>`}
    </div>`;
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
    <input type="text" placeholder="Custom item title" data-qcust="${i}|label" value="${esc(c.label || '')}">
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
      <div class="drow"><span>My Commission (Hidden from PDF)</span><b style="color:var(--warn)">${rs(tot.commAmt)}</b></div>
      ${tot.discount > 0 ? `<div class="drow"><span>Discount</span><b style="color:var(--bad)">-${rs(tot.discount)}</b></div>` : ''}
      <div class="drow" style="border-top:1px solid var(--line);padding-top:8px;margin-top:4px">
        <b>Client Package Total</b>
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
      <label class="f"><span>Client Name</span><input id="qfClient" value="${esc(q.clientName || '')}" placeholder="e.g. Mr. Usman / ABC Brand"></label>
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
      <label class="f"><span>Event / Project Title</span><input id="qfTitle" value="${esc(q.eventTitle || '')}" placeholder="${cat === 'commercial' ? 'e.g. Product Launch Shoot' : 'e.g. Mehndi, Barat & Walima Coverage'}"></label>
      <div class="two">
        <label class="f"><span>Event Date</span><input id="qfDate" type="date" value="${esc(q.eventDate || '')}"></label>
        <label class="f"><span>Venue / City</span><input id="qfVenue" value="${esc(q.venue || '')}" placeholder="Hall, Studio or City"></label>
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

      <div class="sec"><span>Custom Line Items</span><button type="button" class="btn-s tonal" data-qact="addcust">+ Add Custom</button></div>
      <div id="qtCustBox">${customRowsHtml(q)}</div>

      <div class="sec"><span>Discount &amp; Notes</span></div>
      <div class="two">
        <label class="f"><span>Discount (Rs)</span><input id="qfDisc" type="number" min="0" value="${q.discount || 0}"></label>
        <label class="f"><span>Quote Number</span><input id="qfNo" value="${esc(q.quoteNo || '')}"></label>
      </div>
      <label class="f"><span>Additional Package Notes</span><textarea id="qfNotes" rows="2" placeholder="Optional note for client...">${esc(q.notes || '')}</textarea></label>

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
      <div class="seg" style="margin:0">
        <button type="button" class="${state.gender === 'male' ? 'on' : ''}" data-gmgen="male">Male</button>
        <button type="button" class="${state.gender === 'female' ? 'on' : ''}" data-gmgen="female">Female</button>
        <button type="button" class="${state.gender === 'any' ? 'on' : ''}" data-gmgen="any">Any</button>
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
        <span class="muted">Unit: ${rs(unit)}/day</span>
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
      ${fld('qsTag', 'Tagline', cfg.tagline, 'placeholder="e.g. Wedding & Commercial Studio"')}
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
        <button type="button" data-qtplm="builtin" class="${cfg.templateMode !== 'custom' ? 'on' : ''}">Built-in Luxury</button>
        <button type="button" data-qtplm="custom" class="${cfg.templateMode === 'custom' ? 'on' : ''}">Custom Picture</button>
      </div>
      <div id="qsBuiltinBox" class="${cfg.templateMode === 'custom' ? 'hidden' : ''}" style="margin-top:8px">
        <div class="seg" style="margin-top:0">
          <button type="button" data-qtplt="emerald" class="${cfg.templateTheme === 'emerald' ? 'on' : ''}">Emerald Gold</button>
          <button type="button" data-qtplt="obsidian" class="${cfg.templateTheme === 'obsidian' ? 'on' : ''}">Obsidian Gold</button>
          <button type="button" data-qtplt="ivory" class="${cfg.templateTheme === 'ivory' ? 'on' : ''}">Ivory Teal</button>
        </div>
      </div>
      <div id="qsCustomBox" class="${cfg.templateMode === 'custom' ? '' : 'hidden'}" style="margin-top:8px">
        <div class="dcard">
          ${cfg.templateImg ? `<img src="${esc(cfg.templateImg)}" class="qt-tpl-prev" alt="Template Preview">` : '<p class="hint" style="margin:0">Upload your studio letterhead / quotation template picture (A4 portrait works best). All quotation items will be written neatly on top of it.</p>'}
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

      <div class="sec"><span>Hidden Commission (Private)</span></div>
      <div class="dcard">
        <p class="hint" style="margin-top:0">Automatically baked into the client package total. Never shown or mentioned on the PDF.</p>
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

      <div class="sec"><span>Terms &amp; Conditions (Printed on PDF)</span></div>
      <label class="f"><textarea id="qsTerms" rows="4">${esc(cfg.terms)}</textarea></label>

      <button type="button" class="btn" data-qact="saveset" style="margin-top:12px">Save Quotation Settings</button>
    </div>`, 'full');
}

/* ================= Visual Preview Sheet & PDF Export ================= */
export function showQuotePreview(q, ctx, openSheetFn, closeBtnHtml) {
  const cfg = getQuoteCfg(ctx.me);
  const tot = calcQuoteTotals(q, cfg);
  const studio = cfg.studioName || (ctx.me && ctx.me.studio) || 'Studio';
  const socials = [
    cfg.facebook ? `FB: ${cfg.facebook}` : '',
    cfg.instagram ? `IG: ${cfg.instagram}` : '',
    cfg.tiktok ? `TikTok: ${cfg.tiktok}` : ''
  ].filter(Boolean).join(' · ');

  openSheetFn(`<div class="sh-head">${closeBtnHtml}<div class="sh-title">Quotation Preview · ${esc(q.quoteNo)}</div></div>
    <div class="sh-body">
      ${tot.commAmt > 0 ? `<div class="note" style="margin-top:0">Private Check: Base ${rs(tot.baseTotal)} + Hidden Commission ${rs(tot.commAmt)} = Client Total ${rs(tot.netClient)}</div>` : ''}
      <div class="qt-paper ${cfg.templateMode === 'custom' && cfg.templateImg ? 'has-bg' : 'th-' + cfg.templateTheme}" ${cfg.templateMode === 'custom' && cfg.templateImg ? `style="background-image:url('${esc(cfg.templateImg)}')"` : ''}>
        <div class="qt-paper-in">
          <div class="qt-p-head">
            <div class="qt-p-brand">
              ${cfg.logo ? `<img src="${esc(cfg.logo)}" class="qt-p-logo" alt="Logo">` : ''}
              <div>
                <h3>${esc(studio)}</h3>
                ${cfg.tagline ? `<small>${esc(cfg.tagline)}</small>` : ''}
                ${cfg.address ? `<div class="qt-p-meta">${esc(cfg.address)}</div>` : ''}
                ${cfg.phone || cfg.email ? `<div class="qt-p-meta">${[cfg.phone, cfg.email].filter(Boolean).map(esc).join(' · ')}</div>` : ''}
                ${socials ? `<div class="qt-p-meta">${esc(socials)}</div>` : ''}
              </div>
            </div>
            <div class="qt-p-badge">
              <b>QUOTATION</b>
              <span>${esc(q.quoteNo)}</span>
              <small>${esc(fmtDate(today()))}</small>
            </div>
          </div>
          <div class="qt-p-client">
            <div><small>PREPARED FOR</small><b>${esc(q.clientName || 'Valued Client')}</b>${q.clientPhone ? `<span>${esc(q.clientPhone)}</span>` : ''}</div>
            <div><small>${q.category === 'commercial' ? 'COMMERCIAL PROJECT' : 'EVENT COVERAGE'}</small><b>${esc(q.eventTitle || 'Photography & Videography')}</b><span>${q.eventDate ? esc(fmtDate(q.eventDate)) : ''}${q.days ? ` · ${q.days} ${q.days > 1 ? 'Days' : 'Day'}` : ''}${q.venue ? ` · ${esc(q.venue)}` : ''}</span></div>
          </div>
          <div class="qt-p-tbl">
            <div class="qt-p-th"><span>Item &amp; Description</span><span>Qty</span><span>Amount</span></div>
            ${tot.items.map(it => `<div class="qt-p-tr">
              <div><b>${esc(it.title)}</b>${it.meta ? `<small>${esc(it.meta)}</small>` : ''}</div>
              <span>${esc(it.qtyLabel)}</span>
              <b>${rs(it.clientAmt)}</b>
            </div>`).join('')}
          </div>
          <div class="qt-p-sum">
            ${tot.discount > 0 ? `<div><span>Subtotal</span><span>${rs(tot.grossClient)}</span></div><div><span>Special Discount</span><span>-${rs(tot.discount)}</span></div>` : ''}
            <div class="qt-p-grand"><span>TOTAL PACKAGE</span><b>${rs(tot.netClient)}</b></div>
          </div>
          ${q.notes ? `<div class="qt-p-notes"><b>Note:</b> ${esc(q.notes)}</div>` : ''}
        </div>
      </div>

      <button type="button" class="btn" data-qact="sharepdf" data-id="${esc(q.id)}" style="margin-top:12px">${ic('share', 's')} Share PDF to Client</button>
      <div class="two" style="margin-top:8px">
        <button type="button" class="btn-tonal" style="margin-top:0" data-qact="sharewa" data-id="${esc(q.id)}">WhatsApp Text</button>
        <button type="button" class="btn-tonal" style="margin-top:0" data-qact="edit" data-id="${esc(q.id)}">Edit Quote</button>
      </div>
    </div>`, 'full');
}

/* ================= Luxury & Custom Picture PDF Builder ================= */
const THEMES_PDF = {
  emerald: { head: [11, 79, 71], accent: [201, 154, 46], soft: [240, 247, 245], sub: [205, 235, 230] },
  obsidian: { head: [20, 24, 31], accent: [212, 168, 67], soft: [245, 246, 248], sub: [205, 210, 218] },
  ivory: { head: [15, 118, 110], accent: [15, 118, 110], soft: [244, 248, 247], sub: [215, 240, 236] }
};
const n0 = v => Math.round(Number(v) || 0).toLocaleString('en-US');

export async function buildQuotePdf(q, cfg, me) {
  const tot = calcQuoteTotals(q, cfg);
  const pdf = new Pdf(595, 842);
  const L = 36, R = 559, W = R - L, PH = 842;
  const INK = [26, 32, 42], MUTE = [100, 110, 124];
  const th = THEMES_PDF[cfg.templateTheme] || THEMES_PDF.emerald;
  const useCustom = cfg.templateMode === 'custom' && !!cfg.templateImg;
  const studio = cfg.studioName || (me && me.studio) || 'Photography Studio';

  const bgPrep = useCustom ? await prepPdfImage(cfg.templateImg, 1240, 1754, '#ffffff', 0.86) : null;
  const logoBg = useCustom ? '#ffffff' : `rgb(${th.head.join(',')})`;
  const logoPrep = cfg.logo ? await prepPdfImage(cfg.logo, 260, 260, logoBg, 0.92) : null;

  let y = 0, page = 1;

  const drawPageChrome = isFirst => {
    if (bgPrep) {
      pdf.img(bgPrep, 0, 0, 595, 842);
      const topY = isFirst ? (cfg.customShowHeader ? 24 : Math.max(50, cfg.customTopPad || 125)) : 32;
      pdf.box(L - 10, topY, W + 20, PH - topY - 34, [255, 255, 255], [215, 220, 226], 0.6, 0.91);
      y = topY + 18;
      if (isFirst && cfg.customShowHeader) {
        let tx = L + 4;
        if (logoPrep) {
          const lh = 48, lw = Math.min(82, lh * (logoPrep.w / logoPrep.h));
          pdf.img(logoPrep, L + 2, y - 6, lw, lh);
          tx = L + lw + 14;
        }
        pdf.text(studio, tx, y + 10, { size: 17, bold: true, color: th.head });
        if (cfg.tagline) pdf.text(cfg.tagline, tx, y + 23, { size: 8.5, color: MUTE });
        const contact = [cfg.address, cfg.phone, cfg.email].filter(Boolean).join('  |  ');
        if (contact) pdf.text(contact, tx, y + 35, { size: 7.5, color: MUTE });
        const soc = [cfg.facebook && ('FB: ' + cfg.facebook), cfg.instagram && ('IG: ' + cfg.instagram), cfg.tiktok && ('TikTok: ' + cfg.tiktok)].filter(Boolean).join('  |  ');
        if (soc) pdf.text(soc, tx, y + 45, { size: 7.5, color: th.head });
        pdf.text('QUOTATION', R - 4, y + 10, { size: 15, bold: true, color: th.head, align: 'r' });
        pdf.text(q.quoteNo || 'QT-001', R - 4, y + 24, { size: 9, bold: true, color: INK, align: 'r' });
        pdf.text('Date: ' + fmtDate(today()), R - 4, y + 36, { size: 7.5, color: MUTE, align: 'r' });
        y += 58;
        pdf.line(L, y, R, y, th.accent, 1.2);
        y += 14;
      } else if (isFirst) {
        pdf.text('QUOTATION', L + 4, y + 4, { size: 15, bold: true, color: th.head });
        pdf.text(`${q.quoteNo || ''}  |  ${fmtDate(today())}`, R - 4, y + 4, { size: 8.5, bold: true, color: MUTE, align: 'r' });
        y += 16;
        pdf.line(L, y, R, y, th.accent, 1.0);
        y += 14;
      }
      return;
    }

    /* Built-in Luxury Header */
    if (isFirst) {
      pdf.rect(0, 0, 595, 118, th.head);
      pdf.rect(0, 118, 595, 3, th.accent);
      let tx = L;
      if (logoPrep) {
        const lh = 66, lw = Math.min(96, lh * (logoPrep.w / logoPrep.h));
        pdf.img(logoPrep, L, 24, lw, lh);
        tx = L + lw + 16;
      }
      pdf.text(studio, tx, 42, { size: 19, bold: true, color: [255, 255, 255] });
      if (cfg.tagline) pdf.text(cfg.tagline, tx, 57, { size: 9, color: th.sub });
      if (cfg.address) pdf.text(cfg.address, tx, 72, { size: 8, color: th.sub });
      const ce = [cfg.phone, cfg.email].filter(Boolean).join('  |  ');
      if (ce) pdf.text(ce, tx, 85, { size: 8, color: [255, 255, 255] });
      const soc = [cfg.facebook && ('FB: ' + cfg.facebook), cfg.instagram && ('IG: ' + cfg.instagram), cfg.tiktok && ('TikTok: ' + cfg.tiktok)].filter(Boolean).join('  |  ');
      if (soc) pdf.text(soc, tx, 99, { size: 7.5, color: th.sub });

      pdf.text('QUOTATION', R, 42, { size: 16, bold: true, color: th.accent === th.head ? [255, 255, 255] : th.accent, align: 'r' });
      pdf.text(q.quoteNo || 'QT-001', R, 58, { size: 10, bold: true, color: [255, 255, 255], align: 'r' });
      pdf.text(fmtDate(today()), R, 72, { size: 8, color: th.sub, align: 'r' });
      pdf.text(q.category === 'commercial' ? 'COMMERCIAL PRODUCTION' : 'WEDDING & EVENT COVERAGE', R, 99, { size: 7.5, bold: true, color: th.sub, align: 'r' });
      y = 142;
    } else {
      pdf.rect(0, 0, 595, 42, th.head);
      pdf.text(studio + ' - Quotation ' + (q.quoteNo || ''), L, 26, { size: 10, bold: true, color: [255, 255, 255] });
      pdf.text('Page ' + page, R, 26, { size: 9, color: th.sub, align: 'r' });
      y = 64;
    }
  };

  const drawTableHead = () => {
    pdf.rect(L, y, W, 22, th.head);
    pdf.text('ITEM & COVERAGE DETAILS', L + 8, y + 14, { size: 8, bold: true, color: [255, 255, 255] });
    pdf.text('QTY / DURATION', 392, y + 14, { size: 8, bold: true, color: [255, 255, 255], align: 'c' });
    pdf.text('AMOUNT (PKR)', R - 8, y + 14, { size: 8, bold: true, color: [255, 255, 255], align: 'r' });
    y += 26;
  };

  const need = h => {
    if (y + h > PH - 68) {
      page++;
      pdf.add();
      drawPageChrome(false);
      drawTableHead();
    }
  };

  drawPageChrome(true);

  /* Client & Event Info Box */
  const cBoxH = 66;
  pdf.box(L, y, W, cBoxH, th.soft, [218, 225, 232], 0.6, useCustom ? 0.94 : 1);
  pdf.text('PREPARED FOR', L + 10, y + 15, { size: 7.5, bold: true, color: MUTE });
  pdf.text(q.clientName || 'Valued Client', L + 10, y + 31, { size: 12.5, bold: true, color: INK });
  if (q.clientPhone) pdf.text('Phone: ' + q.clientPhone, L + 10, y + 46, { size: 8.5, color: MUTE });

  const mx = 285;
  pdf.text(q.category === 'commercial' ? 'PROJECT / SHOOT' : 'EVENT DETAILS', mx, y + 15, { size: 7.5, bold: true, color: MUTE });
  pdf.text(q.eventTitle || 'Photography & Videography Coverage', mx, y + 31, { size: 10.5, bold: true, color: INK });
  const evMeta = [
    q.eventDate ? fmtDate(q.eventDate) : '',
    `${q.days || 1} ${(q.days || 1) > 1 ? 'Days' : 'Day'}`
  ].filter(Boolean).join('  |  ');
  pdf.text(evMeta, mx, y + 45, { size: 8.5, color: INK });
  if (q.venue) pdf.text('Venue: ' + q.venue, mx, y + 57, { size: 8, color: MUTE });
  y += cBoxH + 16;

  /* Equipment & Deliverables Table */
  drawTableHead();
  if (!tot.items.length) {
    pdf.text('Custom Package', L + 8, y + 14, { size: 9.5, color: MUTE });
    y += 24;
  } else {
    tot.items.forEach((it, idx) => {
      const tLines = pdf.wrap(it.title, 285, 9.5, true);
      const mLines = it.meta ? pdf.wrap(it.meta, 285, 7.5) : [];
      const rowH = 10 + tLines.length * 11.5 + mLines.length * 9.5 + 6;
      need(rowH);
      if (idx % 2 === 1) pdf.rect(L, y, W, rowH, th.soft, useCustom ? 0.78 : 1);
      let yy = y + 13;
      tLines.forEach(ln => { pdf.text(ln, L + 8, yy, { size: 9.5, bold: true, color: INK }); yy += 11.5; });
      mLines.forEach(ln => { pdf.text(ln, L + 8, yy - 1, { size: 7.5, color: MUTE }); yy += 9.5; });
      pdf.text(it.qtyLabel || '-', 392, y + 14, { size: 9, color: INK, align: 'c' });
      pdf.text('Rs ' + n0(it.clientAmt), R - 8, y + 14, { size: 9.5, bold: true, color: INK, align: 'r' });
      pdf.line(L, y + rowH, R, y + rowH, [225, 230, 236], 0.5);
      y += rowH;
    });
  }

  /* Summary & Grand Total (NO commission displayed) */
  y += 12;
  const sumH = tot.discount > 0 ? 68 : 34;
  need(sumH + 90);
  const bx = 310, bw = R - bx;
  if (tot.discount > 0) {
    pdf.box(bx, y, bw, 36, th.soft, [220, 226, 232], 0.6, useCustom ? 0.94 : 1);
    pdf.text('Package Subtotal', bx + 10, y + 14, { size: 8.5, color: MUTE });
    pdf.text('Rs ' + n0(tot.grossClient), R - 10, y + 14, { size: 9, bold: true, color: INK, align: 'r' });
    pdf.text('Special Discount', bx + 10, y + 28, { size: 8.5, color: [190, 24, 54] });
    pdf.text('-Rs ' + n0(tot.discount), R - 10, y + 28, { size: 9, bold: true, color: [190, 24, 54], align: 'r' });
    y += 40;
  }
  pdf.rect(bx, y, bw, 32, th.head);
  pdf.text('TOTAL PACKAGE', bx + 10, y + 20, { size: 9.5, bold: true, color: [255, 255, 255] });
  pdf.text('Rs ' + n0(tot.netClient), R - 10, y + 20, { size: 13, bold: true, color: [255, 255, 255], align: 'r' });
  y += 46;

  /* Notes & Terms */
  if (q.notes) {
    const nLines = pdf.wrap('Note: ' + q.notes, W - 16, 8.5);
    need(nLines.length * 11 + 16);
    pdf.box(L, y, W, nLines.length * 11 + 12, th.soft, [220, 226, 232], 0.5, useCustom ? 0.94 : 1);
    let ny = y + 14;
    nLines.forEach(ln => { pdf.text(ln, L + 8, ny, { size: 8.5, color: INK }); ny += 11; });
    y += nLines.length * 11 + 22;
  }

  const termLines = String(cfg.terms || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (termLines.length) {
    need(termLines.length * 11 + 28);
    pdf.text('TERMS & CONDITIONS', L, y, { size: 8.5, bold: true, color: th.head });
    y += 5;
    pdf.line(L, y, R, y, th.accent, 0.7);
    y += 12;
    termLines.forEach(ln => {
      const wLines = pdf.wrap('- ' + ln, W - 8, 7.8);
      wLines.forEach(wl => { pdf.text(wl, L + 4, y, { size: 7.8, color: MUTE }); y += 10.5; });
    });
  }

  /* Footer on all pages */
  const totalPages = page;
  pdf.pages.forEach((ops, idx) => {
    pdf.ops = ops;
    pdf.line(L, PH - 42, R, PH - 42, [215, 220, 226], 0.6);
    pdf.text(`Thank you for considering ${studio}`, L, PH - 28, { size: 8, bold: true, color: th.head });
    const fRight = [cfg.phone, cfg.instagram || cfg.facebook].filter(Boolean).join('  |  ');
    if (fRight) pdf.text(fRight, R, PH - 28, { size: 7.5, color: MUTE, align: 'r' });
    if (totalPages > 1) pdf.text(`Page ${idx + 1} of ${totalPages}`, R / 2 + L / 2, PH - 28, { size: 7.5, color: MUTE, align: 'c' });
  });

  return pdf;
}

export function buildQuoteWhatsappText(q, cfg, me) {
  const tot = calcQuoteTotals(q, cfg);
  const studio = cfg.studioName || (me && me.studio) || 'Studio';
  const lines = [
    `*${studio}* — Quotation (${q.quoteNo || ''})`,
    `Client: ${q.clientName || 'Valued Client'}`,
    `Event: ${q.eventTitle || 'Coverage'} (${q.days || 1} ${(q.days || 1) > 1 ? 'Days' : 'Day'})`,
    q.eventDate ? `Date: ${fmtDate(q.eventDate)}` : '',
    q.venue ? `Venue: ${q.venue}` : '',
    '',
    '*Package Includes:*',
    ...tot.items.map(it => `- ${it.title} (${it.qtyLabel}): ${rs(it.clientAmt)}`),
    '',
    tot.discount > 0 ? `Subtotal: ${rs(tot.grossClient)}\nDiscount: -${rs(tot.discount)}` : '',
    `*Total Package: ${rs(tot.netClient)}*`,
    cfg.phone ? `\nContact: ${cfg.phone}` : ''
  ].filter(x => x !== '');
  return lines.join('\n');
}
