// Static verification: SEO, accessibility hooks, required features, no secrets/real data.
import { readFileSync, existsSync } from 'node:fs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); ok ? pass++ : fail++; };

const html = read('index.html'), app = read('src/App.tsx'), css = read('src/styles.css');
check('SEO title + description + OG + JSON-LD + lang/dir', /<title>OrderHub/.test(html) && html.includes('name="description"') && html.includes('og:title') && html.includes('application/ld+json') && html.includes('lang="ar" dir="rtl"'));
check('skip link, aria labels, live toast, focus style', app.includes('className="skip"') && app.includes('aria-label') && app.includes('aria-live="polite"') && css.includes(':focus-visible'));
check('all 5 screens present', ['المنيو والطلب','الطاولات','المطبخ KDS','لوحة المدير','التقارير'].every((s) => app.includes(s)));
check('mandatory: cart, tables states, KDS flow, bill tax/service/discount', app.includes('سلة الطلب') && app.includes('طلبت الحساب') && app.includes('ابدأ التحضير') && app.includes('ضريبة قيمة مضافة 14%') && app.includes('خدمة 12%'));
check('extras: QR, promo, inventory/86, reorder, print, split', app.includes('QRCode') && app.includes('WELCOME10') && app.includes('تنبيه مخزون') && app.includes('إعادة الطلب') && app.includes('window.print()') && app.includes('تقسيم الحساب'));
check('localStorage + cross-tab sync (storage + BroadcastChannel)', app.includes('localStorage') && app.includes("'storage'") && app.includes('BroadcastChannel'));
check('demo manager + demo-data labelling', app.includes('DEMO_MANAGER') && app.includes('بيانات تجريبية'));
check('serverless API files exist', ['health','menu','login','bill','report'].every((n) => existsSync(new URL(`../api/${n}.js`, import.meta.url))));
check('no .env committed / no obvious secrets', !existsSync(new URL('../.env', import.meta.url)) && !/(sk-|ghp_|AKIA)/.test(app + html));
check('responsive + print CSS', css.includes('@media(max-width:900px)') && css.includes('@media print'));
check('buttons have accessible names (aria-label on icon/qty/QR actions)', (app.match(/aria-label=/g) || []).length >= 8);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
