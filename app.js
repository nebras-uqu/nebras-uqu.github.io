/* منصة نادي نبراس — جامعة أم القرى
   تعمل بوضعين:
   - مباشر: إذا كان firebase-config.js فيه apiKey ← Firebase Auth + Firestore (والحماية في firestore.rules)
   - تجريبي: بدون إعدادات ← البيانات في متصفح الزائر فقط (للمعاينة) */
{
// ===================== الإعدادات =====================
// اللجان حسب هيكلة النادي 1448هـ
const COMMITTEES = [
  { id: 'pr',      name: 'لجنة العلاقات العامة' },
  { id: 'quality', name: 'لجنة جودة الحياة' },
  { id: 'comp',    name: 'لجنة المسابقات والأنشطة الرياضية' },
  { id: 'hr',      name: 'لجنة الموارد البشرية' },
];
// الهيكل: رئيس النادي + 3 نواب، ولكل لجنة رئيسان ونائبان (طلاب وطالبات معًا)
const LIMITS = { president: 1, vp: 2, leader: 2, deputy: 2, patrol_leader: 1 };
// نبراس ما عنده أرهط، القائمة فاضية
const PATROLS = [];
const pname = id => PATROLS.find(p => p.id === id)?.name || '';
const COLLEGES = ['كلية الحاسبات', 'كلية الهندسة والعمارة الإسلامية', 'كلية العلوم التطبيقية', 'كلية الطب', 'كلية طب الأسنان', 'كلية الصيدلة', 'كلية العلوم الطبية التطبيقية', 'كلية التمريض', 'كلية الصحة العامة والمعلوماتية الصحية', 'كلية إدارة الأعمال', 'كلية الشريعة والدراسات الإسلامية', 'كلية الدعوة وأصول الدين', 'كلية اللغة العربية وآدابها', 'كلية التربية', 'كلية العلوم الاجتماعية'];
const ROLES = { president: 'رئيس النادي', vp: 'نائب الرئيس', leader: 'رئيس لجنة', deputy: 'نائب رئيس لجنة', section: 'رئيس قسم', patrol_leader: 'قائد رهط', member: 'عضو', beneficiary: 'مستفيد' };
const SIGNUP_ROLES = ['member', 'beneficiary', 'section', 'deputy', 'leader'];
const NO_COMMITTEE = ['president', 'vp', 'beneficiary', 'patrol_leader'];
const AUTO_APPROVED = ['member', 'beneficiary'];
const LEAD = ['president', 'vp', 'leader', 'deputy', 'patrol_leader'];
const ADMIN = ['president', 'vp'];
const GENDERS = { m: 'طالب', f: 'طالبة' };
const ROLES_F = { president: 'رئيسة النادي', vp: 'نائبة الرئيس', leader: 'رئيسة لجنة', deputy: 'نائبة رئيس لجنة', section: 'رئيسة قسم', patrol_leader: 'قائدة رهط', member: 'عضوة', beneficiary: 'مستفيدة' };
const roleName = u => ((u.gender === 'f' ? ROLES_F : ROLES)[u.role] || '') + (u.role === 'section' && u.section ? ' «' + u.section.replace(/^قسم\s*/, '') + '»' : '');
const GROUPS = { m: 'الطلاب', f: 'الطالبات' };
const ROLE_ORDER = { president: 0, vp: 1, leader: 2, deputy: 3, section: 3.5, patrol_leader: 4, member: 5, beneficiary: 6 };

// ===================== أدوات =====================
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ar = n => String(n);
const cname = id => COMMITTEES.find(c => c.id === id)?.name || '';
const initial = n => esc((n || '؟').trim().charAt(0));
const fmtTime = t => { try { const d = new Date(t); return d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
const fmtDate = t => { try { return new Date(t).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long' }); } catch { return ''; } };
const isLead = u => !!u && u.approved && LEAD.includes(u.role);
const isAdmin = u => !!u && u.approved && ADMIN.includes(u.role);
// صلاحية النقاط الكاملة (لكل الأعضاء): الرئيس ونوابه + رؤساء لجنة التقنية والموارد البشرية ونوابهم
const isPointsAll = u => isAdmin(u) || (!!u && u.approved && u.committee === 'hr' && ['leader', 'deputy'].includes(u.role));
// مسجّلو النقاط (8): كل واحد مسؤول عن لجنة وحدة (pointsFor) ويسجّل لأعضائها من نفس جنسه
const isPointsTeam = u => isPointsAll(u) || (!!u && u.approved && !!u.pointsFor);
const canGive = (u, target) => !!u && !!target && (isPointsAll(u) || (u.approved && !!u.pointsFor && u.uid !== target.uid && u.pointsFor === target.committee && (u.gender || 'm') === (target.gender || 'm')));
const canDelPt = (u, p) => isPointsAll(u) || (!!u && p.byUid === u.uid);
// مستشار النادي ومشرفوه
const STAFF = [
  { name: 'د. سعد ولي', title: 'مستشار النادي' },
  { name: 'أ. عبير الحبيب', title: 'مشرفة النادي' },
];
const memberPoints = (pts, uid) => pts.filter(p => p.uid === uid).reduce((s, p) => s + (+p.amount || 0), 0);

function xUrl(v) {
  v = (v || '').trim(); if (!v) return '';
  const h = v.replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
  return /^[A-Za-z0-9_]{1,15}$/.test(h) ? 'https://x.com/' + h : null;
}
function liUrl(v) {
  v = (v || '').trim(); if (!v) return '';
  try { const u = new URL(/^https?:/i.test(v) ? v : 'https://' + v); return /(^|\.)linkedin\.com$/i.test(u.hostname) ? 'https://' + u.hostname + u.pathname : null; } catch { return null; }
}
function postUrl(v) {
  try { const u = new URL(v.trim()); return /^(www\.)?(x|twitter)\.com$/i.test(u.hostname) ? 'https://x.com' + u.pathname : null; } catch { return null; }
}
let toastT;
function toast(msg, bad) {
  let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.classList.toggle('bad', !!bad); t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3200);
}
const rndCode = () => { const a = new Uint8Array(8); crypto.getRandomValues(a); return [...a].map(b => (b % 36).toString(36)).join(''); };
function errMsg(e) {
  const c = e?.code || e?.message || String(e);
  const map = {
    'auth/email-already-in-use': 'البريد مسجّل مسبقًا، جرّب تسجيل الدخول.',
    'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة.', 'auth/wrong-password': 'البريد أو كلمة المرور غير صحيحة.', 'auth/user-not-found': 'البريد أو كلمة المرور غير صحيحة.',
    'checkin/invalid': 'كود الحضور غير صالح أو انتهت صلاحيته. اطلب من المنظّم يعرض الكود من جديد.',
    'auth/weak-password': 'كلمة المرور ضعيفة، استخدم 6 أحرف على الأقل.', 'auth/invalid-email': 'صيغة البريد غير صحيحة.',
    'auth/too-many-requests': 'محاولات كثيرة، انتظر قليلًا ثم حاول.',
    'profile-save': 'تم إنشاء حسابك بس ما انحفظت بياناتك. حاول مرة ثانية، وإذا تكرر تواصل مع إدارة النادي.', 'permission-denied': 'ما عندك صلاحية لهذا الإجراء.',
  };
  return map[c] || (typeof e === 'string' ? e : 'صار خطأ، حاول مرة ثانية.');
}
// هيكل رمادي يظهر وقت التحميل بدل النص
const skel = (n = 3, cls = 'sk-card') => `<div class="sk-wrap" aria-busy="true" aria-label="جارٍ التحميل">${'<div class="sk ' + cls + '"><i></i><i></i><i></i></div>'.repeat(n)}</div>`;
// عدّاد متحرك للأرقام لما تظهر في الشاشة
function countUp(root) {
  const els = [...root.querySelectorAll('[data-count]')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const run = el => {
    const to = +el.dataset.count; if (reduce || !to) { el.textContent = ar(to); return; }
    const t0 = performance.now(), d = Math.min(1400, 500 + to * 8);
    const step = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = ar(Math.round(to * e)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  if (!('IntersectionObserver' in window)) return els.forEach(run);
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { io.unobserve(x.target); run(x.target); } }), { threshold: .4 });
  els.forEach(el => { if (el.dataset.done) return; el.dataset.done = 1; el.textContent = ar(0); io.observe(el); });
}
async function busy(btn, fn) { btn.disabled = true; try { return await fn(); } finally { btn.disabled = false; } }

// ===================== طبقة البيانات: تجريبي =====================
function DemoBackend() {
  const KEY = 'nebras-demo-v1', SKEY = 'nebras-demo-session';
  const H123 = '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92';
  const now = Date.now(), day = 864e5;
  const P = (uid, name, role, committee, extra = {}) => ({ uid, name, role, committee, email: uid + '@demo.sa', pw: H123, approved: true, public: role !== 'member', gender: 'm', x: '', linkedin: '', major: '', createdAt: now, ...extra });
  const seed = () => ({
    users: [
      P('vp1', 'المثنى إسماعيل وتره', 'vp', ''),
      P('m1', 'عضو تجريبي', 'member', 'pr'), P('m2', 'عضوة تجريبية', 'member', 'quality', { gender: 'f' }),
    ],
    ann: [
      { id: 'a1', committee: 'general', text: 'حياكم الله في منصة نادي نبراس، سجّلوا حساباتكم واختاروا لجانكم، وتابعوا برنامج الفصل الثاني.', authorUid: 'vp1', authorName: 'المثنى إسماعيل وتره', createdAt: now - day },
    ],
    points: [],
    events: (window.NEBRAS_PLAN || []).filter(e => !e.done && e.date).slice(0, 4).map((e, i) => ({ id: 'e' + i, title: e.t, date: e.date, time: e.time, place: e.place, audience: 'all', committee: '', desc: e.desc, attendees: [], volunteers: [], createdAt: now })),
    chat: [
      { id: 'c1', uid: 'vp1', name: 'المثنى إسماعيل وتره', role: 'vp', gender: 'm', text: 'حياكم الله في الشات العام لنادي نبراس ✨', createdAt: now - 3600e3 },
    ],
    tweets: [
      { id: 't1', url: 'https://x.com/NebrasClub_UQU', text: 'نادي نبراس بجامعة أم القرى.. وعيٌ يحمي وأثرٌ يبقى ✨', createdAt: now - day },
    ],
  });
  let mem; try { mem = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!mem || !mem.users) mem = seed();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
  let sess = null; try { sess = sessionStorage.getItem(SKEY); } catch {}
  let cb = () => {}, chatCb = null;
  const strip = u => { const { pw, ...r } = u; return { ...r }; };
  const me = () => mem.users.find(u => u.uid === sess);
  const emit = () => cb(me() ? strip(me()) : null);
  const setSess = v => { sess = v; try { v ? sessionStorage.setItem(SKEY, v) : sessionStorage.removeItem(SKEY); } catch {} };
  async function hash(s) { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch { return 'p:' + s; } }
  const need = ok => { if (!ok) throw { code: 'permission-denied' }; };
  return {
    mode: 'demo',
    onAuth(f) { cb = f; emit(); },
    async signUp(d) {
      if (mem.users.some(u => u.email === d.email.toLowerCase())) throw { code: 'auth/email-already-in-use' };
      const uid = 'u' + Date.now();
      mem.users.push({ uid, email: d.email.toLowerCase(), pw: await hash(d.password), ...d.profile }); save(); setSess(uid); emit();
    },
    async signIn(email, pw) {
      const u = mem.users.find(x => x.email === email.toLowerCase());
      if (!u || u.pw !== await hash(pw)) throw { code: 'auth/invalid-credential' };
      setSess(u.uid); emit();
    },
    async signOut() { setSess(null); emit(); },
    async completeProfile() {},
    async resetPassword() { throw 'استعادة كلمة المرور تعمل في الوضع المباشر فقط.'; },
    async publicLeaders() { return mem.users.filter(u => u.public && u.approved).map(strip); },
    async users(committee, gender) {
      const m = me(); need(m && m.approved);
      return mem.users.filter(u => committee ? u.committee === committee : true).map(strip);
    },
    async updateUser(uid, data) {
      const m = me(), u = mem.users.find(x => x.uid === uid);
      need(u && (isAdmin(m) || (m.uid === uid && Object.keys(data).every(k => ['name', 'x', 'linkedin', 'major', 'college'].includes(k)))));
      Object.assign(u, data); save(); if (uid === sess) emit();
    },
    async deleteUser(uid) { need(isAdmin(me())); mem.users = mem.users.filter(u => u.uid !== uid); save(); },
    async announcements(committee) { return mem.ann.filter(a => a.committee === committee).sort((a, b) => b.createdAt - a.createdAt); },
    async addAnnouncement(a) { need(isLead(me())); mem.ann.push({ id: 'a' + Date.now(), createdAt: Date.now(), ...a }); save(); },
    async deleteAnnouncement(id) { need(isLead(me())); mem.ann = mem.ann.filter(a => a.id !== id); save(); },
    async points() { return mem.points || []; },
    async addPoints(p) { const m = me(), t = mem.users.find(x => x.uid === p.uid); need(p.kind === 'member' ? canGive(m, t) : isPointsAll(m)); (mem.points ||= []).push({ id: 'p' + Date.now(), createdAt: Date.now(), ...p }); save(); },
    async resetPoints() { need(isAdmin(me())); const n = (mem.points || []).length; mem.points = []; save(); return n; },
    async deletePoints(id) { need(canDelPt(me(), (mem.points || []).find(p => p.id === id) || {})); mem.points = (mem.points || []).filter(p => p.id !== id); save(); },
    async stats() { return calcStats(mem.users); },
    async saveStats() {},
    watchChat(cb) { const f = () => cb([...(mem.chat || [])].sort((a, b) => a.createdAt - b.createdAt).slice(-100)); chatCb = f; f(); return () => { chatCb = null; }; },
    async sendChat(m) { const u = me(); need(u && u.approved); (mem.chat ||= []).push({ id: 'c' + Date.now(), createdAt: Date.now(), ...m }); save(); chatCb?.(); },
    async deleteChat(id) { mem.chat = (mem.chat || []).filter(c => c.id !== id); save(); chatCb?.(); },
    async events() { return mem.events || []; },
    async addEvent(e) { need(isLead(me())); (mem.events ||= []).push({ id: 'e' + Date.now(), createdAt: Date.now(), attendees: [], volunteers: [], ...e }); save(); },
    async volunteer(id, on) { const m = me(); need(m && m.approved); const e = mem.events.find(x => x.id === id); e.volunteers = (e.volunteers || []).filter(u => u !== m.uid); if (on) { need((e.volunteers.length) < (e.volNeeded || 0)); e.volunteers.push(m.uid); } save(); },
    async deleteEvent(id) { need(isLead(me())); mem.events = mem.events.filter(e => e.id !== id); save(); },
    async openCheckin(eid, hours = 3) { need(isLead(me())); const c = { code: rndCode(), until: Date.now() + hours * 36e5 }; (mem.ck ||= {})[eid] = c; save(); return c; },
    async getCheckin(eid) { need(isLead(me())); return (mem.ck || {})[eid] || null; },
    async checkin(eid, code) {
      const m = me(); need(m && m.approved); const c = (mem.ck || {})[eid];
      if (!c || c.code !== code || Date.now() > c.until) throw { code: 'checkin/invalid' };
      mem.checkins ||= []; if (mem.checkins.some(x => x.eid === eid && x.uid === m.uid)) return { already: true };
      mem.checkins.push({ id: eid + '_' + m.uid, eid, uid: m.uid, name: m.name, gender: m.gender || 'm', role: m.role, at: Date.now() }); save(); return {};
    },
    async present(eid) { need(isLead(me())); return (mem.checkins || []).filter(x => !eid || x.eid === eid); },
    watchPresent(eid, f) { const t = setInterval(() => f((mem.checkins || []).filter(x => x.eid === eid)), 2000); f((mem.checkins || []).filter(x => x.eid === eid)); return () => clearInterval(t); },
    async attend(id, on) { const m = me(); need(m && m.approved); const e = mem.events.find(x => x.id === id); e.attendees = (e.attendees || []).filter(u => u !== m.uid); if (on) e.attendees.push(m.uid); save(); },
    async tweets() { return [...mem.tweets].sort((a, b) => b.createdAt - a.createdAt); },
    async addTweet(t) { need(isLead(me())); mem.tweets.push({ id: 't' + Date.now(), createdAt: Date.now(), ...t }); save(); },
    async deleteTweet(id) { need(isLead(me())); mem.tweets = mem.tweets.filter(t => t.id !== id); save(); },
  };
}

// ===================== طبقة البيانات: Firebase =====================
function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }); }
async function FirebaseBackend(cfg) {
  const V = 'https://www.gstatic.com/firebasejs/10.12.2/';
  await loadScript(V + 'firebase-app-compat.js');
  await Promise.all([loadScript(V + 'firebase-auth-compat.js'), loadScript(V + 'firebase-firestore-compat.js')]);
  firebase.initializeApp(cfg);
  const auth = firebase.auth(), fs = firebase.firestore();
  try { fs.enablePersistence({ synchronizeTabs: true }).catch(() => {}); } catch {}
  const users = fs.collection('users'), annC = fs.collection('announcements'), twC = fs.collection('tweets');
  const docs = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
  let cb = () => {};
  async function saveProfile(uid, profile) {
    try { await users.doc(uid).set(profile); }
    catch (e) { console.error('[nebras] حفظ البيانات', e); throw { code: 'profile-save' }; }
    // العضو والمستفيد يُحسبون فورًا في الأعداد
    if (profile.approved) {
      const inc = firebase.firestore.FieldValue.increment(1), up = { updatedAt: Date.now() };
      if (profile.role === 'beneficiary') up.beneficiaries = inc; else { up.members = inc; if (profile.committee) up['c_' + profile.committee] = inc; }
      try { await fs.collection('stats').doc('club').set(up, { merge: true }); } catch (e) { console.warn('[nebras] stats', e); }
    }
  }
  // نتابع بيانات العضو مباشرة: لو الإدارة غيّرت دوره أو أعطته تسجيل النقاط، تتفعّل عنده فورًا بدون ما يطلع ويدخل
  let meUnsub = null, meUid = null;
  async function emit() {
    const u = auth.currentUser;
    if (!u) { if (meUnsub) { meUnsub(); meUnsub = null; meUid = null; } return cb(null); }
    const s = await users.doc(u.uid).get({ source: 'server' }).catch(() => users.doc(u.uid).get());
    // حساب موجود في Authentication بدون بيانات في Firestore: نطلب منه يكمّل بياناته
    cb(s.exists ? { uid: u.uid, email: u.email, ...s.data() } : { uid: u.uid, email: u.email, incomplete: true });
    if (meUid !== u.uid) {
      if (meUnsub) meUnsub();
      meUid = u.uid; let first = true;
      meUnsub = users.doc(u.uid).onSnapshot(d => {
        if (first) { first = false; return; }
        if (auth.currentUser?.uid !== u.uid || !d.exists) return;
        cb({ uid: u.uid, email: u.email, ...d.data() });
      }, () => {});
    }
  }
  return {
    mode: 'live',
    onAuth(f) { cb = f; auth.onAuthStateChanged(() => emit().catch(() => cb(null))); },
    async signUp(d) {
      let c;
      try { c = await auth.createUserWithEmailAndPassword(d.email, d.password); }
      catch (e) {
        // البريد مسجّل: لو كلمة المرور صحيحة وبياناته ناقصة نكمّلها بدل ما يعلق
        if (e.code !== 'auth/email-already-in-use') throw e;
        try { c = await auth.signInWithEmailAndPassword(d.email, d.password); } catch { throw e; }
        if ((await users.doc(c.user.uid).get()).exists) { await emit(); return { existing: true }; }
      }
      await saveProfile(c.user.uid, d.profile);
      await emit();
    },
    async completeProfile(profile) {
      const u = auth.currentUser; if (!u) throw { code: 'auth/invalid-credential' };
      await saveProfile(u.uid, profile); await emit();
    },
    async signIn(e, p) { await auth.signInWithEmailAndPassword(e, p); },
    async signOut() { await auth.signOut(); },
    async resetPassword(e) { await auth.sendPasswordResetEmail(e); },
    async publicLeaders() { return docs(await users.where('public', '==', true).get()).map(u => ({ uid: u.id, ...u })); },
    async users(committee) { const q = committee ? users.where('committee', '==', committee) : users; return docs(await q.get()).map(u => ({ uid: u.id, ...u })); },
    async updateUser(uid, data) { await users.doc(uid).update(data); if (uid === auth.currentUser?.uid) await emit(); },
    async deleteUser(uid) { await users.doc(uid).delete(); },
    async announcements(committee) { return docs(await annC.where('committee', '==', committee).get()).sort((a, b) => b.createdAt - a.createdAt); },
    async addAnnouncement(a) { await annC.add({ ...a, createdAt: Date.now() }); },
    async deleteAnnouncement(id) { await annC.doc(id).delete(); },
    async points() { return docs(await fs.collection('points').get()); },
    async stats() { const d = await fs.collection('stats').doc('club').get(); return d.exists ? d.data() : null; },
    async saveStats(st) { await fs.collection('stats').doc('club').set({ ...st, updatedAt: Date.now() }); },
    watchChat(cb) { return fs.collection('chat').orderBy('createdAt', 'desc').limit(100).onSnapshot(q => cb(docs(q).reverse()), () => cb(null)); },
    async sendChat(m) { await fs.collection('chat').add({ ...m, createdAt: Date.now() }); },
    async deleteChat(id) { await fs.collection('chat').doc(id).delete(); },
    async addPoints(p) { await fs.collection('points').add({ ...p, createdAt: Date.now() }); },
    async deletePoints(id) { await fs.collection('points').doc(id).delete(); },
    // تصفير كل النقاط (للرئاسة): نحذف القيود على دفعات
    async resetPoints() {
      const snap = await fs.collection('points').get(); let n = 0;
      for (let i = 0; i < snap.docs.length; i += 400) { const b = fs.batch(); snap.docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); n += Math.min(400, snap.docs.length - i); }
      return n;
    },
    async events() { return docs(await fs.collection('events').get()); },
    async addEvent(e) { await fs.collection('events').add({ ...e, attendees: [], volunteers: [], createdAt: Date.now() }); },
    async volunteer(id, on) { const F = firebase.firestore.FieldValue; await fs.collection('events').doc(id).update({ volunteers: on ? F.arrayUnion(auth.currentUser.uid) : F.arrayRemove(auth.currentUser.uid) }); },
    async deleteEvent(id) { await fs.collection('events').doc(id).delete(); },
    async openCheckin(eid, hours = 3) {
      const code = rndCode(), until = firebase.firestore.Timestamp.fromMillis(Date.now() + hours * 36e5);
      await fs.collection('events').doc(eid).collection('private').doc('checkin').set({ code, until, by: auth.currentUser.uid });
      return { code, until: until.toMillis() };
    },
    async getCheckin(eid) { const d = await fs.collection('events').doc(eid).collection('private').doc('checkin').get(); if (!d.exists) return null; const x = d.data(); return { code: x.code, until: x.until.toMillis() }; },
    async checkin(eid, code) {
      const uid = auth.currentUser.uid, ref = fs.collection('checkins').doc(eid + '_' + uid);
      const ex = await ref.get().catch(() => null); if (ex?.exists) return { already: true };
      const u = (await users.doc(uid).get()).data() || {};
      try { await ref.set({ eid, uid, name: u.name || '', gender: u.gender || 'm', role: u.role || '', code, at: Date.now() }); }
      catch (e) { if (e.code === 'permission-denied') throw { code: 'checkin/invalid' }; throw e; }
      return {};
    },
    async present(eid) { const q = eid ? fs.collection('checkins').where('eid', '==', eid) : fs.collection('checkins'); return docs(await q.get()); },
    watchPresent(eid, f) { return fs.collection('checkins').where('eid', '==', eid).onSnapshot(q => f(docs(q)), () => f(null)); },
    async attend(id, on) { const F = firebase.firestore.FieldValue; await fs.collection('events').doc(id).update({ attendees: on ? F.arrayUnion(auth.currentUser.uid) : F.arrayRemove(auth.currentUser.uid) }); },
    async tweets() { return docs(await twC.get()).sort((a, b) => b.createdAt - a.createdAt); },
    async addTweet(t) { await twC.add({ ...t, createdAt: Date.now() }); },
    async deleteTweet(id) { await twC.doc(id).delete(); },
  };
}

