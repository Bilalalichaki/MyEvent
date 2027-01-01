/* Signup ke baad step-by-step setup wizard.
   Sirf naye signup par chalta hai (markNew). Purane users ko kabhi zabardasti nahi dikhaya jata.
   Progress har step par localStorage mein save hota hai, isliye app band/khol kar wahin se resume hota hai. */
import { NATIVE, ic, jget, lsGet, lsSet } from './utils.js';

const STEPS = ['studio', 'cal', 'plan', 'drive', 'pin', 'done'];
const key = em => 'me_onb_' + em;

const st = em => jget(key(em), null);
const put = (em, o) => lsSet(key(em), JSON.stringify(o));

export const onbDone = em => !!(em && (st(em) || {}).done);
export const onbMarkDone = em => { const s = st(em) || {}; put(em, { ...s, done: 1 }); try { window.dispatchEvent(new Event('me-settings-dirty')); } catch { /* ignore */ } };
/* Naya signup: wizard zaroor chalega (jab tak done na ho) */
export const onbMarkNew = em => { if (em && !st(em)) put(em, { s: 0, done: 0 }); };
/* Cloud se "done" aaya (doosra phone / reinstall): dobara na dikhao */
export const onbMarkDoneFromCloud = em => { if (em && !onbDone(em)) put(em, { ...(st(em) || {}), done: 1 }); };

export function onbNeeded(u) {
  if (!u || !u.email || u.role === 'member' || u.role === 'admin') return false;
  const s = st(u.email);
  return !!s && !s.done;
}

