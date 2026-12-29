// Campora mobile app: for parents, students and people a campus gives access to.
// White label: a campus on the Campus Plus plan shows its own name, logo and colour after sign-in.
import {useEffect, useMemo, useRef, useState} from 'react';
import {StatusBar} from 'expo-status-bar';
import {ActivityIndicator, Animated, Easing, Image, Linking, Platform, useWindowDimensions, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import Svg, {Path, Rect, Circle, SvgXml} from 'react-native-svg';
import QRCode from 'qrcode';
import {pickBackend} from './src/backend.js';
import {rs, today} from './src/store.js';

const BASE = '#2337e0';
const C = {brand: BASE, deep: '#18206a', ink: '#0d1130', mute: '#5b6386', line: '#e3e7f8', soft: '#f3f5ff', sun: '#ffc83d', ok: '#0b7a3b', warn: '#c2410c', white: '#fff'};
const FAMILY = ['parent', 'student'];
const DOC_TYPES = ['Transfer certificate', 'Bonafide certificate', 'Study certificate', 'Character certificate'];

const P = {
  home: 'M3.5 10.5 12 3.5l8.5 7M5.5 9v11h13V9M10 20v-5.5h4V20',
  wallet: 'M3 6h18v13H3zM3 9.5h18M16.5 14h1.5',
  check: 'M3.5 4.5h17v16h-17zM3.5 9h17M8 2.5v4M16 2.5v4M8.5 14.5l2.3 2.3 4.7-4.6',
  cert: 'M6 3h9l4 4v14H6zM15 3v4h4M9 11h7M9 14.5h5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  bus: 'M4 4h16v13H4zM4 11h16M8 20v-3M16 20v-3',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0',
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5',
};
const Icon = ({d, color = C.ink, size = 22}) => <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><Path d={d} /></Svg>;

// Motion helpers: content rises in, cards float, presses squeeze a little.
const ND = Platform.OS !== 'web';
function Rise({delay = 0, children, style}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {Animated.timing(v, {toValue: 1, duration: 600, delay, easing: Easing.out(Easing.cubic), useNativeDriver: ND}).start();}, []);
  return <Animated.View style={[style, {opacity: v, transform: [{translateY: v.interpolate({inputRange: [0, 1], outputRange: [22, 0]})}]}]}>{children}</Animated.View>;
}
function Float({delay = 0, children, style}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {const a = Animated.loop(Animated.sequence([Animated.timing(v, {toValue: 1, duration: 2200, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: ND}), Animated.timing(v, {toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: ND})])); a.start(); return () => a.stop();}, []);
  return <Animated.View style={[style, {transform: [{translateY: v.interpolate({inputRange: [0, 1], outputRange: [0, -7]})}]}]}>{children}</Animated.View>;
}
function Spin({children, style}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {const a = Animated.loop(Animated.timing(v, {toValue: 1, duration: 18000, easing: Easing.linear, useNativeDriver: ND})); a.start(); return () => a.stop();}, []);
  return <Animated.View pointerEvents="none" style={[style, {transform: [{rotate: v.interpolate({inputRange: [0, 1], outputRange: ['0deg', '360deg']})}, {scale: v.interpolate({inputRange: [0, .5, 1], outputRange: [1, 1.15, 1]})}]}]}>{children}</Animated.View>;
}

function Btn({label, onPress, kind = 'primary', busy, disabled}) {
  const st = kind === 'primary' ? [s.btnP, {backgroundColor: C.brand}] : kind === 'dark' ? s.btnD : s.btnG;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={busy || disabled} style={({pressed}) => [s.btn, st, disabled && {opacity: .75}, pressed && {opacity: .85, transform: [{scale: .97}]}]}>
      {busy ? <ActivityIndicator color={kind === 'ghost' ? C.brand : C.white} /> : <Text style={[s.btnT, kind === 'ghost' && {color: C.brand}]}>{label}</Text>}
    </Pressable>
  );
}
const Card = ({children, style}) => <View style={[s.card, style]}>{children}</View>;