// ===================== تسريع: تخزين مؤقت للقراءات =====================
// القراءة تنحفظ 30 ثانية، وأي كتابة أو تسجيل دخول/خروج يمسح المخزّن
function withCache(raw) {
  const store = new Map(), TTL = 30000;
  const reads = ['users', 'points', 'stats', 'events', 'tweets', 'publicLeaders', 'announcements'];
  const passthrough = ['mode', 'onAuth', 'watchChat', 'watchPresent', 'present', 'getCheckin'];
  const out = {};
  for (const k of Object.keys(raw)) {
    const v = raw[k];
    if (typeof v !== 'function' || passthrough.includes(k)) { out[k] = v; continue; }
    if (reads.includes(k)) out[k] = (...a) => {
      const key = k + JSON.stringify(a), hit = store.get(key);
      if (hit && Date.now() - hit.t < TTL) return hit.p;
      const p = v(...a); store.set(key, { p, t: Date.now() }); p.catch(() => store.delete(key)); return p;
    };
    else out[k] = async (...a) => { try { return await v(...a); } finally { store.clear(); } };
  }
  out.onAuth = f => raw.onAuth(u => { store.clear(); f(u); });
  out.clearCache = () => store.clear();
  return out;
}

// ===================== الحالة والتوجيه =====================
let api, me = null;
const PAGES = ['home', 'about', 'plan', 'help', 'quiz', 'leaders', 'committees', 'events', 'chat', 'points', 'join', 'profile', 'admin'];
let chatUnsub = null;
let current = 'home';

function route() {
  if (!api) return;
  closeMenu();
  if (location.hash.startsWith('#checkin=')) { handleCheckin(location.hash.slice(9)); return; }
  try { const ck = sessionStorage.getItem('nb-ck'); if (ck && me?.approved) { sessionStorage.removeItem('nb-ck'); handleCheckin(ck); return; } } catch {}
  let p = location.hash.slice(1) || 'home';
  if (!PAGES.includes(p)) p = 'home';
  if (me?.incomplete) p = 'join';
  else if (p === 'join' && me) p = 'profile';
  if (p === 'profile' && !me) p = 'join';
  if (p === 'admin' && !isAdmin(me)) p = me ? 'home' : 'join';
  if (p === 'points' && !me?.approved) p = me ? 'home' : 'join';
  if (p === 'chat' && !me?.approved) p = me ? 'home' : 'join';
  if (p !== 'chat' && chatUnsub) { chatUnsub(); chatUnsub = null; }
  if (p !== 'committees') closeComModal();
  if (p !== 'events') closeEv();
  const changed = p !== current; current = p;
  document.querySelectorAll('.page').forEach(s => s.hidden = s.dataset.page !== p);
  document.querySelectorAll('#links a').forEach(a => a.classList.toggle('on', a.dataset.p === p));
  if (changed) window.scrollTo(0, 0);
  (RENDER[p] || (() => {}))();
}

// وضع «أكمل بياناتك»: نخفي البريد وكلمة المرور ونحفظ البيانات للحساب الحالي
function setCompleteMode(on) {
  const f = $('#upForm'); if (!f) return;
  f.dataset.complete = on ? '1' : '';
  f.querySelector('.cred').hidden = on;
  f.email.required = !on; f.password.required = !on;
  $('#joinTabs').hidden = on; $('#completeNote').hidden = !on;
  if (on) { f.hidden = false; $('#inForm').hidden = true; $('#completeEmail').textContent = me.email || ''; }
  $('#upSubmit').textContent = on ? 'حفظ بياناتي وإكمال التسجيل' : 'إنشاء الحساب';
}
function paintNav() {
  setCompleteMode(!!me?.incomplete);
  $('#navJoin').hidden = !!me && !me.incomplete; $('#navMe').hidden = !me || !!me.incomplete; $('#navAdmin').hidden = !isAdmin(me);
  $('#navPoints').hidden = !me?.approved; $('#navChat').hidden = !me?.approved;
  if (me) $('#navName').textContent = (me.name || 'حسابي').split(' ')[0];
  $('#heroCta').hidden = !!me;
  $('#welcome').textContent = me ? `أهلًا وسهلًا ${(me.name || '').split(' ')[0]} 👋` : 'أهلًا وسهلًا بكم في منصة نادي نبراس';
  $('#twAdd').hidden = !isLead(me); $('#annAdd').hidden = !isLead(me);
  // تنبيه لصاحب الطلب المعلّق
  const pb = $('#pendBar'); pb.hidden = !(me && !me.incomplete && !me.approved);
  if (!pb.hidden) pb.innerHTML = `⏳ طلبك لمنصب <b>${esc(roleName(me))}</b>${me.committee ? ' في ' + esc(cname(me.committee)) : ''} بانتظار اعتماد الإدارة. أول ما يُعتمد تتفعّل لك كل صفحات المنصة.`;
  // عدد الطلبات على زر الإدارة
  if (isAdmin(me)) api.users().then(us => paintPendBadge(us.filter(u => !u.approved).length)).catch(() => {}); else paintPendBadge(0);
}

// ===================== الإحصائيات =====================
// القادة يحسبون الأعداد من قائمة الأعضاء ويحفظونها، والزوار يقرؤونها
// الأعداد محفوظة في stats/club: تزيد مباشرة مع كل تسجيل، والإدارة تعيد حسابها كاملة عند الاعتماد أو الحذف
function calcStats(users) {
  const a = users.filter(u => u.approved), st = { members: a.filter(u => u.role !== 'beneficiary').length, beneficiaries: a.filter(u => u.role === 'beneficiary').length };
  COMMITTEES.forEach(c => st['c_' + c.id] = a.filter(u => u.committee === c.id && u.role !== 'beneficiary').length);
  return st;
}
const comCount = (st, id) => st ? (st['c_' + id] ?? 0) : null;
async function syncStats(users) {
  if (!isLead(me)) return;
  try { const st = calcStats(users), old = await api.stats() || {}; if (Object.keys(st).some(k => old[k] !== st[k])) await api.saveStats(st); } catch {}
}
async function renderStats() {
  const [us, st0, pts, evs] = await Promise.all([
    isLead(me) ? api.users().catch(() => null) : Promise.resolve(null),
    api.stats().catch(() => null), api.points().catch(() => []), api.events().catch(() => []),
  ]);
  let st = st0;
  if (us) { st = calcStats(us); syncStats(us); }
  const today = new Date().toISOString().slice(0, 10);
  const items = [
    ['أعضاء النادي', st ? st.members : '—'],
    ['المستفيدون', st ? st.beneficiaries : '—'],
    ['اللجان', COMMITTEES.length],
    ['إجمالي الفعاليات', evs.length],
  ];
  $('#statsRow').innerHTML = items.map(([l, v]) => `<div class="stat"><b${typeof v === 'number' ? ` data-count="${v}"` : ''}>${typeof v === 'number' ? ar(v) : v}</b><span>${l}</span></div>`).join('');
  countUp($('#statsRow'));
  const total = id => pts.filter(p => p.committee === id).reduce((s, p) => s + (+p.amount || 0), 0);
  const ranked = COMMITTEES.map(c => ({ ...c, n: comCount(st, c.id), pts: total(c.id) })).sort((a, b) => b.pts - a.pts);
  const top = ranked[0]?.pts > 0 ? ranked[0].id : null;
  $('#comStats').innerHTML = ranked.map((c, i) => comCard(c, i, top, 'a')).join('');
}

