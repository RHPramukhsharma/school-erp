import {useEffect, useMemo, useRef, useState} from 'react';
import QRCode from 'qrcode';
import {
  AppShell, SideNav, SideNavItem, SideNavSection, Heading, Text, Button, TextInput, Selector, Table, Badge, Banner,
  VStack, HStack, Grid, NumberInput, MetadataList, MetadataListItem, EmptyState, SegmentedControl, SegmentedControlItem, ProgressBar, Switch,
} from '@astryxdesign/core';
import {PRODUCT, applyBrand, Mark, readLogo} from './brand.jsx';
import {IGrid, IInbox, IUserPlus, IUsers, IWallet, ICheck, ICert, IGear, IShield, IHome, IBook} from './icons.jsx';
import {today, rs, ROLES, ROLE_KEYS, MODULES, quote, roleName, setRoleNames} from './store.js';
import {pickBackend} from './backend.js';

const T = {dash: 'Overview', enq: 'Enquiries', adm: 'Admissions', stu: 'Students', fee: 'Fees', att: 'Attendance', hw: 'Homework', docs: 'TC and certificates', set: 'Settings', ver: 'Verify a certificate', child: 'My child'};
const ICONS = {dash: IGrid, enq: IInbox, adm: IUserPlus, stu: IUsers, fee: IWallet, att: ICheck, hw: IBook, docs: ICert, set: IGear, ver: IShield, child: IHome};
const MENU = {group: ['dash', 'enq', 'adm', 'stu', 'fee', 'att', 'hw', 'docs', 'set', 'ver'], principal: ['dash', 'enq', 'adm', 'stu', 'fee', 'att', 'hw', 'docs', 'ver'], teacher: ['att', 'hw', 'stu', 'ver'], parent: ['child', 'fee', 'att', 'docs'], student: ['child', 'att', 'docs']};
const STAGES = ['New', 'Called', 'Visited', 'Applied', 'Admitted', 'Closed'];
const DOC_TYPES = ['Transfer certificate', 'Bonafide certificate', 'Study certificate', 'Character certificate'];

/* Thin-line padlock, drawn for this app */
function Padlock({open}) {
  return (
    <svg className="lock" viewBox="0 0 120 140" role="img" aria-label={open ? 'Unlocked padlock' : 'Locked padlock'}>
      <path d={open ? 'M38 62V40a22 22 0 0 1 44 0' : 'M38 62V42a22 22 0 0 1 44 0v20'} fill="none" />
      <rect x="22" y="62" width="76" height="62" rx="8" fill="none" />
      <circle cx="60" cy="88" r="7" fill="none" /><path d="M60 95v12" />
      {[0, 1, 2, 3, 4].map(i => <path key={i} d={`M30 ${70 + i * 12}h6`} />)}
    </svg>
  );
}

export default function App() {
  const [be, setBe] = useState(null);
  const [S, setS] = useState(null);
  const [user, setUser] = useState(null);
  const [view, setView] = useState('');
  const [err, setErr] = useState('');
  const t = k => T[k] || k;
  useEffect(() => {pickBackend().then(async b => {setBe(b); if (b.mode === 'demo') setS(await b.load()); else {const u = await b.resume(); if (u && ['group', 'principal', 'teacher'].includes(u.role)) {setS(await b.load()); setUser(u); setView(MENU[u.role][0]);}}});}, []);
  // Run a change, then reload what the screen shows. Errors appear in a banner.
  useEffect(() => {if (S) {const sc = S.school; setRoleNames(sc.roleNames); applyBrand(sc.plan === 'campus-plus' && sc.brand?.on ? {name: sc.name, ...sc.brand} : null);}}, [S]);
  const act = async fn => {setErr(''); try {await fn(be); setS(await be.load());} catch (e) {setErr(e.message || 'Something went wrong');}};
  if (!be || (be.mode === 'demo' && !S)) return <div className="page" style={{padding: 32}}><Text>Loading…</Text></div>;
  const signIn = async u => {setS(await be.load()); setUser(u); setView(MENU[u.role][0]);};
  if (!user && view !== 'ver') return <Login be={be} onIn={signIn} onVerify={() => setView('ver')} />;
  const mods = S?.school?.modules;
  const items = user ? MENU[user.role].filter(k => !mods || !MODULES.some(m => m.k === k) || mods.includes(k)) : ['ver'];
  const props = {S: S || {school: {name: PRODUCT, levelWord: 'Class', levels: [], sections: []}, students: [], enquiries: [], docs: [], pays: [], att: {}, homework: []}, act, be, user, t, go: k => {setErr(''); setView(k);}};
  const Page = {dash: Dash, enq: Enq, adm: Adm, stu: Stu, fee: Fee, att: Att, hw: Homework, docs: Docs, set: Settings, ver: Verify, child: Child}[view] || Dash;
  const sc = props.S.school;
  const wl = sc.plan === 'campus-plus' && sc.brand?.on ? {name: sc.name, ...sc.brand} : null;
  const side = (
    <SideNav header={<div className="brand"><Mark b={wl || {short: sc.name.slice(0, 1)}} /><div><Text type="label" display="block">{sc.name}</Text><Text type="supporting" display="block">{user ? roleName(user.role) : 'Certificate check'}</Text></div></div>}>
      <SideNavSection title="Menu">
        {items.map(k => <SideNavItem key={k} label={t(k)} icon={ICONS[k]} isSelected={k === view} onClick={() => {setErr(''); setView(k);}} />)}
      </SideNavSection>
      <div className="navfoot">
        {be.mode === 'demo' && <Text type="supporting" display="block">Sample data in this browser</Text>}
        {!wl && <Text type="supporting" display="block">{PRODUCT}</Text>}
        {!user && <Button label="Back to sign in" variant="secondary" size="sm" onClick={() => {be.signOut(); setView('');}} />}
      </div>
    </SideNav>
  );
  const out = () => {be.signOut(); setUser(null); setView('');};
  return <AppShell sideNav={side} contentPadding={6} variant="wash"><div className="page">
    {user && <Topbar user={user} onOut={out} />}
    {err && <div style={{marginBottom: 16}}><Banner status="error" title={err} collapsible={false} isDismissable onDismiss={() => setErr('')} /></div>}
    <Page {...props} /></div><HelpButton user={user} school={sc.name} /></AppShell>;
}


const HELP_EMAIL = 'demoerp@zohomail.in';
const helpLink = (user, school) => 'mailto:' + HELP_EMAIL + '?subject=' + encodeURIComponent('Help with ' + PRODUCT + (school ? ' at ' + school : '')) + '&body=' + encodeURIComponent('What happened:\n\n\nSigned in as: ' + (user ? user.email + ' (' + roleName(user.role) + ')' : 'not signed in') + '\nPage: ' + location.href);
function Topbar({user, onOut}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {if (!open) return; const f = e => {if (ref.current && !ref.current.contains(e.target)) setOpen(false);}; const k = e => {if (e.key === 'Escape') setOpen(false);}; document.addEventListener('pointerdown', f); document.addEventListener('keydown', k); return () => {document.removeEventListener('pointerdown', f); document.removeEventListener('keydown', k);};}, [open]);
  const ini = user.email.slice(0, 2).toUpperCase();
  return (
    <div className="topbar">
      <div className="prof" ref={ref}>
        <button type="button" className="prof-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="avatar" aria-hidden="true">{ini}</span><span className="prof-t"><b>{roleName(user.role)}</b><small>{user.email}</small></span><span className="chev" aria-hidden="true">▾</span>
        </button>
        {open && <div className="prof-menu" role="menu">
          <div className="prof-head"><span className="avatar big" aria-hidden="true">{ini}</span><div><b>{user.email}</b><small>{roleName(user.role)}</small></div></div>
          <a role="menuitem" className="prof-item" href={helpLink(user)}>Help and support</a>
          <button role="menuitem" type="button" className="prof-item danger" onClick={onOut}>Sign out</button>
        </div>}
      </div>
    </div>
  );
}
function HelpButton({user, school}) {
  return <a className="helpfab" href={helpLink(user, school)} aria-label={'Get help by email at ' + HELP_EMAIL}><span aria-hidden="true">?</span>Help</a>;
}

