import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync, sign as csign, verify as cverify, createHmac} from 'node:crypto';
import {handle} from '../src/app.js';
import {memoryStore} from '../src/store-memory.js';

function setup() {
  const store = memoryStore();
  const {privateKey, publicKey} = generateKeyPairSync('ec', {namedCurve: 'P-256'});
  const signer = {sign: async b => csign('sha256', Buffer.from(b), privateKey).toString('base64url'), verify: async (b, s) => cverify('sha256', Buffer.from(b), publicKey, Buffer.from(s, 'base64url'))};
  const created = [], notes = [];
  const users = {create: async e => void created.push(e)};
  const secret = 'whsec';
  const payments = {keyId: 'rzp_test', createOrder: async ({amountPaise}) => ({id: 'order_1', amount: amountPaise}),
    readWebhook: (raw, h) => createHmac('sha256', secret).update(raw).digest('hex') === h['x-razorpay-signature'] ? (e => ({captured: e.event === 'payment.captured', orderId: e.payload.payment.entity.order_id, paymentId: e.payload.payment.entity.id}))(JSON.parse(raw)) : null};
  let t = 1767000000000;
  const deps = {store, signer, users, payments, notify: async n => void notes.push(...n), now: () => t++};
  const call = (email, method, path, body, extra = {}) => handle({email, method, path, body, ...extra}, deps);
  return {store, deps, call, created, notes, secret};
}
async function seeded() {
  const s = setup();
  await s.store.putSchool({id: 'SCH1', name: 'Test School', levelWord: 'Class', levels: ['1', '5'], sections: ['A']});
  await s.store.putUser({email: 'p@x.in', role: 'principal', schoolId: 'SCH1'});
  await s.store.putUser({email: 't@x.in', role: 'teacher', schoolId: 'SCH1', level: '5', section: 'A'});
  await s.store.putUser({email: 'mom@x.in', role: 'parent', schoolId: 'SCH1'});
  await s.store.putUser({email: 'kid@x.in', role: 'student', schoolId: 'SCH1'});
  return s;
}
async function admitted(s) {
  const e = (await s.call('p@x.in', 'POST', '/enquiries', {name: 'Ananya', level: '5', contact: 'mom@x.in'})).body;
  return (await s.call('p@x.in', 'POST', `/enquiries/${e.id}/admit`, {fee: 24000})).body;
}

test('unknown email is refused', async () => {
  const s = await seeded();
  assert.equal((await s.call(undefined, 'GET', '/me')).status, 401);
  assert.equal((await s.call('who@x.in', 'GET', '/me')).status, 403);
});

test('principal admits a child, parent sees only their child', async () => {
  const s = await seeded(); const kid = await admitted(s);
  await s.call('p@x.in', 'POST', '/enquiries', {name: 'Other', level: '1', contact: 'dad@x.in'}).then(r => s.call('p@x.in', 'POST', `/enquiries/${r.body.id}/admit`, {}));
  assert.equal((await s.call('p@x.in', 'GET', '/students')).body.length, 2);
  const mine = (await s.call('mom@x.in', 'GET', '/students')).body;
  assert.deepEqual(mine.map(x => x.id), [kid.id]);
  assert.equal((await s.call('mom@x.in', 'GET', '/enquiries')).status, 403);
});

test('editable level word', async () => {
  const s = await seeded();
  const r = await s.call('p@x.in', 'PUT', '/school', {name: 'Test School', levelWord: 'Standard', levels: ['I', 'II'], sections: ['A']});
  assert.equal(r.body.levelWord, 'Standard');
  assert.equal((await s.call('t@x.in', 'PUT', '/school', {levelWord: 'Grade'})).status, 403);
});

test('teacher marks attendance for own class and parent is notified', async () => {
  const s = await seeded(); const kid = await admitted(s);
  const r = await s.call('t@x.in', 'PUT', '/attendance/2026-12-29', {marks: {[kid.id]: 'A'}});
  assert.equal(r.status, 200);
  assert.equal(s.notes[0].to, 'mom@x.in');
  assert.equal((await s.call('mom@x.in', 'GET', '/attendance/2026-12-29')).body.marks[kid.id], 'A');
});

test('TC: request, fees-due guard, sign, public verify, tamper fails', async () => {
  const s = await seeded(); const kid = await admitted(s);
  const d = (await s.call('mom@x.in', 'POST', '/docs', {studentId: kid.id, type: 'Transfer certificate', reason: 'Moving'})).body;
  assert.equal((await s.call('mom@x.in', 'POST', `/docs/${d.id}/sign`, {})).status, 403);
  assert.equal((await s.call('p@x.in', 'POST', `/docs/${d.id}/sign`, {})).status, 409);
  const signed = (await s.call('p@x.in', 'POST', `/docs/${d.id}/sign`, {feesDueOk: true})).body;
  assert.equal(signed.status, 'Issued');
  const v = await s.call(undefined, 'GET', `/verify/${d.id}`);
  assert.equal(v.body.valid, true);
  const stored = await s.store.get('SCH1', 'DOC', d.id); stored.sname = 'Someone Else'; await s.store.put('SCH1', 'DOC', stored);
  assert.equal((await s.call(undefined, 'GET', `/verify/${d.id}`)).body.valid, false);
});