// ===================== الرئيسية =====================
let twTimer, twIdx = 0, twCount = 0, twPaused = false, twResume;
const TW_EVERY = 6000;
// التغريدات تتحرك لحالها كل 6 ثواني، وتوقف مؤقتًا لما يكون الماوس عليها أو يتفاعل معها أحد
function twAuto() { clearInterval(twTimer); if (twCount > 1) twTimer = setInterval(() => { if (!twPaused && !document.hidden && current === 'home') twGo(twIdx + 1); }, TW_EVERY); }
function twHold(ms) { twPaused = true; clearTimeout(twResume); if (ms) twResume = setTimeout(() => { twPaused = false; }, ms); }
// تضمين التغريدة الرسمي من X (يعرض الصورة والنص والتفاعل)، ولو ما اشتغل يظهر النص الاحتياطي
const statusId = u => (String(u || '').match(/\/status\/(\d+)/) || [])[1] || '';
let twWidgetP;
function loadTwWidgets() {
  if (window.twttr?.widgets) return Promise.resolve(window.twttr);
  return twWidgetP ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://platform.twitter.com/widgets.js'; s.async = true; s.charset = 'utf-8'; s.onload = () => ok(window.twttr); s.onerror = no; document.head.append(s); });
}
async function renderTweets() {
  const list = await api.tweets().catch(() => []);
  twCount = list.length;
  const can = isLead(me);
  const dark = false;
  $('#twTrack').innerHTML = list.length ? list.map(t => {
    const id = statusId(t.url), url = postUrl(t.url) || 'https://x.com/NebrasClub_UQU';
    const fallback = `<div class="who"><img src="assets/img/emblem.webp" alt=""><div>نادي نبراس <span>@NebrasClub_UQU</span></div></div>
        ${t.text ? `<p>${esc(t.text)}</p>` : '<p>اضغط لعرض التغريدة في X</p>'}`;
    return `<article class="tw ${id ? 'embed' : ''}">
      ${id ? `<blockquote class="twitter-tweet" data-lang="ar" data-dnt="true" data-conversation="none" ${dark ? 'data-theme="dark"' : ''}>${fallback}<a href="https://twitter.com/NebrasClub_UQU/status/${id}"></a></blockquote>` : fallback}
      <div class="act">
        <a class="open" href="${esc(url)}" target="_blank" rel="noopener"><svg class="ic" fill="currentColor"><use href="#xl"/></svg>افتح في X</a>
        <span style="font-size:13px;opacity:.75">${fmtDate(t.createdAt)}</span>
        ${can ? `<button class="btn sm del" data-del-tw="${esc(t.id)}">حذف</button>` : ''}
      </div>
    </article>`;
  }).join('') : '<p class="empty" style="flex:1">لا توجد تغريدات بعد.</p>';
  $('#twCtl').hidden = list.length < 2;
  $('#twDots').innerHTML = list.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('');
  twIdx = 0; clearInterval(twTimer);
  if (list.some(t => statusId(t.url))) loadTwWidgets().then(tw => tw.widgets.load($('#twTrack'))).catch(() => {});
  twPaused = false; twAuto();
}
function twGo(i) {
  if (!twCount) return; twIdx = (i + twCount) % twCount;
  const t = $('#twTrack'), el = t.children[twIdx];
  if (el) {
    // نحسب المسافة من مكان التغريدة الفعلي على الشاشة (يشتغل في كل المتصفحات مع الاتجاه العربي)
    const tr = t.getBoundingClientRect(), er = el.getBoundingClientRect();
    const dx = getComputedStyle(t).direction === 'rtl' ? er.right - tr.right : er.left - tr.left;
    t.scrollBy({ left: dx, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  [...$('#twDots').children].forEach((d, k) => d.classList.toggle('on', k === twIdx));
}
function annItem(a, canDel) {
  return `<li><p>${esc(a.text)}</p><div class="meta"><span>${esc(a.authorName)} · ${fmtDate(a.createdAt)}</span>${canDel ? `<button class="btn sm del" data-del-ann="${esc(a.id)}">حذف</button>` : ''}</div></li>`;
}
const canDelAnn = a => isAdmin(me) || (me && a.authorUid === me.uid);
async function renderHomeAnn() {
  const list = await api.announcements('general').catch(() => []);
  $('#annHome').innerHTML = list.length ? list.map(a => annItem(a, canDelAnn(a))).join('') : '<li class="empty">لا توجد إعلانات حاليًا.</li>';
}

// ===================== تبويب الطلاب / الطالبات =====================
const gState = { leaders: null, committees: null, events: null };
function genderTabs(page) {
  const own = me?.approved && !isLead(me) ? (me.gender || 'm') : null;
  if (own) gState[page] = own;
  if (!gState[page]) gState[page] = me?.gender || 'm';
  const g = gState[page];
  return `<div class="tabs gtabs" data-page="${page}" ${own ? 'hidden' : ''} style="max-width:420px;margin:0 auto 22px">
    <button type="button" data-g="m" aria-selected="${g === 'm'}">الطلاب</button><button type="button" data-g="f" aria-selected="${g === 'f'}">الطالبات</button></div>`;
}

// ===================== القادة =====================
function personCard(u) {
  const x = xUrl(u.x), li = liUrl(u.linkedin);
  const pos = roleName(u) + (u.committee ? ' — ' + cname(u.committee) : u.patrol && u.role === 'patrol_leader' ? ' — ' + pname(u.patrol) : '');
  return `<div class="card person"><div class="av">${initial(u.name)}</div><h3>${esc(u.name)}</h3><div class="pos">${esc(pos)}</div>
    ${u.major || u.college ? `<div class="pos" style="font-size:13px">${esc([u.major, u.college].filter(Boolean).join(' · '))}</div>` : ''}
    ${x || li ? `<div class="socials">${x ? `<a href="${esc(x)}" target="_blank" rel="noopener" aria-label="X"><svg class="ic"><use href="#xl" fill="currentColor"/></svg></a>` : ''}${li ? `<a href="${esc(li)}" target="_blank" rel="noopener" aria-label="LinkedIn"><svg class="ic"><use href="#li" fill="currentColor"/></svg></a>` : ''}</div>` : ''}</div>`;
}
const seat = (n, max) => `<span class="seat">${ar(n)} / ${ar(max)}</span>`;
function staffCard(p) {
  return `<div class="card person staff"><div class="av fl" aria-hidden="true">✦</div><div class="pos" style="color:var(--gold);font-weight:700">${esc(p.title)}</div><h3>${esc(p.name)}</h3></div>`;
}
// الأرهط: قائد كل رهط (بعد اعتماده) وعدد أعضائه إذا كانت القائمة متاحة
function patrolsHtml(users, members) {
  const grp = (g, t) => `<div class="pgroup"><h4>${t}</h4><div class="plist">${PATROLS.filter(p => p.g === g).map(p => {
    const ld = users.find(u => u.role === 'patrol_leader' && u.patrol === p.id && u.approved);
    const n = members ? members.filter(u => u.patrol === p.id && u.approved).length : null;
    return `<div class="patrol"><b>${esc(p.name)}</b><span>${ld ? esc(ld.name) : '<i class="muted">لم يُعتمد القائد بعد</i>'}</span>${n === null ? '' : `<small class="muted">${n} ${memberWord(n)}</small>`}</div>`;
  }).join('')}</div></div>`;
  return `<div class="patrols">${grp('m', 'أرهط الطلاب')}${grp('f', 'أرهط الطالبات')}</div>`;
}
// الهيكل التنظيمي المعتمد للنادي (يعدَّل هنا). القسم بدون اسم يظهر «شاغر».
const ORG = {
  presidency: [['رئيسة النادي', 'أصايل العتيبي'], ['النائب الأول', 'غلا العتيبي'], ['النائب الثاني', 'المثنى إسماعيل وتره']],
  committees: [
    { id: 'pr', head: ['رئيس اللجنة', 'عبدالرحمن العمودي'], sections: [['قسم الإعلام', ''], ['قسم الرعايات والشراكات', 'أثير علي'], ['قسم الخدمة المجتمعية', '']] },
    { id: 'quality', head: ['رئيسة اللجنة', 'شذى'], sections: [['قسم الجودة الأكاديمية والأنشطة اللاصفية', 'حسناء الفهمي'], ['قسم الصحة النفسية والاجتماعية', 'روان الذيابي'], ['قسم المواطنة والانتماء', 'محمد العتيبي']] },
    { id: 'hr', head: ['رئيسة اللجنة', 'رغد العويضي'], sections: [['قسم القبول والتسجيل والعضوية', 'بسمة الزهراني'], ['قسم التقارير والشهادات والسجلات الإدارية', ''], ['قسم التطوير والتدريب', 'بيان الهذلي']] },
    { id: 'comp', head: ['رئيس اللجنة', 'أصيل'], sections: [['قسم التخطيط والتنظيم', ''], ['قسم إدارة المشاركة', 'حسناء الفهمي'], ['قسم التنسيق والتجهيز', 'أثير علي'], ['قسم التقييم والتوثيق', '']] },
  ],
};
const orgRow = ([role, name], cls = '') => `<li class="org-r ${cls}"><span class="org-role">${esc(role)}</span><span class="org-name ${name ? '' : 'vacant'}">${name ? esc(name) : 'شاغر'}</span></li>`;
function renderLeaders() {
  const box = $('#leadersBox');
  const vac = ORG.committees.reduce((n, c) => n + c.sections.filter(s => !s[1]).length, 0);
  let html = `<h3 class="group-t">المستشارون</h3><div class="people p3">${STAFF.map(staffCard).join('')}</div>`;
  html += `<div class="org-pres card"><h3>رئاسة النادي</h3><ul class="org-list org-trio">${ORG.presidency.map(r => orgRow(r, 'lead')).join('')}</ul></div>`;
  html += `<div class="org-grid">${ORG.committees.map(c => `<div class="card org-c"><h3>${esc(cname(c.id))}</h3>
    <ul class="org-list">${orgRow(c.head, 'lead')}${c.sections.map(r => orgRow(r)).join('')}</ul></div>`).join('')}</div>`;
  if (vac) html += `<p class="org-note">فيه ${ar(vac)} أقسام شاغرة حاليًا. مهتم تنضم لأحدها؟ <a href="#join">سجّل في النادي</a> وتواصل مع رئيس اللجنة.</p>`;
  box.innerHTML = html;
}

// ===================== اللجان والنقاط =====================
let openCom = null, comG = 'm', comMembers = [], openGive = null;
const memberWord = n => n === 1 ? 'عضو' : n === 2 ? 'عضوان' : n >= 3 && n <= 10 ? 'أعضاء' : 'عضو';
const pointWord = n => Math.abs(n) >= 3 && Math.abs(n) <= 10 ? 'نقاط' : 'نقطة';
function comCard(c, i, top, tag) {
  const attrs = tag === 'a' ? `href="#committees"` : `type="button" data-open="${c.id}" aria-expanded="${c.id === openCom}"`;
  return `<${tag} class="card ccard ${c.id === top ? 'top' : ''} ${tag === 'button' && c.id === openCom ? 'open' : ''}" ${attrs}>
      ${c.id === top ? '<span class="first">الأولى</span>' : ''}
      <span class="cic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="16.5" cy="9" r="2.6"/><path d="M15.5 14.2c2.4-.2 4.3 1.3 5 4.3"/></svg></span>
      <h3>${esc(c.name)}</h3>
      <div class="cnum">${c.n === null ? '' : `<span><b>${ar(c.n)}</b> ${memberWord(c.n)}</span>`}<span class="p"><b>${ar(c.pts)}</b> ${pointWord(c.pts)}</span></div>
    </${tag}>`;
}
async function renderCommittees() {
  const box = $('#comBox');
  if (!box.children.length) box.innerHTML = skel(4);
  // نجيب كل البيانات مع بعض بدل وحدة ورا الثانية
  const [pts, members] = await Promise.all([
    api.points().catch(() => []),
    me?.approved ? api.users().catch(() => null) : Promise.resolve(null),
  ]);
  if (members) syncStats(members);
  const [st, pubLeaders] = members ? [null, []] : await Promise.all([api.stats().catch(() => null), api.publicLeaders().catch(() => [])]);
  const total = id => pts.filter(p => p.committee === id).reduce((s, p) => s + (+p.amount || 0), 0);
  const inCom = id => (members || []).filter(u => u.committee === id && u.approved && u.role !== 'beneficiary');
  const ranked = COMMITTEES.map(c => ({ ...c, pts: total(c.id), n: members ? inCom(c.id).length : comCount(st, c.id) })).sort((a, b) => b.pts - a.pts);
  const top = ranked[0]?.pts > 0 ? ranked[0].id : null;
  let html = `<div class="ccards">${ranked.map((c, i) => comCard(c, i, top, 'button')).join('')}</div>`;
  if (!me) html += '<div class="card pad section" style="text-align:center"><p>تفاصيل اللجان وأعضاؤها وإعلاناتها لأعضاء النادي.</p><a class="btn" href="#join">سجّل دخولك</a></div>';
  else if (!me.approved) html += '<p class="empty section">طلبك بانتظار اعتماد رئيس النادي، وبعدها تقدر تفتح تفاصيل اللجان.</p>';
  else html += '<p class="muted section" style="text-align:center">اضغط على أي لجنة عشان تشوف أعضاءها وإعلاناتها.</p>';
  box.innerHTML = html;

  // تفاصيل اللجنة تفتح في نافذة فوق الصفحة مباشرة
  if (!openCom || !me?.approved) return closeComModal(true);
  const c = COMMITTEES.find(x => x.id === openCom);
  const all = inCom(c.id).sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
  const byG = g => all.filter(u => (u.gender || 'm') === g);
  const list = byG(comG); comMembers = all;
  const canPost = isAdmin(me) || (isLead(me) && me.committee === c.id);
  const anns = await api.announcements(c.id).catch(() => []);
  const modal = $('#comModal');
  $('#comModalBody').innerHTML = `
    <div class="com-h"><h3 id="comModalT">${esc(c.name)}</h3><span class="count">${ar(total(c.id))} ${pointWord(total(c.id))} · ${ar(all.length)} ${memberWord(all.length)}</span></div>
    <div class="com-b">
      <div>
        <div class="tabs gsw" role="tablist">
          <button type="button" data-cg="m" aria-selected="${comG === 'm'}">الطلاب (${ar(byG('m').length)})</button>
          <button type="button" data-cg="f" aria-selected="${comG === 'f'}">الطالبات (${ar(byG('f').length)})</button>
        </div>
        <ul class="names">${list.map(u => { const mp = memberPoints(pts, u.uid), can = canGive(me, u);
          const hist = pts.filter(p => p.uid === u.uid).sort((a, b) => b.createdAt - a.createdAt);
          return `<li class="mrow">${can ? `<button type="button" class="mname" data-give="${esc(u.uid)}" aria-expanded="false" title="إضافة أو حذف نقاط">${esc(u.name)}</button>` : `<span class="mname-s">${esc(u.name)}</span>`}
          <span class="badge ${LEAD.includes(u.role) ? 'lead' : ''}">${esc(roleName(u))}</span>
          <span class="mpts" title="نقاط العضو"><b>${mp}</b> ن</span>
          ${can ? `<div class="give-p" data-give-panel="${esc(u.uid)}" hidden>
            <form class="give-f" data-give-form="${esc(u.uid)}"><input name="amount" type="number" min="-100" max="100" step="1" value="1" class="ltr" aria-label="عدد النقاط" required><input name="reason" maxlength="80" placeholder="السبب، مثال: تنظيم فعالية" aria-label="السبب" required><button class="btn sm gold">إضافة</button></form>
            <ul class="hist">${hist.map(p => `<li><span><b class="${p.amount < 0 ? 'neg' : ''}">${p.amount > 0 ? '+' : ''}${p.amount}</b> ${esc(p.reason)} <small class="muted">· ${esc(p.by || '')} · ${fmtDate(p.createdAt)}</small></span>${canDelPt(me, p) ? `<button type="button" class="btn sm del" data-del-pt="${esc(p.id)}">حذف</button>` : ''}</li>`).join('') || '<li class="muted">ما له نقاط مسجّلة.</li>'}</ul>
          </div>` : ''}</li>`; }).join('') || `<li class="muted">لا يوجد ${GROUPS[comG]} في هذه اللجنة بعد</li>`}</ul>
      </div>
      <div><p class="sub-t">إعلانات اللجنة</p><ul class="ann">${anns.map(a => annItem(a, canDelAnn(a))).join('') || '<li class="empty">لا توجد إعلانات.</li>'}</ul>
      ${canPost ? `<details class="add"><summary>إعلان جديد للجنة</summary><form data-com="${esc(c.id)}"><textarea name="text" required maxlength="600" aria-label="نص الإعلان"></textarea><button class="btn">نشر</button></form></details>` : ''}</div>
    </div>`;
  if (openGive) { const pn = document.querySelector(`[data-give-panel="${CSS.escape(openGive)}"]`); if (pn) { pn.hidden = false; document.querySelector(`[data-give="${CSS.escape(openGive)}"]`)?.setAttribute('aria-expanded', 'true'); } openGive = null; }
  if (modal.hidden) { modal.hidden = false; document.body.classList.add('noscroll'); $('#comModalX').focus(); }
}
function closeComModal(silent) {
  const m = $('#comModal'); if (m.hidden) return;
  m.hidden = true; document.body.classList.remove('noscroll');
  if (!silent) { openCom = null; document.querySelectorAll('.ccard.open').forEach(c => { c.classList.remove('open'); c.setAttribute('aria-expanded', 'false'); }); }
}

// ===================== الفعاليات =====================
// استيراد فعاليات البرنامج القادمة (من plan.js) لقائمة التسجيل — للرئيس والنائب فقط
function planMissing(list, today) {
  const have = new Set(list.map(e => e.planKey || (e.title + '|' + e.date)));
  return (window.NEBRAS_PLAN || []).filter(p => !p.done && /^\d{4}-\d\d-\d\d$/.test(p.date) && p.date >= today)
    .map(p => ({ p, key: p.date + '|' + p.t })).filter(x => !have.has(x.key) && !have.has(x.p.t.slice(0, 80) + '|' + x.p.date));
}
function paintPlanImport(list, today) {
  const box = $('#evImport'); if (!box) return;
  const miss = isAdmin(me) ? planMissing(list, today) : [];
  box.hidden = !miss.length; if (!miss.length) return;
  $('#evImpN').textContent = ar(miss.length);
  $('#evImpBtn').onclick = e => busy(e.currentTarget, async () => {
    let n = 0;
    try {
      for (const { p, key } of miss) {
        await api.addEvent({ title: p.t.slice(0, 80), date: p.date, time: (p.time || '').slice(0, 30), place: (p.place || '').slice(0, 120), audience: p.aud === 'f' ? 'f' : 'all', committee: '', desc: (p.desc || '').slice(0, 500), by: me.uid, needVol: false, volNeeded: 0, comRoles: {}, planKey: key });
        n++;
      }
      toast('تمت إضافة ' + ar(n) + ' فعالية');
    } catch (e2) { toast((n ? 'انضاف ' + ar(n) + ' وتوقف: ' : '') + errMsg(e2), true); }
    renderEvents();
  });
}
async function renderEvents() {
  const box = $('#evBox'); box.innerHTML = skel(3, 'sk-row');
  $('#evAdd').hidden = !isLead(me);
  const list = await api.events().catch(() => []);
  let people = [];
  if (isLead(me)) { try { people = await api.users(); } catch {} }
  const nameOf = uid => people.find(u => u.uid === uid)?.name || '';
  const today = new Date().toISOString().slice(0, 10);
  paintPlanImport(list, today);
  const up = list.filter(e => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)), past = list.filter(e => e.date < today).sort((a, b) => b.date.localeCompare(a.date));
  // المتطوعون: عدد مطلوب، والعضو يتطوّع بنفسه لين يكتمل العدد
  const volHtml = e => {
    if (!e.needVol || !e.volNeeded) return '';
    const v = e.volunteers || [], n = v.length, full = n >= e.volNeeded, mine = v.includes(me?.uid);
    const can = me?.approved && me.role !== 'beneficiary' && e.date >= today && (e.audience === 'all' || e.audience === (me.gender || 'm'));
    const names = isLead(me) && n ? `<details class="vnames"><summary>أسماء المتطوعين</summary><p>${v.map(id => esc(nameOf(id) || 'عضو')).join('، ')}</p></details>` : '';
    return `<div class="vol"><div class="vol-h"><span>🙋 المتطوعون <b>${n} / ${e.volNeeded}</b></span>${full ? '<span class="badge lead">اكتمل العدد</span>' : `<span class="muted">باقي ${e.volNeeded - n}</span>`}</div>
      <div class="vbar"><i style="width:${Math.min(100, Math.round(n / e.volNeeded * 100))}%"></i></div>
      ${can && (mine || !full) ? `<button class="btn sm ${mine ? 'ghost' : ''}" data-vol="${esc(e.id)}" data-on="${mine ? 0 : 1}">${mine ? 'إلغاء التطوّع' : 'أتطوّع'}</button>` : ''}${names}</div>`;
  };
  // دور كل لجنة في الفعالية
  const rolesHtml = e => {
    const r = e.comRoles || {}, ks = COMMITTEES.filter(c => (r[c.id] || '').trim());
    return ks.length ? `<div class="croles"><p class="sub-t">أدوار اللجان</p>${ks.map(c => `<div class="crole"><b>${esc(c.name)}</b><span>${esc(r[c.id])}</span></div>`).join('')}</div>` : '';
  };
  const head = e => {
    const d = new Date(e.date + 'T00:00');
    const aud = e.audience === 'm' ? 'للطلاب' : e.audience === 'f' ? 'للطالبات' : 'للجميع';
    return { d, date: `<div class="ev-d"><b>${ar(d.getDate())}</b><span>${d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { month: 'long' })}</span></div>`,
      meta: `<div class="ev-m">${e.time ? `<span>🕒 ${esc(e.time)}</span>` : ''}${e.place ? `<span>📍 ${esc(e.place)}</span>` : ''}<span class="badge">${aud}</span>${e.committee ? `<span class="badge">${esc(cname(e.committee))}</span>` : ''}</div>` };
  };
  // البطاقة في القائمة مختصرة، والضغط عليها يفتح كل التفاصيل
  const card = e => {
    const h = head(e), n = (e.attendees || []).length, v = (e.volunteers || []).length;
    const nr = COMMITTEES.filter(c => ((e.comRoles || {})[c.id] || '').trim()).length;
    return `<article class="card ev ev-click" data-ev-open="${esc(e.id)}" tabindex="0" role="button" aria-label="تفاصيل ${esc(e.title)}">${h.date}
      <div class="ev-b"><h3>${esc(e.title)}</h3>${h.meta}
      ${e.desc ? `<p class="ev-short">${esc(e.desc)}</p>` : ''}
      <div class="ev-sum"><span>👥 ${ar(n)} مسجّل</span>${e.needVol && e.volNeeded ? `<span>🙋 ${ar(v)} / ${ar(e.volNeeded)} متطوع</span>` : ''}${nr ? `<span>📋 مهام ${ar(nr)} ${nr > 2 ? 'لجان' : nr === 2 ? 'لجنتين' : 'لجنة'}</span>` : ''}<b class="ev-more">التفاصيل ←</b></div></div></article>`;
  };
  const full = e => {
    const h = head(e), going = (e.attendees || []).includes(me?.uid), n = (e.attendees || []).length;
    const canGo = me?.approved && (e.audience === 'all' || e.audience === (me.gender || 'm')) && e.date >= today;
    const goers = isLead(me) && n ? `<details class="vnames"><summary>أسماء المسجّلين</summary><p>${e.attendees.map(id => esc(nameOf(id) || 'عضو')).join('، ')}</p></details>` : '';
    return `<div class="ev ev-full">${h.date}<div class="ev-b"><h3 id="evModalT">${esc(e.title)}</h3>${h.meta}</div></div>
      ${e.desc ? `<div class="ev-desc"><p class="sub-t">عن الفعالية</p><p>${esc(e.desc)}</p></div>` : ''}
      ${me?.approved ? `<div class="tasks" id="evTasks" data-eid="${esc(e.id)}"><p class="sub-t">📋 مهام الفعالية</p><p class="muted">جاري التحميل…</p></div>` : ''}
      ${volHtml(e)}
      ${rolesHtml(e)}
      <div class="ev-a"><span class="muted" style="font-size:14px">${ar(n)} مسجّل</span>
      ${canGo ? `<button class="btn sm ${going ? 'ghost' : 'gold'}" data-go="${esc(e.id)}" data-on="${going ? 0 : 1}">${going ? 'إلغاء التسجيل' : 'سأحضر'}</button>` : ''}
      ${isLead(me) ? `<button class="btn sm del" data-del-ev="${esc(e.id)}">حذف</button>` : ''}</div>${goers}
      ${isLead(me) ? `<div class="ck"><div><p class="sub-t">تسجيل الحضور بالكود</p><p class="muted">اعرض الكود على شاشة أو جوال، والحاضرين يمسحونه بالكاميرا ويتسجّل حضورهم مباشرة.</p><p class="ck-n" id="ckN"></p></div><button class="btn sm gold" data-qr="${esc(e.id)}">عرض كود الحضور</button></div>` : ''}`;
  };
  evView = { list, full };
  box.innerHTML = `<h3 class="group-t">القادمة</h3>${up.map(card).join('') || '<p class="empty">لا توجد فعاليات قادمة.</p>'}${past.length ? `<h3 class="group-t">السابقة</h3>${past.map(card).join('')}` : ''}`;
  if (openEv) showEv(openEv);
  tkBadges();
}
let evView = null, openEv = null;
function showEv(id) {
  const e = evView?.list.find(x => x.id === id), m = $('#evModal');
  if (!e) { closeEv(); return; }
  openEv = id; $('#evModalBody').innerHTML = evView.full(e); tkLoad(e);
  if (isLead(me)) api.present(id).then(l => { const n = $('#ckN'); if (n && openEv === id) n.textContent = l.length ? '✅ حضر ' + ar(l.length) + (l.length > 2 && l.length < 11 ? ' أشخاص' : ' شخص') : 'ما سجّل أحد حضوره للحين'; }).catch(() => {});
  if (m.hidden) { m.hidden = false; document.body.classList.add('noscroll'); $('#evModalX').focus(); }
}
function closeEv() { const m = $('#evModal'); openEv = null; if (m.hidden) return; m.hidden = true; document.body.classList.remove('noscroll'); }
const TK_CLUB = 'nebras', TK_CLUB_AR = 'نادي نبراس';
const TK_UNITS = ORG.committees.map(c => ({ id: c.id, sections: c.sections.map(s => s[0]) }));
// توزيع أنواع المهام على اللجان والأقسام
function TK_ROLE(role, e) {
  const t = (e.title || '') + ' ' + (e.desc || '');
  return {
    plan: ['comp', 'قسم التخطيط والتنظيم'],
    partner: ['pr', 'قسم الرعايات والشراكات'],
    logistics: ['comp', 'قسم التنسيق والتجهيز'],
    volunteers: ['comp', 'قسم إدارة المشاركة'],
    survey: ['comp', 'قسم التقييم والتوثيق'],
    media: ['pr', 'قسم الإعلام'],
    register: ['hr', 'قسم القبول والتسجيل والعضوية'],
    certs: ['hr', 'قسم التقارير والشهادات والسجلات الإدارية'],
    report: ['hr', 'قسم التقارير والشهادات والسجلات الإدارية'],
    content: ['quality', /وطن|تأسيس|انتماء|هوية|مواطن/.test(t) ? 'قسم المواطنة والانتماء' : /اختبار|أكاديم|دراس|ابدأها|مهار/.test(t) ? 'قسم الجودة الأكاديمية والأنشطة اللاصفية' : 'قسم الصحة النفسية والاجتماعية'],
  }[role];
}

// ===================== مهام الفعاليات =====================
// كل فعالية لها مهام موزّعة على اللجان والأقسام، بموعد تسليم، وقائد اللجنة يعلّم «تمّت»
const TK_TODAY = () => new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10);
const tkAdd = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const tkDays = iso => Math.round((new Date(iso + 'T12:00:00Z') - new Date(TK_TODAY() + 'T12:00:00Z')) / 864e5);
const tkFmt = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const tkSecs = c => (TK_UNITS.find(u => u.id === c)?.sections || []);
const tkCName = c => COMMITTEES.find(x => x.id === c)?.name || c;

// قوالب المهام الأساسية (الأيام نسبةً لتاريخ الفعالية)
function tkTemplate(e) {
  const t = (e.title || '') + ' ' + (e.desc || ''), place = e.place || '';
  const online = /عن ?بُ?عد|webex|zoom|زوم|منصة x|بث/i.test(place);
  const greet = /^(عيد|يوم التأسيس|اليوم الوطني|يوم العلم|جرعة)/.test((e.title || '').trim()) || (!place && /عيد|تأسيس|تهنئة/.test(t));
  const visit = /زيارة|رحلة|جولة|مخيم|معسكر/.test(t);
  const L = [];
  const T = (role, title, off) => { const u = TK_ROLE(role, e); L.push({ committee: u[0], section: u[1] || '', title, off }); };
  if (greet) {
    T('media', 'تصميم بطاقة/تغريدة المناسبة واعتمادها', -5);
    T('media', 'نشر التهنئة على X والواتساب في وقتها', 0);
    return L;
  }
  T('plan', 'إعداد خطة الفعالية والبرنامج الزمني وتوزيع الأدوار', -14);
  T('partner', visit ? 'مخاطبة الجهة المستضيفة وأخذ الموافقة الرسمية' : 'التنسيق مع المتحدثين والجهات المشاركة وتأكيد حضورهم', -12);
  if (visit) T('logistics', 'حجز النقل وتحديد نقطة التجمّع ووقت الانطلاق', -7);
  else if (online) T('logistics', 'تجهيز رابط البث واختباره (الصوت والعرض)', -2);
  else T('logistics', 'حجز المكان وطلب التجهيزات (صوت، شاشة، طاولات)', -10);
  T('content', 'إعداد المحتوى والمواد (عرض، مطويات، أسئلة، هدايا)', -5);
  T('media', 'تصميم إعلان الفعالية واعتماده', -7);
  T('media', 'نشر الإعلان على X والواتساب', -5);
  T('register', 'فتح نموذج التسجيل ومتابعة أعداد المسجّلين', -5);
  T('volunteers', 'حصر المتطوعين وتوزيعهم على المهام', -3);
  if (!online) T('logistics', visit ? 'تنظيم التجمّع والانطلاق والتأكد من الحضور يوم الرحلة' : 'تجهيز المكان واستقبال الحضور يوم الفعالية', 0);
  T('media', 'التغطية والتصوير يوم الفعالية', 0);
  T('media', 'نشر تغريدة ختام الفعالية مع الصور', 1);
  T('survey', 'إرسال استبيان التقييم وتوثيق الأثر والأرقام', 2);
  T('certs', 'إصدار شهادات الشكر للمتطوعين والمشاركين', 3);
  T('report', 'رفع تقرير الفعالية', 4);
  return L;
}

// طبقة البيانات: Firebase أو تخزين محلي في الوضع التجريبي
const TK = (() => {
  const live = () => api?.mode === 'live' && window.firebase?.apps?.length;
  const col = () => firebase.firestore().collection('tasks');
  const K = TK_CLUB + '-demo-tasks';
  const ld = () => { try { return JSON.parse(localStorage.getItem(K)) || []; } catch { return []; } };
  const sv = l => { try { localStorage.setItem(K, JSON.stringify(l)); } catch {} };
  return {
    async list(eid) {
      if (live()) { const s = await col().where('eid', '==', eid).get(); return s.docs.map(d => ({ id: d.id, ...d.data() })); }
      return ld().filter(t => t.eid === eid);
    },
    async all() {
      if (live()) { const s = await col().get(); return s.docs.map(d => ({ id: d.id, ...d.data() })); }
      return ld();
    },
    async add(list) {
      if (live()) { const b = firebase.firestore().batch(); list.forEach(t => b.set(col().doc(), t)); await b.commit(); return; }
      const l = ld(); list.forEach(t => l.push({ id: 't' + Date.now() + Math.random().toString(36).slice(2, 6), ...t })); sv(l);
    },
    async set(id, p) { if (live()) return col().doc(id).update(p); const l = ld(), t = l.find(x => x.id === id); Object.assign(t, p); sv(l); },
    async del(id) { if (live()) return col().doc(id).delete(); sv(ld().filter(x => x.id !== id)); },
  };
})();

const tkCanManage = () => isLead(me);
const tkCanDone = t => !!me?.approved && (isAdmin(me) || (me.committee === t.committee && (['leader', 'deputy'].includes(me.role) || (me.role === 'section' && (!t.section || me.section === t.section)))));
let tkCache = { eid: null, list: [] }, tkAll = null; const tkOpen = new Set();

function tkWa(e, ts) {
  const lines = [`*مهام ${TK_CLUB_AR}* 📋`, `📌 الفعالية: ${e.title}`, `🗓️ ${tkFmt(e.date)}${e.place ? ' — ' + e.place : ''}`, ''];
  let lastU = '';
  ts.forEach(t => {
    const u = tkCName(t.committee) + (t.section ? ' / ' + t.section : '');
    if (u !== lastU) { lines.push(`🧩 *${u}*`); lastU = u; }
    lines.push(`${t.done ? '✅' : '▫️'} ${t.title} — ⏰ قبل ${tkFmt(t.due)}`);
  });
  lines.push('', `للمتابعة وتعليم المهمة «تمّت»: ${location.origin}/#events`);
  return 'https://wa.me/?text=' + encodeURIComponent(lines.join('\n'));
}

function tkDue(t) {
  if (t.done) return `<span class="tk-due ok">تمّت</span>`;
  const n = tkDays(t.due);
  const cls = n < 0 ? 'late' : n <= 2 ? 'soon' : '';
  const txt = n < 0 ? `متأخرة ${ar(-n)} يوم` : n === 0 ? 'اليوم' : n === 1 ? 'بكرة' : `باقي ${ar(n)} يوم`;
  return `<span class="tk-due ${cls}" title="${esc(tkFmt(t.due))}">⏰ ${esc(tkFmt(t.due))} · ${txt}</span>`;
}

function tkPaint(e) {
  const box = document.getElementById('evTasks'); if (!box || box.dataset.eid !== e.id) return;
  const ts = tkCache.list.slice().sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : (a.order || 0) - (b.order || 0)));
  const done = ts.filter(t => t.done).length, pct = ts.length ? Math.round(done / ts.length * 100) : 0;
  const groups = COMMITTEES.map(c => ({ c, ts: ts.filter(t => t.committee === c.id) })).filter(g => g.ts.length);
  const mine = me?.committee ? ts.filter(t => t.committee === me.committee && !t.done && (me.role !== 'section' || !t.section || t.section === me.section)) : [];
  const head = `<div class="tk-head"><p class="sub-t">📋 مهام الفعالية</p>${ts.length ? `<span class="tk-n">${ar(done)} من ${ar(ts.length)} تمّت</span>` : ''}</div>
    ${ts.length ? `<div class="tk-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>` : ''}`;
  const row = t => `<li class="tk ${t.done ? 'done' : ''}">
      <label class="tk-c"><input type="checkbox" data-tk-done="${esc(t.id)}" ${t.done ? 'checked' : ''} ${tkCanDone(t) ? '' : 'disabled'} aria-label="تمّت: ${esc(t.title)}"><span class="tk-t">${esc(t.title)}</span></label>
      <div class="tk-m">${t.section ? `<span class="tk-s">${esc(t.section.replace(/^قسم\s*/, ''))}</span>` : ''}${tkDue(t)}${t.done && t.doneByName ? `<span class="tk-by">✔ ${esc(t.doneByName)}</span>` : ''}
        <a class="tk-wa" href="${tkWa(e, [t])}" target="_blank" rel="noopener" title="أرسل المهمة واتساب">واتساب</a>
        ${tkCanManage() ? `<button type="button" class="tk-x" data-tk-del="${esc(t.id)}" title="حذف المهمة" aria-label="حذف المهمة">×</button>` : ''}</div></li>`;
  const body = groups.map(g => `<details class="tk-g" data-tk-c="${g.c.id}" ${tkOpen.has(e.id + g.c.id) || me?.committee === g.c.id || groups.length <= 2 ? 'open' : ''}>
      <summary><i class="tk-chev">‹</i><b>${esc(g.c.name)}</b><span>${ar(g.ts.filter(t => t.done).length)}/${ar(g.ts.length)}</span>
        <a class="tk-wa" href="${tkWa(e, g.ts)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">إرسال مهام اللجنة واتساب</a></summary>
      <ul>${g.ts.map(row).join('')}</ul></details>`).join('');
  const empty = !ts.length ? `<p class="muted">ما فيه مهام لهذي الفعالية للحين.${tkCanManage() ? '' : ' بتنزل أول ما يضيفها القادة.'}</p>` : '';
  const comOpts = COMMITTEES.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  const add = tkCanManage() ? `<div class="tk-acts">
      ${!ts.length ? `<button type="button" class="btn sm gold" data-tk-gen="${esc(e.id)}">⚡ توليد المهام الأساسية للفعالية</button>` : ''}
      ${ts.length ? `<a class="btn sm ghost" href="${tkWa(e, ts)}" target="_blank" rel="noopener">إرسال كل المهام واتساب</a>` : ''}
      <details class="tk-add"><summary class="btn sm ghost">➕ إضافة مهمة</summary>
        <form class="tk-form" data-tk-form="${esc(e.id)}">
          <label>المهمة<input name="title" required maxlength="140" placeholder="مثال: طباعة المطويات"></label>
          <div class="row2"><label>اللجنة<select name="committee" required>${comOpts}</select></label>
          <label ${tkSecs(COMMITTEES[0].id).length ? '' : 'hidden'}>القسم<select name="section"></select></label></div>
          <label>آخر موعد<input type="date" name="due" required value="${esc(tkAdd(e.date, -3) < TK_TODAY() ? TK_TODAY() : tkAdd(e.date, -3))}"></label>
          <button class="btn sm gold">إضافة</button></form></details></div>` : '';
  box.innerHTML = head + (mine.length && !isAdmin(me) ? `<p class="tk-mine">عند لجنتك ${ar(mine.length)} ${mine.length > 2 && mine.length < 11 ? 'مهام' : 'مهمة'} باقية 👇</p>` : '') + empty + body + add;
  box.querySelectorAll('.tk-form').forEach(tkSyncSec);
}
function tkSyncSec(f) {
  const s = tkSecs(f.committee.value), sel = f.section, w = sel.closest('label');
  w.hidden = !s.length; sel.innerHTML = '<option value="">اللجنة كاملة</option>' + s.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
}
async function tkLoad(e) {
  const box = document.getElementById('evTasks'); if (!box) return;
  try { tkCache = { eid: e.id, list: await TK.list(e.id) }; tkPaint(e); }
  catch (err) { if (err?.code === 'permission-denied') { box.remove(); return; } box.innerHTML = '<p class="sub-t">📋 مهام الفعالية</p><p class="muted">تعذّر تحميل المهام.</p>'; console.warn(err); }
}
const tkEv = () => evView?.list.find(x => x.id === openEv);
async function tkGenerate(e) {
  const today = TK_TODAY(), now = Date.now();
  const list = tkTemplate(e).map((t, i) => {
    let due = tkAdd(e.date, t.off); if (due < today && e.date >= today) due = t.off < 0 ? today : due;
    return { eid: e.id, etitle: e.title || '', edate: e.date, committee: t.committee, section: t.section, title: t.title, due, done: false, doneBy: '', doneByName: '', doneAt: 0, by: me?.uid || '', createdAt: now, order: i };
  });
  await TK.add(list); tkAll = null; return list.length;
}
document.addEventListener('toggle', ev => { const d = ev.target; if (!d.matches?.('.tk-g') || !openEv) return; const k = openEv + d.dataset.tkC; d.open ? tkOpen.add(k) : tkOpen.delete(k); }, true);
function tkRefreshBadges() { tkAll = null; document.querySelectorAll('.tk-badge').forEach(x => x.remove()); tkBadges(); }
document.addEventListener('click', async ev => {
  const g = ev.target.closest('[data-tk-gen]'), d = ev.target.closest('[data-tk-del]');
  if (!g && !d) return;
  const e = tkEv(); if (!e) return;
  try {
    if (g) { g.disabled = true; const n = await tkGenerate(e); toast(`تمت إضافة ${ar(n)} مهمة موزّعة على اللجان`); }
    else { if (d.dataset.sure !== '1') { d.dataset.sure = '1'; d.textContent = 'متأكد؟'; return; } await TK.del(d.dataset.tkDel); tkAll = null; }
    tkLoad(e); tkRefreshBadges();
  } catch (err) { toast(errMsg(err), true); if (g) g.disabled = false; }
});
document.addEventListener('change', async ev => {
  const f = ev.target.closest('.tk-form'); if (f && ev.target.name === 'committee') { tkSyncSec(f); return; }
  const c = ev.target.closest('[data-tk-done]'); if (!c) return;
  const e = tkEv(), on = c.checked; c.disabled = true;
  try { await TK.set(c.dataset.tkDone, { done: on, doneBy: on ? me.uid : '', doneByName: on ? (me.name || '') : '', doneAt: on ? Date.now() : 0 }); tkAll = null; toast(on ? 'تم ✔ أحسنتم' : 'رجعت المهمة غير منجزة'); }
  catch (err) { toast(errMsg(err), true); c.checked = !on; }
  if (e) { tkLoad(e); tkRefreshBadges(); }
});
document.addEventListener('submit', async ev => {
  const f = ev.target.closest('.tk-form'); if (!f) return; ev.preventDefault();
  const e = tkEv(); if (!e) return; const b = f.querySelector('button'); b.disabled = true;
  try {
    await TK.add([{ eid: e.id, etitle: e.title || '', edate: e.date, committee: f.committee.value, section: f.section.value || '', title: f.title.value.trim().slice(0, 140), due: f.due.value, done: false, doneBy: '', doneByName: '', doneAt: 0, by: me.uid, createdAt: Date.now(), order: 99 }]);
    toast('تمت إضافة المهمة'); tkLoad(e); tkRefreshBadges();
  } catch (err) { toast(errMsg(err), true); b.disabled = false; }
});
// شارة تقدّم المهام على كروت الفعاليات
async function tkBadges() {
  if (!me?.approved) return;
  try { tkAll ||= await TK.all(); } catch { return; }
  document.querySelectorAll('[data-ev-open]').forEach(card => {
    const ts = tkAll.filter(t => t.eid === card.dataset.evOpen); if (!ts.length) return;
    const sum = card.querySelector('.ev-sum'); if (!sum || sum.querySelector('.tk-badge')) return;
    const dn = ts.filter(t => t.done).length, late = ts.filter(t => !t.done && tkDays(t.due) < 0).length;
    const s = document.createElement('span'); s.className = 'tk-badge' + (late ? ' late' : dn === ts.length ? ' ok' : '');
    s.textContent = `📋 ${ar(dn)}/${ar(ts.length)} مهمة` + (late ? ` · ${ar(late)} متأخرة` : '');
    sum.insertBefore(s, sum.querySelector('.ev-more'));
  });
}