function Login({be, onIn, onVerify}) {
  const [b, setB] = useState(null);
  const [mode, setMode] = useState(() => new URLSearchParams(location.search).has('signup') ? 'up' : 'in');
  useEffect(() => {be.brand().then(x => {setB(x); applyBrand(x);});}, [be]);
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(null);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);
  const send = async (e = email) => {
    setErr(''); setCode(''); setBusy(true);
    try {setPending(await be.startSignIn(e));} catch (x) {setErr(x.message); setPending(null);} finally {setBusy(false);}
  };
  const go = async () => {
    setErr(''); setBusy(true);
    try {
      const u = await be.finishSignIn(email, code);
      if (u.role === 'parent' || u.role === 'student') {be.signOut(); setErr('The web app is for schools and colleges. Parents and students sign in on the mobile app.'); setPending(null); return;}
      await onIn(u);
    } catch (x) {setErr(x.message);} finally {setBusy(false);}
  };
  const name = b ? b.name : PRODUCT;
  const finished = r => {setDone(r); setEmail(r.admin); setPending(null); setMode('in');};
  return (
    <div className="auth">
      <aside className="auth-side">
        <div className="auth-grid" aria-hidden="true" />
        <div className="auth-top"><Mark b={b} big /><span>{name}</span></div>
        <div className="auth-copy">
          <h1>Welcome to<br />{name}</h1>
          <p>{b ? 'The office and staff portal for admissions, fees, attendance, homework and verified certificates.' : 'One app for schools, colleges and universities, from the first enquiry to the transfer certificate.'}</p>
          <ul className="auth-points">
            <li><span><IInbox /></span>Enquiries and admissions in one pipeline</li>
            <li><span><IWallet /></span>Fees, receipts and online payment</li>
            <li><span><ICheck /></span>Attendance in a few taps, parents told at once</li>
            <li><span><IBook /></span>Homework, notes and quizzes for every class</li>
            <li><span><ICert /></span>TCs signed digitally, checked by QR</li>
          </ul>
        </div>
        <div className="auth-cards" aria-hidden="true">
          <div className="fc fc1"><small>Fees collected</small><b>₹46,000</b><i><em style={{width: '59%'}} /></i></div>
          <div className="fc fc2"><small>Present today</small><b>1,284</b><span>of 1,310 students</span></div>
          <div className="fc fc3"><small>Certificate</small><b>Verified</b><span>QR checked just now</span></div>
        </div>
      </aside>
      <main className="auth-main">
        <section className={'form-card' + (mode === 'up' ? ' wide' : '')}>
          {!b && <div className="authtabs" role="tablist">
            <button type="button" role="tab" aria-selected={mode === 'in'} onClick={() => {setMode('in'); setErr('');}}>Sign in</button>
            <button type="button" role="tab" aria-selected={mode === 'up'} onClick={() => {setMode('up'); setErr('');}}>Sign up</button>
          </div>}
          {mode === 'up' ? <SignUp be={be} onDone={finished} onSignIn={() => setMode('in')} /> : <VStack gap={5}>
            {done && <div className="okbox" role="status"><b>{done.school} is set up.</b> {done.paid ? 'Payment received. ' : 'Your 30-day free trial has started. '}Sign in below with {done.admin}.</div>}
            <VStack gap={1}><Heading level={2}>Sign in</Heading><Text type="supporting">Use your work email. We’ll send you a one-time code, no password needed.</Text></VStack>
            <TextInput label="Work email" type="email" value={email} onChange={v => {setEmail(v); setPending(null);}} onEnter={() => send()} autoComplete="email" placeholder="you@campus.in" />
            {!pending && <Button label="Send code" variant="primary" size="lg" width="100%" isLoading={busy} onClick={() => send()} />}
            {pending && <>
              <div className="codebox">{pending.demoCode ? <>Signing in to <b>{pending.school}</b> as <b>{roleName(pending.role)}</b>. Your sample code is <b className="code">{pending.demoCode}</b></> : 'We emailed you a sign-in code. It lasts a few minutes.'}</div>
              <TextInput label="Code from your email" value={code} onChange={setCode} inputMode="numeric" onEnter={go} hasAutoFocus placeholder="12345678" />
              <Button label="Sign in" variant="primary" size="lg" width="100%" isLoading={busy} onClick={go} />
              <Button label="Send a new code" variant="ghost" onClick={() => send()} />
            </>}
            {err && <div className="errbox" role="alert">{err}</div>}
            {!b && !pending && <Text type="supporting" display="block">New to {PRODUCT}? <button type="button" className="inlink btnlink" onClick={() => setMode('up')}>Set up your campus</button> in a few minutes.</Text>}
            {be.mode === 'demo' && !pending && !done && <div className="samples"><Text type="supporting" display="block">Or look around the demo campus</Text>
              <div className="chips">{be.sampleUsers().filter(u => ['group', 'principal', 'teacher'].includes(u.role)).map(u => <button key={u.email} type="button" className="chip" onClick={() => {setEmail(u.email); send(u.email);}}><b>{ROLES[u.role]}</b><span>{u.email}</span></button>)}</div></div>}
            {be.mode === 'live' && !pending && !b && <Text type="supporting" display="block">Just looking? <a className="inlink" href="?demo=1">Open the demo campus</a> with sample data.</Text>}
            <div className="rule" />
            <Button label="Verify a certificate" variant="secondary" icon={<IShield />} onClick={onVerify} />
            <Text type="supporting" display="block">Parents and students sign in on the {PRODUCT} mobile app. Trouble signing in? <a className="inlink" href={helpLink(null)}>Email {HELP_EMAIL}</a></Text>
          </VStack>}
        </section>
      </main>
    </div>
  );
}

const TYPES = ['School', 'College', 'University', 'Coaching institute', 'Other'];
const WORDS = ['Class', 'Standard', 'Grade', 'Year', 'Semester', 'Batch'];
const TYPE_DEFAULTS = {
  'School': {word: 'Class', levels: 'LKG, UKG, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10', sections: 'A, B'},
  'College': {word: 'Year', levels: '1, 2, 3', sections: 'A, B'},
  'University': {word: 'Semester', levels: '1, 2, 3, 4, 5, 6, 7, 8', sections: 'A'},
  'Coaching institute': {word: 'Batch', levels: 'Morning, Evening, Weekend', sections: 'A'},
  'Other': {word: 'Batch', levels: '1, 2', sections: 'A'}};
const STEPS = ['Institution', 'Your details', 'Classes', 'Modules and roles', 'Plan'];
const split = x => x.split(',').map(y => y.trim()).filter(Boolean);
const okEmail = e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.trim());