export default function App() {
  const [be, setBe] = useState(null);
  const [user, setUser] = useState(null);
  const [S, setS] = useState(null);
  const [tab, setTab] = useState('home');
  const [err, setErr] = useState('');
  useEffect(() => {pickBackend().then(async b => {setBe(b); const u = b.resume ? await b.resume() : null; if (u && FAMILY.includes(u.role)) {setUser(u); setS(await withDays(b)); setTab(u.role === 'student' ? 'hw' : 'home');}});}, []);
  const withDays = async b => {
    const days = [...Array(14)].map((_, i) => {const d = new Date(); d.setDate(d.getDate() - i); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');});
    await b.loadDays(days.slice(1)); return b.load();
  };
  const act = async fn => {setErr(''); try {await fn(be); setS(await be.load());} catch (e) {setErr(e.message || 'Something went wrong');}};
  if (!be) return <View style={s.center}><ActivityIndicator color={C.brand} /></View>;
  if (!user || !S) {C.brand = BASE;}
  if (!user || !S) return <SignIn be={be} onIn={async u => {setUser(u); setS(await withDays(be)); setTab(u.role === 'student' ? 'hw' : 'home');}} />;

  const kids = S.students.filter(k => user.role === 'parent' ? k.parent === user.email : k.student === user.email);
  const props = {S, kids, user, act, be};
  const wl = S.school.plan === 'campus-plus' && S.school.brand?.on && /^#[0-9a-f]{6}$/i.test(S.school.brand.color || '') ? S.school.brand : null;
  C.brand = wl ? wl.color : BASE;
  const TABS = user.role === 'student' ? STUDENT_TABS : PARENT_TABS;
  const Screen = {home: Home, hw: Homework, fees: Fees, att: Attendance, docs: Docs, me: Me}[tab] || Homework;
  return (
    <SafeAreaView style={s.app}>
      <StatusBar style="light" />
      <View style={[s.top, {backgroundColor: C.brand}]}><View style={s.row}><View style={[s.row, {gap: 10, justifyContent: 'flex-start', flex: 1}]}>{wl && (wl.logo ? <Image source={{uri: wl.logo}} style={s.logo} accessibilityIgnoresInvertColors /> : <View style={s.logoMark}><Text style={[s.logoT, {color: C.brand}]}>{(wl.short || S.school.name).slice(0, 4)}</Text></View>)}<Text style={s.topSmall} numberOfLines={1}>{S.school.name}</Text></View>{user.role === 'parent' && <Pressable accessibilityRole="button" accessibilityLabel="Profile" onPress={() => setTab('me')} style={s.meBtn}><Icon d={P.user} color={C.white} /></Pressable>}</View><Text style={s.topBig}>{tab === 'home' ? 'Hello' : (TABS.find(x => x[0] === tab) || ['', 'Profile'])[1]}</Text></View>
      <ScrollView contentContainerStyle={s.body}>
        {err ? <Card style={{borderColor: '#f5c2b8', backgroundColor: '#fff4f1'}}><Text style={{color: C.warn}}>{err}</Text></Card> : null}
        <Rise key={tab} style={{gap: 14}}><Screen {...props} go={setTab} signOut={() => {be.signOut(); setUser(null); setS(null);}} /></Rise>
      </ScrollView>
      <View style={s.tabs} accessibilityRole="tablist">
        {TABS.map(([k, label, d]) => <Pressable key={k} accessibilityRole="tab" accessibilityState={{selected: tab === k}} onPress={() => {setErr(''); setTab(k);}} style={s.tab}><Icon d={d} color={tab === k ? C.brand : C.mute} /><Text style={[s.tabT, tab === k && {color: C.brand, fontWeight: '700'}]}>{label}</Text></Pressable>)}
      </View>
    </SafeAreaView>
  );
}
const PARENT_TABS = [['home', 'Home', P.home], ['hw', 'Homework', P.book], ['fees', 'Fees', P.wallet], ['att', 'Attendance', P.check], ['docs', 'Documents', P.cert]];
const STUDENT_TABS = [['hw', 'Homework', P.book], ['me', 'Profile', P.user]];

function SignIn({be, onIn}) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const send = async (e = email) => {setErr(''); setBusy(true); try {setPending(await be.startSignIn(e)); setCode('');} catch (x) {setErr(x.message);} finally {setBusy(false);}};
  const go = async () => {
    setErr(''); setBusy(true);
    try {const u = await be.finishSignIn(email, code); if (!FAMILY.includes(u.role)) {be.signOut(); setPending(null); setErr('This app is for parents and students. School staff sign in on the web app.'); return;} await onIn(u);}
    catch (x) {setErr(x.message);} finally {setBusy(false);}
  };
  const roleName = {parent: 'Parent', student: 'Student'};
  const {width, height} = useWindowDimensions(), wide = width >= 760;
  const hero = (
    <View style={[s.authHero, wide ? s.authHeroWide : {minHeight: Math.max(420, height * .46), justifyContent: 'center'}]}>
      <Spin style={[s.blob, {width: 280, height: 280, top: -100, right: -80, backgroundColor: 'rgba(255,255,255,.12)', borderRadius: 90}]} />
      <Spin style={[s.blob, {width: 200, height: 200, bottom: -70, left: -60, backgroundColor: 'rgba(255,200,61,.2)', borderRadius: 70}]} />
      <View style={[s.wrap, wide && {maxWidth: 520}]}>
        <Rise><View style={[s.row, {gap: 10, justifyContent: 'flex-start'}]}><View style={s.mark}><Text style={s.markT}>C</Text></View><Text style={s.brandT}>Campora</Text></View></Rise>
        <Rise delay={90}><Text style={[s.heroT, {marginTop: 22}, wide && {fontSize: 46, lineHeight: 52}]}>Your child’s school day,{'\n'}<Text style={{color: C.sun}}>in your pocket.</Text></Text></Rise>
        <Rise delay={180}><Text style={[s.heroP, {marginTop: 10}]}>Homework, fees, attendance, the bus and certificates, from the school or college your child goes to.</Text></Rise>
        <View style={s.peek}>
          {[['Homework due', '2 today', C.ink], ['Bus', '2 stops away', C.ink], ['Fees', 'Paid', C.ok]].map(([a, b, c], i) =>
            <Rise key={a} delay={260 + i * 90} style={{flex: 1}}><Float delay={i * 500} style={s.peekCard}><Text style={s.peekS}>{a}</Text><Text style={[s.peekB, {color: c}]}>{b}</Text></Float></Rise>)}
        </View>
      </View>
    </View>
  );
  const card = (
    <Rise delay={220} style={[s.wrap, wide ? {paddingHorizontal: 32} : {marginTop: -28, paddingHorizontal: 16, paddingBottom: 32}]}>
      <View style={s.authCard}>
        <Text style={s.h2}>Sign in</Text>
        <Text style={[s.mute, {marginBottom: 14}]}>Use the email your school gave access to. We’ll send a one-time code.</Text>
        <Text style={s.label} nativeID="em">Email</Text>
        <TextInput accessibilityLabelledBy="em" style={s.input} value={email} onChangeText={v => {setEmail(v); setPending(null);}} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@example.com" placeholderTextColor="#9aa1c0" onSubmitEditing={() => send()} />
        {!pending && <Btn label="Send code" onPress={() => send()} busy={busy} />}
        {pending && <Rise>
          <View style={s.codeBox}><Text style={{color: C.ink}}>{pending.demoCode ? <>Your sample code is <Text style={{fontWeight: '800', letterSpacing: 3, color: C.brand}}>{pending.demoCode}</Text></> : 'We emailed you a 6-digit code.'}</Text></View>
          <Text style={s.label} nativeID="cd">6-digit code</Text>
          <TextInput accessibilityLabelledBy="cd" style={s.input} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} placeholder="123456" placeholderTextColor="#9aa1c0" onSubmitEditing={go} autoFocus />
          <Btn label="Sign in" onPress={go} busy={busy} />
          <Btn label="Send a new code" kind="ghost" onPress={() => send()} />
        </Rise>}
        {err ? <View style={s.errBox}><Text style={{color: '#9f1d14'}}>{err}</Text></View> : null}
        {be.mode === 'demo' && !pending && <View style={{marginTop: 18, gap: 8}}><Text style={s.mute}>Try a sample account</Text>
          {be.sampleUsers().filter(u => FAMILY.includes(u.role)).map(u => <Pressable key={u.email} accessibilityRole="button" onPress={() => {setEmail(u.email); send(u.email);}} style={({pressed}) => [s.sample, pressed && {transform: [{scale: .98}], borderColor: C.brand}]}><Text style={{fontWeight: '700', color: C.ink}}>{roleName[u.role]}</Text><Text style={{color: C.mute}}>{u.email}</Text></Pressable>)}</View>}
      </View>
      {!wide && <View style={{marginTop: 22, gap: 10}}>
        <Text style={[s.h3, {marginBottom: 2}]}>What you can do</Text>
        {[[P.book, 'Homework', 'See today’s work and mark it done', '#e7f6fb', '#0e7490'], [P.wallet, 'Fees', 'Check what’s due and pay online', '#fff1e6', '#c2410c'], [P.check, 'Attendance', 'Know the moment your child is marked', '#e8f7ee', C.ok], [P.bus, 'School bus', 'An alert when it’s one stop away', '#fff8e1', '#a16207'], [P.cert, 'Certificates', 'Request a TC and download it signed', '#eef1ff', BASE]].map(([d, t, sub, bg, fg], i) =>
          <Rise key={t} delay={350 + i * 70}><View style={s.featRow}><View style={[s.featIc, {backgroundColor: bg}]}><Icon d={d} color={fg} /></View><View style={{flex: 1}}><Text style={s.strong}>{t}</Text><Text style={s.mute}>{sub}</Text></View></View></Rise>)}
      </View>}
      <Text style={[s.mute, {textAlign: 'center', marginTop: 18}]}>School staff sign in on the Campora web app.</Text>
      <Pressable accessibilityRole="link" onPress={() => Linking.openURL('mailto:demoerp@zohomail.in?subject=' + encodeURIComponent('Help with the Campora app'))}><Text style={{textAlign: 'center', marginTop: 8, color: BASE, fontWeight: '700'}}>Need help? demoerp@zohomail.in</Text></Pressable>
    </Rise>
  );
  return (
    <SafeAreaView style={[s.app, {backgroundColor: '#f4f6fb'}]}>
      <StatusBar style="light" />
      {wide ? <View style={{flex: 1, flexDirection: 'row'}}>{hero}<ScrollView style={{flex: 1}} contentContainerStyle={{flexGrow: 1, justifyContent: 'center', paddingVertical: 32}}>{card}</ScrollView></View>
        : <ScrollView contentContainerStyle={{flexGrow: 1}}>{hero}{card}</ScrollView>}
    </SafeAreaView>
  );
}