// ===================== الحساب =====================
function renderProfile() {
  if (!me) return;
  const f = $('#meForm');
  f.name.value = me.name || ''; f.x.value = me.x || ''; f.linkedin.value = me.linkedin || ''; f.major.value = me.major || '';
  setCollege(f, me.college || '');
  if (me.approved && me.role !== 'beneficiary') api.points().then(p => { const n = memberPoints(p, me.uid); $('#myPts').innerHTML = `نقاطي: <b>${ar(n)}</b> ${pointWord(n)}`; $('#myPts').hidden = false; }).catch(() => {}); else $('#myPts').hidden = true;
  $('#meLine').innerHTML = `${GENDERS[me.gender || 'm']} · ${esc(roleName(me))}${me.committee ? ' — ' + esc(cname(me.committee)) : ''}${me.patrol ? ' · ' + esc(pname(me.patrol)) : ''}${me.pointsFor ? ' · مسجّل نقاط ' + esc(cname(me.pointsFor)) : ''} &nbsp; ${me.approved ? '<span class="badge lead">معتمد</span>' : '<span class="badge wait">بانتظار الاعتماد</span>'}`;
}

// ===================== الكلية =====================
function getCollege(f) { const v = f.college.value; return v === '__other' ? f.collegeOther.value.trim() : v; }
function setCollege(f, c) {
  const known = !c || COLLEGES.includes(c);
  f.college.value = known ? c : '__other'; f.collegeOther.value = known ? '' : c;
  f.querySelector('.colOther').hidden = known;
}

