// Two backends with one interface.
//  - demo: sample data kept in this browser (used when there is no config.json, like the preview)
//  - live: the AWS server, with Cognito email codes (used when config.json gives apiUrl and clientId)
import {load as loadLocal, persist, seed, today, uid, sign, check} from './store.js';

export async function pickBackend() {
  try {
    const r = await fetch('config.json', {cache: 'no-store'});
    if (r.ok) {const c = await r.json(); if (c.apiUrl && c.clientId) return liveBackend(c);}
  } catch (e) { /* no config: demo */ }
  return demoBackend();
}

function demoBackend() {
  let S = loadLocal();
  let pending = null;
  const save = () => persist(S);
  const stu = id => S.students.find(s => s.id === id);
  return {
    mode: 'demo',
    sampleUsers: () => S.users,
    async startSignIn(email) {
      const u = S.users.find(x => x.email === email.trim().toLowerCase());
      if (!u) throw new Error('No account uses this email yet. Ask your school to add you.');
      pending = {u, code: String(Math.floor(100000 + Math.random() * 900000)), until: Date.now() + 300000};
      return {role: u.role, demoCode: pending.code};
    },
    async finishSignIn(email, code) {
      if (!pending || Date.now() > pending.until) throw new Error('The code has expired. Send a new one.');
      if (code.trim() !== pending.code) throw new Error('That code is not right.');
      const u = pending.u; pending = null; return u;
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
    async brand() {const sc = S.school; return sc.plan === 'campus-plus' && sc.brand?.on ? {name: sc.name, ...sc.brand} : null;},
    async verify(id) {const d = S.docs.find(x => x.id === id && x.status === 'Issued'); if (!d) return null; return {valid: await check(S, d), type: d.type, student: d.sname, issued: d.issued, school: S.school.name};},
    async reset() {S = seed(); save();},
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