function Home({S, kids, user, go}) {
  const d = today();
  if (!kids.length) return <Card><Text style={s.h3}>No child is linked yet</Text><Text style={s.mute}>Ask your school office to link your child to {user.email}.</Text></Card>;
  return kids.map(k => {
    const due = k.fee - k.paid, mark = S.att[d]?.[k.id], docs = S.docs.filter(x => x.sid === k.id);
    return (
      <View key={k.id} style={{gap: 12}}>
        <View style={s.kid}><View style={s.avatar}><Text style={s.avatarT}>{k.name.slice(0, 1)}</Text></View><View style={{flex: 1}}><Text style={s.kidName}>{k.name}</Text><Text style={s.kidSub}>{S.school.levelWord} {k.level} {k.section} · ID {k.id}</Text></View></View>
        <View style={s.grid}>
          <Pressable style={[s.tile, {backgroundColor: due > 0 ? '#fff1e6' : '#e8f7ee'}]} onPress={() => go('fees')}><Icon d={P.wallet} color={due > 0 ? C.warn : C.ok} /><Text style={s.tileL}>Fees due</Text><Text style={s.tileV}>{due > 0 ? rs(due) : 'Cleared'}</Text></Pressable>
          <Pressable style={[s.tile, {backgroundColor: '#eef1ff'}]} onPress={() => go('att')}><Icon d={P.check} color={C.brand} /><Text style={s.tileL}>Today</Text><Text style={s.tileV}>{mark === 'P' ? 'Present' : mark === 'A' ? 'Absent' : 'Not marked'}</Text></Pressable>
          <Pressable style={[s.tile, {backgroundColor: '#e7f6fb'}]} onPress={() => go('hw')}><Icon d={P.book} color="#0e7490" /><Text style={s.tileL}>Homework due today</Text><Text style={s.tileV}>{(S.homework || []).filter(h => h.level === k.level && h.section === k.section && h.due === d).length}</Text></Pressable>
          <Pressable style={[s.tile, {backgroundColor: '#fff8e1'}]}><Icon d={P.bus} color="#a16207" /><Text style={s.tileL}>School bus</Text><Text style={s.tileV}>Coming soon</Text></Pressable>
          <Pressable style={[s.tile, {backgroundColor: '#f4ecff'}]} onPress={() => go('docs')}><Icon d={P.cert} color="#7c3aed" /><Text style={s.tileL}>Documents</Text><Text style={s.tileV}>{docs.filter(x => x.status === 'Issued').length} issued</Text></Pressable>
        </View>
      </View>
    );
  });
}