// ===================== الإدارة =====================
let allCache = [];
// يرجّع رسالة إذا المقاعد ممتلئة
function seatsFull(u, role, committee) {
  if (!LIMITS[role]) return '';
  const g = u.gender || 'm';
  const taken = allCache.filter(x => x.uid !== u.uid && x.approved && x.role === role && (ADMIN.includes(role) || (role === 'patrol_leader' ? x.patrol === u.patrol : x.committee === committee))).length;
  return taken >= LIMITS[role] ? `اكتمل العدد: ${ROLES[role]} ${ADMIN.includes(role) ? '' : 'في ' + (role === 'patrol_leader' ? pname(u.patrol) : cname(committee))} — الحد ${ar(LIMITS[role])}` : '';
}
let adTab = 'req', openMem = null;
const secList = c => (ORG.committees.find(x => x.id === c)?.sections || []).map(x => x[0]);
const secOpts = (c, v) => '<option value="">' + (c ? 'اختر القسم' : 'اختر اللجنة أول') + '</option>' + secList(c).map(n => `<option value="${esc(n)}" ${n === v ? 'selected' : ''}>${esc(n)}</option>`).join('');
const roleOptsA = r => Object.entries(ROLES).filter(([k]) => k !== 'patrol_leader' && (!ADMIN.includes(k) || me.role === 'president' || r === k)).map(([k, v]) => `<option value="${k}" ${k === r ? 'selected' : ''}>${v}</option>`).join('');
const comOptsA = c => `<option value="">بدون لجنة</option>` + COMMITTEES.map(x => `<option value="${x.id}" ${x.id === c ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
const roleEditor = u => `<div class="row2"><label>المنصب<select data-f="role">${roleOptsA(u.role)}</select></label><label ${NO_COMMITTEE.includes(u.role) ? 'hidden' : ''}>اللجنة<select data-f="committee">${comOptsA(u.committee)}</select></label></div>
  <label data-secw ${u.role === 'section' ? '' : 'hidden'}>القسم<select data-f="section">${secOpts(u.committee, u.section)}</select></label>`;
// يقرأ المنصب من الصندوق ويتحقق
function readRole(box, u) {
  const role = box.querySelector('[data-f=role]').value, committee = NO_COMMITTEE.includes(role) ? '' : box.querySelector('[data-f=committee]').value;
  const section = role === 'section' ? box.querySelector('[data-f=section]').value : '';
  if (!NO_COMMITTEE.includes(role) && !committee) return { err: 'اختر اللجنة' };
  if (role === 'section' && !section) return { err: 'اختر القسم' };
  const full = seatsFull(u, role, committee); if (full && (role !== u.role || committee !== u.committee || !u.approved)) return { err: full };
  return { role, committee, section, public: LEAD.includes(role) || role === 'section' };
}
async function renderAdmin() {
  if (!isAdmin(me)) return;
  try { allCache = await api.users(); } catch (e) { toast(errMsg(e), true); return; }
  const pend = allCache.filter(u => !u.approved);
  $('#pendN').textContent = ar(pend.length); paintPendBadge(pend.length);
  const seat = u => {
    if (!LIMITS[u.role]) return '';
    const taken = allCache.filter(x => x.uid !== u.uid && x.approved && x.role === u.role && (ADMIN.includes(u.role) || (u.role === 'patrol_leader' ? x.patrol === u.patrol : x.committee === u.committee))).length;
    const full = taken >= LIMITS[u.role];
    return `<span class="seatx ${full ? 'full' : ''}">${full ? '⚠️ المقاعد مكتملة' : '✔️ فيه مقعد فاضي'}: ${ar(taken)} من ${ar(LIMITS[u.role])} ${ADMIN.includes(u.role) ? '' : 'في ' + esc(u.role === 'patrol_leader' ? pname(u.patrol) : cname(u.committee))}</span>`;
  };
  $('#pendBox').innerHTML = pend.length ? pend.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).map(u => `<div class="preq">
      <div class="preq-h"><strong>${esc(u.name)}</strong><span class="badge">${GENDERS[u.gender || 'm']}</span></div>
      <div class="want">يطلب منصب: <b>${esc(roleName(u))}</b>${u.committee ? ' — ' + esc(cname(u.committee)) : ''}${u.patrol ? ' — ' + esc(pname(u.patrol)) : ''}</div>
      ${seat(u)}
      <details class="preq-fix"><summary>✏️ مو في مكانه؟ حوّله لمنصب أو لجنة أو قسم ثاني</summary>${roleEditor(u)}</details>
      <div class="meta">${[u.college, u.major, u.email].filter(Boolean).map(esc).join(' · ')}${u.createdAt ? ' · ' + fmtDate(u.createdAt) : ''}</div>
      <div class="acts"><button class="btn sm gold" data-approve="${esc(u.uid)}">✔ اعتماد</button><button class="btn sm ghost" data-demote="${esc(u.uid)}">اعتماده كعضو فقط</button><button class="btn sm del" data-reject="${esc(u.uid)}">رفض وحذف</button></div></div>`).join('')
    : '<p class="empty">ما فيه طلبات جديدة 👌</p>';
  paintAll(); paintRecs(); syncStats(allCache); adShow(adTab);
}
function adShow(t) {
  adTab = t;
  document.querySelectorAll('#adTabs [data-at]').forEach(b => b.setAttribute('aria-selected', b.dataset.at === t));
  document.querySelectorAll('[data-ap]').forEach(p => p.hidden = p.dataset.ap !== t);
}
function paintPendBadge(n) { for (const b of [$('#navPend'), $('#burgerPend')]) { if (!b) continue; b.hidden = !n; b.textContent = n; } }
// فريق تسجيل النقاط: خانة لكل لجنة × طلاب/طالبات
function paintRecs() {
  const eligible = g => allCache.filter(u => u.approved && u.role !== 'beneficiary' && (u.gender || 'm') === g && !isPointsAll(u) && u.uid !== me.uid)
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
  let filled = 0;
  $('#recBox').innerHTML = COMMITTEES.map(c => `<div class="rec"><h3>${esc(c.name)}</h3><div class="rec-g">${['m', 'f'].map(g => {
    const cur = allCache.find(u => u.approved && u.pointsFor === c.id && (u.gender || 'm') === g); if (cur) filled++;
    const opts = eligible(g).map(u => `<option value="${esc(u.uid)}" ${cur?.uid === u.uid ? 'selected' : ''}>${esc(u.name)}${u.committee ? ' — ' + esc(cname(u.committee)) : ''}${u.pointsFor && u.pointsFor !== c.id ? ' (يسجّل ' + esc(cname(u.pointsFor)) + ')' : ''}</option>`).join('');
    return `<label>${g === 'm' ? 'مسجّل الطلاب' : 'مسجّلة الطالبات'}<select data-rec="${c.id}" data-g="${g}" data-cur="${esc(cur?.uid || '')}"><option value="">— ما فيه —</option>${opts}</select></label>`;
  }).join('')}</div></div>`).join('');
  $('#recN').textContent = `${ar(filled)}/${ar(COMMITTEES.length * 2)}`;
}
async function setRecorder(sel) {
  const com = sel.dataset.rec, old = sel.dataset.cur, nu = sel.value;
  if (old === nu) return;
  const nuU = allCache.find(u => u.uid === nu);
  sel.disabled = true;
  try {
    if (old) await api.updateUser(old, { pointsFor: '' });
    if (nu) await api.updateUser(nu, { pointsFor: com });
    toast(nu ? `تم: ${nuU.name} ${nuU.gender === 'f' ? 'مسجّلة' : 'مسجّل'} نقاط ${cname(com)}${nuU.pointsFor && nuU.pointsFor !== com ? ' (وانشال من ' + cname(nuU.pointsFor) + ')' : ''}` : 'تم إلغاء المسجّل');
  } catch (e) { toast(errMsg(e), true); }
  api.clearCache?.(); renderAdmin();
}

// ===================== لوحة النقاط =====================
// توب 10 في النادي، والأعلى في كل لجنة (مع مجموع نقاط اللجنة)
const MEDALS = ['🥇', '🥈', '🥉'];
function lbRow(x, i, compact) {
  const mine = x.u.uid === me?.uid;
  return `<li class="lb ${i < 3 ? 'm' + (i + 1) : ''} ${mine ? 'me' : ''}">
    <span class="lb-r">${i < 3 ? MEDALS[i] : i + 1}</span>
    <span class="lb-av">${initial(x.u.name)}</span>
    <span class="lb-n"><b>${esc(x.u.name)}${mine ? ' <i class="you">أنت</i>' : ''}</b>${compact ? '' : `<small>${esc(x.u.committee ? cname(x.u.committee) : roleName(x.u))}</small>`}</span>
    <span class="lb-p"><b>${x.p}</b> ن</span></li>`;
}
async function renderPoints() {
  if (!me?.approved) return;
  const [users, pts] = await Promise.all([api.users().catch(() => []), api.points().catch(() => [])]);
  const ranked = users.filter(u => u.approved && u.role !== 'beneficiary')
    .map(u => ({ u, p: memberPoints(pts, u.uid) })).filter(x => x.p > 0)
    .sort((a, b) => b.p - a.p || (a.u.name || '').localeCompare(b.u.name || '', 'ar'));
  $('#ptTop').innerHTML = ranked.length ? ranked.slice(0, 10).map((x, i) => lbRow(x, i)).join('') : '<li class="empty">ما فيه نقاط للحين.</li>';
  const comTotal = id => pts.filter(p => p.committee === id).reduce((s, p) => s + (+p.amount || 0), 0);
  $('#ptComs').innerHTML = COMMITTEES.map(c => ({ c, t: comTotal(c.id), top: ranked.filter(x => x.u.committee === c.id).slice(0, 3) }))
    .sort((a, b) => b.t - a.t)
    .map(({ c, t, top }) => `<div class="card lbc"><div class="lbc-h"><h3>${esc(c.name)}</h3><span><b>${t}</b> ن</span></div>
      <ol class="lbl">${top.map((x, i) => lbRow(x, i, true)).join('') || '<li class="empty">ما فيه نقاط للحين.</li>'}</ol></div>`).join('');
  // لفريق النقاط: توضيح الصلاحية + سجل النقاط
  $('#ptRole').innerHTML = (isAdmin(me) ? 'أنت من الرئاسة: تقدر تسجّل نقاط لكل الأعضاء، وتحدد مسجّلي النقاط من لوحة الإدارة.' : isPointsAll(me) ? 'أنت من لجنة التقنية والموارد البشرية: تقدر تسجّل نقاط لكل الأعضاء.' : me.pointsFor ? `أنت ${me.gender === 'f' ? 'مسجّلة' : 'مسجّل'} نقاط <b>${esc(cname(me.pointsFor))}</b> — ${GROUPS[me.gender || 'm']}.` : '') + ' لإضافة أو حذف نقاط: افتح اللجنة واضغط على اسم العضو.';
  $('#ptRole').hidden = !isPointsTeam(me);

}
// اللوحة تتحدث لحالها كل 20 ثانية وهي مفتوحة
setInterval(() => { if (current === 'points' && !document.hidden && api) { api.clearCache?.(); renderPoints(); } }, 20000);

// ===================== الشات العام =====================
let chatList = [];
function paintChat() {
  const box = $('#chatBox'), atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  box.innerHTML = chatList.length ? chatList.map(m => {
    const mine = m.uid === me?.uid, canDel = mine || isAdmin(me);
    return `<div class="msg ${mine ? 'mine' : ''}"><div class="mh"><strong>${esc(m.name)}</strong>${LEAD.includes(m.role) ? `<span class="badge lead">${esc((m.gender === 'f' ? ROLES_F : ROLES)[m.role] || '')}</span>` : ''}<span class="t">${fmtTime(m.createdAt)}</span>${canDel ? `<button class="x" data-del-chat="${esc(m.id)}" aria-label="حذف الرسالة">×</button>` : ''}</div><p>${esc(m.text)}</p></div>`;
  }).join('') : '<p class="empty">ما فيه رسائل للحين. ابدأ السالفة 👋</p>';
  if (atBottom || !box.dataset.ready) { box.scrollTop = box.scrollHeight; box.dataset.ready = '1'; }
}
function renderChat() {
  if (!me?.approved) return;
  if (chatUnsub) return paintChat();
  $('#chatBox').innerHTML = skel(4, 'sk-msg');
  chatUnsub = api.watchChat(list => { if (list === null) { $('#chatBox').innerHTML = '<p class="empty">تعذّر تحميل الشات.</p>'; return; } chatList = list; paintChat(); });
}
function paintAll() {
  const q = ($('#search').value || '').trim(), fc = $('#fCom').value, fg = $('#fG').value;
  const list = allCache.filter(u => u.approved && (!q || (u.name || '').includes(q)) && (!fg || (u.gender || 'm') === fg)
      && (!fc || (fc === '_none' ? !u.committee : fc === '_ben' ? u.role === 'beneficiary' : u.committee === fc)))
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || (a.name || '').localeCompare(b.name || '', 'ar'));
  $('#allN').textContent = ar(allCache.filter(u => u.approved).length);
  const roleOpts = r => Object.entries(ROLES).filter(([k]) => k !== 'patrol_leader' && (k !== 'president' || me.role === 'president' || r === 'president')).map(([k, v]) => `<option value="${k}" ${k === r ? 'selected' : ''}>${v}</option>`).join('');
  const comOpts = c => `<option value="">بدون لجنة</option>` + COMMITTEES.map(x => `<option value="${x.id}" ${x.id === c ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  $('#allBox').innerHTML = list.map(u => {
    const self = u.uid === me.uid, locked = self || (ADMIN.includes(u.role) && me.role !== 'president'), open = openMem === u.uid;
    return `<li class="mitem ${open ? 'open' : ''}" data-uid="${esc(u.uid)}"><button type="button" class="mh2" data-mem="${esc(u.uid)}" aria-expanded="${open}">
        <span class="nm">${esc(u.name)}</span><span class="badge ${LEAD.includes(u.role) ? 'lead' : ''}">${esc(roleName(u))}</span>${u.committee ? `<span class="badge">${esc(cname(u.committee))}</span>` : ''}${u.patrol ? `<span class="badge">${esc(pname(u.patrol))}</span>` : ''}${u.pointsFor ? `<span class="badge wait">🏆 يسجّل ${esc(cname(u.pointsFor))}</span>` : ''}<span class="chev">⌄</span></button>
      ${open ? `<div class="medit">${locked ? `<p class="muted">${self ? 'هذا حسابك، تعدّل بياناتك من «حسابي».' : 'حسابات الرئاسة ما يعدّلها إلا رئيس النادي.'}</p>` : `
        <p class="muted" style="margin:0;font-size:14px">${GENDERS[u.gender || 'm']} · ${[u.college, u.major, u.email].filter(Boolean).map(esc).join(' · ')}</p>
        ${roleEditor(u)}
        <div class="acts"><button class="btn sm" data-save="${esc(u.uid)}">حفظ التعديل</button><button class="btn sm del" data-reject="${esc(u.uid)}">حذف الحساب</button></div>`}</div>` : ''}</li>`;
  }).join('') || '<li class="empty">ما فيه نتائج.</li>';
}

// ===================== من نحن =====================
function renderAboutOnce() {
  const flame = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2c3 4 6 7 6 11a6 6 0 0 1-12 0c0-2.6 1.5-4.6 2.8-6 .2 2 1 3.2 2.2 3.4C11 8 10.8 5 12 2z"/></svg>';
  document.querySelectorAll('.rp').forEach(r => r.innerHTML = flame);
  const li = (t, i) => `<li><b>${ar(i + 1)}</b><span>${t}</span></li>`;
  $('#goalsList').innerHTML = ["بناء الحصانة المعرفية: نشر الوعي العلمي الدقيق حول الأضرار الفسيولوجية والنفسية والاجتماعية للتدخين والمخدرات، لتفكيك المفاهيم الخاطئة والقضاء على فضول التجربة.", "صناعة القيادات الوقائية (التأثير بالأقران): استقطاب نخبة من الطلاب وتأهيلهم كـ«سفراء نبراس» ليتولوا التوعية الميدانية والتطوعية داخل الجامعة وخارجها.", "تحفيز الابتكار الطلابي: بيئة حاضنة تدعم الطلاب لتوظيف مهاراتهم الإعلامية والتقنية والفنية في حملات توعوية غير تقليدية.", "تعزيز الصحة الشاملة وجودة الحياة: دعم معرفي ونفسي، وبيئة محفزة للراغبين في الإقلاع عن التدخين، وصولًا إلى مجتمع جامعي بصحة جيدة ورفاه عالٍ.", "ترسيخ المسؤولية الوطنية: ربط حماية العقل والجسد بالانتماء للوطن، وتوحيد الصف الطلابي لدعم الجهود الوطنية في محاربة المخدرات.", "تعزيز الرفاهية والبيئة الآمنة نفسيًا للطلاب من خلال الأنشطة المتنوعة."].map(t => { const [h, ...r] = t.split(':'); return r.length ? `<li><b>${esc(h)}</b>${esc(r.join(':'))}</li>` : `<li>${esc(t)}</li>`; }).join('');
  $('#valuesList').innerHTML = ['المسؤولية', 'الوعي', 'التعاون', 'النزاهة', 'الريادة'].map(li).join('');
  $('#logoGrid').innerHTML = [["إدارة مكافحة المخدرات", "زيارات تثقيفية للتعرف على أنواع المخدرات وطرق ترويجها وكيفية التبليغ عنها."], ["جمعية كفى", "شريك في التوعية بأضرار التدخين والمخدرات وعيادات الإقلاع والبرامج الرمضانية."], ["مجمع إرادة والصحة النفسية بجدة", "زيارة ميدانية للتعرف على رحلة العلاج والتأهيل، ولقاءات مع المختصين."], ["الهلال الأحمر السعودي", "دورات الإسعاف والتصرف السليم في الحالات الطارئة."], ["هيئة الزكاة والضريبة والجمارك", "التعرف على جهود الجمارك في إحباط تهريب المخدرات."], ["الأندية الطلابية وكليات الجامعة", "شراكات داخلية مع كليات الطب والصيدلة والتمريض والصحة العامة والأندية المركزية."]].map(([t, p]) => `<div class="card lc"><div class="mark mono"><span>${esc(t.split(' ').filter(w => w.length > 2 && w !== 'إدارة' && w !== 'جمعية').slice(0, 1).join('') || t)}</span></div><h3>${esc(t)}</h3><p>${esc(p)}</p></div>`).join('');
}

// ===================== برنامج النادي (من الخطة السنوية) =====================
const PLAN = (window.NEBRAS_PLAN || []).slice().sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
const TERMS = [['all', 'الكل'], ['الأول', 'الفصل الأول'], ['الثاني', 'الفصل الثاني'], ['الصيفي', 'الفصل الصيفي']];
const todayISO = () => new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10);
const planDay = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' }); } catch { return d; } };
const planMonth = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { month: 'long', year: 'numeric' }); } catch { return ''; } };
const planState = e => e.done ? ['done', 'منجزة'] : (e.date && e.date < todayISO() ? ['past', 'بانتظار التحديث'] : ['next', 'قادمة']);
let planTerm = null;
function planCard(e) {
  const [k, s] = planState(e);
  return `<article class="card pc ${k}"><div class="pc-d">${e.date ? `<b>${ar(+e.date.slice(8))}</b><span>${esc(planMonth(e.date).split(' ')[0])}</span>` : '<b>—</b>'}</div>
    <div class="pc-b"><div class="pc-t"><h3>${esc(e.t)}</h3><span class="st ${k}">${s}</span></div>
    <p class="pc-m">${[e.date && planDay(e.date), e.time, e.place].filter(Boolean).map(esc).join(' · ')}</p>
    <div class="pc-tags">${e.aud === 'f' ? '<span class="aud f">للطالبات</span>' : e.aud === 'all' ? '<span class="aud">مشتركة: طلاب وطالبات</span>' : ''}<span>${esc(e.cls)}</span><span>${esc(e.field)}</span>${e.ext ? `<span class="ext">بالتعاون مع ${esc(e.ext)}</span>` : ''}</div>
    <details><summary>التفاصيل</summary><p>${esc(e.desc)}</p><p class="muted"><b>الهدف:</b> ${esc(e.goal)}</p>${e.x ? `<p><a href="${esc(e.x)}" target="_blank" rel="noopener">التغطية على X ↗</a></p>` : ''}</details></div></article>`;
}
function renderPlan() {
  if (!planTerm) { const t = todayISO(); planTerm = t < '2027-01-17' ? 'الثاني' : t < '2027-06-27' ? 'الثاني' : 'الصيفي'; }
  $('#planTabs').innerHTML = TERMS.map(([id, n]) => `<button type="button" role="tab" data-term="${id}" aria-selected="${id === planTerm}">${n} <span class="badge">${ar(id === 'all' ? PLAN.length : PLAN.filter(e => e.term === id).length)}</span></button>`).join('');
  const q = ($('#planQ').value || '').trim(), up = $('#planUp').checked;
  const list = PLAN.filter(e => (planTerm === 'all' || e.term === planTerm) && (!q || e.t.includes(q) || (e.desc || '').includes(q)) && (!up || planState(e)[0] === 'next'));
  const done = PLAN.filter(e => e.done).length;
  let html = `<div class="pstats"><div><b>${ar(PLAN.length)}</b><span>فعالية في الخطة</span></div><div><b>${ar(done)}</b><span>منجزة</span></div><div><b>${ar(PLAN.filter(e => planState(e)[0] === 'next').length)}</b><span>قادمة</span></div><div><b>${ar(PLAN.filter(e => e.ext).length)}</b><span>بالتعاون مع جهات</span></div></div>`;
  let m = '';
  for (const e of list) { const mm = e.date ? planMonth(e.date) : 'بدون تاريخ'; if (mm !== m) { html += `<h3 class="pm">${esc(mm)}</h3>`; m = mm; } html += planCard(e); }
  $('#planBox').innerHTML = html + (list.length ? '' : '<p class="empty">ما فيه فعاليات تطابق البحث.</p>');
}
// معرض الفعاليات المنجزة في الرئيسية
const CLS_ICON = { 'مبادرات': '🤝', 'معارض ومؤتمرات': '🖼️', 'زيارات تثقيفية': '🚌', 'أيام عالمية': '🌍', 'حملات توعوية': '📣', 'لقاءات': '🎤', 'ورش عمل': '🛠️', 'أنشطة رياضية': '🏃', 'خدمة مجتمعية': '💚', 'مسابقات': '🏆', 'رحلات ميدانية': '🧭', 'برنامج تدريبي': '📘', 'دورات تدريبية': '📘', 'هكاثونات': '💡', 'ملتقيات': '👥' };
let doneAll = false;
function renderDoneHome() {
  const box = $('#doneHome'); if (!box) return;
  const done = PLAN.filter(e => e.done).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  $('#doneN').textContent = ar(done.length);
  const list = doneAll ? done : done.slice(0, 6);
  box.innerHTML = list.map(e => `<article class="card dn"><div class="dn-h"><span class="dn-i" aria-hidden="true">${CLS_ICON[e.cls] || '✨'}</span><span class="dn-d">${esc(planDay(e.date))}</span></div>
    <h3>${esc(e.t)}</h3><p>${esc(e.desc || e.goal || '')}</p>
    <div class="pc-tags"><span>${esc(e.cls)}</span>${e.ext ? `<span class="ext">مع ${esc(e.ext)}</span>` : ''}</div>${e.x ? `<a class="dn-x" href="${esc(e.x)}" target="_blank" rel="noopener">شاهد التغطية على X ↗</a>` : ''}</article>`).join('') || '<p class="empty">ما فيه فعاليات منجزة للحين.</p>';
  const more = $('#doneMore'); more.hidden = done.length <= 6;
  more.textContent = doneAll ? 'عرض أقل' : 'عرض كل المنجزات (' + ar(done.length) + ')';
  more.onclick = () => { doneAll = !doneAll; renderDoneHome(); if (!doneAll) $('#doneSec').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
}
function renderUpHome() {
  const box = $('#upHome'); if (!box) return;
  const next = PLAN.filter(e => planState(e)[0] === 'next').slice(0, 3);
  box.innerHTML = next.map(e => `<a class="card upc" href="#plan"><span class="upc-d">${esc(planDay(e.date))}</span><b>${esc(e.t)}</b><span class="muted">${esc([e.time, e.place].filter(Boolean).join(' · '))}</span></a>`).join('') || '<p class="empty">انتهت فعاليات الخطة الحالية.</p>';
}

const RENDER = {
  quiz: renderQuiz,
  home: () => { renderStats(); renderTweets(); renderHomeAnn(); renderUpHome(); renderDoneHome(); },
  plan: renderPlan, help: () => {},
  leaders: renderLeaders, committees: renderCommittees, events: renderEvents, profile: renderProfile, admin: renderAdmin,
  points: renderPoints, chat: renderChat,
};

// ===================== الأحداث =====================
function bind() {
  // التبويبات
  const tab = up => { $('#tabUp').setAttribute('aria-selected', up); $('#tabIn').setAttribute('aria-selected', !up); $('#upForm').hidden = !up; $('#inForm').hidden = up; };
  $('#tabUp').onclick = () => tab(true); $('#tabIn').onclick = () => tab(false);

  // ===== التسجيل على خطوتين: نوع الانضمام ← البيانات =====
  const LEAD_SIGNUP = ['leader', 'deputy', 'section'];
  const KIND_TXT = { member: '🏮 عضو', beneficiary: '🤝 مستفيد', lead: '⭐ منصب إداري' };
  const upF = $('#upForm');
  $('#upRole').innerHTML = LEAD_SIGNUP.map(r => `<option value="${r}">${ROLES[r]}</option>`).join('');
  $('#upCom').innerHTML = '<option value="">اختر لجنتك</option>' + COMMITTEES.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  const upRole = () => { const k = $('#upKind').value; return k === 'lead' ? $('#upRole').value : k; };
  const syncCom = () => {
    const r = upRole(), no = NO_COMMITTEE.includes(r), g = upF.gender.value || 'm', k = $('#upKind').value;
    $('#upRoleWrap').hidden = k !== 'lead';
    $('#upComWrap').hidden = no; $('#upCom').required = !no;
    const isSec = r === 'section', keepS = $('#upSec').value, secs = (ORG.committees.find(c => c.id === $('#upCom').value)?.sections || []).map(x => x[0]);
    $('#upSecWrap').hidden = !isSec; $('#upSec').required = isSec;
    $('#upSec').innerHTML = '<option value="">' + ($('#upCom').value ? 'اختر القسم' : 'اختر اللجنة أول') + '</option>' + secs.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
    if (secs.includes(keepS)) $('#upSec').value = keepS;
    const showP = r === 'member' || r === 'patrol_leader', keep = $('#upPatrol').value;
    $('#upPatrolWrap').hidden = !showP || !PATROLS.length; $('#upPatrol').required = r === 'patrol_leader';
    $('#upPatrolLbl').textContent = r === 'patrol_leader' ? 'الرهط' : 'الرهط (اختياري)';
    $('#upPatrol').innerHTML = '<option value="">' + (r === 'patrol_leader' ? 'اختر الرهط' : 'بدون رهط') + '</option>' + PATROLS.filter(p => p.g === g).map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
    if (PATROLS.some(p => p.id === keep && p.g === g)) $('#upPatrol').value = keep;
    $('#upHint').textContent = k === 'lead' ? `طلبك لمنصب «${ROLES[r]}» يروح للإدارة للاعتماد، وبيوصلك إشعار في الصفحة الرئيسية لما يُعتمد.`
      : k === 'beneficiary' ? 'بتدخل المنصة على طول، وتقدر تسجّل في الفعاليات.' : 'بتدخل المنصة على طول وتظهر في لجنتك، وتبدأ تجمع نقاط.';
    $('#upHint').hidden = false;
  };
  const upStep = (n, kind) => {
    if (kind) { $('#upKind').value = kind; $('#upKindChip').textContent = KIND_TXT[kind]; syncCom(); }
    $('#upStep1').hidden = n !== 1; $('#upStep2').hidden = n !== 2; $('#upErr').textContent = '';
    if (n === 2) setTimeout(() => upF.name.focus(), 30);
  };
  upF.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => upStep(2, b.dataset.kind));
  $('#upBack').onclick = () => upStep(1);
  upF.addEventListener('change', e => { if (e.target.name === 'gender') syncCom(); });
  $('#upRole').onchange = syncCom; $('#upCom').onchange = syncCom;

  const showDone = (role, approved) => {
    const f = (upF.gender?.value || me?.gender) === 'f';
    $('#doneI').textContent = approved ? '🎉' : '⏳';
    $('#doneT').textContent = approved ? (f ? 'أهلًا فيكِ في نادي نبراس!' : 'أهلًا فيك في نادي نبراس!') : 'وصل طلبك للإدارة';
    $('#doneP').innerHTML = approved
      ? (role === 'beneficiary' ? 'حسابك جاهز. تقدر تتصفح الفعاليات وتسجّل حضورك فيها.' : 'حسابك جاهز وصرت ضمن لجنتك. تابع الفعاليات، واجمع نقاطك 💪')
      : `طلبك لمنصب <b>${esc(ROLES[role])}</b> بانتظار اعتماد رئيس النادي أو نوابه. بيطلع لك تنبيه في الصفحة الرئيسية لين يُعتمد.`;
    $('#doneModal').hidden = false; document.body.classList.add('noscroll'); $('#doneGo').focus();
  };
  $('#doneGo').onclick = () => { $('#doneModal').hidden = true; document.body.classList.remove('noscroll'); location.hash = 'home'; route(); };

  upF.onsubmit = e => {
    e.preventDefault(); const f = e.target, err = $('#upErr'); err.textContent = '';
    const kind = $('#upKind').value, role = upRole();
    if (!kind || !SIGNUP_ROLES.includes(role)) return upStep(1);
    if (!GENDERS[f.gender.value]) return err.textContent = 'اختر: طالب أو طالبة';
    const college = getCollege(f); if (!college) return err.textContent = 'اختر كليتك أو اكتب اسمها.';
    if (!NO_COMMITTEE.includes(role) && !f.committee.value) return err.textContent = 'اختر لجنتك.';
    if (role === 'patrol_leader' && !f.patrol.value) return err.textContent = 'اختر الرهط.';
    if (role === 'section' && !f.section.value) return err.textContent = 'اختر القسم.';
    const profile = { name: f.name.value.trim(), gender: f.gender.value, college, role, committee: NO_COMMITTEE.includes(role) ? '' : f.committee.value, patrol: (role === 'member' || role === 'patrol_leader') ? f.patrol.value : '', section: role === 'section' ? f.section.value : '', x: '', linkedin: '', major: f.major.value.trim(), approved: AUTO_APPROVED.includes(role), public: false, createdAt: Date.now() };
    busy($('#upSubmit'), async () => {
      try {
        if (f.dataset.complete) await api.completeProfile(profile);
        else { const r = await api.signUp({ email: f.email.value.trim(), password: f.password.value, profile }); if (r?.existing) { f.reset(); upStep(1); toast('أهلًا بعودتك'); location.hash = 'home'; return; } }
        showDone(role, profile.approved); f.reset(); upStep(1);
      } catch (e2) { err.textContent = errMsg(e2); }
    });
  };
  $('#inForm').onsubmit = e => {
    e.preventDefault(); const f = e.target; $('#inErr').textContent = '';
    busy(f.querySelector('.btn'), async () => {
      try { await api.signIn(f.email.value.trim(), f.password.value); f.reset(); location.hash = 'home'; toast('أهلًا بعودتك'); }
      catch (e2) { $('#inErr').textContent = errMsg(e2); }
    });
  };
  $('#forgot').onclick = async () => {
    const em = $('#inForm').email.value.trim(); if (!em) return $('#inErr').textContent = 'اكتب بريدك أولًا ثم اضغط «نسيت كلمة المرور».';
    try { await api.resetPassword(em); toast('أرسلنا رابط استعادة كلمة المرور إلى بريدك.'); } catch (e2) { $('#inErr').textContent = errMsg(e2); }
  };

  $('#meForm').onsubmit = e => {
    e.preventDefault(); const f = e.target, err = $('#meErr'); err.textContent = '';
    const x = xUrl(f.x.value), li = liUrl(f.linkedin.value);
    if (x === null) return err.textContent = 'اكتب معرّف X بشكل صحيح.'; if (li === null) return err.textContent = 'رابط LinkedIn غير صحيح.';
    const data = { name: f.name.value.trim(), x, linkedin: li, college: getCollege(f), major: f.major.value.trim() };
    busy(f.querySelector('.btn'), async () => { try { await api.updateUser(me.uid, data); toast('تم حفظ بياناتك'); } catch (e2) { err.textContent = errMsg(e2); } });
  };
  $('#completeOut').onclick = async () => { await api.signOut(); location.hash = 'join'; };
  $('#outBtn').onclick = async () => { await api.signOut(); location.hash = 'home'; toast('تم تسجيل الخروج'); };

  // التغريدات والإعلانات
  $('#twForm').onsubmit = e => {
    e.preventDefault(); const f = e.target, url = postUrl(f.url.value);
    if (!url || !statusId(url)) return toast('الصق رابط التغريدة نفسها، مثل https://x.com/NebrasClub_UQU/status/123…', true);
    busy(f.querySelector('.btn'), async () => { try { await api.addTweet({ url, text: f.text.value.trim().slice(0, 280), by: me.uid }); f.reset(); $('#twAdd').open = false; renderTweets(); toast('تمت إضافة التغريدة'); } catch (e2) { toast(errMsg(e2), true); } });
  };
  $('#annForm').onsubmit = e => {
    e.preventDefault(); const f = e.target;
    busy(f.querySelector('.btn'), async () => { try { await api.addAnnouncement({ committee: 'general', text: f.text.value.trim(), authorUid: me.uid, authorName: me.name }); f.reset(); $('#annAdd').open = false; renderHomeAnn(); toast('تم نشر الإعلان'); } catch (e2) { toast(errMsg(e2), true); } });
  };
  addEventListener('keydown', e => { if (e.key === 'Escape') { closeComModal(); closeEv(); } if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-ev-open]')) { e.preventDefault(); showEv(e.target.dataset.evOpen); } });
  document.addEventListener('submit', e => {
    const gf = e.target.closest('[data-give-form]');
    if (gf) {
      e.preventDefault(); const u = comMembers.find(x => x.uid === gf.dataset.giveForm), amount = parseInt(gf.amount.value, 10);
      if (!u) return; if (!amount || Math.abs(amount) > 100) return toast('اكتب عدد نقاط بين 1 و 100 (أو بالسالب للخصم)', true);
      busy(gf.querySelector('.btn'), async () => { try { await api.addPoints({ kind: 'member', uid: u.uid, name: u.name, committee: u.committee || '', amount, reason: gf.reason.value.trim(), by: me.name, byUid: me.uid }); toast(`تم: ${amount > 0 ? '+' : ''}${amount} لـ ${u.name}`); openGive = u.uid; renderCommittees(); } catch (e2) { toast(errMsg(e2), true); } });
      return;
    }
    const f = e.target; if (!f.dataset.com) return; e.preventDefault();
    busy(f.querySelector('.btn'), async () => { try { await api.addAnnouncement({ committee: f.dataset.com, text: f.text.value.trim(), authorUid: me.uid, authorName: me.name }); toast('تم نشر إعلان اللجنة'); renderCommittees(); } catch (e2) { toast(errMsg(e2), true); } });
  });

  document.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    try {
      if (d.vol) { b.disabled = true; await api.volunteer(d.vol, d.on === '1'); renderEvents(); toast(d.on === '1' ? 'شكرًا لتطوّعك 🙌' : 'تم إلغاء التطوّع'); }
      else if (d.go) { b.disabled = true; await api.attend(d.go, d.on === '1'); renderEvents(); toast(d.on === '1' ? 'تم تسجيل حضورك' : 'تم إلغاء التسجيل'); }
      else if (d.delEv) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'متأكد؟'; return; } b.disabled = true; await api.deleteEvent(d.delEv); closeEv(); renderEvents(); toast('تم الحذف'); }
      else if (b.id === 'resetPts') {
        if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '⚠️ متأكد؟ اضغط مرة ثانية للتصفير'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'تصفير كل النقاط'; }, 5000); return; }
        b.disabled = true; const n = await api.resetPoints(); api.clearCache?.(); b.dataset.sure = ''; b.textContent = 'تصفير كل النقاط'; b.disabled = false; toast(`تم تصفير النقاط (انحذف ${n} قيد)`);
      }
      else if (d.delPt) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'متأكد؟'; return; } b.disabled = true; await api.deletePoints(d.delPt); openGive = b.closest('[data-give-panel]')?.dataset.givePanel || null; if (current === 'committees') renderCommittees(); else renderPoints(); toast('تم حذف القيد'); }
      else if (d.delChat) { b.disabled = true; await api.deleteChat(d.delChat); }
      else if (d.delTw) { b.disabled = true; await api.deleteTweet(d.delTw); renderTweets(); toast('تم الحذف'); }
      else if (d.delAnn) { b.disabled = true; await api.deleteAnnouncement(d.delAnn); RENDER[current]?.(); toast('تم الحذف'); }
      else if (d.approve) { const u = allCache.find(x => x.uid === d.approve); const r = readRole(b.closest('.preq'), u); if (r.err) return toast(r.err, true); b.disabled = true; await api.updateUser(d.approve, { approved: true, ...r }); const moved = r.role !== u.role || r.committee !== (u.committee || '') || r.section !== (u.section || ''); toast((moved ? 'تم تحويل واعتماد ' : 'تم اعتماد ') + u.name + ' — ' + roleName({ ...u, ...r })); renderAdmin(); }
      else if (d.demote) { b.disabled = true; await api.updateUser(d.demote, { approved: true, role: 'member', section: '', public: false }); toast('تم اعتماده كعضو'); renderAdmin(); }
      else if (d.reject) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'متأكد؟'; return; } b.disabled = true; await api.deleteUser(d.reject); toast('تم الحذف'); renderAdmin(); }
      else if (d.save) {
        const u = allCache.find(x => x.uid === d.save), r = readRole(b.closest('.mitem'), u); if (r.err) return toast(r.err, true);
        b.disabled = true; await api.updateUser(d.save, r); toast('تم حفظ تعديل ' + u.name); openMem = null; renderAdmin();
      }
    } catch (e2) { b.disabled = false; toast(errMsg(e2), true); }
  });

  document.addEventListener('change', e => {
    const t = e.target; if (!t.matches?.('[data-f=role],[data-f=committee]')) return;
    const box = t.closest('.preq,.mitem'); if (!box) return;
    const role = box.querySelector('[data-f=role]').value, com = box.querySelector('[data-f=committee]'), sw = box.querySelector('[data-secw]'), ss = box.querySelector('[data-f=section]');
    com.closest('label').hidden = NO_COMMITTEE.includes(role);
    sw.hidden = role !== 'section'; const keep = ss.value; ss.innerHTML = secOpts(com.value, keep);
  });
  $('#search').oninput = paintAll;
  $('#fCom').innerHTML = '<option value="">كل اللجان</option>' + COMMITTEES.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('') + '<option value="_none">بدون لجنة</option><option value="_ben">المستفيدون</option>';
  $('#fCom').onchange = paintAll; $('#fG').onchange = paintAll;
  $('#adTabs').onclick = e => { const t = e.target.closest('[data-at]'); if (t) adShow(t.dataset.at); };
  $('#allBox').onclick = e => { const m = e.target.closest('[data-mem]'); if (m) { openMem = openMem === m.dataset.mem ? null : m.dataset.mem; paintAll(); } };
  $('#recBox').onchange = e => { if (e.target.matches('[data-rec]')) setRecorder(e.target); };
  document.addEventListener('click', e => {
    const t = e.target.closest('.gtabs button'); if (t) { const pg = t.closest('.gtabs').dataset.page; gState[pg] = t.dataset.g; RENDER[pg](); return; }
    const o = e.target.closest('[data-open]');
    if (o) { if (!me?.approved) { location.hash = 'join'; return; } openCom = o.dataset.open; comG = me?.gender || 'm'; renderCommittees(); return; }
    if (e.target.closest('#comModalX') || e.target.id === 'comModal') { closeComModal(); return; }
    if (e.target.closest('#evModalX') || e.target.id === 'evModal') { closeEv(); return; }
    const eo = e.target.closest('[data-ev-open]'); if (eo && !e.target.closest('button,a')) { showEv(eo.dataset.evOpen); return; }
    const gb = e.target.closest('[data-give]');
    if (gb) { const pn = document.querySelector(`[data-give-panel="${CSS.escape(gb.dataset.give)}"]`); if (pn) { pn.hidden = !pn.hidden; gb.setAttribute('aria-expanded', !pn.hidden); if (!pn.hidden) pn.querySelector('[name=reason]').focus(); } return; }
    const cg = e.target.closest('[data-cg]'); if (cg) { comG = cg.dataset.cg; renderCommittees(); }
  });
  document.querySelectorAll('.colSel').forEach(sel => {
    sel.innerHTML = '<option value="">اختر الكلية</option>' + COLLEGES.map(c => `<option>${esc(c)}</option>`).join('') + '<option value="__other">أخرى (اكتب اسمها)</option>';
    sel.onchange = () => { const o = sel.closest('form').querySelector('.colOther'); o.hidden = sel.value !== '__other'; o.querySelector('input').required = sel.value === '__other'; };
  });
  const comOpts = '<option value="">—</option>' + COMMITTEES.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  $('#evCom').innerHTML = comOpts;
  $('#evRoles').innerHTML = COMMITTEES.map(c => `<label>${esc(c.name)}<input name="role_${c.id}" maxlength="200" placeholder="مثال: التنظيم والاستقبال"></label>`).join('');
  $('#evForm').needVol.onchange = e => { $('#volWrap').hidden = !e.target.checked; $('#evForm').volNeeded.required = e.target.checked; };
  $('#evForm').onsubmit = e => {
    e.preventDefault(); const f = e.target;
    const needVol = f.needVol.checked, volNeeded = needVol ? parseInt(f.volNeeded.value, 10) || 0 : 0;
    if (needVol && (volNeeded < 1 || volNeeded > 500)) return toast('اكتب عدد المتطوعين المطلوب (من 1 إلى 500)', true);
    const comRoles = {}; COMMITTEES.forEach(c => { const v = (f['role_' + c.id]?.value || '').trim(); if (v) comRoles[c.id] = v.slice(0, 200); });
    const ev = { title: f.title.value.trim(), date: f.date.value, time: f.time.value.trim(), place: f.place.value.trim(), audience: f.audience.value, committee: f.committee.value, desc: f.desc.value.trim(), by: me.uid, needVol, volNeeded, comRoles };
    busy(f.querySelector('.btn'), async () => { try { await api.addEvent(ev); f.reset(); $('#evAdd').open = false; renderEvents(); toast('تمت إضافة الفعالية'); } catch (e2) { toast(errMsg(e2), true); } });
  };
  $('#chatForm').onsubmit = e => {
    e.preventDefault(); const f = e.target, text = f.text.value.trim(); if (!text) return;
    busy(f.querySelector('.btn'), async () => { try { await api.sendChat({ uid: me.uid, name: me.name, role: me.role, gender: me.gender || 'm', text: text.slice(0, 500) }); f.reset(); $('#chatBox').scrollTop = $('#chatBox').scrollHeight; } catch (e2) { toast(errMsg(e2), true); } });
  };
  $('#chatForm').text.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chatForm').requestSubmit(); } });
  $('#twNext').onclick = () => { twHold(10000); twGo(twIdx + 1); };
  $('#twPrev').onclick = () => { twHold(10000); twGo(twIdx - 1); };
  $('#twTrack').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') twGo(twIdx + 1); if (e.key === 'ArrowRight') twGo(twIdx - 1); });
  const tw = $('#twTrack');
  tw.addEventListener('pointerdown', () => twHold(10000));
  tw.addEventListener('touchstart', () => twHold(10000), { passive: true });
  // لو حرّك أحد التغريدات بيده، النقاط تتبع التغريدة الظاهرة
  let twScrollT; tw.addEventListener('scroll', () => { clearTimeout(twScrollT); twScrollT = setTimeout(() => {
    const kids = [...tw.children]; if (!kids.length) return;
    const mid = tw.getBoundingClientRect().left + tw.clientWidth / 2;
    let best = 0, bd = 1e9; kids.forEach((k, i) => { const r = k.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = i; } });
    twIdx = best; [...$('#twDots').children].forEach((d, k) => d.classList.toggle('on', k === twIdx));
  }, 120); });
  $('#planTabs').addEventListener('click', e => { const b = e.target.closest('[data-term]'); if (b) { planTerm = b.dataset.term; renderPlan(); } });
  $('#planQ').addEventListener('input', renderPlan); $('#planUp').addEventListener('change', renderPlan);
  addEventListener('hashchange', route);
}