// Sign up: a new campus describes itself, picks its modules, roles and plan, then signs in.
function SignUp({be, onDone, onSignIn}) {
  const [step, setStep] = useState(0);
  const [f, setF] = useState({name: '', type: 'School', city: '', size: '', board: '', aname: '', email: '', phone: '', ...TYPE_DEFAULTS.School, other: '',
    modules: MODULES.map(m => m.k), roles: ROLE_KEYS.slice(), roleNames: {}, plan: 'standard', website: ''});
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const set = (k, v) => setF(x => ({...x, [k]: v}));
  const word = f.word === 'other' ? f.other.trim() : f.word;
  const toggle = (k, v) => setF(x => ({...x, [k]: x[k].includes(v) ? x[k].filter(y => y !== v) : [...x[k], v]}));
  const check = () => {
    if (step === 0 && !f.name.trim()) return 'Enter the institution’s name.';
    if (step === 0 && !(Number(f.size) > 0)) return 'Enter roughly how many students you have.';
    if (step === 1 && !f.aname.trim()) return 'Enter your name.';
    if (step === 1 && !okEmail(f.email)) return 'Enter a valid work email. You’ll sign in with it.';
    if (step === 2 && !word) return 'Type the word your campus uses.';
    if (step === 2 && !split(f.levels).length) return 'Add at least one ' + word.toLowerCase() + '.';
    if (step === 3 && !f.modules.length) return 'Pick at least one module.';
    return '';
  };
  const next = () => {const e = check(); setErr(e); if (!e) setStep(step + 1);};
  const price = quote(f.size, f.plan);
  const submit = async pay => {
    setErr(''); setBusy(pay);
    try {
      const r = await be.signUp({website: f.website, plan: f.plan, pay,
        campus: {name: f.name.trim(), type: f.type, city: f.city.trim(), size: Number(f.size), board: f.board.trim(), levelWord: word, levels: split(f.levels), sections: split(f.sections),
          modules: f.modules, roles: f.roles, roleNames: Object.fromEntries(Object.entries(f.roleNames).filter(([, v]) => v.trim()))},
        admin: {name: f.aname.trim(), email: f.email.trim().toLowerCase(), phone: f.phone.trim()}});
      onDone(r);
    } catch (x) {setErr(x.message);} finally {setBusy(false);}
  };
  return (
    <VStack gap={5}>
      <VStack gap={1}><Heading level={2}>Set up your campus</Heading><Text type="supporting">Step {step + 1} of {STEPS.length}: {STEPS[step]}. You can change all of this later in Settings.</Text></VStack>
      <div className="stepper" aria-hidden="true">{STEPS.map((x, i) => <span key={x} className={i < step ? 'done' : i === step ? 'on' : ''} />)}</div>
      {step === 0 && <VStack gap={4}>
        <TextInput label="Institution name" value={f.name} onChange={v => set('name', v)} placeholder="e.g. Green Valley Public School" hasAutoFocus />
        <Selector label="Type" value={f.type} onChange={v => setF(x => ({...x, type: v, ...TYPE_DEFAULTS[v]}))} options={TYPES} />
        <Grid columns={{minWidth: 150}} gap={3}>
          <TextInput label="City" value={f.city} onChange={v => set('city', v)} placeholder="Mysuru" />
          <TextInput label="Number of students" value={f.size} onChange={v => set('size', v.replace(/\D/g, ''))} inputMode="numeric" placeholder="600" />
        </Grid>
        <TextInput label="Board or university (optional)" value={f.board} onChange={v => set('board', v)} placeholder="CBSE, State board, VTU…" />
      </VStack>}
      {step === 1 && <VStack gap={4}>
        <TextInput label="Your name" value={f.aname} onChange={v => set('aname', v)} hasAutoFocus />
        <TextInput label="Work email" description="You’ll be the campus admin and sign in with this" type="email" value={f.email} onChange={v => set('email', v)} autoComplete="email" placeholder="you@campus.in" />
        <TextInput label="Phone (optional)" value={f.phone} onChange={v => set('phone', v)} inputMode="tel" placeholder="98xxxxxx10" />
        <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={e => set('website', e.target.value)} />
      </VStack>}
      {step === 2 && <VStack gap={4}>
        <Selector label={'What your ' + f.type.toLowerCase() + ' calls a level'} value={WORDS.includes(f.word) ? f.word : 'other'} onChange={v => set('word', v)} options={[...WORDS, {type: 'divider'}, {value: 'other', label: 'Something else'}]} />
        {f.word === 'other' && <TextInput label="Your own word" value={f.other} onChange={v => set('other', v)} />}
        <TextInput label={(word || 'Level') + ' names'} description="Separate with commas" value={f.levels} onChange={v => set('levels', v)} />
        <TextInput label="Sections" description="Separate with commas" value={f.sections} onChange={v => set('sections', v)} />
        <Text type="supporting">Screens will say: {word || 'Level'} {split(f.levels)[0] || ''}, section {split(f.sections)[0] || 'A'}</Text>
      </VStack>}
      {step === 3 && <VStack gap={4}>
        <div><Text type="label" display="block">Modules</Text>
          <div className="mods">{MODULES.map(m => <button key={m.k} type="button" className="mod" aria-pressed={f.modules.includes(m.k)} onClick={() => toggle('modules', m.k)}><b>{m.t}</b><small>{m.d}</small></button>)}</div></div>
        <div><Text type="label" display="block">Roles</Text><Text type="supporting" display="block">Untick a role you don’t use, or rename it to your own word.</Text>
          <div className="roles">{ROLE_KEYS.map(r => <div key={r} className="rolerow">
            <label className="tick"><input type="checkbox" checked={f.roles.includes(r)} disabled={r === 'group'} onChange={() => toggle('roles', r)} /><span>{ROLES[r]}</span></label>
            <input className="rename" aria-label={'Name for ' + ROLES[r]} placeholder={ROLES[r]} value={f.roleNames[r] || ''} disabled={!f.roles.includes(r)} onChange={e => setF(x => ({...x, roleNames: {...x.roleNames, [r]: e.target.value.slice(0, 30)}}))} />
          </div>)}</div></div>
      </VStack>}
      {step === 4 && <VStack gap={4}>
        <div className="plans">
          {[['standard', 'Standard', 'Everything you picked, in Campora’s look'], ['campus-plus', 'Campus Plus', 'Adds white label: your name, logo and colour']].map(([k, t, d]) =>
            <button key={k} type="button" className="plan" aria-pressed={f.plan === k} onClick={() => set('plan', k)}><b>{t}</b><small>{d}</small><em>{rs(quote(f.size, k).year)} a year</em></button>)}
        </div>
        <div className="bill">
          <div><span>{price.students.toLocaleString('en-IN')} students at {rs(price.rate)} each{f.plan === 'campus-plus' ? ', plus white label' : ''}</span><b>{rs(price.year)}</b></div>
          <div><span>One-time setup and data import</span><b>{rs(price.setup)}</b></div>
          <div><span>GST at 18%</span><b>{rs(price.gst)}</b></div>
          <div className="tot"><span>First year</span><b>{rs(price.total)}</b></div>
        </div>
        <Text type="supporting">Start free for 30 days and pay later from Settings, or pay now. {be.mode === 'demo' ? 'In this preview, payment is a sample and no money moves.' : 'Payment is handled by Razorpay: UPI, cards and net banking.'}</Text>
        <Button label="Start 30-day free trial" variant="primary" size="lg" width="100%" isLoading={busy === 'trial'} isDisabled={!!busy} onClick={() => submit('trial')} />
        <Button label={'Pay ' + rs(price.total) + ' now'} variant="secondary" size="lg" width="100%" isLoading={busy === 'now'} isDisabled={!!busy} onClick={() => submit('now')} />
      </VStack>}
      {err && <div className="errbox" role="alert">{err}</div>}
      <HStack gap={3} vAlign="center" wrap="wrap">
        {step > 0 && <Button label="Back" variant="ghost" onClick={() => {setErr(''); setStep(step - 1);}} isDisabled={!!busy} />}
        {step < STEPS.length - 1 && <Button label="Continue" variant="primary" onClick={next} />}
      </HStack>
      <Text type="supporting" display="block">Already set up? <button type="button" className="inlink btnlink" onClick={onSignIn}>Sign in</button></Text>
    </VStack>
  );
}