test('online payment: order then signed webhook, applied once', async () => {
  const s = await seeded(); const kid = await admitted(s);
  const o = await s.call('mom@x.in', 'POST', '/payments/order', {studentId: kid.id, amount: 5000});
  assert.equal(o.status, 201);
  const raw = JSON.stringify({event: 'payment.captured', payload: {payment: {entity: {id: 'pay_1', order_id: 'order_1'}}}});
  const bad = await s.call(undefined, 'POST', '/payments/webhook', {}, {rawBody: raw, headers: {'x-razorpay-signature': 'nope'}});
  assert.equal(bad.status, 400);
  const sig = createHmac('sha256', s.secret).update(raw).digest('hex');
  for (let k = 0; k < 2; k++) assert.equal((await s.call(undefined, 'POST', '/payments/webhook', {}, {rawBody: raw, headers: {'x-razorpay-signature': sig}})).status, 200);
  assert.equal((await s.store.get('SCH1', 'STU', kid.id)).paid, 5000);
  assert.equal((await s.call('mom@x.in', 'GET', '/payments')).body.length, 1);
});

test('counter payment cannot exceed what is due', async () => {
  const s = await seeded(); const kid = await admitted(s);
  assert.equal((await s.call('p@x.in', 'POST', '/payments/record', {studentId: kid.id, amount: 30000})).status, 400);
  assert.equal((await s.call('p@x.in', 'POST', '/payments/record', {studentId: kid.id, amount: 4000})).status, 201);
});

test('principal adds a teacher; only group admin adds a principal', async () => {
  const s = await seeded();
  assert.equal((await s.call('p@x.in', 'POST', '/users', {email: 'new@x.in', role: 'teacher', level: '1', section: 'A'})).status, 201);
  assert.deepEqual(s.created, ['new@x.in']);
  assert.equal((await s.call('p@x.in', 'POST', '/users', {email: 'p2@x.in', role: 'principal'})).status, 403);
});

test('homework: teacher sets, student sees and marks done, student blocked from fees', async () => {
  const s = await seeded(); const kid = await admitted(s);
  await s.call('p@x.in', 'PATCH', `/students/${kid.id}`, {student: 'kid@x.in', section: 'A'});
  const h = await s.call('t@x.in', 'POST', '/homework', {subject: 'Science', title: 'Read chapter 3', due: '2026-12-30'});
  assert.equal(h.status, 201); assert.equal(h.body.level, '5');
  assert.equal((await s.call('kid@x.in', 'GET', '/homework')).body.length, 1);
  assert.equal((await s.call('mom@x.in', 'GET', '/homework')).body.length, 1);
  assert.equal((await s.call('kid@x.in', 'POST', `/homework/${h.body.id}/done`, {})).body.done[0], kid.id);
  assert.equal((await s.call('kid@x.in', 'GET', '/payments')).status, 403);
  assert.equal((await s.call('kid@x.in', 'GET', '/docs')).status, 403);
  assert.equal((await s.call('kid@x.in', 'POST', '/homework', {subject: 'x', title: 'y', due: '2026-12-30'})).status, 403);
});

test('white label: only a Campus Plus school with branding on gets its own look', async () => {
  const s = await seeded();
  await s.store.putSlug({slug: 'svs', schoolId: 'SCH1'});
  await s.call('p@x.in', 'PUT', '/school', {levelWord: 'Class', brand: {on: true, short: 'svs', color: '#0f766e'}});
  assert.equal((await s.call(null, 'GET', '/brand/svs')).status, 404); // standard plan: stays off
  const sc = await s.store.getSchool('SCH1'); sc.plan = 'campus-plus'; await s.store.putSchool(sc);
  await s.call('p@x.in', 'PUT', '/school', {levelWord: 'Class', brand: {on: true, short: 'svs', color: '#0f766e'}});
  const r = await s.call(null, 'GET', '/brand/svs');
  assert.equal(r.status, 200); assert.equal(r.body.short, 'SVS'); assert.equal(r.body.color, '#0f766e');
  assert.equal((await s.call('p@x.in', 'PUT', '/school', {levelWord: 'Class', brand: {on: true, color: 'red'}})).status, 400);
  assert.equal((await s.call('p@x.in', 'PUT', '/school', {levelWord: 'Class', brand: {on: true, color: '#000000', logo: 'javascript:alert(1)'}})).status, 400);
});

