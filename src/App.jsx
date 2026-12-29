import {useEffect, useMemo, useState} from 'react';
import QRCode from 'qrcode';
import {
  AppShell, SideNav, SideNavItem, SideNavSection, Heading, Text, Button, TextInput, Selector, Table, Badge, Banner,
  VStack, HStack, Grid, NumberInput, MetadataList, MetadataListItem, EmptyState, SegmentedControl, SegmentedControlItem, ProgressBar,
} from '@astryxdesign/core';
import {IGrid, IInbox, IUserPlus, IUsers, IWallet, ICheck, ICert, IGear, IShield, IHome} from './icons.jsx';
import {load, persist, seed, today, rs, uid, ROLES, sign, check} from './store.js';

const T = {dash: 'Overview', enq: 'Enquiries', adm: 'Admissions', stu: 'Students', fee: 'Fees', att: 'Attendance', docs: 'TC and certificates', set: 'Settings', ver: 'Verify a certificate', child: 'My child'};
const ICONS = {dash: IGrid, enq: IInbox, adm: IUserPlus, stu: IUsers, fee: IWallet, att: ICheck, docs: ICert, set: IGear, ver: IShield, child: IHome};
const MENU = {group: ['dash', 'enq', 'adm', 'stu', 'fee', 'att', 'docs', 'set', 'ver'], principal: ['dash', 'enq', 'adm', 'stu', 'fee', 'att', 'docs', 'ver'], teacher: ['att', 'stu', 'ver'], parent: ['child', 'fee', 'att', 'docs'], student: ['child', 'att', 'docs']};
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
  const [S, setS] = useState(load);
  const [user, setUser] = useState(null);
  const [view, setView] = useState('');
  const t = k => T[k] || k;
  const update = fn => setS(prev => {const next = structuredClone(prev); fn(next); persist(next); return next;});
  const save = next => {persist(next); setS(next);};

  if (!user && view !== 'ver') return <Login S={S} onIn={u => {setUser(u); setView(MENU[u.role][0]);}} onVerify={() => setView('ver')} />;
  const items = user ? MENU[user.role] : ['ver'];
  const props = {S, update, save, user, t};
  const Page = {dash: Dash, enq: Enq, adm: Adm, stu: Stu, fee: Fee, att: Att, docs: Docs, set: Settings, ver: Verify, child: Child}[view] || Dash;

  const side = (
    <SideNav header={<div className="brand"><span className="mark" aria-hidden="true">{S.school.name.slice(0, 1)}</span><div><Text type="label" display="block">{S.school.name}</Text><Text type="supporting" display="block">{user ? ROLES[user.role] : 'Certificate check'}</Text></div></div>}>
      <SideNavSection title="Menu">
        {items.map(k => <SideNavItem key={k} label={t(k)} icon={ICONS[k]} isSelected={k === view} onClick={() => setView(k)} />)}
      </SideNavSection>
      <div className="navfoot">
        {user && <Text type="supporting" display="block">{user.email}</Text>}
        <Button label={user ? 'Sign out' : 'Back to sign in'} variant="secondary" size="sm" onClick={() => {setUser(null); setView('');}} />
      </div>
    </SideNav>
  );
  return <AppShell sideNav={side} contentPadding={6} variant="wash"><div className="page"><Page {...props} /></div></AppShell>;
}


