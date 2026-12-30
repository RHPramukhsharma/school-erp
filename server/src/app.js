// The API as a plain function: handle(request, deps) -> {status, body}.
// deps = {store, signer, users, payments, now}. Swapping deps lets tests run without AWS.
const LEVEL_WORDS = ['Class', 'Standard', 'Grade', 'Year', 'Semester', 'Batch'];
const STAGES = ['New', 'Called', 'Visited', 'Applied', 'Admitted', 'Closed'];
const DOC_TYPES = ['Transfer certificate', 'Bonafide certificate', 'Study certificate', 'Character certificate'];
const ROLES = ['group', 'principal', 'teacher', 'parent', 'student', 'driver'];
const STAFF = ['group', 'principal'];
// Modules a campus can switch on or off, and the roles whose names it can change.
const MODULES = ['enq', 'adm', 'stu', 'fee', 'att', 'hw', 'docs', 'bus', 'tt', 'res', 'notice'];
const TYPES = ['School', 'College', 'University', 'Coaching institute', 'Other'];
// Campora's own price: per student a year by size, white label extra, a one-time setup fee, plus 18% GST.
const TIERS = [[500, 250], [2000, 210], [10000, 170], [Infinity, 130]];
export function quote(size, plan) {
  const n = Math.max(1, Math.round(Number(size) || 1)), rate = TIERS.find(t => n <= t[0])[1];
  const year = n * rate + (plan === 'campus-plus' ? 30000 : 0), setup = 10000, gst = Math.round((year + setup) * 0.18);
  return {students: n, rate, year, setup, gst, total: year + setup + gst};
}
const cleanModules = v => Array.isArray(v) ? MODULES.filter(m => v.includes(m)) : MODULES.slice();
const cleanRoleNames = v => Object.fromEntries(ROLES.filter(r => v && typeof v[r] === 'string' && v[r].trim()).map(r => [r, v[r].trim().slice(0, 30)]));
const cleanRoles = v => Array.isArray(v) ? ROLES.filter(r => r === 'group' || v.includes(r)) : ROLES.slice();

class HttpError extends Error {constructor(status, msg) {super(msg); this.status = status;}}
const fail = (s, m) => {throw new HttpError(s, m);};
const need = (cond, msg = 'Not allowed') => {if (!cond) fail(403, msg);};
const str = (v, max = 200) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const id = (p, n) => p + n().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
const day = n => new Date(n()).toISOString().slice(0, 10);

// The bytes that get signed. Keep the field order stable: changing it breaks old signatures.
export const certBody = (school, d) => JSON.stringify({id: d.id, type: d.type, student: d.sname, level: d.level, pen: d.pen, issued: d.issued, school: school.name, reason: d.reason});

function canSeeStudent(me, s) {
  if (STAFF.includes(me.role)) return true;
  if (me.role === 'teacher') return s.level === me.level && s.section === me.section;
  if (me.role === 'parent') return s.parent === me.email;
  if (me.role === 'student') return s.student === me.email;
  return false;
}

export async function handle(req, deps) {
  try {
    return await route(req, deps);
  } catch (e) {
    if (e instanceof HttpError) return {status: e.status, body: {error: e.message}};
    console.error(e);
    return {status: 500, body: {error: 'Something went wrong'}};
  }
}