test('bus: driver shares location, parents get started and 15-minute alerts once', async () => {
  const s = await seeded(); const kid = await admitted(s);
  await s.store.putUser({email: 'drv@x.in', role: 'driver', schoolId: 'SCH1'});
  const stops = [{name: 'Depot', lat: 12.30, lng: 76.60}, {name: 'Home stop', lat: 12.33, lng: 76.64}];
  assert.equal((await s.call('p@x.in', 'PUT', '/bus/routes/R4', {name: 'Route 4', bus: 'KA09F4521', driver: 'drv@x.in', stops})).status, 200);
  await s.call('p@x.in', 'PATCH', `/students/${kid.id}`, {busRoute: 'R4', busStop: 1});
  assert.equal((await s.call('mom@x.in', 'POST', '/bus/R4/location', {lat: 12.3, lng: 76.6})).status, 403);
  const far = await s.call('drv@x.in', 'POST', '/bus/R4/location', {lat: 12.30, lng: 76.60});
  assert.equal(far.status, 200);
  assert.deepEqual(s.notes.map(n => n.kind), ['bus-started']);
  await s.call('drv@x.in', 'POST', '/bus/R4/location', {lat: 12.325, lng: 76.635});
  await s.call('drv@x.in', 'POST', '/bus/R4/location', {lat: 12.328, lng: 76.638});
  assert.deepEqual(s.notes.map(n => n.kind), ['bus-started', 'bus-15min']);
  const view = await s.call('mom@x.in', 'GET', '/bus/R4');
  assert.equal(view.status, 200); assert.equal(view.body.children[0].stop, 'Home stop'); assert.ok(view.body.children[0].eta <= 15);
  assert.equal((await s.call('kid@x.in', 'GET', '/bus/R4')).status, 403);
});

test('a new campus signs up, its admin can sign in, and settings keep modules and role names', async () => {
  const {deps: d, secret} = setup();
  const r = await handle({method: 'POST', path: '/signup', body: {campus: {name: 'Green Valley College', type: 'College', city: 'Mysuru', size: 900, levelWord: 'Semester', levels: ['1', '2'], modules: ['fee', 'att', 'nope'], roleNames: {principal: 'Dean'}}, admin: {name: 'Asha', email: 'Asha@GV.in'}}}, d);
  assert.equal(r.status, 201); assert.equal(r.body.slug, 'green-valley-college');
  const me = await handle({method: 'GET', path: '/me', email: 'asha@gv.in'}, d);
  assert.equal(me.status, 200); assert.equal(me.body.me.role, 'group');
  assert.deepEqual(me.body.school.modules, ['fee', 'att']); assert.equal(me.body.school.roleNames.principal, 'Dean'); assert.equal(me.body.school.status, 'trial');
  assert.equal((await handle({method: 'POST', path: '/signup', body: {campus: {name: 'Green Valley College'}, admin: {email: 'asha@gv.in'}}}, d)).status, 409);
  const two = await handle({method: 'POST', path: '/signup', body: {campus: {name: 'Green Valley College'}, admin: {email: 'other@gv.in'}}}, d);
  assert.equal(two.body.slug, 'green-valley-college-2');
  assert.equal((await handle({method: 'POST', path: '/signup', body: {website: 'x', campus: {name: 'Bot'}, admin: {email: 'b@b.in'}}}, d)).status, 400);
  const put = await handle({method: 'PUT', path: '/school', email: 'asha@gv.in', body: {...me.body.school, modules: ['hw'], roleNames: {teacher: 'Faculty'}}}, d);
  assert.deepEqual(put.body.modules, ['hw']); assert.equal(put.body.roleNames.teacher, 'Faculty');
});

test('a campus can pay at sign-up, and the payment turns the trial into an active plan', async () => {
  const {deps: d, secret, store} = setup();
  const r = await handle({method: 'POST', path: '/signup', body: {plan: 'campus-plus', pay: 'now', campus: {name: 'Hill View School', size: 400}, admin: {email: 'hv@x.in'}}}, d);
  assert.equal(r.status, 201); assert.equal(r.body.price.year, 400 * 250 + 30000); assert.equal(r.body.pay.orderId, 'order_1');
  assert.equal(r.body.price.total, r.body.price.year + 10000 + Math.round((r.body.price.year + 10000) * 0.18));
  const raw = JSON.stringify({event: 'payment.captured', payload: {payment: {entity: {id: 'pay_9', order_id: 'order_1'}}}});
  const sig = createHmac('sha256', secret).update(raw).digest('hex');
  assert.equal((await handle({method: 'POST', path: '/payments/webhook', rawBody: raw, headers: {'x-razorpay-signature': sig}}, d)).status, 200);
  const me = await handle({method: 'GET', path: '/me', email: 'hv@x.in'}, d);
  assert.equal(me.body.school.status, 'active'); assert.equal(me.body.school.plan, 'campus-plus'); assert.ok(me.body.school.paidUntil);
});