// ===================== التشغيل =====================
(async () => {
  renderAboutOnce(); bind();
  const cfg = window.FIREBASE_CONFIG;
  if (cfg && cfg.apiKey) {
    try { api = withCache(await FirebaseBackend(cfg)); console.info('[nebras] متصل بـ Firebase:', cfg.projectId); }
    catch (e) { console.error('[nebras] فشل تحميل Firebase', e); toast('تعذّر الاتصال بالخادم، تأكد من الإنترنت وحدّث الصفحة', true); return; }
  } else { api = withCache(DemoBackend()); console.warn('[nebras] وضع تجريبي: firebase-config.js فاضي أو غير موجود'); }
  let first = true;
  api.onAuth(u => { me = u; paintNav(); if (first) { first = false; route(); } else route(); });
})();


// ===================== قائمة الجوال =====================
function closeMenu() { const l = $('#links'), b = $('#burger'); if (!l || !b) return; l.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); }
(() => {
  const b = $('#burger'), l = $('#links'); if (!b) return;
  b.onclick = e => { e.stopPropagation(); const on = !l.classList.contains('open'); l.classList.toggle('open', on); b.setAttribute('aria-expanded', on); };
  l.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
  document.addEventListener('click', e => { if (!e.target.closest('.nav')) closeMenu(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
})();

// ===================== نافذة تنبيه عامة =====================
function notice(icon, title, html, btn = 'تمام', go = null) {
  $('#noteI').textContent = icon; $('#noteT').textContent = title; $('#noteP').innerHTML = html; $('#noteGo').textContent = btn;
  $('#noteModal').hidden = false; document.body.classList.add('noscroll'); $('#noteGo').focus();
  $('#noteGo').onclick = () => { $('#noteModal').hidden = true; document.body.classList.remove('noscroll'); if (go) go(); };
}

// ===================== تسجيل الحضور بالكود =====================
async function handleCheckin(raw) {
  const [eid, code] = decodeURIComponent(raw || '').split('.');
  const leave = () => history.replaceState(null, '', location.pathname + '#events');
  if (!eid || !code) { leave(); route(); return; }
  if (!me || me.incomplete) {
    try { sessionStorage.setItem('nb-ck', eid + '.' + code); } catch {}
    history.replaceState(null, '', location.pathname + '#join'); route();
    toast('سجّل دخولك أو أنشئ حساب، وبعدها يتسجّل حضورك تلقائيًا');
    return;
  }
  if (!me.approved) { leave(); route(); notice('⏳', 'حسابك بانتظار الاعتماد', 'ما نقدر نسجّل حضورك لين تعتمد الإدارة حسابك.'); return; }
  leave();
  try {
    const r = await api.checkin(eid, code);
    const ev = (await api.events().catch(() => [])).find(x => x.id === eid);
    route();
    notice(r.already ? '👌' : '✅', r.already ? 'حضورك مسجّل من قبل' : 'تم تسجيل حضورك', ev ? `في فعالية <b>${esc(ev.title)}</b>. شكرًا لحضورك 💚` : 'شكرًا لحضورك 💚');
  } catch (e) { route(); notice('⚠️', 'ما تم تسجيل الحضور', esc(errMsg(e))); }
}
var qrUnsub = null, qrEv = null;
async function openQR(eid, renew = false) {
  const ev = evView?.list.find(x => x.id === eid); if (!ev) return;
  qrEv = eid;
  const m = $('#qrModal'), box = $('#qrBox');
  $('#qrT').textContent = ev.title; box.innerHTML = '<div class="sk" style="width:260px;height:260px;margin:auto"></div>';
  m.hidden = false; document.body.classList.add('noscroll');
  try {
    await (window.qrcode ? Promise.resolve() : loadScript('assets/js/qr.min.js'));
    let c = renew ? null : await api.getCheckin(eid).catch(() => null);
    if (!c || c.until < Date.now() + 10 * 6e4) c = await api.openCheckin(eid, 3);
    const url = location.origin + location.pathname + '#checkin=' + eid + '.' + c.code;
    const q = qrcode(0, 'M'); q.addData(url); q.make();
    box.innerHTML = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
    $('#qrUntil').textContent = 'الكود صالح لين ' + new Date(c.until).toLocaleTimeString('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
    $('#qrLink').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('انسخ الرابط'); } catch { prompt('رابط الحضور', url); } };
  } catch (e) { box.innerHTML = `<p class="empty">${esc(errMsg(e))}</p>`; }
  if (qrUnsub) qrUnsub();
  qrUnsub = api.watchPresent(eid, l => {
    if (!l) return;
    $('#qrN').textContent = ar(l.length);
    $('#qrNames').innerHTML = l.sort((a, b) => b.at - a.at).slice(0, 8).map(x => `<span>${esc(x.name || 'عضو')}</span>`).join('');
  });
}
function closeQR() { $('#qrModal').hidden = true; document.body.classList.remove('noscroll'); if (qrUnsub) { qrUnsub(); qrUnsub = null; } if (qrEv && openEv) showEv(openEv); qrEv = null; }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-qr]'); if (b) { openQR(b.dataset.qr); return; }
  if (e.target.closest('#qrX')) closeQR();
  if (e.target.closest('#qrRenew') && qrEv) openQR(qrEv, true);
});
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#qrModal').hidden) closeQR(); });

