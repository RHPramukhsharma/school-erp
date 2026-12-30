// Sample data, saved in this browser only. The live version keeps it on the school's server.
const KEY = 'serp-v6';
export const today = () => {const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');};
export const rs = n => '₹' + Number(n || 0).toLocaleString('en-IN');
export const uid = p => p + Math.random().toString(36).slice(2, 8).toUpperCase();
export const ROLES = {group: 'Group admin', principal: 'Principal', teacher: 'Teacher', parent: 'Parent', student: 'Student', driver: 'Bus driver'};
export const ROLE_KEYS = Object.keys(ROLES);
// Modules a campus picks at sign-up and can change later in Settings.
export const MODULES = [
  {k: 'enq', t: 'Enquiries', d: 'Families who ask about admission'}, {k: 'adm', t: 'Admissions', d: 'Applications to joining'},
  {k: 'stu', t: 'Students', d: 'Records, IDs and classes'}, {k: 'fee', t: 'Fees', d: 'Dues, receipts, online payment'},
  {k: 'att', t: 'Attendance', d: 'Daily marks, parents told'}, {k: 'hw', t: 'Homework and learning', d: 'Homework, notes, quizzes'},
  {k: 'docs', t: 'TC and certificates', d: 'Signed digitally, QR checked'}, {k: 'bus', t: 'Bus tracking', d: 'Live bus, 15-minute alerts'},
  {k: 'tt', t: 'Timetable', d: 'Periods for every class'}, {k: 'res', t: 'Exam results', d: 'Marks and report cards'},
  {k: 'notice', t: 'Notices', d: 'Circulars to parents and staff'}];
let roleNames = {};
export const setRoleNames = r => {roleNames = r || {};};
export const roleName = r => roleNames[r] || ROLES[r] || r;
// Campora's own price: per student a year by size, white label extra, a one-time setup fee, plus 18% GST.
const TIERS = [[500, 250], [2000, 210], [10000, 170], [Infinity, 130]];
export function quote(size, plan) {
  const n = Math.max(1, Math.round(Number(size) || 1)), rate = TIERS.find(t => n <= t[0])[1];
  const year = n * rate + (plan === 'campus-plus' ? 30000 : 0), setup = 10000, gst = Math.round((year + setup) * 0.18);
  return {students: n, rate, year, setup, gst, total: year + setup + gst};
}
export const slugify = x => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36) || 'campus';
export const seed = () => ({
  school: {name: 'Campora Demo School', slug: 'demo', type: 'School', city: 'Mysuru', size: 600, plan: 'campus-plus', status: 'active', brand: {on: false, short: 'CDS', color: '#0f766e', logo: ''}, modules: MODULES.map(m => m.k), roles: ROLE_KEYS.slice(), roleNames: {}, levelWord: 'Class', levels: ['LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], sections: ['A', 'B']},
  users: [
    {email: 'admin@gmail.com', role: 'group'}, {email: 'principal@gmail.com', role: 'principal'},
    {email: 'teacher@gmail.com', role: 'teacher', level: '5', section: 'A'},
    {email: 'parent@gmail.com', role: 'parent'}, {email: 'student@gmail.com', role: 'student'}],
  students: [
    {id: 'S1001', name: 'Ananya Rao', level: '5', section: 'A', pen: '12345678901', apaar: '', parent: 'parent@gmail.com', student: 'student@gmail.com', fee: 24000, paid: 12000},
    {id: 'S1002', name: 'Rohan Kumar', level: '5', section: 'A', pen: '12345678902', apaar: '', parent: 'rohan.parent@example.com', fee: 24000, paid: 24000},
    {id: 'S1003', name: 'Meera Shetty', level: '8', section: 'B', pen: '12345678903', apaar: '', parent: 'meera.parent@example.com', fee: 30000, paid: 10000}],
  enquiries: [
    {id: 'E1', name: 'Kavya N', level: '1', contact: 'kavya.parent@example.com', stage: 'New', date: today()},
    {id: 'E2', name: 'Arjun S', level: '6', contact: 'arjun.parent@example.com', stage: 'Applied', date: today()}],
  homework: sampleHomework(),
  att: {}, pays: [], docs: [], key: null,
});
export function load() {try {const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.school) return s;} catch (e) {} return seed();}
export function persist(s) {try {localStorage.setItem(KEY, JSON.stringify(s));} catch (e) {}}

// Digital signature: ECDSA P-256 with the browser's own crypto.
const EC = {name: 'ECDSA', namedCurve: 'P-256'};
async function keys(s) {
  if (!crypto.subtle) return null;
  if (!s.key) {
    const k = await crypto.subtle.generateKey(EC, true, ['sign', 'verify']);
    s.key = {priv: await crypto.subtle.exportKey('jwk', k.privateKey), pub: await crypto.subtle.exportKey('jwk', k.publicKey)};
  }
  return {priv: await crypto.subtle.importKey('jwk', s.key.priv, EC, false, ['sign']), pub: await crypto.subtle.importKey('jwk', s.key.pub, EC, false, ['verify'])};
}
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = x => Uint8Array.from(atob(x.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const body = (s, d) => new TextEncoder().encode(JSON.stringify({id: d.id, type: d.type, student: d.sname, level: d.level, pen: d.pen, issued: d.issued, school: s.school.name, reason: d.reason}));
export async function sign(s, d) {const k = await keys(s); if (!k) return ''; return b64(await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, k.priv, body(s, d)));}
export async function check(s, d) {try {const k = await keys(s); return !!(k && d.sig && await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, k.pub, unb64(d.sig), body(s, d)));} catch (e) {return false;}}

function sampleHomework() {
  const d = n => {const x = new Date(); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');};
  return [
    {id: 'H3', level: '5', section: 'A', subject: 'Science', title: 'Read chapter 3: plants and food', details: 'Answer questions 1 to 5 in the notebook.', due: d(0), by: 'teacher@gmail.com', done: []},
    {id: 'H2', level: '5', section: 'A', subject: 'Maths', title: 'Practice sheet: fractions', details: 'Page 42, sums 1 to 10.', due: d(1), by: 'teacher@gmail.com', done: []},
    {id: 'H1', level: '8', section: 'B', subject: 'English', title: 'Write a paragraph about your favourite festival', details: '120 to 150 words.', due: d(2), by: 'teacher@gmail.com', done: []},
  ];
}
