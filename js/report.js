/* Poori studio ka report PDF: account, events, crossing, hire aur khata balance */
import { Pdf } from './pdf.js';
import { dShort } from './statement.js';
import { statementRows } from './statement.js';
import { khataData } from './ledger.js';
import { crossOutPaid, crossOutTotal, hiresOf, incomeGot, incomeTotal, live, phaseOf, titleOf } from './model.js';
import { today } from './utils.js';

const TEAL = [14, 124, 112], INK = [28, 34, 44], MUTE = [105, 114, 128], RED = [190, 24, 54], GREEN = [21, 128, 61], BAND = [243, 247, 247];
const n0 = v => Math.round(Number(v) || 0).toLocaleString('en-US');

export function buildReportPdf(ctx, plan) {
  const me = ctx.me, team = ctx.team || [], evs = (ctx.allEv || ctx.events || []).filter(e => !e.deletedAt);
  const pdf = new Pdf(), L = 36, R = 559, PH = 842;
  const studio = me.studio || 'MyEvent Studio';
  let y = 0, page = 1;
  const head = () => {
    pdf.rect(0, 0, 595, 74, TEAL);
    pdf.text(studio, L, 34, { size: 17, bold: true, color: [255, 255, 255] });
    pdf.text('STUDIO REPORT', L, 54, { size: 9, color: [210, 240, 236] });
    pdf.text('Report date: ' + dShort(today()), R, 34, { size: 9, color: [255, 255, 255], align: 'r' });
    y = 100;
  };
  const need = h => { if (y + h > PH - 56) { page++; pdf.add(); y = 44; } };
  const sec = t => { need(40); y += 12; pdf.text(t, L, y, { size: 9.5, bold: true, color: TEAL }); y += 6; pdf.line(L, y, R, y, TEAL, 0.9); y += 16; };
  const kv = (k, v) => { need(16); pdf.text(k, L + 4, y, { size: 9, color: MUTE }); pdf.text(v || '-', L + 130, y, { size: 9.5, bold: true, color: INK }); y += 15; };

  head();
  sec('ACCOUNT');
  kv('Name', me.name); kv('Studio', me.studio); kv('Email', me.email);
  try { kv('Username', localStorage.getItem('me_username') || ''); kv('Phone', localStorage.getItem('me_phone') || ''); } catch { /* ignore */ }
  if (plan && plan.state && plan.state !== 'legacy' && plan.state !== 'none') {
    kv('Plan', plan.state === 'trial' ? 'Free Trial' : plan.state === 'paid' ? 'Package' : 'Expired');
    if (plan.until) kv('Valid till', dShort(new Date(plan.until).toISOString().slice(0, 10)));
  }
  if (team.length) kv('Team', team.map(t => t.name || t.email).join(', '));

  /* Khulasa */
  const mine = evs.filter(e => live(e));
  const cnt = k => mine.filter(e => e.kind === k).length;
  let inc = 0, got = 0, outT = 0, outP = 0;
  mine.forEach(e => {
    if (e.kind === 'personal' || e.kind === 'received') { inc += incomeTotal(e); got += incomeGot(e, me, team); }
    if (e.kind === 'given') { outT += crossOutTotal(e); outP += crossOutPaid(e); }
  });
  sec('SUMMARY');
  kv('Total events', String(mine.length));
  kv('Apne events', String(cnt('personal'))); kv('Crossing mili', String(cnt('received'))); kv('Crossing di', String(cnt('given')));
  kv('Total bill (milna)', 'Rs ' + n0(inc)); kv('Mila', 'Rs ' + n0(got)); kv('Baqi milna', 'Rs ' + n0(Math.max(0, inc - got)));
  kv('Crossing ka dena', 'Rs ' + n0(outT)); kv('Ada kiya', 'Rs ' + n0(outP));

  /* Events table */
  sec('EVENTS (' + mine.length + ')');
  const cD = L + 4, cT = L + 70, cB = 400, cP = 472, cR = R - 4;
  const th = () => {
    pdf.rect(L, y - 11, R - L, 18, BAND);
    ['DATE', 'EVENT / VENUE'].forEach((t, i) => pdf.text(t, i ? cT : cD, y + 1, { size: 7.5, bold: true, color: MUTE }));
    pdf.text('TOTAL', cB, y + 1, { size: 7.5, bold: true, color: MUTE, align: 'r' });
    pdf.text('PAID', cP, y + 1, { size: 7.5, bold: true, color: MUTE, align: 'r' });
    pdf.text('BAQI', cR, y + 1, { size: 7.5, bold: true, color: MUTE, align: 'r' });
    y += 20;
  };
  th();
  const list = [...mine].sort((a, b) => (a.date || '') < (b.date || '') ? -1 : 1);
  if (!list.length) { pdf.text('Koi event nahi.', cD, y, { size: 9, color: MUTE }); y += 18; }
  list.forEach(e => {
    const given = e.kind === 'given';
    const tot = given ? crossOutTotal(e) : incomeTotal(e), pd = given ? crossOutPaid(e) : incomeGot(e, me, team);
    const tag = e.kind === 'received' ? 'Crossing mili' : given ? 'Crossing di' : 'Apna event';
    const sub = [tag, e.groom && e.bride ? e.groom + ' & ' + e.bride : '', e.venue, phaseOf(e) === 'hold' ? 'HOLD' : ''].filter(Boolean).join(' | ');
    const l1 = pdf.wrap(titleOf(e), 245, 9, true), l2 = pdf.wrap(sub, 245, 7.5);
    const h = l1.length * 11 + l2.length * 9.5 + 8;
    need(h + 4); if (y < 50) th();
    pdf.text(dShort(e.date), cD, y, { size: 8.5, color: INK });
    let yy = y; l1.forEach(t => { pdf.text(t, cT, yy, { size: 9, bold: true, color: INK }); yy += 11; });
    l2.forEach(t => { pdf.text(t, cT, yy - 1, { size: 7.5, color: MUTE }); yy += 9.5; });
    pdf.text(n0(tot), cB, y, { size: 9, align: 'r' });
    pdf.text(n0(pd), cP, y, { size: 9, color: GREEN, align: 'r' });
    const left = Math.max(0, tot - pd);
    pdf.text(n0(left), cR, y, { size: 9, bold: true, color: left ? (given ? RED : INK) : MUTE, align: 'r' });
    y += h; pdf.line(L, y - 10, R, y - 10, [230, 233, 237], 0.5);
  });

  /* Hire */
  const hl = [];
  mine.forEach(e => hiresOf(e).forEach(h => { if (h && h.name) hl.push({ date: e.date, ev: titleOf(e), name: h.name, type: h.type || '', fee: Number(h.fee) || 0 }); }));
  if (hl.length) {
    sec('CREW HIRE (' + hl.length + ')');
    hl.forEach(h => {
      const hLines = pdf.wrap(h.name + (h.type ? ' (' + h.type + ')' : '') + ' - ' + h.ev, 340, 9);
      need(hLines.length * 12 + 6);
      pdf.text(dShort(h.date), cD, y, { size: 8.5 });
      pdf.text(n0(h.fee), cR, y, { size: 9, align: 'r' });
      hLines.forEach(ln => { pdf.text(ln, cT, y, { size: 9 }); y += 12; });
      y += 4;
    });
  }

  /* Khata balances */
  let parties = [];
  try { parties = khataData(mine, ctx.studios || [], me, team); } catch { /* ignore */ }
  const bal = parties.map(o => ({ name: o.name, c: statementRows(o, me, team).closing })).filter(x => Math.abs(x.c) > 0.5);
  if (bal.length) {
    sec('KHATA BALANCES (' + bal.length + ')');
    bal.forEach(b => {
      need(16); pdf.text(b.name, cD, y, { size: 9.5, bold: true });
      pdf.text(b.c > 0 ? 'Milna: Rs ' + n0(b.c) : 'Dena: Rs ' + n0(-b.c), cR, y, { size: 9.5, bold: true, color: b.c > 0 ? GREEN : RED, align: 'r' }); y += 15;
    });
  }

  const total = page;
  pdf.pages.forEach((ops, i) => {
    pdf.ops = ops;
    pdf.line(L, PH - 40, R, PH - 40, [220, 224, 228], 0.6);
    pdf.text(studio + ' | MyEvent', L, PH - 26, { size: 7.5, color: MUTE });
    pdf.text('Page ' + (i + 1) + ' of ' + total, R, PH - 26, { size: 7.5, color: MUTE, align: 'r' });
  });
  return pdf;
}
