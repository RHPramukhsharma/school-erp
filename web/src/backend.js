// Two backends with one interface.
//  - demo: sample data kept in this browser (used when there is no config.json, like the preview)
//  - live: the AWS server, with Cognito email codes (used when config.json gives apiUrl and clientId)
import {load as loadLocal, persist, seed, today, uid, sign, check, quote, slugify, MODULES, ROLE_KEYS} from './store.js';
const CKEY = 'campora-campuses';
const loadCampuses = () => {try {return JSON.parse(localStorage.getItem(CKEY)) || [];} catch (e) {return [];}};
const campusParam = () => new URLSearchParams(location.search).get('campus') || '';

export async function pickBackend() {
  // ?demo=1 opens the sample campus in this browser, even when the live server is set up.
  if (new URLSearchParams(location.search).has('demo')) return demoBackend();
  try {
    const r = await fetch('config.json', {cache: 'no-store'});
    if (r.ok) {const c = await r.json(); if (c.apiUrl && c.clientId) return liveBackend(c);}
  } catch (e) { /* no config: demo */ }
  return demoBackend();
}

function demoBackend() {
  let sample = loadLocal(), campuses = loadCampuses(), cur = -1;
  let S = sample;
  let pending = null;
  const save = () => {if (cur < 0) {sample = S; persist(S);} else {campuses[cur] = S; try {localStorage.setItem(CKEY, JSON.stringify(campuses));} catch (e) {}}};
  const findUser = email => {
    const e = email.trim().toLowerCase(), a = sample.users.find(x => x.email === e);
    if (a) return {u: a, idx: -1};
    const i = campuses.findIndex(c => c.users.some(x => x.email === e));
    return i < 0 ? null : {u: campuses[i].users.find(x => x.email === e), idx: i};
  };
  const stu = id => S.students.find(s => s.id === id);
  return {
    mode: 'demo',
    sampleUsers: () => sample.users,
    async startSignIn(email) {
      const f = findUser(email);
      if (!f) throw new Error('No account uses this email yet. Sign up your campus, or ask your campus admin to add you.');
      pending = {...f, code: String(Math.floor(100000 + Math.random() * 900000)), until: Date.now() + 300000};
      return {role: f.u.role, demoCode: pending.code, school: f.idx < 0 ? sample.school.name : campuses[f.idx].school.name};
    },
    async finishSignIn(email, code) {
      if (!pending || Date.now() > pending.until) throw new Error('The code has expired. Send a new one.');
      if (code.trim() !== pending.code) throw new Error('That code is not right.');
      cur = pending.idx; S = cur < 0 ? sample : campuses[cur];
      const u = pending.u; pending = null; return u;
    },
    async signUp(f) {
      const email = f.admin.email.trim().toLowerCase();
      if (findUser(email)) throw new Error('This email already has an account. Sign in instead.');
      const all = [sample, ...campuses].map(c => c.school.slug);
      let slug = slugify(f.campus.name), n = 1; const base = slug; while (all.includes(slug)) slug = base + '-' + (++n);
      const price = quote(f.campus.size, f.plan);
      if (f.pay === 'now') await new Promise(r => setTimeout(r, 1400));
      const d = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10), y = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
      campuses.push({
        school: {...f.campus, slug, plan: f.plan, status: f.pay === 'now' ? 'active' : 'trial', trialEnds: d, paidUntil: f.pay === 'now' ? y : '', brand: {on: false, short: '', color: '#2337e0', logo: ''},
          modules: f.campus.modules || MODULES.map(m => m.k), roles: f.campus.roles || ROLE_KEYS.slice(), roleNames: f.campus.roleNames || {}, contact: {name: f.admin.name, phone: f.admin.phone}},
        users: [{email, role: 'group', name: f.admin.name}], students: [], enquiries: [], homework: [], att: {}, pays: [], docs: [], key: null});
      try {localStorage.setItem(CKEY, JSON.stringify(campuses));} catch (e) {}
      return {slug, school: f.campus.name, admin: email, plan: f.plan, price, trialEnds: d, paid: f.pay === 'now'};
    },
    signOut() {},
    async load() {S.homework = S.homework || []; return structuredClone(S);},
    async addEnquiry(f) {S.enquiries.unshift({id: uid('E'), ...f, stage: 'New', date: today()}); save();},
    async setStage(id, stage) {S.enquiries.find(e => e.id === id).stage = stage; save();},
    async admit(id) {
      const e = S.enquiries.find(x => x.id === id);
      S.students.push({id: uid('S'), name: e.name, level: e.level, section: S.school.sections[0] || 'A', pen: '', apaar: '', parent: e.contact, fee: 24000, paid: 0});
      e.stage = 'Admitted'; save();
    },
    async setApaar(id, v) {stu(id).apaar = v; save();},
    async recordPayment(sid, amt, mode = 'Counter', ref = '') {const s = stu(sid); s.paid += amt; S.pays.unshift({id: uid('R'), ref, sid, name: s.name, amt, date: today(), mode}); save();},
    async payOnline(sid, amt, method) {
      await new Promise(r => setTimeout(r, 1200));
      return this.recordPayment(sid, amt, {upi: 'UPI', card: 'Card', nb: 'Net banking'}[method] + ' (sample)', uid('PG'));
    },
    async loadDays() {},
    async addHomework(h) {S.homework = S.homework || []; S.homework.unshift({id: uid('H'), done: [], ...h}); save();},
    async markDone(id, sid) {const h = S.homework.find(x => x.id === id); if (!h.done.includes(sid)) h.done.push(sid); save();},
    async setMarks(date, marks) {S.att[date] = {...(S.att[date] || {}), ...marks}; save();},
    async requestDoc(sid, type, reason) {const s = stu(sid); S.docs.unshift({id: uid('TC'), sid, sname: s.name, level: S.school.levelWord + ' ' + s.level, pen: s.pen, type, reason, reqd: today(), status: 'Requested'}); save();},
    async signDoc(id) {const d = S.docs.find(x => x.id === id); d.issued = today(); d.sig = await sign(S, d); d.status = 'Issued'; save();},
    async declineDoc(id) {S.docs.find(x => x.id === id).status = 'Declined'; save();},
    async saveSchool(sc) {S.school = sc; save();},
    async brand() {
      // The sign-in page shows Campora, unless the address names a campus that has white label turned on.
      const q = campusParam(); if (!q) return null;
      const sc = [sample, ...campuses].map(c => c.school).find(x => x.slug === q);
      return sc && sc.plan === 'campus-plus' && sc.brand?.on ? {name: sc.name, ...sc.brand} : null;
    },
    async verify(id) {const d = S.docs.find(x => x.id === id && x.status === 'Issued'); if (!d) return null; return {valid: await check(S, d), type: d.type, student: d.sname, issued: d.issued, school: S.school.name};},
    async reset() {if (cur < 0) {S = seed(); save();} else {const sc = S.school, us = S.users; S = {school: sc, users: us, students: [], enquiries: [], homework: [], att: {}, pays: [], docs: [], key: null}; save();}},
  };
}