function Hero() {
  return (
    <svg className="hero-art" viewBox="0 0 520 360" role="img" aria-label="A school, a signed transfer certificate and a school bus, drawn in thin lines">
      <g className="draw">
        <path d="M40 300h440" />
        <path d="M70 300V170l90-60 90 60v130" /><path d="M60 176l100-68 100 68" /><path d="M140 300v-56h40v56" />
        {[0, 1, 2].map(i => <rect key={'w' + i} x={88 + i * 52} y="190" width="24" height="26" rx="2" />)}
        <circle cx="160" cy="146" r="12" /><path d="M160 98V74l22 6-22 6" />
        <g transform="translate(300 96) rotate(4)">
          <rect width="150" height="190" rx="6" /><path d="M24 34h102M24 54h70M24 84h102M24 102h102M24 120h60" />
          <rect x="24" y="140" width="34" height="34" /><path d="M30 146h8v8h-8zM44 146h8M30 160h22M44 152v14" />
          <circle cx="112" cy="157" r="17" /><path d="m104 157 6 6 11-12" />
        </g>
        <g transform="translate(250 252)">
          <rect width="150" height="42" rx="8" /><path d="M12 12h26v14H12zM48 12h26v14H48zM84 12h26v14H84zM120 12h18v22" />
          <circle cx="32" cy="46" r="9" /><circle cx="118" cy="46" r="9" />
        </g>
        <path className="route" d="M402 272c30 0 44-20 70-20" /><circle cx="476" cy="252" r="5" />
      </g>
    </svg>
  );
}

function Login({S, onIn, onVerify}) {
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(null);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const send = (e = email) => {
    const u = S.users.find(x => x.email === e.trim().toLowerCase());
    if (!u) {setErr('No account uses this email yet. Ask your school to add you.'); return;}
    setErr(''); setCode(''); setPending({u, code: String(Math.floor(100000 + Math.random() * 900000)), until: Date.now() + 300000});
  };
  const go = () => {
    if (!pending || Date.now() > pending.until) {setErr('The code has expired. Send a new one.'); return;}
    if (code.trim() !== pending.code) {setErr('That code is not right.'); return;}
    onIn(pending.u);
  };
  return (
    <div className="login">
      <section className="intro">
        <div className="intro-top"><span className="mark big" aria-hidden="true">S</span><Text type="label">School ERP</Text></div>
        <Hero />
        <div className="intro-copy">
          <h1>Every school record, digital and verified.</h1>
          <p>Admissions to passing out, fees, attendance, and transfer certificates any school can check by QR.</p>
        </div>
      </section>
      <section className="form">
        <div className="form-card">
          <VStack gap={5}>
            <VStack gap={1}><Heading level={2}>Sign in</Heading><Text type="supporting">Enter your email and we’ll send you a one-time code.</Text></VStack>
            <TextInput label="Email" type="email" value={email} onChange={v => {setEmail(v); setPending(null);}} onEnter={() => send()} autoComplete="email" placeholder="you@school.in" />
            {!pending && <Button label="Send code" variant="primary" size="lg" width="100%" onClick={() => send()} />}
            {pending && <>
              <Text type="supporting">Signing in as {ROLES[pending.u.role]}. Sample code: <b>{pending.code}</b> (the live app emails it).</Text>
              <TextInput label="Code" value={code} onChange={setCode} inputMode="numeric" onEnter={go} hasAutoFocus placeholder="6 digits" />
              <Button label="Sign in" variant="primary" size="lg" width="100%" onClick={go} />
              <Button label="Send a new code" variant="ghost" onClick={() => send()} />
            </>}
            {err && <Text color="secondary" display="block">{err}</Text>}
            <div className="samples"><Text type="supporting" display="block">Sample accounts</Text>
              <div className="chips">{S.users.map(u => <button key={u.email} type="button" className="chip" onClick={() => {setEmail(u.email); send(u.email);}}>{u.email}</button>)}</div></div>
            <div className="rule" />
            <Button label="Verify a certificate" variant="secondary" icon={<IShield />} onClick={onVerify} />
          </VStack>
        </div>
      </section>
    </div>
  );
}

function Stat({label, value}) {
  return <div className="stat"><Text type="supporting" display="block">{label}</Text><span className="num">{value}</span></div>;
}