function Homework({S, kids, user, act}) {
  const d = today();
  const [busy, setBusy] = useState('');
  if (!kids.length) return <Card><Text style={s.h3}>No class linked yet</Text><Text style={s.mute}>Ask your school office to link {user.email} to a class.</Text></Card>;
  const fmt = x => x === d ? 'Today' : new Date(x + 'T00:00:00').toLocaleDateString('en-IN', {weekday: 'short', day: 'numeric', month: 'short'});
  return kids.map(k => {
    const list = (S.homework || []).filter(h => h.level === k.level && h.section === k.section).sort((a, b) => a.due.localeCompare(b.due));
    const now = list.filter(h => h.due >= d), past = list.filter(h => h.due < d).reverse().slice(0, 5);
    const row = h => {const done = h.done.includes(k.id); return (
      <Card key={h.id} style={h.due === d && !done ? {borderColor: C.brand} : null}>
        <View style={s.row}><View style={[s.pill, {backgroundColor: '#e7f6fb'}]}><Text style={[s.pillT, {color: '#0e7490'}]}>{h.subject}</Text></View><Text style={[s.mute, h.due === d && {color: C.brand, fontWeight: '700'}]}>Due {fmt(h.due)}</Text></View>
        <Text style={[s.strong, {marginTop: 6}]}>{h.title}</Text>
        {h.details ? <Text style={s.mute}>{h.details}</Text> : null}
        {done ? <Text style={{color: C.ok, fontWeight: '700', marginTop: 6}}>Done</Text>
          : user.role === 'student' ? <Btn label="Mark as done" busy={busy === h.id} onPress={async () => {setBusy(h.id); await act(b => b.markDone(h.id, k.id)); setBusy('');}} />
          : <Text style={[s.mute, {marginTop: 6}]}>Not marked done yet</Text>}
      </Card>);};
    return (
      <View key={k.id} style={{gap: 12}}>
        {kids.length > 1 && <Text style={s.h3}>{k.name}</Text>}
        {now.length ? now.map(row) : <Card><Text style={s.strong}>No homework due</Text><Text style={s.mute}>New homework from teachers shows up here.</Text></Card>}
        {past.length > 0 && <Text style={[s.mute, {marginTop: 8}]}>Earlier</Text>}
        {past.map(row)}
      </View>
    );
  });
}