function Stat({label, value}) {
  return <div className="stat"><Text type="supporting" display="block">{label}</Text><span className="num">{value}</span></div>;
}

const SUB = {enq: 'Families who asked about admission, from first call to joining.', adm: 'Turn applications into students in one step.', stu: 'Every student, their class, IDs and parent contact.',
  fee: 'What each family owes and what has come in.', att: 'Mark the day in a few taps. Parents are told about absences.', hw: 'Set work for a class. Students and parents see it in the app.',
  docs: 'Requests from parents, signed digitally and checkable by QR.', set: 'Your institution’s words, levels, sections and branding.', ver: 'Check any certificate number or QR in seconds.', child: 'Your child’s day at school.'};
function PageHead({k, t, action}) {
  const I = ICONS[k];
  return <div className="phead"><span className="phead-ic" aria-hidden="true">{I && <I />}</span><div className="phead-t"><Heading level={1}>{t(k)}</Heading>{SUB[k] && <Text type="supporting" display="block">{SUB[k]}</Text>}</div>{action}</div>;
}

// Counts a number up from 0 when it first shows. Keeps any ₹ or "/ n" text around the number.
function CountUp({v}) {
  const str = String(v), m = str.match(/^(\D*)([\d,]+)(.*)$/);
  const target = m ? +m[2].replace(/,/g, '') : 0;
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!m || matchMedia('(prefers-reduced-motion: reduce)').matches) {setN(target); return;}
    let raf, t0;
    const step = t => {t0 = t0 || t; const p = Math.min(1, (t - t0) / 900); setN(Math.round(target * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(step);};
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [target]);
  if (!m) return str;
  return m[1] + n.toLocaleString('en-IN') + m[3];
}

function Ring({value, max, label}) {
  const p = max ? Math.min(1, value / max) : 0, r = 52, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 128 128" className="ring" role="img" aria-label={`${label}: ${Math.round(p * 100)} percent`}>
      <circle cx="64" cy="64" r={r} className="ring-bg" />
      <circle cx="64" cy="64" r={r} className="ring-fg" strokeDasharray={c} style={{'--off': c * (1 - p), '--len': c}} strokeDashoffset={c * (1 - p)} transform="rotate(-90 64 64)" />
      <text x="64" y="62" textAnchor="middle" className="ring-n">{Math.round(p * 100)}%</text>
      <text x="64" y="82" textAnchor="middle" className="ring-l">collected</text>
    </svg>
  );
}

function Week({S}) {
  const days = [...Array(7)].map((_, i) => {const x = new Date(); x.setDate(x.getDate() - 6 + i); return x;});
  const key = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  const n = S.students.length || 1;
  const vals = days.map(x => {const m = S.att[key(x)]; return m ? Object.values(m).filter(v => v === 'P').length / n : null;});
  return (
    <div className="week" role="img" aria-label="Attendance for the last 7 days">
      {days.map((x, i) => <div key={i} className="wk"><div className="wk-bar"><i style={{height: vals[i] == null ? '4%' : Math.max(6, vals[i] * 100) + '%', opacity: vals[i] == null ? .25 : 1}} /></div><span>{x.toLocaleDateString('en-IN', {weekday: 'narrow'})}</span></div>)}
    </div>
  );
}

function Dash({S, user, go}) {
  const d = today();
  const total = S.students.reduce((a, s) => a + s.fee, 0), paid = S.students.reduce((a, s) => a + s.paid, 0);
  const present = S.students.filter(s => S.att[d]?.[s.id] === 'P').length;
  const waiting = S.docs.filter(x => x.status === 'Requested');
  const applied = S.enquiries.filter(e => e.stage === 'Applied');
  const hwToday = (S.homework || []).filter(h => h.due === d);
  const hr = new Date().getHours(), hello = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const tiles = [
    ['Students', S.students.length, 'blue', IUsers, 'stu'], ['Open enquiries', S.enquiries.filter(e => !['Admitted', 'Closed'].includes(e.stage)).length, 'purple', IInbox, 'enq'],
    ['Fees still due', rs(total - paid), 'orange', IWallet, 'fee'], ['Present today', present + ' / ' + S.students.length, 'green', ICheck, 'att']];
  const quick = [['Mark attendance', 'att', ICheck], ['Set homework', 'hw', IBook], ['Add enquiry', 'enq', IInbox], ['Sign certificates', 'docs', ICert]];
  return (
    <div className="dash">
      <section className="hero-card">
        <div><Text type="supporting" display="block">{new Date().toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'long'})}</Text>
          <h1>{hello}</h1><p>{S.school.name} · {waiting.length + applied.length ? `${waiting.length + applied.length} thing${waiting.length + applied.length > 1 ? 's' : ''} need you today` : 'Nothing is waiting on you'}</p></div>
        <div className="quick">{quick.map(([l, k, I]) => <button key={k} type="button" className="qbtn" onClick={() => go(k)}><I /><span>{l}</span></button>)}</div>
      </section>
      <div className="tiles">{tiles.map(([l, v, c, I, k]) => <button key={l} type="button" className={'tile ' + c} onClick={() => go(k)}><span className="tile-ic"><I /></span><span className="tile-l">{l}</span><span className="num"><CountUp v={v} /></span></button>)}</div>
      <div className="three">
        <div className="band"><div className="band-h"><Heading level={3}>Fee collection</Heading><Text type="supporting">This year</Text></div>
          <div className="ringrow"><Ring value={paid} max={total} label="Fees collected" /><div><span className="num">{rs(paid)}</span><Text type="supporting" display="block">of {rs(total)} collected</Text><Text type="supporting" display="block">{rs(total - paid)} still due</Text></div></div></div>
        <div className="band"><div className="band-h"><Heading level={3}>Attendance</Heading><Text type="supporting">Last 7 days</Text></div><Week S={S} />{!Object.keys(S.att).length && <Text type="supporting">Days you mark show up here.</Text>}</div>
        <div className="band"><div className="band-h"><Heading level={3}>Needs your attention</Heading></div>
          {waiting.length + applied.length === 0 ? <EmptyState title="All clear" description="Nothing is waiting on you." isCompact /> : <ul className="list">
            {waiting.map(x => <li key={x.id}><span className="li-ic"><ICert /></span><span>{x.type} for {x.sname}</span><Badge label="To sign" variant="warning" /></li>)}
            {applied.map(x => <li key={x.id}><span className="li-ic"><IUserPlus /></span><span>Application from {x.name}</span><Badge label="To admit" variant="info" /></li>)}
          </ul>}</div>
      </div>
      <div className="band"><div className="band-h"><Heading level={3}>Homework due today</Heading><Button label="Set homework" variant="secondary" size="sm" onClick={() => go('hw')} /></div>
        {hwToday.length ? <ul className="list">{hwToday.map(h => <li key={h.id}><span className="li-ic"><IBook /></span><span><b>{h.subject}</b> · {h.title}</span><Text type="supporting">{S.school.levelWord} {h.level} {h.section}</Text></li>)}</ul> : <Text type="supporting">No homework is due today.</Text>}</div>
      {user && <Text type="supporting">Sample data, saved only in this browser.</Text>}
    </div>
  );
}