function Dash({S}) {
  const d = today();
  const total = S.students.reduce((a, s) => a + s.fee, 0), paid = S.students.reduce((a, s) => a + s.paid, 0);
  const present = S.students.filter(s => S.att[d]?.[s.id] === 'P').length;
  const waiting = S.docs.filter(x => x.status === 'Requested');
  const applied = S.enquiries.filter(e => e.stage === 'Applied');
  const tiles = [
    ['Students', S.students.length, 'blue'], ['Open enquiries', S.enquiries.filter(e => !['Admitted', 'Closed'].includes(e.stage)).length, 'purple'],
    ['Fees still due', rs(total - paid), 'orange'], ['Present today', present + ' / ' + S.students.length, 'green']];
  return (
    <VStack gap={6}>
      <div className="pagehead"><Text type="supporting">{new Date().toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'long'})}</Text><Heading level={1}>{S.school.name}</Heading></div>
      <Grid columns={{minWidth: 200}} gap={4}>{tiles.map(([l, v, c]) => <div key={l} className={'tile ' + c}><Text type="supporting" display="block">{l}</Text><span className="num">{v}</span></div>)}</Grid>
      <div className="two">
        <div className="band"><Heading level={3}>Fee collection this year</Heading>
          <span className="num">{rs(paid)}</span><Text type="supporting">collected of {rs(total)}</Text>
          <ProgressBar label="Fees collected" isLabelHidden value={paid} max={total || 1} hasValueLabel /></div>
        <div className="band"><Heading level={3}>Needs your attention</Heading>
          {waiting.length + applied.length === 0 ? <Text type="supporting">Nothing is waiting.</Text> : <ul className="list">
            {waiting.map(x => <li key={x.id}><ICert /><span>{x.type} for {x.sname}</span><Badge label="To sign" variant="info" /></li>)}
            {applied.map(x => <li key={x.id}><IUserPlus /><span>Application from {x.name}</span><Badge label="To admit" variant="info" /></li>)}
          </ul>}</div>
      </div>
      <Text type="supporting">Sample data, saved only in this browser.</Text>
    </VStack>
  );
}

function admitInto(s, e) {
  s.students.push({id: uid('S'), name: e.name, level: e.level, section: s.school.sections[0] || 'A', pen: '', apaar: '', parent: e.contact, fee: 24000, paid: 0});
  s.enquiries.find(x => x.id === e.id).stage = 'Admitted';
}