function Fees({S, kids, act, be}) {
  const [busy, setBusy] = useState('');
  const pays = S.pays.filter(p => kids.some(k => k.id === p.sid));
  return (
    <View style={{gap: 12}}>
      {kids.map(k => {const due = k.fee - k.paid; return (
        <Card key={k.id}>
          <Text style={s.h3}>{k.name}</Text>
          <View style={s.row}><Text style={s.mute}>Total for the year</Text><Text style={s.num}>{rs(k.fee)}</Text></View>
          <View style={s.row}><Text style={s.mute}>Paid</Text><Text style={s.num}>{rs(k.paid)}</Text></View>
          <View style={s.bar}><View style={[s.barIn, {width: (k.fee ? Math.min(100, k.paid / k.fee * 100) : 100) + '%'}]} /></View>
          <View style={s.row}><Text style={[s.h3, {marginBottom: 0}]}>Due</Text><Text style={[s.num, {color: due > 0 ? C.warn : C.ok, fontSize: 22}]}>{due > 0 ? rs(due) : 'Cleared'}</Text></View>
          {due > 0 && <Btn label={'Pay ' + rs(due)} busy={busy === k.id} onPress={async () => {setBusy(k.id); await act(b => b.payOnline(k.id, due, 'upi')); setBusy('');}} />}
          {due > 0 && be.mode === 'demo' && <Text style={s.mute}>Sample only, no money moves.</Text>}
        </Card>);})}
      <Text style={s.h3}>Receipts</Text>
      {pays.length ? pays.map(p => <Card key={p.id}><View style={s.row}><View><Text style={s.strong}>{p.name}</Text><Text style={s.mute}>{p.date} · {p.mode}</Text></View><Text style={s.num}>{rs(p.amt)}</Text></View></Card>) : <Text style={s.mute}>No receipts yet.</Text>}
    </View>
  );
}

