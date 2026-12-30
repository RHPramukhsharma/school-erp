"""Builds Kalvio's search landing pages, sitemap.xml and robots.txt into site/.
Run: python3 site/tools/make_pages.py  (from the repo root)."""
import html, json, os, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = 'https://campora.co.in'
TODAY = datetime.date.today().isoformat()
PRICE = 'From ₹130 to ₹250 per student a year, lower as the school grows. Every campus starts with a 30-day free trial.'
FEATS = {
 'fees': ('Fees and online payment', 'UPI, cards and net banking, with a receipt sent only after the payment is confirmed.'),
 'att': ('Attendance in one tap', 'Teachers mark each class in seconds, and parents get a notification when their child is absent.'),
 'adm': ('Enquiries to admissions', 'Track every enquiry, call and visit, then admit a student with the fee plan already set.'),
 'tc': ('Verified TCs and certificates', 'Parents request a transfer certificate online, the principal signs it digitally, and any school checks it by QR code.'),
 'lms': ('Homework and learning', 'Homework, notes, videos and quizzes for every class, on the parent and student app.'),
 'bus': ('School bus tracking', 'Parents see the bus on a live map and get an alert when it is one stop away.'),
 'multi': ('Many campuses, one login', 'School groups run every campus from one place, with each campus kept separate.'),
 'words': ('Your own words', 'Class, standard, grade, semester or batch, and your own fee heads and sections.'),
}
PAGES = [
 dict(slug='school-erp-software', title='School ERP software for Indian schools | Kalvio',
  desc='Kalvio is school ERP and learning software for Indian schools: fees, attendance, admissions, homework, bus tracking and verified TCs in one app.',
  h1='School ERP software for Indian schools',
  intro='Kalvio brings the school office, teachers and parents into one app. Fees, attendance, admissions, homework and certificates all live in one place, on the web for staff and on phones for parents and students.',
  feats=['fees','att','adm','tc','lms','bus']),
 dict(slug='school-erp-karnataka', title='School management app for Karnataka schools | Kalvio',
  desc='School management software for Karnataka schools on State Board, CBSE or ICSE: online fees, attendance alerts, homework and digitally signed TCs.',
  h1='School management app for Karnataka schools',
  intro='Whether your school follows the Karnataka State Board, CBSE or ICSE, Kalvio lets you name classes, sections and fee heads the way you already do. Parents pay fees by UPI and see attendance and homework on their phone.',
  feats=['words','fees','att','tc','lms']),
 dict(slug='school-erp-mysore', title='School ERP software in Mysuru | Kalvio',
  desc='School ERP and parent app for schools in Mysuru (Mysore): fee collection, attendance, admissions and homework, with a 30-day free trial.',
  h1='School ERP software for schools in Mysuru',
  intro='Kalvio is built in Karnataka for schools like those in Mysuru. Collect fees online, send absence alerts to parents and issue verified transfer certificates without paperwork.',
  feats=['fees','att','adm','tc']),
 dict(slug='school-erp-bengaluru', title='School ERP software in Bengaluru | Kalvio',
  desc='School management software for Bengaluru schools and school groups: many campuses in one login, online fees, attendance and a parent app.',
  h1='School ERP software for schools in Bengaluru',
  intro='Bengaluru schools often run more than one campus or branch. Kalvio keeps every campus in one login while keeping each campus’s students, fees and staff separate.',
  feats=['multi','fees','att','bus','lms']),
 dict(slug='school-fee-management-software', title='School fee management software with UPI | Kalvio',
  desc='Collect school fees online by UPI, cards and net banking. Kalvio sends receipts after confirmed payment and shows dues by class.',
  h1='School fee management software',
  intro='Kalvio lets parents pay fees from their phone by UPI, card or net banking. The office sees what is paid and due for every class, and a receipt goes out only after the payment is confirmed.',
  feats=['fees','words','multi']),
 dict(slug='digital-transfer-certificate', title='Digital transfer certificate (TC) for schools | Kalvio',
  desc='Issue digitally signed transfer certificates. Parents request a TC online, the principal signs it, and any school can verify it by QR code.',
  h1='Digital transfer certificates for schools',
  intro='With Kalvio, parents request a transfer certificate online instead of visiting the office. The principal signs it digitally, and the receiving school checks it by scanning a QR code, so a TC can’t be forged.',
  feats=['tc','adm']),
 dict(slug='college-erp-software', title='College ERP and LMS software | Kalvio',
  desc='College ERP and learning software: semesters, batches, fees, attendance and course material for colleges and universities.',
  h1='College ERP and learning software',
  intro='Colleges use semesters, batches and departments, and Kalvio uses those words too. Run admissions, fees, attendance and course material from one place, for one college or a whole university.',
  feats=['words','adm','fees','att','lms','multi']),
]
CSS = """:root{--brand:#2b3aa0;--ink:#0f1430;--mute:#4b5478;--soft:#eef0fb;--line:#d9ddf3}
*{box-sizing:border-box}body{margin:0;font:17px/1.6 Inter,system-ui,sans-serif;color:var(--ink);background:#fff}
a{color:var(--brand)}header,main,footer{max-width:960px;margin:0 auto;padding:20px clamp(16px,5vw,40px)}
header{display:flex;justify-content:space-between;align-items:center;gap:12px}
.logo{font:800 22px "Plus Jakarta Sans",sans-serif;color:var(--ink);text-decoration:none;display:flex;gap:8px;align-items:center}
.mark{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:9px;background:var(--brand);color:#fff;font-size:16px}
h1{font:800 clamp(32px,5vw,48px)/1.1 "Plus Jakarta Sans",sans-serif;margin:24px 0 12px}
h2{font:700 24px "Plus Jakarta Sans",sans-serif;margin:36px 0 12px}.lead{font-size:19px;color:var(--mute);max-width:720px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;margin-top:8px}
.card{border:1px solid var(--line);border-radius:16px;padding:18px;background:linear-gradient(170deg,#f3f5ff,#fff)}
.card h3{margin:0 0 6px;font-size:18px}.card p{margin:0;color:var(--mute)}
.btns{display:flex;flex-wrap:wrap;gap:12px;margin:24px 0}.btn{padding:12px 20px;border-radius:12px;background:var(--brand);color:#fff;text-decoration:none;font-weight:600}
.btn.ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}
.price{background:var(--soft);border-radius:16px;padding:18px 20px}
footer{border-top:1px solid var(--line);margin-top:48px;color:var(--mute);font-size:15px}footer ul{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:8px 18px}"""
def links(cur=None):
    return ''.join(f'<li><a href="/{p["slug"]}/">{html.escape(p["h1"])}</a></li>' for p in PAGES if p['slug'] != cur)