function Enq({S, update, t}) {
  const [f, setF] = useState({name: '', level: S.school.levels[0], contact: ''});
  const [msg, setMsg] = useState('');
  const add = () => {
    if (!f.name.trim()) {setMsg('Add the child’s name first.'); return;}
    update(s => s.enquiries.unshift({id: uid('E'), ...f, name: f.name.trim(), stage: 'New', date: today()}));
    setF({...f, name: '', contact: ''}); setMsg('');
  };
  const cols = [
    {key: 'name', header: 'Child'},
    {key: 'level', header: S.school.levelWord},
    {key: 'contact', header: 'Parent email'},
    {key: 'stage', header: 'Stage', renderCell: e => <Selector label={'Stage for ' + e.name} isLabelHidden size="sm" value={e.stage} options={STAGES} onChange={v => update(s => {s.enquiries.find(x => x.id === e.id).stage = v;})} />},
    {key: 'act', header: '', renderCell: e => e.stage === 'Applied' ? <Button label="Admit" size="sm" onClick={() => update(s => admitInto(s, e))} /> : null},
  ];
  return (
    <VStack gap={6}>
      <Heading level={1}>{t('enq')}</Heading>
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

function Adm({S, update, t}) {
  const ap = S.enquiries.filter(e => e.stage === 'Applied');
  return (
    <VStack gap={6}>
      <Heading level={1}>{t('adm')}</Heading>
      <Text>Move an enquiry to Applied, then admit it here. Admitting creates the student record and fee plan.</Text>
      {ap.length ? <Table data={ap} idKey="id" columns={[{key: 'name', header: 'Child'}, {key: 'level', header: S.school.levelWord}, {key: 'contact', header: 'Parent email'}, {key: 'a', header: '', renderCell: e => <Button label="Admit" variant="primary" size="sm" onClick={() => update(s => admitInto(s, e))} />}]} />
        : <EmptyState title="No applications waiting" isCompact />}
    </VStack>
  );
}

function visibleStudents(S, user) {return user.role === 'teacher' ? S.students.filter(s => s.level === user.level && s.section === user.section) : S.students;}
const kidsOf = (S, user) => S.students.filter(s => user.role === 'parent' ? s.parent === user.email : s.student === user.email);

function Stu({S, update, user, t}) {
  const [q, setQ] = useState('');
  const list = visibleStudents(S, user).filter(s => (s.name + s.id).toLowerCase().includes(q.toLowerCase()));
  const cols = [
    {key: 'id', header: 'ID'}, {key: 'name', header: 'Name'},
    {key: 'level', header: S.school.levelWord, renderCell: s => s.level + ' ' + s.section},
    {key: 'pen', header: 'PEN'},
    {key: 'apaar', header: 'APAAR ID', renderCell: s => user.role === 'teacher' ? (s.apaar || 'Not added') : <ApaarField s={s} update={update} />},
    {key: 'parent', header: 'Parent'},
  ];
  return (
    <VStack gap={5}>
      <Heading level={1}>{t('stu')}</Heading>
      <TextInput label="Search students" isLabelHidden placeholder="Search by name or ID" startIcon="search" value={q} onChange={setQ} hasClear />
      <Table data={list} columns={cols} idKey="id" emptyState={<EmptyState title="No students match" isCompact />} />
    </VStack>
  );
}
function ApaarField({s, update}) {
  const [v, setV] = useState(s.apaar);
  const ok = !v || /^\d{12}$/.test(v);
  return <TextInput label={'APAAR ID for ' + s.name} isLabelHidden size="sm" inputMode="numeric" value={v} placeholder="12 digits" onChange={setV}
    status={ok ? undefined : {type: 'error', message: 'APAAR ID has 12 digits'}} statusVariant="tooltip"
    onKeyDown={e => {if (e.key === 'Enter' && ok) update(x => {x.students.find(y => y.id === s.id).apaar = v;});}}
    changeAction={val => {if (!val || /^\d{12}$/.test(val)) update(x => {x.students.find(y => y.id === s.id).apaar = val;});}} />;
}

function Fee({S, update, user, t}) {
  const list = user.role === 'parent' ? kidsOf(S, user) : S.students;
  const [payFor, setPayFor] = useState(null);
  const [amt, setAmt] = useState(0);
  const [method, setMethod] = useState('upi');
  const [step, setStep] = useState('form');
  const pays = S.pays.filter(r => list.some(s => s.id === r.sid));
  const online = user.role === 'parent';
  const confirm = async () => {
    const s = S.students.find(x => x.id === payFor), due = s.fee - s.paid, a = Math.min(due, Math.max(1, Math.round(amt || 0)));
    if (online) {setStep('wait'); await new Promise(r => setTimeout(r, 1200));}
    const mode = online ? {upi: 'UPI', card: 'Card', nb: 'Net banking'}[method] + ' (sample)' : 'Counter';
    update(x => {x.students.find(y => y.id === s.id).paid += a; x.pays.unshift({id: uid('R'), ref: online ? uid('PG') : '', sid: s.id, name: s.name, amt: a, date: today(), mode});});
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
      <Heading level={1}>{t('fee')}</Heading>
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

function Att({S, update, user, t}) {
  const [d, setD] = useState(today());
  if (user.role === 'parent' || user.role === 'student') {
    const days = Object.keys(S.att).sort().reverse();
    return (
      <VStack gap={6}><Heading level={1}>{t('att')}</Heading>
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
  const set = (id, v) => update(s => {s.att[d] = s.att[d] || {}; s.att[d][id] = v;});
  const absent = list.filter(s => day[s.id] === 'A');
  return (
    <VStack gap={5}>
      <Heading level={1}>{t('att')}</Heading>
      <HStack gap={3} vAlign="end" wrap="wrap">
        <label className="date"><Text type="label" display="block">Date</Text><input type="date" value={d} onChange={e => setD(e.target.value)} /></label>
        <Button label="Mark all present" onClick={() => update(s => {s.att[d] = s.att[d] || {}; list.forEach(x => {s.att[d][x.id] = 'P';});})} />
      </HStack>
      <Table data={list} idKey="id" columns={[
        {key: 'name', header: 'Student'}, {key: 'level', header: S.school.levelWord, renderCell: s => s.level + ' ' + s.section},
        {key: 'st', header: 'Status', renderCell: s => <SegmentedControl label={'Attendance for ' + s.name} size="sm" value={day[s.id] || ''} onChange={v => set(s.id, v)}><SegmentedControlItem value="P" label="Present" /><SegmentedControlItem value="A" label="Absent" /></SegmentedControl>}]} />
      {absent.length > 0 && <Text type="supporting">In the live app, {absent.length === 1 ? 'the parent of ' + absent[0].name + ' gets' : absent.length + ' parents get'} a phone notification for the absence.</Text>}
    </VStack>
  );
}

function Child({S, user, t}) {
  const kids = kidsOf(S, user);
  return (
    <VStack gap={6}><Heading level={1}>{t('child')}</Heading>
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

function Docs({S, update, save, user, t}) {
  const parentish = user.role === 'parent' || user.role === 'student';
  const list = parentish ? kidsOf(S, user) : S.students;
  const ds = S.docs.filter(x => list.some(s => s.id === x.sid));
  const [f, setF] = useState({sid: list[0]?.id || '', type: DOC_TYPES[0], reason: ''});
  const [open, setOpen] = useState(null);
  const [warn, setWarn] = useState(null);
  const request = () => {
    const s = S.students.find(x => x.id === f.sid); if (!s) return;
    update(x => x.docs.unshift({id: uid('TC'), sid: s.id, sname: s.name, level: x.school.levelWord + ' ' + s.level, pen: s.pen, type: f.type, reason: f.reason.trim(), reqd: today(), status: 'Requested'}));
    setF({...f, reason: ''});
  };
  const approve = async d => {
    const s = S.students.find(x => x.id === d.sid);
    if (d.type === 'Transfer certificate' && s.fee > s.paid && warn !== d.id) {setWarn(d.id); return;}
    const next = structuredClone(S); const nd = next.docs.find(x => x.id === d.id);
    nd.issued = today(); nd.sig = await sign(next, nd); nd.status = 'Issued';
    save(next); setWarn(null); setOpen(d.id);
  };
  const cols = [
    {key: 'type', header: 'Document', renderCell: d => <VStack><Text>{d.type}</Text><Text type="supporting">{d.id} · requested {d.reqd}</Text></VStack>},
    {key: 'sname', header: 'Student'},
    {key: 'status', header: 'Status', renderCell: d => <Badge label={d.status} variant={d.status === 'Issued' ? 'success' : d.status === 'Declined' ? 'neutral' : 'info'} />},
    {key: 'a', header: '', renderCell: d => <HStack gap={2} wrap="wrap">
      {d.status === 'Requested' && !parentish && user.role !== 'teacher' && <>
        <Button size="sm" variant="primary" label={warn === d.id ? 'Fees due, sign anyway' : 'Approve and sign'} clickAction={() => approve(d)} />
        <Button size="sm" variant="ghost" label="Decline" onClick={() => update(x => {x.docs.find(y => y.id === d.id).status = 'Declined';})} /></>}
      {d.status === 'Issued' && <Button size="sm" label={open === d.id ? 'Hide' : 'View'} onClick={() => setOpen(open === d.id ? null : d.id)} />}
    </HStack>},
  ];
  const shown = open && S.docs.find(x => x.id === open);
  return (
    <VStack gap={6}>
      <Heading level={1}>{t('docs')}</Heading>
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

function Settings({S, update, save, t}) {
  const sc = S.school;
  const words = ['Class', 'Standard', 'Grade', 'Year', 'Semester', 'Batch'];
  const [f, setF] = useState({name: sc.name, word: words.includes(sc.levelWord) ? sc.levelWord : 'other', other: words.includes(sc.levelWord) ? '' : sc.levelWord, levels: sc.levels.join(', '), sections: sc.sections.join(', ')});
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  const word = f.word === 'other' ? f.other.trim() : f.word;
  const split = x => x.split(',').map(y => y.trim()).filter(Boolean);
  const saveIt = () => {
    if (!word) {setMsg('Type the word this school uses.'); return;}
    update(s => {s.school = {name: f.name.trim() || s.school.name, levelWord: word, levels: split(f.levels), sections: split(f.sections)};});
    setMsg('Saved. Every screen now says ' + word + '.');
  };
  return (
    <VStack gap={6}>
      <Heading level={1}>{t('set')}</Heading>
      <div className="band">
        <TextInput label="School name" value={f.name} onChange={v => setF({...f, name: v})} />
        <Selector label="What this school calls a level" value={f.word} onChange={v => setF({...f, word: v})} options={[...words, {type: 'divider'}, {value: 'other', label: 'Something else'}]} />
        {f.word === 'other' && <TextInput label="Your own word" value={f.other} onChange={v => setF({...f, other: v})} />}
        <TextInput label="Level names" description="Separate with commas" value={f.levels} onChange={v => setF({...f, levels: v})} />
        <TextInput label="Sections" description="Separate with commas" value={f.sections} onChange={v => setF({...f, sections: v})} />
        <Text type="supporting">Preview: {word || 'Level'} {split(f.levels)[0] || ''}, section {split(f.sections)[0] || ''}</Text>
        <HStack gap={3} vAlign="center" wrap="wrap"><Button label="Save settings" variant="primary" onClick={saveIt} />{msg && <Text color="secondary">{msg}</Text>}</HStack>
      </div>
      <HStack gap={3} vAlign="center" wrap="wrap">
        <Button label={sure ? 'Reset everything now' : 'Reset sample data'} variant={sure ? 'destructive' : 'ghost'} onClick={() => {if (!sure) {setSure(true); return;} const s = seed(); save(s); setSure(false); setF({name: s.school.name, word: 'Class', other: '', levels: s.school.levels.join(', '), sections: s.school.sections.join(', ')}); setMsg('Sample data reset.');}} />
        {sure && <Button label="Keep my data" variant="ghost" onClick={() => setSure(false)} />}
      </HStack>
    </VStack>
  );
}

function Verify({S, t}) {
  const [n, setN] = useState('');
  const [res, setRes] = useState(null);
  const run = async () => {
    const d = S.docs.find(x => x.id === n.trim().toUpperCase() && x.status === 'Issued');
    if (!d) {setRes({kind: 'none'}); return;}
    setRes({kind: (await check(S, d)) ? 'ok' : 'bad', d});
  };
  return (
    <VStack gap={5}>
      <Heading level={1}>{t('ver')}</Heading>
      <div className="band">
        <TextInput label="Certificate number" description="As printed beside the QR code" placeholder="TC…" value={n} onChange={setN} onEnter={run} />
        <div><Button label="Check" variant="primary" clickAction={run} /></div>
      </div>
      {res?.kind === 'ok' && <Banner status="success" title="Genuine certificate" description={`${res.d.type} for ${res.d.sname}, issued ${res.d.issued} by ${S.school.name}. The digital signature matches.`} collapsible={false} />}
      {res?.kind === 'bad' && <Banner status="error" title="Not valid" description="The signature does not match, so the certificate may have been changed." collapsible={false} />}
      {res?.kind === 'none' && <Banner status="warning" title="Not found" description="No issued certificate has this number." collapsible={false} />}
      <Text type="supporting">In this first version, checks work in the browser that issued the certificate. The live version checks against the school’s server, so any school or employer can scan the QR.</Text>
    </VStack>
  );
}