// ===================== صح أو خرافة =====================
var QUIZ = [
  { q: 'الشيشة أخف ضررًا من السجائر.', a: false, x: 'بالعكس: جلسة شيشة وحدة لمدة ساعة ممكن يستنشق فيها الشخص دخان أكثر بـ ١٠٠ مرة أو أكثر من دخان سيجارة وحدة، حسب منظمة الصحة العالمية. والماء ما ينقّي السموم.' },
  { q: 'أغلب السجائر الإلكترونية فيها نيكوتين يسبب الإدمان.', a: true, x: 'صح. أغلب منتجات الفيب فيها نيكوتين، وبعض المنتجات المكتوب عليها «بدون نيكوتين» انكشف إن فيها نيكوتين.' },
  { q: 'الحشيش نبات طبيعي، فما يسبب إدمان.', a: false, x: 'خرافة. «طبيعي» ما تعني آمن. تقريبًا ٣ من كل ١٠ متعاطين للحشيش يصابون باضطراب تعاطيه (CDC)، ويأثر على الذاكرة والتركيز، خصوصًا في عمر الشباب.' },
  { q: 'حبوب الكبتاجون تساعد على التركيز في المذاكرة.', a: false, x: 'خرافة خطيرة. تسبب أرق وقلق وتوتر وممكن هلاوس، والإدمان عليها سريع، وأي نشاط مؤقت يعقبه انهيار وتعب أشد.' },
  { q: 'التدخين السلبي يضر اللي حول المدخن.', a: true, x: 'صح. ما فيه مستوى آمن من التدخين السلبي، ويرفع خطر أمراض القلب والرئة عند غير المدخنين، والأطفال أكثر المتضررين.' },
  { q: 'تجربة المخدرات مرة وحدة ما فيها خطر.', a: false, x: 'خرافة. بعض المواد ممكن تسبب تسمم أو جرعة زائدة من أول مرة، وأغلب حالات الإدمان بدأت بـ«تجربة وحدة بس».' },
  { q: 'جسمك يبدأ يستفيد من ترك التدخين خلال ساعات.', a: true, x: 'صح. خلال ٢٠ دقيقة ينخفض نبض القلب وضغط الدم، وخلال ١٢ ساعة يرجع مستوى أول أكسيد الكربون في الدم لطبيعته (منظمة الصحة العالمية).' },
  { q: 'الإدمان ضعف في الشخصية وقلة إرادة.', a: false, x: 'خرافة. الإدمان مرض يغيّر طريقة عمل الدماغ، وله علاج فعّال. طلب المساعدة قوة، مو ضعف.' },
  { q: 'المدخن يقدر يوقف متى ما بغى بسهولة.', a: false, x: 'خرافة. النيكوتين من أكثر المواد إدمانًا، وأغلب المحاولات تنجح أكثر مع دعم: عيادات الإقلاع، والاستشارة، والأهل والأصحاب.' },
  { q: 'في السعودية فيه رقم لاستشارات الإدمان بسرية.', a: true, x: 'صح. الرقم ١٩٥٥ لاستشارات الإدمان ضمن المشروع الوطني للوقاية من المخدرات «نبراس»، وتقدر تتصل عنك أو عن شخص تعرفه.' },
];
var quiz = { i: 0, score: 0, picked: null };
function renderQuiz() {
  const box = $('#quizBox'); if (!box) return;
  const n = QUIZ.length;
  if (quiz.i >= n) {
    const s = quiz.score, msg = s === n ? 'ممتاز! وعيك عالي 👏 شارك الاختبار مع أصحابك.' : s >= 7 ? 'زين! معلوماتك قوية، وصار عندك معلومات جديدة.' : 'ولا يهمك، الحين صرت تعرف أكثر. شارك الاختبار عشان غيرك يستفيد.';
    const share = `جربت اختبار «صح أو خرافة» من نادي نبراس وجبت ${s} من ${n} — جرّبه: ${location.origin + location.pathname}#quiz`;
    box.innerHTML = `<div class="qz-end"><div class="qz-score"><b>${ar(s)}</b><span>من ${ar(n)}</span></div><h2>${s === n ? 'العلامة كاملة!' : 'خلصت الاختبار'}</h2><p>${msg}</p>
      <div class="qz-acts"><button class="btn gold" id="qzShare">شارك النتيجة</button><button class="btn ghost" id="qzAgain">أعد الاختبار</button><a class="btn ghost" href="#help">اطلب المساعدة</a></div></div>`;
    $('#qzAgain').onclick = () => { Object.assign(quiz, { i: 0, score: 0, picked: null }); renderQuiz(); };
    $('#qzShare').onclick = async () => { if (navigator.share) { try { await navigator.share({ title: 'صح أو خرافة؟ | نادي نبراس', text: share }); } catch {} } else open('https://wa.me/?text=' + encodeURIComponent(share), '_blank', 'noopener'); };
    return;
  }
  const it = QUIZ[quiz.i], done = quiz.picked !== null, right = done && quiz.picked === it.a;
  box.innerHTML = `<div class="qz-top"><span>سؤال ${ar(quiz.i + 1)} من ${ar(n)}</span><span>✓ ${ar(quiz.score)}</span></div>
    <div class="qz-bar"><i style="width:${Math.round((quiz.i + (done ? 1 : 0)) / n * 100)}%"></i></div>
    <p class="qz-q">${esc(it.q)}</p>
    <div class="qz-btns"><button class="qz-b t${done && it.a ? ' ok' : ''}${done && quiz.picked === true && !it.a ? ' no' : ''}" data-qz="1" ${done ? 'disabled' : ''}>✓ صح</button><button class="qz-b f${done && !it.a ? ' ok' : ''}${done && quiz.picked === false && it.a ? ' no' : ''}" data-qz="0" ${done ? 'disabled' : ''}>✗ خرافة</button></div>
    ${done ? `<div class="qz-x ${right ? 'ok' : 'no'}" role="status"><b>${right ? 'إجابة صحيحة 👏' : 'مو بالضبط'}</b><p>${esc(it.x)}</p></div><button class="btn gold qz-next" id="qzNext">${quiz.i + 1 < n ? 'السؤال التالي' : 'شوف نتيجتك'}</button>` : ''}`;
  box.querySelectorAll('[data-qz]').forEach(b => b.onclick = () => { quiz.picked = b.dataset.qz === '1'; if (quiz.picked === it.a) quiz.score++; renderQuiz(); $('#qzNext')?.focus(); });
  const nx = $('#qzNext'); if (nx) nx.onclick = () => { quiz.i++; quiz.picked = null; renderQuiz(); $('#quizBox').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
}

// ===================== تصدير بيانات النادي (Excel) =====================
async function exportExcel(btn) {
  btn.disabled = true; const old = btn.textContent; btn.textContent = 'جارٍ تجهيز الملف…';
  try {
    await (window.XLSX ? Promise.resolve() : loadScript('assets/js/xlsx.mini.min.js'));
    const [us, evs, pr, pts] = await Promise.all([api.users(), api.events(), api.present().catch(() => []), api.points().catch(() => [])]);
    const nameOf = id => us.find(u => u.uid === id)?.name || '';
    const evName = id => evs.find(e => e.id === id)?.title || '';
    const d = t => t ? new Date(t).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }) : '';
    const sheet = (rows, widths) => { const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = widths.map(w => ({ wch: w })); ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1, c: rows[0].length - 1 } }) }; return ws; };
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet([['الاسم', 'الدور', 'اللجنة', 'الفئة', 'الكلية', 'التخصص', 'الحالة', 'تاريخ التسجيل'],
      ...us.sort((a, b) => (ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9)).map(u => [u.name, ROLES[u.role] || u.role, u.committee ? cname(u.committee) : '', (u.gender || 'm') === 'f' ? 'طالبة' : 'طالب', u.college || '', u.major || '', u.approved ? 'معتمد' : 'بانتظار الاعتماد', d(u.createdAt)])], [28, 16, 24, 8, 30, 22, 16, 16]), 'الأعضاء');
    XLSX.utils.book_append_sheet(wb, sheet([['الفعالية', 'التاريخ', 'الوقت', 'المكان', 'المسجّلون', 'الحاضرون فعليًا', 'المتطوعون', 'المطلوب من المتطوعين'],
      ...evs.sort((a, b) => a.date.localeCompare(b.date)).map(e => [e.title, e.date, e.time || '', e.place || '', (e.attendees || []).length, pr.filter(x => x.eid === e.id).length, (e.volunteers || []).length, e.volNeeded || 0])], [40, 12, 18, 40, 11, 14, 11, 12]), 'الفعاليات');
    XLSX.utils.book_append_sheet(wb, sheet([['الفعالية', 'الاسم', 'الفئة', 'وقت تسجيل الحضور'],
      ...pr.sort((a, b) => a.at - b.at).map(x => [evName(x.eid), x.name || nameOf(x.uid), x.gender === 'f' ? 'طالبة' : 'طالب', d(x.at)])], [40, 28, 8, 18]), 'الحضور');
    XLSX.utils.book_append_sheet(wb, sheet([['الاسم', 'اللجنة', 'النقاط', 'السبب', 'سجّلها', 'التاريخ'],
      ...pts.sort((a, b) => a.createdAt - b.createdAt).map(p => [p.name || nameOf(p.uid) || (p.committee ? cname(p.committee) : ''), p.committee ? cname(p.committee) : '', +p.amount || 0, p.reason || '', p.by || '', d(p.createdAt)])], [28, 24, 8, 40, 22, 16]), 'النقاط');
    wb.Workbook = { Views: [{ RTL: true }] };
    XLSX.writeFile(wb, 'بيانات نادي نبراس ' + new Date().toISOString().slice(0, 10) + '.xlsx');
    toast('تم تنزيل الملف');
  } catch (e) { toast(errMsg(e), true); }
  btn.disabled = false; btn.textContent = old;
}
document.addEventListener('click', e => { const b = e.target.closest('#expBtn'); if (b) exportExcel(b); });

// تخزين المنصة على الجهاز: تفتح أسرع وتشتغل لو النت ضعيف
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