function Enq({S, act, t}) {
  const [f, setF] = useState({name: '', level: S.school.levels[0], contact: ''});
  const [msg, setMsg] = useState('');
  const add = () => {
    if (!f.name.trim()) {setMsg('Add the child’s name first.'); return;}
    act(b => b.addEnquiry({...f, name: f.name.trim(), contact: f.contact.trim()}));
    setF({...f, name: '', contact: ''}); setMsg('');
  };
  const cols = [
    {key: 'name', header: 'Child'},
    {key: 'level', header: S.school.levelWord},
    {key: 'contact', header: 'Parent email'},
    {key: 'stage', header: 'Stage', renderCell: e => <Selector label={'Stage for ' + e.name} isLabelHidden size="sm" value={e.stage} options={STAGES} onChange={v => act(b => b.setStage(e.id, v))} />},
    {key: 'act', header: '', renderCell: e => e.stage === 'Applied' ? <Button label="Admit" size="sm" onClick={() => act(b => b.admit(e.id))} /> : null},
  ];
  return (
    <VStack gap={6}>
      <PageHead k="enq" t={t} />
      <div className="band">
        <Heading level={3}>New enquiry</Heading>
        <Grid columns={{minWidth: 200}} gap={3}>
          <TextInput label="Child’s name" value={f.name} onChange={v => setF({...f, name: v})} />
          <Selector label={S.school.levelWord} value={f.level} options={S.school.levels} onChange={v => setF({...f, level: v})} />
          <TextInput label="Parent email" type="email" value={f.contact} onChange={v => setF({...f, contact: v})} />
        </Grid>
        <HStack gap={3} vAlign="center"><Button label="Add enquiry" variant="primary" onClick={add} />{msg && <Text color="secondary">{msg}</Text>}</HStack>
      </div>
      <Table data={S.enquiries} columns={cols} idKey="id" />
    </VStack>
  );
}

function Adm({S, act, t}) {
  const ap = S.enquiries.filter(e => e.stage === 'Applied');
  return (
    <VStack gap={6}>
      <PageHead k="adm" t={t} />
      <Text>Move an enquiry to Applied, then admit it here. Admitting creates the student record and fee plan.</Text>
      {ap.length ? <Table data={ap} idKey="id" columns={[{key: 'name', header: 'Child'}, {key: 'level', header: S.school.levelWord}, {key: 'contact', header: 'Parent email'}, {key: 'a', header: '', renderCell: e => <Button label="Admit" variant="primary" size="sm" onClick={() => act(b => b.admit(e.id))} />}]} />
        : <EmptyState title="No applications waiting" isCompact />}
    </VStack>
  );
}

function visibleStudents(S, user) {return user.role === 'teacher' ? S.students.filter(s => s.level === user.level && s.section === user.section) : S.students;}
const kidsOf = (S, user) => S.students.filter(s => user.role === 'parent' ? s.parent === user.email : s.student === user.email);

function Stu({S, act, user, t}) {
  const [q, setQ] = useState('');
  const list = visibleStudents(S, user).filter(s => (s.name + s.id).toLowerCase().includes(q.toLowerCase()));
  const cols = [
    {key: 'id', header: 'ID'}, {key: 'name', header: 'Name'},
    {key: 'level', header: S.school.levelWord, renderCell: s => s.level + ' ' + s.section},
    {key: 'pen', header: 'PEN'},
    {key: 'apaar', header: 'APAAR ID', renderCell: s => user.role === 'teacher' ? (s.apaar || 'Not added') : <ApaarField s={s} act={act} />},
    {key: 'parent', header: 'Parent'},
  ];
  return (
    <VStack gap={5}>
      <PageHead k="stu" t={t} />
      <TextInput label="Search students" isLabelHidden placeholder="Search by name or ID" startIcon="search" value={q} onChange={setQ} hasClear />
      <Table data={list} columns={cols} idKey="id" emptyState={<EmptyState title="No students match" isCompact />} />
    </VStack>
  );
}
function ApaarField({s, act}) {
  const [v, setV] = useState(s.apaar);
  const ok = !v || /^\d{12}$/.test(v);
  return <TextInput label={'APAAR ID for ' + s.name} isLabelHidden size="sm" inputMode="numeric" value={v} placeholder="12 digits" onChange={setV}
    status={ok ? undefined : {type: 'error', message: 'APAAR ID has 12 digits'}} statusVariant="tooltip"
    onKeyDown={e => {if (e.key === 'Enter' && ok) act(b => b.setApaar(s.id, v));}}
    changeAction={val => {if (val === '' || /^\d{12}$/.test(val)) act(b => b.setApaar(s.id, val));}} />;
}

function Fee({S, act, user, t}) {
  const list = user.role === 'parent' ? kidsOf(S, user) : S.students;
  const [payFor, setPayFor] = useState(null);
  const [amt, setAmt] = useState(0);
  const [method, setMethod] = useState('upi');
  const [step, setStep] = useState('form');
  const pays = S.pays.filter(r => list.some(s => s.id === r.sid));
  const online = user.role === 'parent';
  const confirm = async () => {
    const s = S.students.find(x => x.id === payFor), due = s.fee - s.paid, a = Math.min(due, Math.max(1, Math.round(amt || 0)));
    setStep('wait');
    await act(b => online ? b.payOnline(s.id, a, method) : b.recordPayment(s.id, a));
    setPayFor(null); setStep('form');
  };
  const cols = [
    {key: 'name', header: 'Student', renderCell: s => <VStack><Text>{s.name}</Text><Text type="supporting">{S.school.levelWord} {s.level}</Text></VStack>},
    {key: 'fee', header: 'Total', align: 'end', renderCell: s => <Text hasTabularNumbers>{rs(s.fee)}</Text>},
    {key: 'paid', header: 'Paid', align: 'end', renderCell: s => <Text hasTabularNumbers>{rs(s.paid)}</Text>},
    {key: 'due', header: 'Due', align: 'end', renderCell: s => s.fee > s.paid ? <Badge variant="warning" label={rs(s.fee - s.paid)} /> : <Text type="supporting">Cleared</Text>},
    {key: 'a', header: '', renderCell: s => s.fee > s.paid ? <Button size="sm" label={user.role === 'parent' ? 'Pay' : 'Record payment'} onClick={() => {setPayFor(s.id); setAmt(s.fee - s.paid);}} /> : null},
  ];
  const ps = payFor && S.students.find(x => x.id === payFor);
  return (
    <VStack gap={6}>
      <PageHead k="fee" t={t} />
      <Table data={list} columns={cols} idKey="id" />
      {ps && <div className="band"><Heading level={3}>Payment for {ps.name}</Heading>
        <NumberInput label={'Amount, up to ' + rs(ps.fee - ps.paid)} value={amt} onChange={setAmt} step={500} />
        {online && <SegmentedControl label="Payment method" value={method} onChange={setMethod}><SegmentedControlItem value="upi" label="UPI" /><SegmentedControlItem value="card" label="Card" /><SegmentedControlItem value="nb" label="Net banking" /></SegmentedControl>}
        {online && <Text type="supporting">{method === 'upi' ? 'The live app opens your UPI app to approve the payment.' : method === 'card' ? 'The live app opens the gateway’s secure card page; this app never sees card numbers.' : 'The live app takes you to your bank’s page.'}</Text>}
        <HStack gap={2}><Button label={online ? 'Pay ' + rs(Math.min(ps.fee - ps.paid, amt || 0)) : 'Record payment'} variant="primary" isLoading={step === 'wait'} clickAction={confirm} /><Button label="Cancel" variant="ghost" onClick={() => setPayFor(null)} /></HStack>
        <Text type="supporting">Sample only, no money moves. Receipts are made only after the gateway confirms the payment.</Text></div>}
      <Heading level={2}>Receipts</Heading>
      {pays.length ? <Table data={pays} idKey="id" columns={[{key: 'id', header: 'Receipt'}, {key: 'name', header: 'Student'}, {key: 'date', header: 'Date'}, {key: 'mode', header: 'Mode', renderCell: r => <VStack><Text>{r.mode}</Text>{r.ref ? <Text type="supporting">Gateway ref {r.ref}</Text> : null}</VStack>}, {key: 'amt', header: 'Amount', align: 'end', renderCell: r => <Text hasTabularNumbers>{rs(r.amt)}</Text>}]} />
        : <EmptyState title="No receipts yet" isCompact />}
    </VStack>
  );
}

