// White label: a campus on the Campus Plus plan shows its own name, logo and colour.
const PRODUCT = 'Campora';
export {PRODUCT};
const ok = c => /^#[0-9a-f]{6}$/i.test(c || '');
export function applyBrand(b) {
  const r = document.documentElement.style;
  if (b && ok(b.color)) {
    r.setProperty('--brand', b.color);
    r.setProperty('--brand-ink', '#ffffff');
    r.setProperty('--brand-soft', `color-mix(in oklch, ${b.color} 14%, Canvas)`);
    document.title = b.name;
  } else {
    ['--brand', '--brand-ink', '--brand-soft'].forEach(k => r.removeProperty(k));
    document.title = PRODUCT;
  }
}
export function Mark({b, big}) {
  if (b?.logo) return <img className={'mark logo' + (big ? ' big' : '')} src={b.logo} alt="" />;
  const txt = b ? (b.short || b.name || '?').slice(0, 3) : 'C';
  return <span className={'mark' + (big ? ' big' : '')} aria-hidden="true">{txt}</span>;
}
// Logo upload: PNG, JPG, WebP or SVG up to 200 KB, kept as a data URL.
export function readLogo(file) {
  return new Promise((res, rej) => {
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return rej(new Error('Use a PNG, JPG, WebP or SVG image.'));
    if (file.size > 200 * 1024) return rej(new Error('Keep the logo under 200 KB.'));
    const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(new Error('Could not read that file.')); fr.readAsDataURL(file);
  });
}
