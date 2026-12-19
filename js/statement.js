import { Pdf, textW } from './pdf.js';
import { fmtDate, today } from './utils.js';
import {
  crossOutPaid, crossOutTotal, hirePaid, hiresOf, incomeGot, incomeTotal, live, payOK, payTx, phaseOf, titleOf
} from './model.js';

const TEAL = [14, 124, 112], INK = [28, 34, 44], MUTE = [105, 114, 128], RED = [190, 24, 54], GREEN = [21, 128, 61], BAND = [243, 247, 247];
const n0 = v => Math.round(Number(v) || 0).toLocaleString('en-US');
export const dShort = d => { if (!d) return ''; const x = new Date(d + 'T00:00'); if (isNaN(x)) return d; return `${String(x.getDate()).padStart(2, '0')} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][x.getMonth()]} ${x.getFullYear()}`; };
const ymdOf = iso => { const x = new Date(iso); if (isNaN(x)) return ''; return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
/* Entry date = jis din date book / hold hui thi (edit karne se nahi badalti) */
export const bookedOf = e => ymdOf(e.createdAt) || e.date || '';

/* Khate ki entries: bank statement ki tarah (tareekh, tafseel, bill, ada, balance) */
export function statementRows(o, me, team) {
  const rows = [], upcoming = [], holds = [];
  o.items.forEach(({ e, role, idx }) => {
    if (!live(e) || phaseOf(e) === 'cancelled') return;
    const recv = role === 'from' || role === 'client';
    let tot = 0, paid = 0, target = 'client', tix = null;
    if (role === 'hired') { const h = hiresOf(e)[idx] || {}; tot = Number(h.fee) || 0; paid = hirePaid(e, idx, h); target = 'hire'; tix = idx; }
    else if (role === 'to') { tot = crossOutTotal(e); paid = crossOutPaid(e); target = 'studio_out'; }
    else { tot = incomeTotal(e); paid = incomeGot(e, me, team); target = role === 'from' ? 'studio_in' : 'client'; }
    const tag = { from: 'Crossing Mili', to: 'Crossing Di', hired: 'Hire', client: 'Client' }[role];
    const info = [e.date ? 'Event: ' + dShort(e.date) : '', e.start ? '' : '', e.venue || ''].filter(Boolean).join(' | ');
    if (phaseOf(e) === 'hold') { holds.push({ date: bookedOf(e), title: titleOf(e), tag, info, until: e.holdUntil, tot }); return; }
    if (!payOK(e)) { upcoming.push({ date: e.date, title: titleOf(e), tag, info, tot, recv }); return; }
    const bd = bookedOf(e);
    rows.push({ date: bd, ord: 0, title: titleOf(e), tag, info, bill: recv ? tot : -tot, pay: 0 });
    const tx = payTx(e, target, tix).slice().sort((a, b) => (a.date || '') < (b.date || '') ? -1 : 1);
    let sum = 0;
    tx.forEach(p => { const a = Number(p.amount) || 0; sum += a; rows.push({ date: p.date || bd, ord: 1, title: (recv ? 'Payment mili' : 'Payment di') + (p.method ? ' (' + p.method + ')' : ''), tag: '', info: titleOf(e) + (p.note ? ' | ' + p.note : ''), bill: 0, pay: recv ? -a : a }); });
    const left = paid - sum;
    if (left > 0.5) rows.push({ date: bd, ord: 1, title: recv ? 'Advance mila' : 'Advance diya', tag: '', info: titleOf(e), bill: 0, pay: recv ? -left : left });
  });
  rows.sort((a, b) => (a.date || '') < (b.date || '') ? -1 : (a.date || '') > (b.date || '') ? 1 : a.ord - b.ord);
  let bal = 0;
  rows.forEach(r => { bal += r.bill + r.pay; r.bal = bal; });
  return { rows, upcoming, holds, closing: bal };
}

export function buildStatementPdf(o, me, team = []) {
  const { rows, upcoming, holds, closing } = statementRows(o, me, team);
  const pdf = new Pdf(), L = 36, R = 559, PH = 842;
  const cDate = L, cDesc = 104, cBill = 400, cPay = 472, cBal = R;
  const studio = (me && me.studio) || 'MyEvent Studio';
  let page = 1, y = 0;

  const head = () => {
    pdf.rect(0, 0, 595, 74, TEAL);
    pdf.text(studio, L, 34, { size: 17, bold: true, color: [255, 255, 255] });
    pdf.text('ACCOUNT STATEMENT / KHATA', L, 54, { size: 9, color: [210, 240, 236] });
    pdf.text('Statement date: ' + dShort(today()), R, 34, { size: 9, color: [255, 255, 255], align: 'r' });
    if (rows.length) pdf.text('Period: ' + dShort(rows[0].date) + ' - ' + dShort(rows[rows.length - 1].date), R, 54, { size: 9, color: [210, 240, 236], align: 'r' });
    y = 98;
  };
  const tableHead = () => {
    pdf.rect(L, y - 11, R - L, 20, BAND);
    pdf.line(L, y + 9, R, y + 9, TEAL, 1);
    pdf.text('DATE', cDate + 4, y + 3, { size: 7.5, bold: true, color: MUTE });
    pdf.text('PARTICULARS / LOCATION', cDesc, y + 3, { size: 7.5, bold: true, color: MUTE });
    pdf.text('BILL (Rs)', cBill, y + 3, { size: 7.5, bold: true, color: MUTE, align: 'r' });
    pdf.text('PAID (Rs)', cPay, y + 3, { size: 7.5, bold: true, color: MUTE, align: 'r' });
    pdf.text('BALANCE (Rs)', cBal - 4, y + 3, { size: 7.5, bold: true, color: MUTE, align: 'r' });
    y += 22;
  };
  const newPage = () => { page++; pdf.add(); y = 40; tableHead(); };
  const need = h => { if (y + h > PH - 56) newPage(); };

  head();
  /* Party + khulasa */
  pdf.text('PARTY', L, y, { size: 7.5, bold: true, color: MUTE });
  pdf.text(o.name, L, y + 16, { size: 14, bold: true, color: INK });
  if (o.phone) pdf.text(o.phone, L, y + 30, { size: 9, color: MUTE });
  const bx = 330, bw = R - bx;
  pdf.rect(bx, y - 10, bw, 66, BAND);
  const recvBill = rows.reduce((s, r) => s + (r.bill > 0 ? r.bill : 0), 0), payBill = rows.reduce((s, r) => s + (r.bill < 0 ? -r.bill : 0), 0);
  const gotSum = rows.reduce((s, r) => s + (r.pay < 0 ? -r.pay : 0), 0), gaveSum = rows.reduce((s, r) => s + (r.pay > 0 ? r.pay : 0), 0);
  const kv = (k, v, yy, c = INK, b = false) => { pdf.text(k, bx + 10, yy, { size: 8.5, color: MUTE }); pdf.text(v, R - 10, yy, { size: 9, bold: b, color: c, align: 'r' }); };
  kv('Total milna (bill)', 'Rs ' + n0(recvBill), y + 4); kv('Mila (received)', 'Rs ' + n0(gotSum), y + 17, GREEN);
  kv('Total dena (bill)', 'Rs ' + n0(payBill), y + 30); kv('Diya (paid)', 'Rs ' + n0(gaveSum), y + 43, GREEN);
  y += 74;
  const cl = closing === 0 ? 'Hisab barabar (Rs 0)' : closing > 0 ? 'Aap ko milna: Rs ' + n0(closing) : 'Aap ko dena: Rs ' + n0(-closing);
  pdf.rect(L, y - 6, R - L, 26, closing > 0 ? [254, 243, 224] : closing < 0 ? [253, 232, 236] : [226, 244, 232]);
  pdf.text('CLOSING BALANCE', L + 10, y + 11, { size: 8, bold: true, color: MUTE });
  pdf.text(cl, R - 10, y + 12, { size: 12, bold: true, color: closing < 0 ? RED : closing > 0 ? [180, 83, 9] : GREEN, align: 'r' });
  y += 44;

  tableHead();
  if (!rows.length) { pdf.text('Abhi koi debit hui entry nahi.', L + 4, y + 4, { size: 9, color: MUTE }); y += 24; }
  rows.forEach((r, i) => {
    const lines = pdf.wrap(r.info, cBill - cDesc - 44, 7.5);
    const titleLines = pdf.wrap(r.title + (r.tag ? '  [' + r.tag + ']' : ''), cBill - cDesc - 44, 9, true);
    const h = 8 + titleLines.length * 11 + (r.info ? lines.length * 9.5 : 0) + 6;
    need(h);
    if (i % 2) pdf.rect(L, y - 9, R - L, h, [250, 251, 251]);
    pdf.text(dShort(r.date), cDate + 4, y + 2, { size: 8.5, color: INK });
    let yy = y + 2;
    titleLines.forEach(t => { pdf.text(t, cDesc, yy, { size: 9, bold: true, color: INK }); yy += 11; });
    if (r.info) lines.forEach(t => { pdf.text(t, cDesc, yy - 1, { size: 7.5, color: MUTE }); yy += 9.5; });
    if (r.bill) pdf.text((r.bill < 0 ? '-' : '') + n0(Math.abs(r.bill)), cBill, y + 2, { size: 9, color: r.bill < 0 ? RED : INK, align: 'r' });
    if (r.pay) pdf.text(n0(Math.abs(r.pay)), cPay, y + 2, { size: 9, color: GREEN, align: 'r' });
    pdf.text((r.bal < 0 ? '-' : '') + n0(Math.abs(r.bal)), cBal - 4, y + 2, { size: 9, bold: true, color: r.bal < 0 ? RED : INK, align: 'r' });
    pdf.line(L, y - 9 + h, R, y - 9 + h, [230, 233, 237], 0.5);
    y += h;
  });

  const section = (title, list, f) => {
    if (!list.length) return;
    need(48); y += 14;
    pdf.text(title, L, y, { size: 9, bold: true, color: TEAL }); y += 6;
    pdf.line(L, y, R, y, TEAL, 0.8); y += 14;
    list.forEach(it => {
      const lines = pdf.wrap(it.title + ' [' + it.tag + ']', 270, 9, true);
      need(lines.length * 11 + 20);
      pdf.text(dShort(it.date), L + 4, y, { size: 8.5 });
      let yy = y; lines.forEach(t => { pdf.text(t, cDesc, yy, { size: 9, bold: true }); yy += 11; });
      if (it.info) { pdf.text(it.info, cDesc, yy - 1, { size: 7.5, color: MUTE }); yy += 9.5; }
      f(it, y);
      y = yy + 6;
    });
  };
  section('HOLD PAR (balance mein shamil nahi)', holds, (it, yy) => pdf.text(it.until ? 'Hold: ' + dShort(it.until) + ' tak' : 'Hold', R - 4, yy, { size: 8.5, color: [180, 83, 9], align: 'r' }));
  section('AANE WALE EVENTS (event ke baad debit honge)', upcoming, (it, yy) => pdf.text('Rs ' + n0(it.tot) + (it.recv ? ' milna' : ' dena'), R - 4, yy, { size: 8.5, color: MUTE, align: 'r' }));

  /* Footer har page par */
  const total = page;
  pdf.pages.forEach((ops, i) => {
    pdf.ops = ops;
    pdf.line(L, PH - 40, R, PH - 40, [220, 224, 228], 0.6);
    pdf.text(studio + ' | MyEvent', L, PH - 26, { size: 7.5, color: MUTE });
    pdf.text('Page ' + (i + 1) + ' of ' + total, R, PH - 26, { size: 7.5, color: MUTE, align: 'r' });
  });
  return pdf;
}