function Att({S, act, be, user, t}) {
  const [d, setD] = useState(today());
  if (user.role === 'parent' || user.role === 'student') {
    const days = Object.keys(S.att).sort().reverse();
    return (
      <VStack gap={6}><PageHead k="att" t={t} />
        {kidsOf(S, user).map(s => (
          <VStack gap={3} key={s.id}><Heading level={2}>{s.name}</Heading>
            <Grid columns={{minWidth: 150}} gap={4}><Stat label="Days present" value={days.filter(x => S.att[x][s.id] === 'P').length} /><Stat label="Days absent" value={days.filter(x => S.att[x][s.id] === 'A').length} /></Grid>
            {days.length ? <Table data={days.slice(0, 14).map(x => ({x, st: S.att[x][s.id]}))} idKey="x" density="compact" columns={[{key: 'x', header: 'Date'}, {key: 'st', header: 'Status', renderCell: r => r.st === 'P' ? 'Present' : r.st === 'A' ? 'Absent' : 'Not marked'}]} /> : <EmptyState title="No days marked yet" isCompact />}
          </VStack>))}
      </VStack>
    );
  }
  const list = visibleStudents(S, user);
  const day = S.att[d] || {};
  const set = (id, v) => act(b => b.setMarks(d, {[id]: v}));
  const absent = list.filter(s => day[s.id] === 'A');
  return (
    <VStack gap={5}>
      <PageHead k="att" t={t} />
      <HStack gap={3} vAlign="end" wrap="wrap">
        <label className="date"><Text type="label" display="block">Date</Text><input type="date" value={d} onChange={e => {const v = e.target.value; setD(v); act(b => b.loadDays([v]));}} /></label>
        <Button label="Mark all present" onClick={() => act(b => b.setMarks(d, Object.fromEntries(list.map(x => [x.id, 'P']))))} />
      </HStack>
      <Table data={list} idKey="id" columns={[
        {key: 'name', header: 'Student'}, {key: 'level', header: S.school.levelWord, renderCell: s => s.level + ' ' + s.section},
        {key: 'st', header: 'Status', renderCell: s => <SegmentedControl label={'Attendance for ' + s.name} size="sm" value={day[s.id] || ''} onChange={v => set(s.id, v)}><SegmentedControlItem value="P" label="Present" /><SegmentedControlItem value="A" label="Absent" /></SegmentedControl>}]} />
      {absent.length > 0 && <Text type="supporting">In the live app, {absent.length === 1 ? 'the parent of ' + absent[0].name + ' gets' : absent.length + ' parents get'} a phone notification for the absence.</Text>}
    </VStack>
  );
}