function liveBackend({apiUrl, clientId, region = 'ap-south-1'}) {
  const idp = `https://cognito-idp.${region}.amazonaws.com/`;
  let token = sessionStorage.getItem('erp-token') || '', session = '', att = {};
  const cognito = async (target, body) => {
    const r = await fetch(idp, {method: 'POST', headers: {'Content-Type': 'application/x-amz-json-1.1', 'X-Amz-Target': 'AWSCognitoIdentityProviderService.' + target}, body: JSON.stringify(body)});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const t = String(j.__type || '');
      throw new Error(t.includes('CodeMismatch') ? 'That code is not right.' : t.includes('Expired') || t.includes('NotAuthorized') ? 'The code has expired. Send a new one.' : t.includes('UserNotFound') ? 'No account uses this email yet. Ask your school to add you.' : t.includes('LimitExceeded') || t.includes('TooMany') ? 'Too many tries. Wait a few minutes and try again.' : 'Sign-in failed. Try again.');
    }
    return j;
  };
  const api = async (method, path, body) => {
    const r = await fetch(apiUrl.replace(/\/$/, '') + path, {method, headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + token}, body: body ? JSON.stringify(body) : undefined});
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) {token = ''; sessionStorage.removeItem('erp-token');}
    if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong'), {status: r.status});
    return j;
  };
  let me = null;
  return {
    mode: 'live',
    sampleUsers: () => [],
    async startSignIn(email) {
      const r = await cognito('InitiateAuth', {AuthFlow: 'USER_AUTH', ClientId: clientId, AuthParameters: {USERNAME: email.trim().toLowerCase(), PREFERRED_CHALLENGE: 'EMAIL_OTP'}});
      session = r.Session; return {};
    },
    async finishSignIn(email, code) {
      const r = await cognito('RespondToAuthChallenge', {ChallengeName: 'EMAIL_OTP', ClientId: clientId, Session: session, ChallengeResponses: {USERNAME: email.trim().toLowerCase(), EMAIL_OTP_CODE: code.trim()}});
      token = r.AuthenticationResult.IdToken; sessionStorage.setItem('erp-token', token);
      me = (await api('GET', '/me')).me; return me;
    },
    async signUp(f) {
      const r = await fetch(apiUrl.replace(/\/$/, '') + '/signup', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(f)});
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Sign-up did not go through. Try again.');
      if (j.pay) {
        await new Promise((ok, no) => {if (window.Razorpay) return ok(); const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok; s.onerror = () => no(new Error('The payment page could not load. Your campus is set up on a free trial.')); document.head.appendChild(s);});
        try {await new Promise((ok, no) => new window.Razorpay({key: j.pay.keyId, order_id: j.pay.orderId, amount: j.pay.amount * 100, currency: 'INR', name: 'Campora plan', prefill: {email: j.admin}, handler: ok, modal: {ondismiss: () => no(new Error('cancelled'))}}).open()); j.paid = true;}
        catch (e) {j.paid = false;}
      }
      return j;
    },
    async resume() {if (!token) return null; try {me = (await api('GET', '/me')).me; return me;} catch (e) {return null;}},
    signOut() {token = ''; me = null; att = {}; sessionStorage.removeItem('erp-token');},
    async load() {
      const [{school}, students, homework] = await Promise.all([api('GET', '/me'), api('GET', '/students'), api('GET', '/homework')]);
      if (me && me.role === 'student') return {school, users: [], students, homework, enquiries: [], docs: [], pays: [], att: {}};
      const [docs, pays] = await Promise.all([api('GET', '/docs'), api('GET', '/payments')]);
      const staff = me && ['group', 'principal'].includes(me.role);
      const enquiries = staff ? await api('GET', '/enquiries') : [];
      const d = today(); att[d] = (await api('GET', '/attendance/' + d)).marks;
      const names = Object.fromEntries(students.map(s => [s.id, s.name]));
      return {school, users: [], students, homework, enquiries: enquiries.sort((a, b) => b.id.localeCompare(a.id)), docs: docs.sort((a, b) => b.id.localeCompare(a.id)),
        pays: pays.map(p => ({...p, sid: p.studentId, name: names[p.studentId] || ''})).sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id)), att: {...att}};
    },
    addHomework: h => api('POST', '/homework', h),
    markDone: id => api('POST', `/homework/${id}/done`, {}),
    addEnquiry: f => api('POST', '/enquiries', f),
    setStage: (id, stage) => api('PATCH', '/enquiries/' + id, {stage}),
    admit: id => api('POST', `/enquiries/${id}/admit`, {fee: 24000}),
    setApaar: (id, apaar) => api('PATCH', '/students/' + id, {apaar}),
    recordPayment: (studentId, amount) => api('POST', '/payments/record', {studentId, amount}),
    async payOnline(studentId, amount) {
      const o = await api('POST', '/payments/order', {studentId, amount});
      await new Promise((ok, no) => {if (window.Razorpay) return ok(); const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok; s.onerror = () => no(new Error('The payment page could not load.')); document.head.appendChild(s);});
      await new Promise((ok, no) => new window.Razorpay({key: o.keyId, order_id: o.orderId, amount: o.amount * 100, currency: 'INR', name: 'School fees', handler: ok, modal: {ondismiss: () => no(new Error('Payment was cancelled.'))}}).open());
      await new Promise(r => setTimeout(r, 2500)); // the receipt is written when Razorpay's webhook arrives
    },
    async loadDays(dates) {if (me && me.role === 'student') return; for (const d of dates) if (!att[d]) att[d] = (await api('GET', '/attendance/' + d)).marks;},
    setMarks: (date, marks) => api('PUT', '/attendance/' + date, {marks}),
    requestDoc: (studentId, type, reason) => api('POST', '/docs', {studentId, type, reason}),
    signDoc: (id, feesDueOk) => api('POST', `/docs/${id}/sign`, {feesDueOk: !!feesDueOk}),
    declineDoc: id => api('POST', `/docs/${id}/decline`, {}),
    saveSchool: sc => api('PUT', '/school', sc),
    async brand() {
      const q = new URLSearchParams(location.search).get('campus'), sub = location.hostname.split('.')[0];
      const slug = q || (location.hostname.split('.').length > 2 && !['www', 'app'].includes(sub) ? sub : '');
      if (!slug) return null;
      try {const r = await fetch(apiUrl.replace(/\/$/, '') + '/brand/' + encodeURIComponent(slug)); return r.ok ? await r.json() : null;} catch {return null;}
    },
    async verify(id) {
      const r = await fetch(apiUrl.replace(/\/$/, '') + '/verify/' + encodeURIComponent(id));
      if (r.status === 404) return null;
      return r.json();
    },
    async reset() {},
  };
}