function Attendance({S, kids}) {
  const days = Object.keys(S.att).sort().reverse().slice(0, 14);
  return kids.map(k => {
    const pr = days.filter(d => S.att[d][k.id] === 'P').length, ab = days.filter(d => S.att[d][k.id] === 'A').length;
    return (
      <Card key={k.id}>
        <Text style={s.h3}>{k.name}</Text>
        <View style={[s.row, {marginBottom: 12}]}><View style={s.pill}><Text style={[s.pillT, {color: C.ok}]}>{pr} present</Text></View><View style={s.pill}><Text style={[s.pillT, {color: C.warn}]}>{ab} absent</Text></View></View>
        {days.length ? days.map(d => {const m = S.att[d][k.id]; return <View key={d} style={s.line}><Text style={s.strong}>{new Date(d + 'T00:00:00').toLocaleDateString('en-IN', {weekday: 'short', day: 'numeric', month: 'short'})}</Text><Text style={{color: m === 'P' ? C.ok : m === 'A' ? C.warn : C.mute}}>{m === 'P' ? 'Present' : m === 'A' ? 'Absent' : 'Not marked'}</Text></View>;}) : <Text style={s.mute}>No days marked yet.</Text>}
      </Card>
    );
  });
}

function QR({text}) {
  const [xml, setXml] = useState('');
  useEffect(() => {QRCode.toString(text, {type: 'svg', margin: 1}).then(setXml).catch(() => setXml(''));}, [text]);
  return xml ? <SvgXml xml={xml} width={120} height={120} /> : null;
}

function Docs({S, kids, user, act}) {
  const [sid, setSid] = useState(kids[0]?.id);
  const [type, setType] = useState(DOC_TYPES[0]);
  const [reason, setReason] = useState('');
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const docs = S.docs.filter(d => kids.some(k => k.id === d.sid));
  return (
    <View style={{gap: 12}}>
      {user.role === 'parent' && kids.length > 0 && <Card>
        <Text style={s.h3}>Request a document</Text>
        {kids.length > 1 && <><Text style={s.label}>Child</Text><View style={s.chips}>{kids.map(k => <Pressable key={k.id} onPress={() => setSid(k.id)} style={[s.chip, sid === k.id && [s.chipOn, {backgroundColor: C.brand, borderColor: C.brand}]]} accessibilityState={{selected: sid === k.id}}><Text style={{color: sid === k.id ? C.white : C.brand}}>{k.name}</Text></Pressable>)}</View></>}
        <Text style={s.label}>Document</Text>
        <View style={s.chips}>{DOC_TYPES.map(t => <Pressable key={t} onPress={() => setType(t)} style={[s.chip, type === t && [s.chipOn, {backgroundColor: C.brand, borderColor: C.brand}]]} accessibilityState={{selected: type === t}}><Text style={{color: type === t ? C.white : C.brand}}>{t}</Text></Pressable>)}</View>
        <Text style={s.label} nativeID="rs">Reason (optional)</Text>
        <TextInput accessibilityLabelledBy="rs" style={s.input} value={reason} onChangeText={setReason} placeholder="For example, moving to Bengaluru" placeholderTextColor="#9aa1c0" />
        <Btn label="Send request" busy={busy} onPress={async () => {setBusy(true); await act(b => b.requestDoc(sid, type, reason.trim())); setReason(''); setBusy(false);}} />
      </Card>}
      {docs.length ? docs.map(d => (
        <Card key={d.id}>
          <View style={s.row}><View style={{flex: 1}}><Text style={s.strong}>{d.type}</Text><Text style={s.mute}>{d.sname} · {d.id}</Text></View>
            <View style={[s.pill, {backgroundColor: d.status === 'Issued' ? '#e8f7ee' : d.status === 'Declined' ? '#f1f1f4' : '#eef1ff'}]}><Text style={[s.pillT, {color: d.status === 'Issued' ? C.ok : d.status === 'Declined' ? C.mute : C.brand}]}>{d.status === 'Requested' ? 'Waiting for principal' : d.status}</Text></View></View>
          {d.status === 'Issued' && <Btn kind="ghost" label={open === d.id ? 'Hide' : 'Show certificate'} onPress={() => setOpen(open === d.id ? null : d.id)} />}
          {open === d.id && <View style={s.cert}><QR text={'VERIFY:' + d.id} /><View style={{flex: 1, minWidth: 140}}><Text style={s.strong}>Digitally signed</Text><Text style={s.mute}>Issued {d.issued}. Another school can check it with the number {d.id}.</Text></View></View>}
        </Card>)) : <Text style={s.mute}>No document requests yet.</Text>}
    </View>
  );
}

