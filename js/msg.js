import { $, Plug, dayDiff, esc, findNum, fmtDate, mapUrl, t12, telNum, toast } from './utils.js';
import { clientPhoneOf, sideLabel, svcOf } from './model.js';

/* Kis ko message/call jana hai: personal -> client, mili crossing -> bhejne wala studio, di crossing -> jis ko di */
export function contactFor(e) {
  if (!e) return { num: '', name: '' };
  if (e.kind === 'received') return { num: telNum(findNum(e.fromContact || '') || e.fromContact || ''), name: e.fromName || '' };
  if (e.kind === 'given') return { num: telNum(e.assignedPhone || findNum(e.assigned || '')), name: e.assigned || '' };
  return { num: telNum(clientPhoneOf(e)), name: (e.client || '').replace(findNum(e.client || ''), '').trim() };
}

/* Crossing mili hai aur jagah ya waqt maloom nahi: pehle wo poochna hai */
export const needsInfo = e => e.kind === 'received' && (!e.venue || !e.start);

function whenPhrase(e, L) {
  const n = dayDiff(e), ds = fmtDate(e.date);
  if (L === 'en') return n === 0 ? `The event is today (${ds}).` : n === 1 ? `The event is tomorrow (${ds}).` : n > 1 ? `${n} days left for the event (${ds}).` : `Event date: ${ds}.`;
  return n === 0 ? `Aaj event hai (${ds}).` : n === 1 ? `Kal event hai (${ds}).` : n > 1 ? `Event mein ${n} din baqi hain (${ds}).` : `Event ki tareekh: ${ds}.`;
}

export function buildMsg(e, L) {
  const en = L === 'en';
  const out = [en ? 'Assalam Alaikum.' : 'Assalam o Alaikum.', en ? 'Reminder:' : 'Yad-dihani:'];
  out.push(whenPhrase(e, L));
  const sv = svcOf(e).filter(s => s === 'Photo' || s === 'Video' || s === 'Drone');
  if (sv.length) out.push((en ? 'Coverage: ' : 'Coverage: ') + sv.join(', '));
  const side = sideLabel(e);
  if (side) out.push((en ? 'Side: ' : 'Side: ') + side);
  if (e.start) out.push((en ? 'Time: ' : 'Waqt: ') + t12(e.start) + (e.end ? ' - ' + t12(e.end) : ''));
  if (e.venue) out.push((en ? 'Location: ' : 'Jagah: ') + e.venue, mapUrl(e.venue, e.venueMap));
  if (needsInfo(e)) {
    const miss = [];
    if (!e.venue) miss.push(en ? 'the location' : 'jagah (location)');
    if (!e.start) miss.push(en ? 'the time we should arrive' : 'kitne bje pohanchna hai');
    out.push(en
      ? `Please tell us ${miss.join(' and ')}, and which side we are covering (groom or bride).`
      : `Meherbani karke ${miss.join(' aur ')} bata dein, aur hum ne kis taraf (dulha ya dulhan) jana hai ye bhi bata dein.`);
  }
  return out.join('\n');
}

async function hasWA() {
  const A = Plug('App');
  if (!A || !A.canOpenUrl) return true;
  for (const p of ['com.whatsapp', 'com.whatsapp.w4b']) {
    try { const r = await A.canOpenUrl({ url: p }); if (r && r.value) return true; } catch { /* next */ }
  }
  return false;
}

const intl = n => { n = telNum(n); return n.startsWith('+') ? n.slice(1) : n.startsWith('00') ? n.slice(2) : n.startsWith('0') ? '92' + n.slice(1) : n; };

async function deliver(num, text, sms) {
  if (!sms && await hasWA()) {
    const q = encodeURIComponent(text);
    window.location.href = 'whatsapp://send?phone=' + intl(num) + '&text=' + q;
  } else {
    window.location.href = 'sms:' + telNum(num) + '?body=' + encodeURIComponent(text);
  }
}

/* Zubaan chuno (English / Roman Urdu), phir WhatsApp (na ho to SMS) */
export function sendMsgFlow(e, num) {
  const c = contactFor(e);
  if (num) c.num = telNum(num);
  if (!c.num) { toast('Is event mein is ka number nahi hai'); return; }
  const d = $('#dlg');
  d.innerHTML = `<div class="dlg pop wamenu"><p><b>${esc(c.name || 'Message')}</b></p>
    <p style="opacity:.7;font-size:13px">Message kis zubaan mein bhejna hai?</p>
    <button class="btn-tonal" data-l="en">English</button>
    <button class="btn-tonal" data-l="ur">Roman Urdu</button>
    <button class="btn-text" data-d="0">Band karo</button></div>`;
  d.classList.remove('hidden');
  d.onclick = async ev => {
    const b = ev.target.closest('[data-l]');
    if (!b && !ev.target.closest('[data-d]') && ev.target !== d) return;
    d.classList.add('hidden'); d.onclick = null;
    if (b) await deliver(c.num, buildMsg(e, b.dataset.l), false);
  };
}

export function callEvent(e) {
  const c = contactFor(e);
  if (!c.num) { toast('Is event mein is ka number nahi hai'); return; }
  window.location.href = 'tel:' + c.num;
}
