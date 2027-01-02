import { lsGet, lsSet } from './utils.js';
import { EN } from './en.js';

export const ADMIN_EMAIL = 'bilalalichaki@gmail.com';

export function getLang() {
  const v = lsGet('me_lang', 'ur');
  return v === 'en' ? 'en' : 'ur';
}

export function setLang(lang) {
  lsSet('me_lang', lang === 'en' ? 'en' : 'ur');
}

const DICT = {
  ur: {
    app_sub: 'Studio Operations & Khata',
    auth_desc: 'Events, third-party crossing, crew hiring aur studio khata — ek jagah.',
    login: 'Login',
    signup: 'Naya Account',
    your_name: 'Aap ka naam',
    studio_name: 'Studio ka naam',
    username_lbl: 'Username',
    email_or_user: 'Email ya Username',
    password: 'Password',
    create_btn: 'Account Banao',
    nav_home: 'Dashboard',
    nav_cross: 'Crossing',
    nav_events: 'Events',
    nav_cal: 'Calendar',
    nav_khata: 'Khata',
    nav_quote: 'Quotation',
    new_event: 'Naya Event',
    today_events: 'Aaj ke events',
    this_week: 'Is hafte',
    cross_in: 'Crossing mili',
    hold_dates: 'Hold par',
    next_event: 'AGLA EVENT',
    g_m: 'Subah bakhair, ', g_a: 'Assalamualaikum, ', g_e: 'Shaam bakhair, ', g_n: 'Shab bakhair, ',
    cur_event: 'Abhi ka Event', next_event_s: 'Agla Event', now_w: 'abhi', upcoming_h: 'Aane wale Events',
    today_schedule: 'Aaj ka Schedule',
    next_7_days: 'Agle 7 Din',
    no_today: 'Aaj koi event nahi',
    quick_actions: 'Fauri Actions',
    qa_personal: 'Naya Event',
    qa_cross: 'Crossing',
    qa_khata: 'Khata',
    qa_cal: 'Calendar',
    tab_mili: 'Mujhe Mili',
    tab_di: 'Maine Di',
    tab_hold: 'Hold',
    tab_all: 'Sab',
    kh_studios: 'Studios',
    kh_hire: 'Hire',
    kh_clients: 'Clients',
    kh_all: 'Sab',
    kh_studio_recv: 'Studios se Milna',
    kh_client_rem: 'Clients Remaining',
    kh_hire_owe: 'Hire Payment Baqi',
    kh_summary_btn: 'Summary & Report',
    kh_hero_lbl: 'BAQI KHATA',
    kh_new_party: 'Naya Contact / Khata',
    past_ask: 'guzre hue events ki tasdeeq baqi hai',
    yes_happened: 'Haan, Hua',
    no_reject: 'Nahi, Reject',
    pending_title: 'Account Tayar Hai',
    pending_msg: 'Pehle 7 din ka free trial chalayein ya 1 saal ka package lein.',
    rejected_title: 'Request Reject Ho Gayi',
    rejected_msg: 'Aap ki account request manzoor nahi hui. Tafseel ke liye hum se rabta karein.',
    check_status: 'Status Check Karein',
    admin_badge: 'Admin',
    set_g_acc: 'Account', set_g_studio: 'Studio', set_g_app: 'App', set_g_help: 'Madad',
    st_acc: 'Profile, plan, dustbin, report', st_sec: 'PIN, biometric, email', st_qset: 'Rates, terms, layout', st_drv: 'Backup aur restore', st_not: 'Tone aur reminders', st_thm: 'Theme aur look', st_abt: 'App ki maloomat', st_cnt: 'WhatsApp par rabta',
    pf_discard: 'Tabdeeli save nahi hui. Chhod dun?', pf_leave: 'Chhod do', pf_stay: 'Wapas', pf_saving: 'Save ho raha hai…',
    pf_studio: 'Studio ka naam', pf_user: 'Username', pf_phone: 'Phone number', pf_notset: 'Set nahi', cancel: 'Cancel', save: 'Save', edit: 'Badlein',
    th_color: 'Rang (Accent)', ac_mono: 'Mono', ac_blue: 'Neela', ac_purple: 'Jamni', ac_green: 'Hara', ac_red: 'Laal', ac_amber: 'Narangi',
    ptr_wait: 'Data abhi abhi refresh hua hai, thori der baad try karein', ptr_done: 'Data refresh ho gaya', ptr_fail: 'Refresh nahi hua, internet check karein',
    mem_title: 'Members (Studio Admin)', st_mem: 'Naye Studio Admin banayein', mem_hint: 'Naya member Studio Admin hota hai: studio ka data dekh aur edit kar sakta hai. Members banana sirf Owner ke paas hai.', mem_none: 'Abhi koi member nahi', mem_new: 'Naya Member', mem_f_name: 'Naam', mem_f_pass: 'Password (8+ harf, harf aur number)', mem_f_pass2: 'Password dobara', mem_make: 'Member Account Banao', mem_creating: 'Account ban raha hai...', mem_made: 'account ban gaya', mem_fail: 'Account nahi ban saka', mem_owner_only: 'Sirf studio Owner member bana sakta hai', mem_need_name: 'Member ka naam likhein', mem_bad_email: 'Sahi email likhein', mem_dup: 'Ye email pehle se team mein ya aap ki hai', mem_pass_mismatch: 'Dono password ek jaise nahi', mem_rm: 'Hatao', mem_rm_q: 'ko team se hata dun?', no: 'Nahi', ok: 'Theek hai', close: 'Band karo', mem_note: 'Password kahin save nahi hota. Bhoolne par login screen par "Forgot password" se email par reset link aata hai. Member email ya username dono se login kar sakta hai.', role_admin: 'Studio Admin',
    sync_local: 'Sirf is phone par (local)', sync_off: 'Offline', sync_err: 'Sync mein masla', sync_ing: 'Sync ho raha hai…', sync_last: 'Akhri sync', role_owner: 'Owner', role_platform: 'Platform Admin',
    admin_approvals: 'Accounts & Plans',
    approve: 'Approve',
    reject: 'Reject',
    about_title: 'About',
    language_lbl: 'Language',
    lang_ur: 'Roman Urdu',
    lang_en: 'English',
    settings_title: 'Studio & Settings',
    logout: 'Logout',
    backup_title: 'Google Drive Backup'
  },
  en: {
    app_sub: 'Studio Operations & Ledger',
    auth_desc: 'Events, third-party crossing, crew hiring and studio ledger — in one workspace.',
    login: 'Sign In',
    signup: 'Create Account',
    your_name: 'Your full name',
    studio_name: 'Studio name',
    username_lbl: 'Username',
    email_or_user: 'Email or Username',
    password: 'Password',
    create_btn: 'Create Account',
    nav_home: 'Dashboard',
    nav_cross: 'Crossing',
    nav_events: 'Events',
    nav_cal: 'Calendar',
    nav_khata: 'Ledger',
    nav_quote: 'Quotation',
    new_event: 'New Event',
    today_events: 'Today',
    this_week: 'This week',
    cross_in: 'Crossings received',
    hold_dates: 'On hold',
    next_event: 'UP NEXT',
    g_m: 'Good morning, ', g_a: 'Good afternoon, ', g_e: 'Good evening, ', g_n: 'Good night, ',
    cur_event: 'Current Event', next_event_s: 'Next Event', now_w: 'now', upcoming_h: 'Upcoming Events',
    today_schedule: "Today's Schedule",
    next_7_days: 'Next 7 Days',
    no_today: 'No events scheduled today',
    quick_actions: 'Quick Actions',
    qa_personal: 'New Event',
    qa_cross: 'Crossing',
    qa_khata: 'Ledger',
    qa_cal: 'Calendar',
    tab_mili: 'Received',
    tab_di: 'Given',
    tab_hold: 'Hold',
    tab_all: 'All',
    kh_studios: 'Studios',
    kh_hire: 'Hire',
    kh_clients: 'Clients',
    kh_all: 'All',
    kh_studio_recv: 'Studio Receivable',
    kh_client_rem: 'Client Remaining',
    kh_hire_owe: 'Hire Payable',
    kh_summary_btn: 'Summary & Report',
    kh_hero_lbl: 'OUTSTANDING BALANCES',
    kh_new_party: 'New Party / Contact',
    past_ask: 'past events awaiting confirmation',
    yes_happened: 'Completed',
    no_reject: 'No, Reject',
    pending_title: 'Your Account Is Ready',
    pending_msg: 'Start your 7-day free trial, or get the 1-year package.',
    rejected_title: 'Request Declined',
    rejected_msg: 'Your account request was not approved. Please contact us for details.',
    check_status: 'Check Status',
    admin_badge: 'Admin',
    set_g_acc: 'Account', set_g_studio: 'Studio', set_g_app: 'App', set_g_help: 'Help',
    st_acc: 'Profile, plan, trash, report', st_sec: 'PIN, biometric, email', st_qset: 'Rates, terms, layout', st_drv: 'Backup and restore', st_not: 'Tones and reminders', st_thm: 'Theme and look', st_abt: 'About the app', st_cnt: 'Contact on WhatsApp',
    pf_discard: 'Changes are not saved. Discard them?', pf_leave: 'Discard', pf_stay: 'Go back', pf_saving: 'Saving…',
    pf_studio: 'Studio name', pf_user: 'Username', pf_phone: 'Phone number', pf_notset: 'Not set', cancel: 'Cancel', save: 'Save', edit: 'Edit',
    th_color: 'Accent colour', ac_mono: 'Mono', ac_blue: 'Blue', ac_purple: 'Purple', ac_green: 'Green', ac_red: 'Red', ac_amber: 'Amber',
    ptr_wait: 'Just refreshed, try again in a moment', ptr_done: 'Data refreshed', ptr_fail: 'Could not refresh, check your internet',
    mem_title: 'Members (Studio Admin)', st_mem: 'Create Studio Admins', mem_hint: 'A new member becomes a Studio Admin: can view and edit studio data. Only the Owner can create members.', mem_none: 'No members yet', mem_new: 'New member', mem_f_name: 'Name', mem_f_pass: 'Password (8+ chars, letters and a number)', mem_f_pass2: 'Confirm password', mem_make: 'Create Member Account', mem_creating: 'Creating account...', mem_made: 'account created', mem_fail: 'Could not create account', mem_owner_only: 'Only the studio Owner can create members', mem_need_name: 'Enter the member name', mem_bad_email: 'Enter a valid email', mem_dup: 'This email is already in the team or is yours', mem_pass_mismatch: 'Passwords do not match', mem_rm: 'Remove', mem_rm_q: 'will be removed from the team. Continue?', no: 'No', ok: 'OK', close: 'Close', mem_note: 'The password is never saved anywhere. If forgotten, use "Forgot password" on the login screen to get a reset link by email. Members can sign in with email or username.', role_admin: 'Studio Admin',
    sync_local: 'On this phone only (local)', sync_off: 'Offline', sync_err: 'Sync problem', sync_ing: 'Syncing…', sync_last: 'Last sync', role_owner: 'Owner', role_platform: 'Platform Admin',
    admin_approvals: 'Accounts & Plans',
    approve: 'Approve',
    reject: 'Reject',
    about_title: 'About',
    language_lbl: 'Language',
    lang_ur: 'Roman Urdu',
    lang_en: 'English',
    settings_title: 'Studio & Settings',
    logout: 'Logout',
    backup_title: 'Google Drive Backup'
  }
};

