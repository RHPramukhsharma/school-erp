// Sample data, saved in this browser only. The live version keeps it on the school's server.
const KEY = 'serp-m2';
export const today = () => {const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');};
export const rs = n => '₹' + Number(n || 0).toLocaleString('en-IN');
export const uid = p => p + Math.random().toString(36).slice(2, 8).toUpperCase();
export const ROLES = {group: 'Group admin', principal: 'Principal', teacher: 'Teacher', parent: 'Parent', student: 'Student'};
export const seed = () => ({
  school: {name: 'Sample Vidya School', slug: 'sample-vidya', plan: 'campus-plus', brand: {on: true, short: 'SVS', color: '#0f766e', logo: ''}, levelWord: 'Class', levels: ['LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], sections: ['A', 'B']},
  users: [
    {email: 'admin@gmail.com', role: 'group'}, {email: 'principal@gmail.com', role: 'principal'},
    {email: 'teacher@gmail.com', role: 'teacher', level: '5', section: 'A'},
    {email: 'parent@gmail.com', role: 'parent'}, {email: 'student@gmail.com', role: 'student'}],
  students: [
    {id: 'S1001', name: 'Ananya Rao', level: '5', section: 'A', pen: '12345678901', apaar: '', parent: 'parent@gmail.com', student: 'student@gmail.com', fee: 24000, paid: 12000},
    {id: 'S1002', name: 'Rohan Kumar', level: '5', section: 'A', pen: '12345678902', apaar: '', parent: 'rohan.parent@example.com', fee: 24000, paid: 24000},
    {id: 'S1003', name: 'Meera Shetty', level: '8', section: 'B', pen: '12345678903', apaar: '', parent: 'parent@gmail.com', fee: 30000, paid: 10000}],
  enquiries: [
    {id: 'E1', name: 'Kavya N', level: '1', contact: 'kavya.parent@example.com', stage: 'New', date: today()},
    {id: 'E2', name: 'Arjun S', level: '6', contact: 'arjun.parent@example.com', stage: 'Applied', date: today()}],
  homework: sampleHomework(),
  att: sampleDays(), pays: [{id: 'R1A2B3', sid: 'S1001', name: 'Ananya Rao', amt: 12000, date: today(), mode: 'UPI (sample)', ref: ''}],
  docs: [{id: 'TCSAMPLE1', sid: 'S1003', sname: 'Meera Shetty', level: 'Class 8', pen: '12345678903', type: 'Study certificate', reason: 'Scholarship form', reqd: today(), issued: today(), status: 'Issued', sig: 'sample'}], key: null,
});
function sampleDays() {
  const out = {};
  for (let i = 1; i < 12; i++) {const d = new Date(); d.setDate(d.getDate() - i); if (d.getDay() === 0) continue; const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); out[k] = {S1001: i === 4 ? 'A' : 'P', S1003: 'P'};}
  return out;
}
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