async function route(req, {store, signer, users, payments, notify, now = Date.now}) {
  const {method, path, body = {}, email, query = {}} = req;
  const parts = path.replace(/^\/+|\/+$/g, '').split('/');
  const is = (m, ...p) => method === m && parts.length === p.length && p.every((x, i) => x === '*' || x === parts[i]);

  // Public routes
  if (is('GET', 'verify', '*')) {
    const pub = await store.getVerify(parts[1].toUpperCase());
    if (!pub) return {status: 404, body: {valid: false, reason: 'Not found'}};
    const school = await store.getSchool(pub.schoolId);
    const d = await store.get(pub.schoolId, 'DOC', pub.id);
    if (!d || d.status !== 'Issued') return {status: 404, body: {valid: false, reason: 'Not issued'}};
    const valid = await signer.verify(certBody(school, d), d.sig);
    return {status: 200, body: {valid, type: d.type, student: d.sname, issued: d.issued, school: school.name}};
  }
  if (is('GET', 'brand', '*')) {
    // White label: only campuses on the Campus Plus plan that turned it on get their own look.
    const x = await store.getSlug(String(parts[1]).toLowerCase());
    const sc = x && await store.getSchool(x.schoolId);
    if (!sc || sc.plan !== 'campus-plus' || !sc.brand?.on) return {status: 404, body: {}};
    return {status: 200, body: {name: sc.name, short: sc.brand.short || '', color: sc.brand.color, logo: sc.brand.logo || ''}};
  }
  if (is('POST', 'signup')) {
    // A new campus signs itself up: the campus record and its first admin are created, then the admin signs in with an email code.
    if (str(body.website)) fail(400, 'Something went wrong'); // a hidden field that only bots fill in
    const c = body.campus || {}, a = body.admin || {};
    const name = str(c.name, 120), aemail = str(a.email, 200).toLowerCase();
    if (!name) fail(400, 'Enter the institution’s name');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(aemail)) fail(400, 'Enter a valid work email');
    if (await store.getUser(aemail)) fail(409, 'This email already has an account. Sign in instead.');
    const levelWord = str(c.levelWord, 30) || 'Class';
    const base = (str(c.slug, 40) || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36) || 'campus';
    let slug = base, n = 1;
    while (await store.getSlug(slug)) slug = base + '-' + (++n);
    const sid = id('SCH', now);
    const school = {id: sid, name, slug, plan: 'standard', status: 'trial', createdAt: day(now),
      type: TYPES.includes(c.type) ? c.type : 'School', city: str(c.city, 60), size: Math.max(0, Math.min(200000, Math.round(Number(c.size) || 0))),
      board: str(c.board, 40), levelWord,
      levels: (c.levels || []).map(x => str(x, 30)).filter(Boolean).slice(0, 40),
      sections: (c.sections || []).map(x => str(x, 10)).filter(Boolean).slice(0, 26),
      modules: cleanModules(c.modules), roles: cleanRoles(c.roles), roleNames: cleanRoleNames(c.roleNames),
      contact: {name: str(a.name, 100), phone: str(a.phone, 20)}, brand: {on: false},
      trialEnds: day(() => now() + 30 * 86400000)};
    school.plan = body.plan === 'campus-plus' ? 'campus-plus' : 'standard';
    const price = quote(school.size, school.plan);
    if (!school.levels.length) school.levels = ['1', '2', '3', '4', '5'];
    if (!school.sections.length) school.sections = ['A'];
    await store.putSchool(school);
    await store.putSlug({slug, schoolId: sid});
    await users.create(aemail);
    await store.putUser({email: aemail, role: 'group', schoolIds: [sid], name: school.contact.name});
    if (notify) await notify([{to: 'campora-team', kind: 'campus-signup', school: name, city: school.city, size: school.size, plan: school.plan, admin: aemail}]);
    let pay = null;
    if (body.pay === 'now') {
      if (!payments) fail(503, 'Online payment is not set up yet. Start the free trial instead.');
      const order = await payments.createOrder({amountPaise: price.total * 100, receipt: sid});
      await store.putOrder({orderId: order.id, schoolId: sid, kind: 'subscription', amt: price.total, status: 'Created', by: aemail});
      pay = {orderId: order.id, keyId: payments.keyId, amount: price.total};
    }
    return {status: 201, body: {slug, school: name, admin: aemail, plan: school.plan, price, trialEnds: school.trialEnds, pay}};
  }
  if (is('POST', 'payments', 'webhook')) {
    if (!payments) fail(404, 'Payments are not set up');
    const evt = payments.readWebhook(req.rawBody, req.headers || {});
    if (!evt) fail(400, 'Bad signature');
    if (evt.captured) {
      const order = await store.getOrder(evt.orderId);
      if (order && order.status !== 'Paid' && order.kind === 'subscription') {
        const sc = await store.getSchool(order.schoolId);
        if (sc) await store.putSchool({...sc, status: 'active', paidUntil: day(() => now() + 365 * 86400000)});
        await store.putOrder({...order, status: 'Paid', paymentId: evt.paymentId});
      } else if (order && order.status !== 'Paid') {
        await store.applyPayment(order.schoolId, order.studentId, {id: evt.paymentId, amt: order.amt, date: day(now), mode: 'Online', ref: evt.paymentId, orderId: evt.orderId});
        await store.putOrder({...order, status: 'Paid', paymentId: evt.paymentId});
      }
    }
    return {status: 200, body: {ok: true}};
  }

  // Signed-in routes
  if (!email) fail(401, 'Sign in first');
  const me = await store.getUser(email.toLowerCase());
  if (!me) fail(403, 'This email has no account yet. Ask your school to add you.');
  let schoolId = me.schoolId;
  if (me.role === 'group') {
    schoolId = str(query.school) || me.schoolIds?.[0];
    need(me.schoolIds?.includes(schoolId), 'Not one of your schools');
  }
  const school = await store.getSchool(schoolId);
  if (!school) fail(404, 'School not found');
  const staff = STAFF.includes(me.role);

  if (is('GET', 'me')) return {status: 200, body: {me, school}};

  if (is('PUT', 'school')) {
    need(staff);
    const levelWord = str(body.levelWord, 30);
    if (!levelWord) fail(400, 'Level word is required');
    const next = {...school, name: str(body.name, 120) || school.name, levelWord,
      levels: (body.levels || []).map(x => str(x, 30)).filter(Boolean).slice(0, 40),
      sections: (body.sections || []).map(x => str(x, 10)).filter(Boolean).slice(0, 26)};
    if (body.modules) next.modules = cleanModules(body.modules);
    if (body.roles) next.roles = cleanRoles(body.roles);
    if (body.roleNames) next.roleNames = cleanRoleNames(body.roleNames);
    if (body.city !== undefined) next.city = str(body.city, 60);
    if (TYPES.includes(body.type)) next.type = body.type;
    if (body.brand) {
      const b = body.brand, logo = typeof b.logo === 'string' ? b.logo : '';
      if (b.color && !/^#[0-9a-f]{6}$/i.test(b.color)) fail(400, 'Colour must look like #1a2b3c');
      if (logo && (!/^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(logo) || logo.length > 280000)) fail(400, 'Logo must be a PNG, JPG, WebP or SVG under 200 KB');
      next.brand = {on: !!b.on && school.plan === 'campus-plus', short: str(b.short, 4).toUpperCase(), color: b.color || '#2337e0', logo};
    }
    await store.putSchool(next);
    return {status: 200, body: next};
  }

  if (is('POST', 'users')) {
    need(staff);
    const role = str(body.role, 20), uemail = str(body.email, 200).toLowerCase();
    need(ROLES.includes(role) && role !== 'group', 'Pick principal, teacher, parent, student or driver');
    need(me.role === 'group' || role !== 'principal', 'Only a group admin can add a principal');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(uemail)) fail(400, 'Enter a valid email');
    const user = {email: uemail, role, schoolId, level: str(body.level, 30), section: str(body.section, 10)};
    await users.create(uemail);
    await store.putUser(user);
    return {status: 201, body: user};
  }

  if (is('GET', 'enquiries')) {need(staff); return {status: 200, body: await store.list(schoolId, 'ENQ')};}
  if (is('POST', 'enquiries')) {
    need(staff);
    const e = {id: id('E', now), name: str(body.name, 100), level: str(body.level, 30), contact: str(body.contact, 200), stage: 'New', date: day(now)};
    if (!e.name) fail(400, 'Child’s name is required');
    await store.put(schoolId, 'ENQ', e);
    return {status: 201, body: e};
  }
  if (is('PATCH', 'enquiries', '*')) {
    need(staff);
    const e = await store.get(schoolId, 'ENQ', parts[1]) || fail(404, 'Enquiry not found');
    if (!STAGES.includes(body.stage)) fail(400, 'Unknown stage');
    e.stage = body.stage; await store.put(schoolId, 'ENQ', e);
    return {status: 200, body: e};
  }
  if (is('POST', 'enquiries', '*', 'admit')) {
    need(staff);
    const e = await store.get(schoolId, 'ENQ', parts[1]) || fail(404, 'Enquiry not found');
    if (e.stage === 'Admitted') fail(409, 'Already admitted');
    const s = {id: id('S', now), name: e.name, level: e.level, section: school.sections[0] || 'A', pen: '', apaar: '', parent: e.contact.toLowerCase(), student: '', fee: Number(body.fee) > 0 ? Math.round(body.fee) : 0, paid: 0};
    await store.put(schoolId, 'STU', s);
    e.stage = 'Admitted'; e.studentId = s.id; await store.put(schoolId, 'ENQ', e);
    return {status: 201, body: s};
  }

  const studentOnly = me.role === 'student';
  if (studentOnly && ['payments', 'docs', 'attendance', 'enquiries', 'users', 'school'].includes(parts[0])) fail(403, 'Students can see homework and learning only');

  if (is('GET', 'students')) return {status: 200, body: (await store.list(schoolId, 'STU')).filter(s => canSeeStudent(me, s))};
  if (is('PATCH', 'students', '*')) {
    need(staff);
    const s = await store.get(schoolId, 'STU', parts[1]) || fail(404, 'Student not found');
    if ('apaar' in body) {const a = str(body.apaar, 12); if (a && !/^\d{12}$/.test(a)) fail(400, 'APAAR ID has 12 digits'); s.apaar = a;}
    if ('pen' in body) {const p = str(body.pen, 11); if (p && !/^\d{11}$/.test(p)) fail(400, 'PEN has 11 digits'); s.pen = p;}
    for (const k of ['name', 'level', 'section', 'parent', 'student', 'busRoute']) if (k in body) s[k] = str(body[k], 200);
    if ('busStop' in body) s.busStop = Math.max(0, Math.round(Number(body.busStop) || 0));
    if ('fee' in body) s.fee = Math.max(0, Math.round(Number(body.fee) || 0));
    await store.put(schoolId, 'STU', s);
    return {status: 200, body: s};
  }

  if (is('GET', 'attendance', '*')) {
    const rec = await store.get(schoolId, 'ATT', parts[1]) || {id: parts[1], marks: {}};
    const seen = new Set((await store.list(schoolId, 'STU')).filter(s => canSeeStudent(me, s)).map(s => s.id));
    return {status: 200, body: {date: parts[1], marks: Object.fromEntries(Object.entries(rec.marks).filter(([k]) => seen.has(k)))}};
  }
  if (is('PUT', 'attendance', '*')) {
    need(staff || me.role === 'teacher');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(parts[1])) fail(400, 'Date must be YYYY-MM-DD');
    const mine = new Map((await store.list(schoolId, 'STU')).filter(s => canSeeStudent(me, s)).map(s => [s.id, s]));
    const rec = await store.get(schoolId, 'ATT', parts[1]) || {id: parts[1], marks: {}};
    const absent = [];
    for (const [sid, v] of Object.entries(body.marks || {})) {
      need(mine.has(sid), 'Not your student');
      if (!['P', 'A', ''].includes(v)) fail(400, 'Use P, A or empty');
      if (v === 'A' && rec.marks[sid] !== 'A') absent.push(mine.get(sid));
      rec.marks[sid] = v;
    }
    await store.put(schoolId, 'ATT', rec);
    if (absent.length && notify) await notify(absent.map(s => ({to: s.parent, kind: 'absent', student: s.name, date: parts[1]})));
    return {status: 200, body: rec};
  }

  if (is('POST', 'payments', 'record')) {
    need(staff);
    const s = await store.get(schoolId, 'STU', str(body.studentId, 40)) || fail(404, 'Student not found');
    const amt = Math.round(Number(body.amount) || 0);
    if (amt < 1 || amt > s.fee - s.paid) fail(400, 'Amount must be between 1 and the amount due');
    const r = {id: id('R', now), amt, date: day(now), mode: 'Counter', ref: ''};
    await store.applyPayment(schoolId, s.id, r);
    return {status: 201, body: r};
  }
  if (is('POST', 'payments', 'order')) {
    need(me.role === 'parent' || staff);
    if (!payments) fail(503, 'Online payment is not set up for this school yet');
    const s = await store.get(schoolId, 'STU', str(body.studentId, 40)) || fail(404, 'Student not found');
    need(canSeeStudent(me, s));
    const amt = Math.round(Number(body.amount) || 0);
    if (amt < 1 || amt > s.fee - s.paid) fail(400, 'Amount must be between 1 and the amount due');
    const order = await payments.createOrder({amountPaise: amt * 100, receipt: s.id});
    await store.putOrder({orderId: order.id, schoolId, studentId: s.id, amt, status: 'Created', by: me.email});
    return {status: 201, body: {orderId: order.id, keyId: payments.keyId, amount: amt}};
  }
  if (is('GET', 'payments')) {
    const seen = new Set((await store.list(schoolId, 'STU')).filter(s => canSeeStudent(me, s)).map(s => s.id));
    return {status: 200, body: (await store.list(schoolId, 'PAY')).filter(p => seen.has(p.studentId))};
  }

  // Homework (learning): teachers set it for a class; students and parents of that class see it.
  const myClasses = async () => {
    if (staff) return null; // all classes
    if (me.role === 'teacher') return [me.level + '|' + me.section];
    return (await store.list(schoolId, 'STU')).filter(s => canSeeStudent(me, s)).map(s => s.level + '|' + s.section);
  };
  if (is('GET', 'homework')) {
    const cls = await myClasses();
    const items = (await store.list(schoolId, 'HW')).filter(h => !cls || cls.includes(h.level + '|' + h.section));
    return {status: 200, body: items.sort((a, b) => (b.due + b.id).localeCompare(a.due + a.id))};
  }
  if (is('POST', 'homework')) {
    need(staff || me.role === 'teacher', 'Only teachers can set homework');
    const h = {id: id('H', now), level: str(body.level, 30), section: str(body.section, 10), subject: str(body.subject, 60), title: str(body.title, 160), details: str(body.details, 2000), due: str(body.due, 10), by: me.email, done: []};
    if (me.role === 'teacher') {h.level = me.level; h.section = me.section;}
    if (!h.title || !h.subject) fail(400, 'Subject and title are required');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(h.due)) fail(400, 'Due date must be YYYY-MM-DD');
    await store.put(schoolId, 'HW', h);
    return {status: 201, body: h};
  }
  if (is('POST', 'homework', '*', 'done')) {
    need(me.role === 'student', 'Only the student marks homework done');
    const h = await store.get(schoolId, 'HW', parts[1]) || fail(404, 'Homework not found');
    const cls = await myClasses(); need(cls.includes(h.level + '|' + h.section));
    const kid = (await store.list(schoolId, 'STU')).find(s => s.student === me.email);
    if (kid && !h.done.includes(kid.id)) h.done.push(kid.id);
    await store.put(schoolId, 'HW', h);
    return {status: 200, body: h};
  }

  // School bus: staff set routes, the driver's phone posts its position, parents see the bus and get alerts.
  const busKm = (a, b) => {const r = x => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng); const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h));};
  const busEta = (from, to) => Math.round(busKm(from, to) * 1.3 / 20 * 60); // road factor 1.3, 20 busKm/h city average
  const busDay = () => new Date(now()).toISOString().slice(0, 10);
  if (is('PUT', 'bus', 'routes', '*')) {
    need(staff);
    const stops = (body.stops || []).slice(0, 60).map(x => ({name: str(x.name, 80), lat: Number(x.lat), lng: Number(x.lng)}));
    if (!stops.length || stops.some(x => !x.name || !isFinite(x.lat) || !isFinite(x.lng))) fail(400, 'Each stop needs a name, lat and lng');
    const r = {id: parts[2], name: str(body.name, 80) || parts[2], bus: str(body.bus, 20), driver: str(body.driver, 200).toLowerCase(), stops};
    await store.put(schoolId, 'ROUTE', r);
    return {status: 200, body: r};
  }
  if (is('POST', 'bus', '*', 'location')) {
    const r = await store.get(schoolId, 'ROUTE', parts[1]) || fail(404, 'Route not found');
    need(staff || (me.role === 'driver' && r.driver === me.email), 'Only this route’s driver can share the bus location');
    const lat = Number(body.lat), lng = Number(body.lng);
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) fail(400, 'Send lat and lng');
    const live = (await store.get(schoolId, 'BUSLIVE', r.id)) || {id: r.id};
    const today = busDay(), fresh = live.day !== today;
    if (fresh) Object.assign(live, {day: today, startedAt: now(), alerted: {}});
    Object.assign(live, {lat, lng, at: now()});
    const kids = (await store.list(schoolId, 'STU')).filter(x => x.busRoute === r.id && x.parent);
    const out = [];
    if (fresh) kids.forEach(k => out.push({to: k.parent, kind: 'bus-started', student: k.name, route: r.name, bus: r.bus}));
    for (const k of kids) {
      const stop = r.stops[k.busStop || 0]; if (!stop) continue;
      const eta = busEta({lat, lng}, stop), key = k.id;
      if (eta <= 15 && !live.alerted[key]) {live.alerted[key] = true; out.push({to: k.parent, kind: 'bus-15min', student: k.name, stop: stop.name, eta});}
    }
    await store.put(schoolId, 'BUSLIVE', live);
    if (out.length && notify) await notify(out);
    return {status: 200, body: {ok: true, alerts: out.length}};
  }
  if (is('GET', 'bus', '*')) {
    const r = await store.get(schoolId, 'ROUTE', parts[1]) || fail(404, 'Route not found');
    const mine = (await store.list(schoolId, 'STU')).filter(x => x.busRoute === r.id && canSeeStudent(me, x));
    need(staff || (me.role === 'driver' && r.driver === me.email) || mine.length, 'This bus route is not linked to you');
    const live = await store.get(schoolId, 'BUSLIVE', r.id);
    const on = live && live.day === busDay();
    return {status: 200, body: {route: r, live: on ? {lat: live.lat, lng: live.lng, at: live.at, startedAt: live.startedAt} : null,
      children: mine.map(k => ({id: k.id, name: k.name, stop: r.stops[k.busStop || 0]?.name, eta: on && r.stops[k.busStop || 0] ? busEta(live, r.stops[k.busStop || 0]) : null}))}};
  }

  if (is('GET', 'docs')) {
    const seen = new Set((await store.list(schoolId, 'STU')).filter(s => canSeeStudent(me, s)).map(s => s.id));
    return {status: 200, body: (await store.list(schoolId, 'DOC')).filter(d => seen.has(d.sid))};
  }
  if (is('POST', 'docs')) {
    need(me.role === 'parent' || staff);
    const s = await store.get(schoolId, 'STU', str(body.studentId, 40)) || fail(404, 'Student not found');
    need(canSeeStudent(me, s));
    if (!DOC_TYPES.includes(body.type)) fail(400, 'Unknown document type');
    const d = {id: id('TC', now), sid: s.id, sname: s.name, level: school.levelWord + ' ' + s.level, pen: s.pen, type: body.type, reason: str(body.reason, 200), reqd: day(now), status: 'Requested', by: me.email};
    await store.put(schoolId, 'DOC', d);
    return {status: 201, body: d};
  }
  if (is('POST', 'docs', '*', 'sign')) {
    need(staff, 'Only the principal can sign');
    const d = await store.get(schoolId, 'DOC', parts[1]) || fail(404, 'Document not found');
    if (d.status !== 'Requested') fail(409, 'Already ' + d.status.toLowerCase());
    const s = await store.get(schoolId, 'STU', d.sid);
    if (d.type === 'Transfer certificate' && s && s.fee > s.paid && !body.feesDueOk) fail(409, 'Fees are due. Send feesDueOk to sign anyway.');
    d.issued = day(now); d.signedBy = me.email;
    d.sig = await signer.sign(certBody(school, d));
    d.status = 'Issued';
    await store.put(schoolId, 'DOC', d);
    await store.putVerify({id: d.id, schoolId});
    return {status: 200, body: d};
  }
  if (is('POST', 'docs', '*', 'decline')) {
    need(staff);
    const d = await store.get(schoolId, 'DOC', parts[1]) || fail(404, 'Document not found');
    if (d.status !== 'Requested') fail(409, 'Already ' + d.status.toLowerCase());
    d.status = 'Declined'; await store.put(schoolId, 'DOC', d);
    return {status: 200, body: d};
  }

  fail(404, 'No such route');
}
export {LEVEL_WORDS, STAGES, DOC_TYPES};