export function createOnboarding(d) {
  /* d: deps from app.js */
  let open = false, busy = false, stepNo = 0, me = null, note = '', found = null, draft = '';
  const root = () => document.getElementById('onb');
  const esc = d.esc;

  const cur = () => st(me.email) || { s: 0, done: 0 };
  const saveStep = n => { stepNo = n; put(me.email, { ...cur(), s: n }); };
  const online = () => navigator.onLine !== false;

  const waText = () => `Assalamualaikum, mujhe MyEvent ka 1 saal ka package lena hai. Naam: ${me.name || ''}, Studio: ${me.studio || ''}, Email: ${me.email}.`;

  const calOn = () => lsGet('me_cal_ok') === '1' && lsGet('me_cal', '1') === '1' && !!lsGet('me_cal_id', '');
  const planState = () => (d.ctx().plan && d.ctx().plan.state) || 'none';
  const planActive = () => ['trial', 'paid', 'legacy'].includes(planState()) && d.ctx().me && d.ctx().me.status === 'approved';
  const driveOk = () => !!d.driveEmail(me);
  const pinOn = () => d.getLockCfg(me).enabled;

  const bar = () => `<div class="onb-prog" role="progressbar" aria-valuemin="1" aria-valuemax="${STEPS.length}" aria-valuenow="${stepNo + 1}">
    ${STEPS.map((_, i) => `<i class="${i < stepNo ? 'on' : i === stepNo ? 'cur' : ''}"></i>`).join('')}
  </div><div class="onb-cnt">Step ${stepNo + 1} / ${STEPS.length}</div>`;

  const head = (icon, title, text) => `<div class="onb-ic">${ic(icon)}</div><h2>${esc(title)}</h2><p class="muted onb-p">${text}</p>`;
  const noteHtml = () => note ? `<div class="onb-note" role="status">${esc(note)}</div>` : '';
  const offHtml = () => online() ? '' : `<div class="onb-note warn">Internet nahi hai. Connection wapas aane par dobara koshish karein.</div>`;

  function body() {
    const s = STEPS[stepNo];
    if (s === 'studio') return {
      html: head('camera', 'Studio profile', 'Apne studio ka naam likhein. Ye quotation, statement aur reports par dikhega.') +
        `<label class="f"><span>Studio ka naam</span><input id="onbStudio" maxlength="60" autocomplete="organization" value="${esc(draft || me.studio || '')}" placeholder="Jaise: Billi's Studio"></label>`,
      next: 'Save karke aage'
    };
    if (s === 'cal') {
      const on = calOn();
      return {
        html: head('cal', 'Google Calendar', 'Aap ke events phone ke Calendar mein apne aap save ho sakte hain, taake shoot ki date kabhi miss na ho. Is ke liye sirf Calendar ki ijazat maangi jayegi. Contacts, location ya photos ki nahi.') +
          (!NATIVE ? `<div class="onb-note">Calendar sync sirf Android app mein chalta hai. Abhi Skip karein.</div>`
            : on ? `<div class="onb-ok">${ic('check')}<span>Calendar connect hai. Naye events khud save honge, dobara entry nahi banegi.</span></div>`
              : `<button class="btn" data-o="calgo">Calendar Connect Karein</button>`),
        next: on ? 'Aage' : '', skip: !on ? 'Skip karein' : ''
      };
    }
    if (s === 'plan') {
      const ps = planState();
      if (planActive()) return {
        html: head('check', 'Aap ka plan', ps === 'paid' ? 'Aap ka package active hai.' : ps === 'legacy' ? 'Aap ka account active hai.' : `7 din ka free trial chal raha hai (${d.ctx().plan.days} din baqi).`),
        next: 'Aage'
      };
      return {
        html: head('rocket', 'Trial ya Purchase', 'Pehle 7 din free trial chala kar dekhein, ya seedha 1 saal ka package lein. Purchase par WhatsApp khulega, message aap khud send karenge. Package admin ki tasdeeq ke baad hi chalta hai.') +
          `<button class="btn" data-o="trial">7 Din Free Trial Shuru Karein</button>
           <button class="btn-wa" data-o="buy" style="margin-top:10px"><span>Purchase (WhatsApp)</span></button>
           <button class="btn-tonal" data-o="recheck" style="margin-top:10px">Status Check Karein</button>`,
        next: '', hint: 'Aage barhne ke liye trial shuru karein ya package activate hone ka intezar karein.'
      };
    }
    if (s === 'drive') {
      const trial = planState() === 'trial';
      if (!NATIVE) return { html: head('cloud', 'Google Drive backup', 'Drive backup sirf Android app mein chalta hai.'), next: 'Aage' };
      if (!d.isOwner(me)) return { html: head('cloud', 'Google Drive backup', 'Backup studio ke owner ke account se hota hai.'), next: 'Aage' };
      if (!d.flagOn('drive') && me.email !== d.adminEmail) return { html: head('cloud', 'Google Drive backup', 'Ye feature abhi admin ne band kiya hua hai.'), next: 'Aage' };
      if (trial) return {
        html: head('cloud', 'Google Drive backup', 'Drive backup aur restore ke liye Purchase zaroori hai. Trial mein ye band rehta hai. Aap abhi Skip kar sakte hain.') +
          `<button class="btn-wa" data-o="buy"><span>Purchase (WhatsApp)</span></button>`,
        next: '', skip: 'Skip karein'
      };
      if (driveOk()) {
        let extra = '';
        if (found) extra = `<div class="onb-note">Backup mila: ${esc(new Date(found.modifiedTime).toLocaleString())}. Restore se aap ka maujooda data delete nahi hoga, sirf naya/gum data add hoga.</div><button class="btn" data-o="restore">Backup Restore Karein</button>`;
        else if (found === false) extra = `<div class="onb-note">Is account mein koi purana backup nahi mila.</div>`;
        else extra = `<button class="btn-tonal" data-o="find">Purana backup dhoondein</button>`;
        return { html: head('cloud', 'Google Drive backup', '') + `<div class="onb-ok">${ic('check')}<span>Drive connect: ${esc(d.driveEmail(me))}</span></div>` + extra, next: 'Aage' };
      }
      return {
        html: head('cloud', 'Google Drive backup', 'Apna data apne Google Drive mein mehfooz rakhein. Sirf MyEvent ka private folder use hota hai. Purana backup mila to restore ka option aur tasdeeq milegi.') +
          `<button class="btn" data-o="drvgo">Drive Connect Karein</button>`,
        next: '', skip: 'Skip karein'
      };
    }
    if (s === 'pin') {
      const on = pinOn();
      return {
        html: head('lock', 'App PIN (optional)', '4-digit PIN se is phone par app khulne se pehle lock lag jata hai. PIN safe tareeqe se (hash) save hota hai. Ye sirf is phone ka lock hai, login ya server ki permissions ka badal nahi.') +
          (on ? `<div class="onb-ok">${ic('check')}<span>PIN set hai.</span></div>` : `<button class="btn" data-o="pin">PIN Set Karein</button>`),
        next: on ? 'Aage' : '', skip: !on ? 'Skip karein' : ''
      };
    }
    const row = (ok, t) => `<li class="${ok ? 'ok' : ''}"><span>${ok ? ic('check') : '–'}</span>${esc(t)}</li>`;
    const ps = planState();
    return {
      html: head('check', 'Setup tayar hai', 'Summary:') + `<ul class="onb-sum">
        ${row(!!me.studio, 'Studio: ' + (me.studio || 'baaki'))}
        ${row(calOn(), 'Calendar: ' + (calOn() ? 'connect' : 'baad mein Settings se'))}
        ${row(planActive(), 'Plan: ' + (ps === 'trial' ? 'Free trial' : ps === 'paid' ? 'Package' : planActive() ? 'Active' : 'abhi shuru nahi'))}
        ${row(driveOk(), 'Drive: ' + (driveOk() ? 'connect' : 'baad mein Settings se'))}
        ${row(pinOn(), 'PIN: ' + (pinOn() ? 'set' : 'baad mein Settings se'))}
      </ul>`,
      next: 'Finish'
    };
  }

  function render() {
    const el = root(); if (!el) return;
    const b = body();
    el.innerHTML = `<div class="onb-card pop">
      <div class="onb-top">${bar()}</div>
      <div class="onb-body">${b.html}${noteHtml()}${offHtml()}${b.hint ? `<p class="muted onb-hint">${esc(b.hint)}</p>` : ''}</div>
      <div class="onb-nav">
        ${stepNo > 0 ? `<button class="btn-tonal onb-back" data-o="back"${busy ? ' disabled' : ''}>Back</button>` : ''}
        ${b.skip ? `<button class="btn-text" data-o="skip"${busy ? ' disabled' : ''}>${esc(b.skip)}</button>` : ''}
        ${b.next ? `<button class="btn onb-next" data-o="next"${busy ? ' disabled' : ''}>${esc(b.next)}</button>` : ''}
      </div></div>`;
    if (stepNo === 0) { const i = el.querySelector('#onbStudio'); if (i) i.onkeydown = e => { if (e.key === 'Enter') go('next'); }; }
  }

  const setBusy = v => { busy = v; render(); };

  async function refreshPlan() {
    try { await d.refreshPlan(); note = ''; } catch { note = 'Status check nahi ho saka. Internet dekh kar dobara koshish karein.'; }
    render();
  }

  async function run(fn) {
    if (busy) return;
    note = ''; setBusy(true);
    try { await fn(); } catch (e) { note = (e && e.message) || 'Kuch masla aaya, dobara koshish karein.'; }
    busy = false; render();
  }

  async function go(act) {
    const s = STEPS[stepNo];
    if (act === 'back') { if (stepNo > 0) { note = ''; saveStep(stepNo - 1); render(); } return; }
    if (act === 'skip') {
      if (s === 'cal') { lsSet('me_cal', '0'); lsSet('me_cal_ask', '1'); d.settingsDirty(); }
      if (s === 'pin') { const c = d.getLockCfg(me); d.saveLockCfg(me, { ...c, dismissedSetup: true }, false); }
      note = ''; saveStep(stepNo + 1); render(); return;
    }
    if (act === 'next') {
      if (s === 'studio') {
        const el = root().querySelector('#onbStudio');
        const v = (el ? el.value : '').trim();
        draft = v;
        return run(async () => {
          if (v.length < 2) throw new Error('Studio ka naam kam az kam 2 harf ka likhein.');
          let synced = true;
          try { await d.setStudio(v); } catch { synced = false; }
          if (!synced) note = '';
          draft = ''; saveStep(1);
        });
      }
      if (s === 'done') return finish();
      note = ''; saveStep(stepNo + 1); render(); return;
    }
    if (act === 'calgo') return run(async () => {
      const ok = await d.calEnable(false);
      if (!ok) { note = 'Calendar ki ijazat nahi mili. Aap Skip karke aage barh sakte hain, baad mein Settings se laga sakte hain.'; return; }
      if (!lsGet('me_cal_id', '')) { const id = await d.calPick(); if (!id) { note = 'Calendar select nahi hua. Dobara koshish karein ya Skip karein.'; return; } }
      lsSet('me_cal', '1'); d.settingsDirty();
    });
    if (act === 'trial') return run(async () => {
      if (!online()) throw new Error('Trial shuru karne ke liye internet chahiye.');
      await d.startTrial();
      await d.refreshPlan();
    });
    if (act === 'buy') { d.openWA(waText()); return; }
    if (act === 'recheck') return run(async () => { await d.refreshPlan(); if (!planActive()) note = 'Abhi plan shuru nahi hua.'; });
    if (act === 'drvgo') return run(async () => {
      if (!online()) throw new Error('Drive connect ke liye internet chahiye.');
      if (!(await d.driveConnect())) { note = 'Drive connect nahi hua. Dobara koshish karein ya Skip karein.'; return; }
      found = null;
      try { found = (await d.driveFindBackup()) || false; } catch (e) { found = null; note = (e && e.message) || 'Backup check nahi ho saka.'; }
    });
    if (act === 'find') return run(async () => {
      if (!online()) throw new Error('Backup dhoondne ke liye internet chahiye.');
      try { found = (await d.driveFindBackup()) || false; } catch (e) { throw new Error((e && e.message) || 'Backup check nahi ho saka.'); }
    });
    if (act === 'restore') {
      if (!found) return;
      const okc = await d.ask('Drive ka backup restore karein? Aap ka maujooda data delete nahi hoga; sirf backup ka naya ya gum data add/update hoga.', 'Haan, restore karo', 'Nahi');
      if (!okc) return;
      return run(async () => { await d.driveRestoreFile(found); found = false; note = 'Backup restore ho gaya.'; });
    }
    if (act === 'pin') {
      const ok = await d.openPinSetup(me);
      if (ok) d.markUnlocked(me.email);
      render(); return;
    }
  }

  async function finish() {
    onbMarkDone(me.email);
    /* purana Drive/PIN popup dobara na aaye */
    lsSet('me_gd_trial_' + me.email, '1'); lsSet('me_gd_ask_' + me.email, '1');
    open = false;
    const el = root(); if (el) { el.classList.add('hidden'); el.replaceChildren(); el.onclick = null; }
    d.onFinish(planActive());
  }

  function wire() {
    const el = root();
    el.onclick = ev => { const b = ev.target.closest('[data-o]'); if (b && !b.disabled) go(b.dataset.o); };
  }

  return {
    isOpen: () => open,
    refresh: () => { if (open && STEPS[stepNo] === 'plan') refreshPlan(); },
    start(u) {
      me = d.ctx().me && d.ctx().me.email === u.email ? d.ctx().me : u;
      const s = cur();
      stepNo = Math.min(Math.max(0, s.s | 0), STEPS.length - 1);
      /* Trial pehle hi chal chuka ho to plan step automatic aage */
      found = null; note = ''; busy = false; open = true;
      ['auth', 'gate', 'gsetup', 'app'].forEach(i => { const e = document.getElementById(i); if (e) e.classList.add('hidden'); });
      const el = root(); el.classList.remove('hidden'); wire(); render();
      const f = el.querySelector('#onbStudio'); if (f && !f.value) f.focus();
    }
  };
}