export const tr = k => (DICT[getLang()] && DICT[getLang()][k]) || DICT.ur[k] || k;


/* ===== English mode: poori app sirf English =====
   Roman Urdu text DOM mein aate hi English ban jata hai. Urdu mode mein ye layer chalti hi nahi. */
let exactMap = null, patList = null;
const esc1 = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function buildMaps() {
  exactMap = new Map(); patList = [];
  for (const [k, v] of Object.entries(EN)) {
    const key = k.replace(/\s+/g, ' ').trim();
    if (key.includes('{}')) patList.push([new RegExp('^' + key.split('{}').map(esc1).join('(.+?)') + '$'), v]);
    else exactMap.set(key, v);
  }
  patList.sort((a, b) => b[0].source.length - a[0].source.length);
}
function enOf(core) {
  let v = exactMap.get(core);
  if (v === undefined) {
    for (const [re, t] of patList) {
      const m = core.match(re);
      if (m) { let i = 0; v = t.replace(/\{\}/g, () => m[++i] === undefined ? '' : m[i]); break; }
    }
  }
  return v;
}
export function trEn(text) {
  if (!exactMap) buildMaps();
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(String(text));
  const core = m[2].replace(/\s+/g, ' ');
  if (core.length < 2) return text;
  const v = enOf(core);
  if (v === undefined || v.toLowerCase() === core.toLowerCase()) return text;
  return m[1] + v + m[3];
}
const ATTRS = ['placeholder', 'title', 'aria-label'];
const SKIP = 'script,style,textarea,[data-notr]';
function doText(n) {
  const p = n.parentElement;
  if (!p || p.closest(SKIP)) return;
  if (n.__trOut === n.data) return;
  const out = trEn(n.data);
  n.__trOut = out;
  if (out !== n.data) n.data = out;
}
function doAttrs(el) {
  for (const a of ATTRS) {
    const v = el.getAttribute && el.getAttribute(a);
    if (!v || el['__tr_' + a] === v) continue;
    const out = trEn(v);
    el['__tr_' + a] = out;
    if (out !== v) el.setAttribute(a, out);
  }
}
function doTree(root) {
  if (root.nodeType === 3) return doText(root);
  if (root.nodeType !== 1) return;
  if (root.closest && root.closest(SKIP)) return;
  doAttrs(root);
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = tw.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
}
let started = false;
export function startEnglishLayer() {
  if (started || getLang() !== 'en') return;
  started = true;
  buildMaps();
  document.documentElement.lang = 'en';
  const q = new Set();
  let raf = 0;
  const flush = () => { raf = 0; const items = [...q]; q.clear(); items.forEach(n => { if (n.isConnected !== false) doTree(n); }); };
  const mo = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(n => q.add(n));
      else if (m.type === 'characterData') q.add(m.target);
      else if (m.type === 'attributes') q.add(m.target);
    }
    if (!raf) raf = requestAnimationFrame(flush);
  });
  mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  doTree(document.body);
}