function Me({S, kids, user, be, signOut}) {
  return (
    <View style={{gap: 12}}>
      <Card><Text style={s.h3}>{user.email}</Text><Text style={s.mute}>{user.role === 'parent' ? 'Parent' : 'Student'} at {S.school.name}</Text>
        {user.role === 'student' && <Text style={[s.mute, {marginTop: 8}]}>Your app shows homework and learning. Fees and documents are in your parent’s app.</Text>}
        <Text style={[s.mute, {marginTop: 8}]}>{kids.map(k => k.name).join(', ') || 'No child linked yet'}</Text></Card>
      {be.mode === 'demo' && <Card><Text style={s.mute}>You are looking at sample data.</Text></Card>}
      <Btn kind="dark" label="Sign out" onPress={signOut} />
    </View>
  );
}

const shadow = Platform.select({web: {boxShadow: '0 10px 30px rgba(35,55,224,.10)'}, default: {elevation: 3, shadowColor: '#2337e0', shadowOpacity: .1, shadowRadius: 14, shadowOffset: {width: 0, height: 8}}});
const s = StyleSheet.create({
  app: {flex: 1, backgroundColor: C.soft},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  top: {backgroundColor: C.brand, paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 36 : 16, paddingBottom: 26, borderBottomLeftRadius: 28, borderBottomRightRadius: 28},
  topSmall: {color: '#cdd3ff', fontSize: 14},
  topBig: {color: C.white, fontSize: 30, fontWeight: '800', marginTop: 4},
  body: {padding: 16, gap: 12, paddingBottom: 32, maxWidth: 560, width: '100%', alignSelf: 'center'},
  card: {backgroundColor: C.white, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: C.line, gap: 6, ...shadow},
  h2: {fontSize: 26, fontWeight: '800', color: C.ink, marginBottom: 6},
  h3: {fontSize: 18, fontWeight: '700', color: C.ink, marginBottom: 6},
  mute: {color: C.mute, fontSize: 15, lineHeight: 21},
  strong: {color: C.ink, fontSize: 16, fontWeight: '600'},
  label: {color: C.mute, fontSize: 14, fontWeight: '600', marginTop: 10, marginBottom: 6},
  input: {minHeight: 50, borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, fontSize: 16, color: C.ink, backgroundColor: C.white, marginBottom: 10},
  btn: {minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, marginTop: 6},
  btnP: {backgroundColor: C.brand}, btnD: {backgroundColor: C.ink}, btnG: {backgroundColor: 'transparent', borderWidth: 1, borderColor: C.line},
  btnT: {color: C.white, fontSize: 16, fontWeight: '700'},
  hero: {padding: 24, paddingTop: 60, gap: 14},
  mark: {width: 44, height: 44, borderRadius: 14, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center'},
  markT: {color: C.brand, fontWeight: '800', fontSize: 20},
  heroT: {color: C.white, fontSize: 34, lineHeight: 40, fontWeight: '800'},
  heroP: {color: '#cdd3ff', fontSize: 16, lineHeight: 23},
  authHero: {backgroundColor: C.brand, overflow: 'hidden', paddingTop: Platform.OS === 'android' ? 44 : 28, paddingBottom: 56, paddingHorizontal: 22, borderBottomLeftRadius: 32, borderBottomRightRadius: 32},
  blob: {position: 'absolute', borderRadius: 999},
  authHeroWide: {flex: 1.1, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, justifyContent: 'center', paddingHorizontal: 56, paddingBottom: 40},
  wrap: {width: '100%', maxWidth: 480, alignSelf: 'center'},
  peek: {flexDirection: 'row', gap: 8, marginTop: 22},
  peekCard: {flex: 1, backgroundColor: 'rgba(255,255,255,.95)', borderRadius: 14, padding: 10},
  peekS: {fontSize: 11, color: C.mute}, peekB: {fontSize: 14, fontWeight: '800', color: C.ink, marginTop: 2},
  featRow: {flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: C.white, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#e6e9f3'},
  featIc: {width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center'},
  authCard: {backgroundColor: C.white, borderRadius: 24, padding: 22, shadowColor: '#0f1430', shadowOpacity: .12, shadowRadius: 24, shadowOffset: {width: 0, height: 12}, elevation: 6, borderWidth: 1, borderColor: '#e6e9f3'},
  codeBox: {backgroundColor: '#eef1ff', borderRadius: 12, padding: 12, marginTop: 12},
  errBox: {backgroundColor: '#fff1f0', borderColor: '#f5c2bd', borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 12},
  sample: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: '#e1e5f0', backgroundColor: '#fafbfe'},
  sheet: {backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40},
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, marginBottom: 6},
  chip: {borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center'},
  chipOn: {backgroundColor: BASE, borderColor: BASE},
  logo: {width: 30, height: 30, borderRadius: 8, backgroundColor: '#fff'},
  logoMark: {minWidth: 30, height: 30, paddingHorizontal: 5, borderRadius: 8, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center'},
  logoT: {fontWeight: '800', fontSize: 11},
  brandT: {color: '#fff', fontWeight: '800', fontSize: 20},
  kid: {flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.white, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: C.line, ...shadow},
  avatar: {width: 52, height: 52, borderRadius: 18, backgroundColor: C.sun, alignItems: 'center', justifyContent: 'center'},
  avatarT: {fontSize: 22, fontWeight: '800', color: C.ink},
  kidName: {fontSize: 20, fontWeight: '800', color: C.ink}, kidSub: {color: C.mute, fontSize: 14, marginTop: 2},
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 12},
  tile: {flexBasis: '47%', flexGrow: 1, borderRadius: 20, padding: 16, gap: 6, minHeight: 116},
  tileL: {color: C.mute, fontSize: 14, marginTop: 4}, tileV: {color: C.ink, fontSize: 19, fontWeight: '800'},
  row: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap'},
  num: {fontSize: 17, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums']},
  bar: {height: 10, borderRadius: 5, backgroundColor: C.soft, overflow: 'hidden', marginVertical: 8},
  barIn: {height: 10, borderRadius: 5, backgroundColor: C.brand},
  pill: {borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: C.soft},
  pillT: {fontSize: 14, fontWeight: '700'},
  line: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line},
  cert: {flexDirection: 'row', gap: 16, alignItems: 'center', flexWrap: 'wrap', marginTop: 10, padding: 12, borderRadius: 16, backgroundColor: C.soft},
  meBtn: {width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,.16)', alignItems: 'center', justifyContent: 'center'},
  tabs: {flexDirection: 'row', backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line, paddingBottom: Platform.OS === 'ios' ? 0 : 6},
  tab: {flex: 1, alignItems: 'center', paddingVertical: 8, gap: 2, minHeight: 56, justifyContent: 'center'},
  tabT: {fontSize: 12, color: C.mute},
});