function Homework({S, act, user, t}) {
  const sc = S.school, teacher = user.role === 'teacher';
  const tomorrow = (() => {const x = new Date(); x.setDate(x.getDate() + 1); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');})();
  const [f, setF] = useState({level: teacher ? user.level : sc.levels[0], section: teacher ? user.section : sc.sections[0], subject: '', title: '', details: '', due: tomorrow});
  const [msg, setMsg] = useState('');
  const list = (S.homework || []).filter(h => !teacher || (h.level === user.level && h.section === user.section));
  const size = (l, sec) => S.students.filter(s => s.level === l && s.section === sec).length;
  const add = async () => {
    if (!f.subject.trim() || !f.title.trim()) {setMsg('Add a subject and a title.'); return;}
    await act(b => b.addHomework({...f, subject: f.subject.trim(), title: f.title.trim(), details: f.details.trim()}));
    setF({...f, subject: '', title: '', details: ''}); setMsg('');
  };
  return (
    <VStack gap={6}>
      <PageHead k="hw" t={t} />
      <div className="band">
        <Heading level={3}>Set homework</Heading>
        <Grid columns={{minWidth: 180}} gap={3}>
          {teacher ? <TextInput label={sc.levelWord} value={user.level + ' ' + user.section} onChange={() => {}} isReadOnly /> : <>
            <Selector label={sc.levelWord} value={f.level} options={sc.levels} onChange={v => setF({...f, level: v})} />
            <Selector label="Section" value={f.section} options={sc.sections} onChange={v => setF({...f, section: v})} /></>}
          <TextInput label="Subject" value={f.subject} onChange={v => setF({...f, subject: v})} placeholder="For example, Science" />
          <label className="date"><Text type="label" display="block">Due</Text><input type="date" value={f.due} onChange={e => setF({...f, due: e.target.value})} /></label>
        </Grid>
        <TextInput label="Title" value={f.title} onChange={v => setF({...f, title: v})} placeholder="For example, Read chapter 3" />
        <TextInput label="Details" isOptional value={f.details} onChange={v => setF({...f, details: v})} />
        <HStack gap={3} vAlign="center" wrap="wrap"><Button label="Send to the class" variant="primary" clickAction={add} />{msg && <Text color="secondary">{msg}</Text>}</HStack>
        <Text type="supporting">Students and their parents see it in the mobile app.</Text>
      </div>
      {list.length ? <Table data={list} idKey="id" columns={[
        {key: 'due', header: 'Due'}, {key: 'cls', header: sc.levelWord, renderCell: h => h.level + ' ' + h.section},
        {key: 'subject', header: 'Subject'}, {key: 'title', header: 'Homework', renderCell: h => <VStack><Text>{h.title}</Text>{h.details ? <Text type="supporting">{h.details}</Text> : null}</VStack>},
        {key: 'done', header: 'Done', align: 'end', renderCell: h => <Text hasTabularNumbers>{h.done.length} of {size(h.level, h.section)}</Text>}]} />
        : <EmptyState title="No homework set yet" isCompact />}
    </VStack>
  );
}

function Child({S, user, t}) {
  const kids = kidsOf(S, user);
  return (
    <VStack gap={6}><PageHead k="child" t={t} />
      {kids.length ? kids.map(s => (
        <div className="band" key={s.id}><Heading level={2}>{s.name}</Heading>
          <MetadataList columns="multi">
            <MetadataListItem label={S.school.levelWord}>{s.level} {s.section}</MetadataListItem>
            <MetadataListItem label="Student ID">{s.id}</MetadataListItem>
            <MetadataListItem label="PEN">{s.pen || 'Not recorded'}</MetadataListItem>
            <MetadataListItem label="Fees due">{rs(s.fee - s.paid)}</MetadataListItem>
            <MetadataListItem label="Documents">{S.docs.filter(x => x.sid === s.id && x.status === 'Issued').length} issued</MetadataListItem>
          </MetadataList></div>)) : <EmptyState title="No child is linked to this account yet" isCompact />}
      <Text type="supporting">Bus tracking with a next-stop alert comes in the next version.</Text>
    </VStack>
  );
}

function Cert({S, d}) {
  const [qr, setQr] = useState('');
  useEffect(() => {QRCode.toDataURL('VERIFY:' + d.id, {margin: 1, width: 240}).then(setQr).catch(() => setQr(''));}, [d.id]);
  return (
    <article className="cert">
      <header><Padlock /><div><Heading level={3}>{S.school.name}</Heading><Text type="supporting">{d.type}</Text></div></header>
      <MetadataList>
        <MetadataListItem label="Number">{d.id}</MetadataListItem>
        <MetadataListItem label="Student">{d.sname}</MetadataListItem>
        <MetadataListItem label={S.school.levelWord}>{d.level}</MetadataListItem>
        <MetadataListItem label="PEN">{d.pen || 'Not recorded'}</MetadataListItem>
        <MetadataListItem label="Reason">{d.reason || 'Not given'}</MetadataListItem>
        <MetadataListItem label="Issued">{d.issued}</MetadataListItem>
      </MetadataList>
      <footer>{qr ? <img src={qr} alt={'QR code for certificate ' + d.id} width="112" height="112" /> : null}
        <div><Text type="label" display="block">Digitally signed</Text><Text type="supporting" display="block">Scan it, or enter the number under Verify a certificate.</Text><Text type="code">{d.sig.slice(0, 28)}…</Text></div></footer>
      <Text type="supporting" display="block">Sample certificate for testing. PDF download comes in the live version.</Text>
    </article>
  );
}

function Docs({S, act, user, t}) {
  const parentish = user.role === 'parent' || user.role === 'student';
  const list = parentish ? kidsOf(S, user) : S.students;
  const ds = S.docs.filter(x => list.some(s => s.id === x.sid));
  const [f, setF] = useState({sid: list[0]?.id || '', type: DOC_TYPES[0], reason: ''});
  const [open, setOpen] = useState(null);
  const [warn, setWarn] = useState(null);
  const request = () => {
    const s = S.students.find(x => x.id === f.sid); if (!s) return;
    act(b => b.requestDoc(s.id, f.type, f.reason.trim()));
    setF({...f, reason: ''});
  };
  const approve = async d => {
    const s = S.students.find(x => x.id === d.sid);
    if (d.type === 'Transfer certificate' && s.fee > s.paid && warn !== d.id) {setWarn(d.id); return;}
    await act(b => b.signDoc(d.id, warn === d.id)); setWarn(null); setOpen(d.id);
  };
  const cols = [
    {key: 'type', header: 'Document', renderCell: d => <VStack><Text>{d.type}</Text><Text type="supporting">{d.id} · requested {d.reqd}</Text></VStack>},
    {key: 'sname', header: 'Student'},
    {key: 'status', header: 'Status', renderCell: d => <Badge label={d.status} variant={d.status === 'Issued' ? 'success' : d.status === 'Declined' ? 'neutral' : 'info'} />},
    {key: 'a', header: '', renderCell: d => <HStack gap={2} wrap="wrap">
      {d.status === 'Requested' && !parentish && user.role !== 'teacher' && <>
        <Button size="sm" variant="primary" label={warn === d.id ? 'Fees due, sign anyway' : 'Approve and sign'} clickAction={() => approve(d)} />
        <Button size="sm" variant="ghost" label="Decline" onClick={() => act(b => b.declineDoc(d.id))} /></>}
      {d.status === 'Issued' && <Button size="sm" label={open === d.id ? 'Hide' : 'View'} onClick={() => setOpen(open === d.id ? null : d.id)} />}
    </HStack>},
  ];
  const shown = open && S.docs.find(x => x.id === open);
  return (
    <VStack gap={6}>
      <PageHead k="docs" t={t} />
      {user.role === 'parent' && list.length > 0 && <div className="band"><Heading level={3}>Request a document</Heading>
        <Grid columns={{minWidth: 200}} gap={3}>
          <Selector label="Child" value={f.sid} options={list.map(s => ({value: s.id, label: s.name}))} onChange={v => setF({...f, sid: v})} />
          <Selector label="Document" value={f.type} options={DOC_TYPES} onChange={v => setF({...f, type: v})} />
          <TextInput label="Reason" isOptional placeholder="For example, moving to Bengaluru" value={f.reason} onChange={v => setF({...f, reason: v})} />
        </Grid>
        <div><Button label="Send request" variant="primary" onClick={request} /></div></div>}
      {ds.length ? <Table data={ds} columns={cols} idKey="id" /> : <EmptyState title="No document requests yet" isCompact />}
      {shown && <Cert S={S} d={shown} />}
      {!parentish && ds.some(d => d.status === 'Issued' && d.type === 'Transfer certificate') &&
        <Banner status="info" title="UDISE+ step for each issued TC" description="Mark the student as Left School with TC in UDISE+, with this TC number and date, so the new school can import the record." collapsible={false} />}
    </VStack>
  );
}

function Settings({S, act, be, t}) {
  const sc = S.school;
  const words = ['Class', 'Standard', 'Grade', 'Year', 'Semester', 'Batch'];
  const [f, setF] = useState({name: sc.name, word: words.includes(sc.levelWord) ? sc.levelWord : 'other', other: words.includes(sc.levelWord) ? '' : sc.levelWord, levels: sc.levels.join(', '), sections: sc.sections.join(', ')});
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  const word = f.word === 'other' ? f.other.trim() : f.word;
  const split = x => x.split(',').map(y => y.trim()).filter(Boolean);
  const saveIt = () => {
    if (!word) {setMsg('Type the word this school uses.'); return;}
    act(b => b.saveSchool({...sc, name: f.name.trim() || sc.name, levelWord: word, levels: split(f.levels), sections: split(f.sections)}));
    setMsg('Saved. Every screen now says ' + word + '.');
  };
  return (
    <VStack gap={6}>
      <PageHead k="set" t={t} />
      <div className="band">
        <TextInput label="Institution name" value={f.name} onChange={v => setF({...f, name: v})} />
        <Selector label="What this school calls a level" value={f.word} onChange={v => setF({...f, word: v})} options={[...words, {type: 'divider'}, {value: 'other', label: 'Something else'}]} />
        {f.word === 'other' && <TextInput label="Your own word" value={f.other} onChange={v => setF({...f, other: v})} />}
        <TextInput label="Level names" description="Separate with commas" value={f.levels} onChange={v => setF({...f, levels: v})} />
        <TextInput label="Sections" description="Separate with commas" value={f.sections} onChange={v => setF({...f, sections: v})} />
        <Text type="supporting">Preview: {word || 'Level'} {split(f.levels)[0] || ''}, section {split(f.sections)[0] || ''}</Text>
        <HStack gap={3} vAlign="center" wrap="wrap"><Button label="Save settings" variant="primary" onClick={saveIt} />{msg && <Text color="secondary">{msg}</Text>}</HStack>
      </div>
      <PlanCard S={S} />
      <CampusSetup S={S} act={act} />
      <Branding S={S} act={act} />
      {be.mode === 'demo' && <HStack gap={3} vAlign="center" wrap="wrap">
        <Button label={sure ? 'Reset everything now' : 'Reset sample data'} variant={sure ? 'destructive' : 'ghost'} onClick={async () => {if (!sure) {setSure(true); return;} await act(b => b.reset()); setSure(false); setMsg('Sample data reset.');}} />
        {sure && <Button label="Keep my data" variant="ghost" onClick={() => setSure(false)} />}
      </HStack>}
    </VStack>
  );
}

const nice = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'}) : '';
function PlanCard({S}) {
  const sc = S.school, p = quote(sc.size || S.students.length || 1, sc.plan);
  const line = sc.status === 'active' ? (sc.paidUntil ? 'Paid until ' + nice(sc.paidUntil) : 'Active') : sc.trialEnds ? 'Free trial until ' + nice(sc.trialEnds) : 'Free trial';
  return (
    <div className="band">
      <VStack gap={1}><Heading level={3}>Your plan</Heading><Text type="supporting">{sc.plan === 'campus-plus' ? 'Campus Plus' : 'Standard'} · {line} · {rs(p.year)} a year before GST</Text></VStack>
      {sc.status !== 'active' && <Text type="supporting">To pay for the year, or to change plan, <a className="inlink" href={helpLink(null, sc.name)}>email {HELP_EMAIL}</a>.</Text>}
    </div>
  );
}

// Modules and roles: what this campus uses, and its own names for each role. Changes show on every screen.
function CampusSetup({S, act}) {
  const sc = S.school;
  const [mods, setMods] = useState(sc.modules || MODULES.map(m => m.k));
  const [roles, setRoles] = useState(sc.roles || ROLE_KEYS.slice());
  const [names, setNames] = useState(sc.roleNames || {});
  const [msg, setMsg] = useState('');
  const flip = (list, set, v) => set(list.includes(v) ? list.filter(x => x !== v) : [...list, v]);
  const save = () => {
    if (!mods.length) {setMsg('Keep at least one module.'); return;}
    act(b => b.saveSchool({...sc, modules: mods, roles, roleNames: Object.fromEntries(Object.entries(names).filter(([, v]) => v && v.trim()))}));
    setMsg('Saved. Menus and names now follow your choices.');
  };
  return (
    <div className="band">
      <VStack gap={1}><Heading level={3}>Modules and roles</Heading><Text type="supporting">Switch modules on or off, remove roles you don’t use, or rename them to your own words.</Text></VStack>
      <div className="mods">{MODULES.map(m => <button key={m.k} type="button" className="mod" aria-pressed={mods.includes(m.k)} onClick={() => flip(mods, setMods, m.k)}><b>{m.t}</b><small>{m.d}</small></button>)}</div>
      <div className="roles">{ROLE_KEYS.map(r => <div key={r} className="rolerow">
        <label className="tick"><input type="checkbox" checked={roles.includes(r)} disabled={r === 'group'} onChange={() => flip(roles, setRoles, r)} /><span>{ROLES[r]}</span></label>
        <input className="rename" aria-label={'Name for ' + ROLES[r]} placeholder={ROLES[r]} value={names[r] || ''} disabled={!roles.includes(r)} onChange={e => setNames({...names, [r]: e.target.value.slice(0, 30)})} />
        {names[r] && <button type="button" className="inlink btnlink" onClick={() => {const n = {...names}; delete n[r]; setNames(n);}}>Use default</button>}
      </div>)}</div>
      <HStack gap={3} vAlign="center" wrap="wrap"><Button label="Save modules and roles" variant="primary" onClick={save} />{msg && <Text color="secondary">{msg}</Text>}</HStack>
    </div>
  );
}

const SWATCHES = ['#2337e0', '#0f766e', '#b91c1c', '#7c3aed', '#c2410c', '#0369a1', '#15803d', '#a21caf'];
function Branding({S, act}) {
  const sc = S.school, has = sc.plan === 'campus-plus';
  const [b, setB] = useState({on: false, short: '', color: SWATCHES[0], logo: '', ...(sc.brand || {})});
  const [msg, setMsg] = useState('');
  const pick = async e => {const f = e.target.files?.[0]; if (!f) return; try {setB({...b, logo: await readLogo(f)}); setMsg('');} catch (x) {setMsg(x.message);} e.target.value = '';};
  const save = () => {act(x => x.saveSchool({...sc, brand: {...b, short: b.short.trim().slice(0, 4)}})); setMsg(b.on ? 'Saved. Staff, parents and students now see your name, logo and colour.' : 'Saved.');};
  return (
    <div className="band">
      <VStack gap={1}><Heading level={3}>White label</Heading>
        <Text type="supporting">{has ? 'Your campus name, logo and colour on the sign-in page, the web app and the parents’ app, in place of ours.' : 'White label is part of the Campus Plus plan. Talk to us to add it.'}</Text></VStack>
      <Switch label="Use our own branding" value={has && !!b.on} onChange={v => setB({...b, on: v})} isDisabled={!has} disabledMessage="Part of the Campus Plus plan" />
      {has && <>
        <Grid columns={{minWidth: 200}} gap={3}>
          <TextInput label="Short name" description="Up to 4 letters, shown when there is no logo" value={b.short} onChange={v => setB({...b, short: v.toUpperCase().slice(0, 4)})} />
          <label className="file"><Text type="label" display="block">Logo</Text><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={pick} /><Text type="supporting" display="block">PNG, JPG, WebP or SVG, up to 200 KB</Text></label>
        </Grid>
        <div><Text type="label" display="block">Colour</Text>
          <div className="swatches" role="radiogroup" aria-label="Brand colour">{SWATCHES.map(c => <button key={c} type="button" role="radio" aria-checked={b.color === c} aria-label={'Colour ' + c} className="sw" style={{background: c}} onClick={() => setB({...b, color: c})} />)}
            <label className="sw custom" title="Your own colour"><input type="color" value={b.color} onChange={e => setB({...b, color: e.target.value})} aria-label="Your own colour" /></label></div></div>
        <div className="preview" style={{'--pv': b.color}}>
          <div className="pv-top"><Mark b={{...b, name: sc.name}} /><div><b>{sc.name}</b><span>Staff portal</span></div></div>
          <div className="pv-body"><span className="pv-chip">Fees due ₹12,000</span><span className="pv-btn">Pay now</span></div>
        </div>
        {b.logo && <div><Button label="Remove logo" variant="ghost" onClick={() => setB({...b, logo: ''})} /></div>}
      </>}
      <HStack gap={3} vAlign="center" wrap="wrap"><Button label="Save branding" variant="primary" onClick={save} isDisabled={!has} />{msg && <Text color="secondary">{msg}</Text>}</HStack>
    </div>
  );
}

function Verify({S, be, t}) {
  const [n, setN] = useState('');
  const [res, setRes] = useState(null);
  const run = async () => {
    const r = await be.verify(n.trim().toUpperCase());
    if (!r) {setRes({kind: 'none'}); return;}
    setRes({kind: r.valid ? 'ok' : 'bad', r});
  };
  return (
    <VStack gap={5}>
      <PageHead k="ver" t={t} />
      <div className="band">
        <TextInput label="Certificate number" description="As printed beside the QR code" placeholder="TC…" value={n} onChange={setN} onEnter={run} />
        <div><Button label="Check" variant="primary" clickAction={run} /></div>
      </div>
      {res?.kind === 'ok' && <Banner status="success" title="Genuine certificate" description={`${res.r.type} for ${res.r.student}, issued ${res.r.issued} by ${res.r.school}. The digital signature matches.`} collapsible={false} />}
      {res?.kind === 'bad' && <Banner status="error" title="Not valid" description="The signature does not match, so the certificate may have been changed." collapsible={false} />}
      {res?.kind === 'none' && <Banner status="warning" title="Not found" description="No issued certificate has this number." collapsible={false} />}
      <Text type="supporting">{be.mode === 'demo' ? 'With sample data, checks work in the browser that issued the certificate. Once the server is live, any school or employer can check a TC.' : 'Checked against the school’s server.'}</Text>
    </VStack>
  );
}