def page(p):
    url = f'{BASE}/{p["slug"]}/'
    ld = {"@context": "https://schema.org", "@type": "SoftwareApplication", "name": "Kalvio", "applicationCategory": "EducationalApplication",
          "operatingSystem": "Web, Android", "url": url, "description": p['desc'],
          "offers": {"@type": "Offer", "price": "130", "priceCurrency": "INR", "description": "Per student per year, before GST"}}
    cards = ''.join(f'<div class="card"><h3>{html.escape(FEATS[k][0])}</h3><p>{html.escape(FEATS[k][1])}</p></div>' for k in p['feats'])
    return f"""<!DOCTYPE html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(p['title'])}</title><meta name="description" content="{html.escape(p['desc'])}">
<link rel="canonical" href="{url}"><meta property="og:type" content="website"><meta property="og:site_name" content="Kalvio">
<meta property="og:title" content="{html.escape(p['title'])}"><meta property="og:description" content="{html.escape(p['desc'])}"><meta property="og:url" content="{url}">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
<style>{CSS}</style></head><body>
<header><a class="logo" href="/"><span class="mark">K</span>Kalvio</a><a class="btn" href="/app/?signup=1">Start free</a></header>
<main><h1>{html.escape(p['h1'])}</h1><p class="lead">{html.escape(p['intro'])}</p>
<div class="btns"><a class="btn" href="/app/?signup=1">Start the 30-day free trial</a><a class="btn ghost" href="/app/?demo=1">Try the demo campus</a></div>
<h2>What your school gets</h2><div class="grid">{cards}</div>
<h2>Pricing</h2><p class="price">{html.escape(PRICE)} <a href="/#pricing">See the full price table</a>.</p>
<h2>More about Kalvio</h2><ul>{links(p['slug'])}<li><a href="/">Kalvio home</a></li></ul></main>
<footer><p>Kalvio: one app for schools, colleges and universities. Questions: <a href="mailto:demoerp@zohomail.in">demoerp@zohomail.in</a></p></footer>
</body></html>
"""
for p in PAGES:
    d = os.path.join(ROOT, p['slug']); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w').write(page(p))
urls = [f'{BASE}/', f'{BASE}/app/'] + [f'{BASE}/{p["slug"]}/' for p in PAGES]
open(os.path.join(ROOT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + ''.join(f'  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod></url>\n' for u in urls) + '</urlset>\n')
open(os.path.join(ROOT, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nDisallow: /app/config.json\nDisallow: /m/config.json\nSitemap: {BASE}/sitemap.xml\n')
open(os.path.join(ROOT, 'tools', 'footer-links.html'), 'w').write(links())
print('built', len(PAGES), 'pages')
