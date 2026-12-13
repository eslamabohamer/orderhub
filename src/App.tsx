import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  calcBill, validateOrder, lowStock, splitBill, estPrepMins, salesByDay, topItems, todayStats,
  egp, STATUS_AR, PROMOS, type MenuItem, type Order, type OrderStatus, type OrderType, type Table, type TableStatus,
} from './lib/logic';
import { MENU, TABLES, CATEGORIES, seedOrders, DEMO_MANAGER } from './lib/data';

type View = 'menu' | 'tables' | 'kitchen' | 'manager' | 'reports';
const KEY = 'orderhub-v1';
interface State { orders: Order[]; tables: Table[]; stock: Record<string, number>; hidden: string[] }
function initialState(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const p = JSON.parse(raw); if (p.orders && p.tables) return p; }
  } catch { /* fresh seed */ }
  return { orders: seedOrders(), tables: TABLES, stock: {}, hidden: [] };
}
const VIEWS: { id: View; label: string; icon: string }[] = [
  { id: 'menu', label: 'المنيو والطلب', icon: '◉' }, { id: 'tables', label: 'الطاولات', icon: '▦' },
  { id: 'kitchen', label: 'المطبخ KDS', icon: '♨' }, { id: 'manager', label: 'لوحة المدير', icon: '⚙' },
  { id: 'reports', label: 'التقارير', icon: '↗' },
];

export default function App() {
  const [state, setState] = useState<State>(initialState);
  const [view, setView] = useState<View>('menu');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cat, setCat] = useState('الكل');
  const [query, setQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [type, setType] = useState<OrderType>('dine-in');
  const [tableId, setTableId] = useState<number | null>(() => {
    const t = Number(new URLSearchParams(location.search).get('table'));
    return t >= 1 && t <= 12 ? t : null;
  });
  const [customer, setCustomer] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [promo, setPromo] = useState('');
  const [people, setPeople] = useState(2);
  const [errors, setErrors] = useState<string[]>([]);
  const [toast, setToast] = useState('');
  const [manager, setManager] = useState(() => sessionStorage.getItem('orderhub-manager') === '1');
  const [login, setLogin] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [qrTable, setQrTable] = useState<number | null>(null);
  const [qrUrl, setQrUrl] = useState('');
  const [invoice, setInvoice] = useState<Order | null>(null);
  const [now, setNow] = useState(Date.now());
  const [apiStatus, setApiStatus] = useState('…');
  const channel = useRef<BroadcastChannel | null>(null);
  const lastSync = useRef('');

  const menu: MenuItem[] = useMemo(() => MENU.map((m) => ({ ...m, stock: state.stock[m.id] ?? m.stock })), [state.stock]);
  const visibleMenu = menu.filter((m) => !state.hidden.includes(m.id));

  // Persist + cross-tab sync (storage event + BroadcastChannel) => live updates between screens/tabs
  useEffect(() => {
    const raw = JSON.stringify(state);
    localStorage.setItem(KEY, raw);
    if (raw !== lastSync.current) { lastSync.current = raw; channel.current?.postMessage(state); }
  }, [state]);
  useEffect(() => {
    channel.current = 'BroadcastChannel' in window ? new BroadcastChannel('orderhub') : null;
    const onMsg = (e: MessageEvent) => { if (e.data?.orders) { lastSync.current = JSON.stringify(e.data); setState(e.data); } };
    channel.current?.addEventListener('message', onMsg);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue && e.newValue !== lastSync.current) { try { lastSync.current = e.newValue; setState(JSON.parse(e.newValue)); } catch { /* ignore */ } }
    };
    window.addEventListener('storage', onStorage);
    const tick = setInterval(() => setNow(Date.now()), 30000);
    fetch('/api/health').then((r) => r.json()).then((d) => setApiStatus(d.ok ? 'API متصل' : 'API غير متاح'))
      .catch(() => setApiStatus('وضع محلي (بدون API)'));
    return () => { window.removeEventListener('storage', onStorage); clearInterval(tick); channel.current?.close(); };
  }, []);
  useEffect(() => { if (tableId) setToast(`تم اختيار طاولة ${tableId} من كود QR — أكمل طلبك`); }, []); // eslint-disable-line
  useEffect(() => {
    if (qrTable) QRCode.toDataURL(`${location.origin}${location.pathname}?table=${qrTable}`, { width: 280, margin: 2 }).then(setQrUrl).catch(() => setQrUrl(''));
  }, [qrTable]);

  const say = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 4500); };
  const cartLines = Object.entries(cart).filter(([, q]) => q > 0).map(([itemId, qty]) => ({ itemId, qty }));
  const pricedLines = cartLines.map((l) => { const m = menu.find((x) => x.id === l.itemId)!; return { ...l, name: m.name, price: m.price }; });
  const bill = calcBill(pricedLines, type, promo || undefined);
  const stats = todayStats(state.orders, now);
  const low = lowStock(visibleMenu);

  const addToCart = (m: MenuItem) => {
    if (m.stock <= 0) return;
    setCart((c) => ({ ...c, [m.id]: Math.min((c[m.id] ?? 0) + 1, m.stock) }));
  };
  const setQty = (id: string, qty: number) => setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(qty, menu.find((m) => m.id === id)?.stock ?? qty)) }));

  function placeOrder() {
    const errs = validateOrder({ customer, phone: phone || undefined, type, tableId, lines: cartLines });
    if (bill.promoError) errs.push(bill.promoError);
    setErrors(errs);
    if (errs.length) return;
    const order: Order = {
      id: `o-${Date.now()}`, code: `OH-${1000 + state.orders.length + 1}`, customer: customer.trim(),
      phone: phone || undefined, type, tableId: type === 'dine-in' ? tableId : null,
      lines: pricedLines, bill, promo: promo.trim().toUpperCase() || undefined,
      status: 'new', note: note || undefined, createdAt: Date.now(),
    };
    setState((s) => ({
      ...s, orders: [order, ...s.orders],
      tables: s.tables.map((t) => (t.id === order.tableId ? { ...t, status: 'occupied' as TableStatus } : t)),
      stock: { ...s.stock, ...Object.fromEntries(pricedLines.map((l) => [l.itemId, Math.max(0, (menu.find((m) => m.id === l.itemId)?.stock ?? 0) - l.qty)])) },
    }));
    setCart({}); setPromo(''); setNote(''); setErrors([]);
    say(`تم إرسال الطلب ${order.code} للمطبخ — وقت تحضير تقديري ${estPrepMins(cartLines, menu)} دقيقة`);
    setView('kitchen');
  }
  function setStatus(order: Order, status: OrderStatus) {
    setState((s) => ({
      ...s,
      orders: s.orders.map((o) => (o.id === order.id ? { ...o, status, paid: status === 'served' ? o.paid : o.paid } : o)),
      tables: status === 'served' && order.tableId
        ? s.tables.map((t) => (t.id === order.tableId ? { ...t, status: 'bill' as TableStatus } : t)) : s.tables,
    }));
    say(`الطلب ${order.code}: ${STATUS_AR[status]} — تحدّثت كل الشاشات لحظيًا`);
  }
  function reorder(order: Order) {
    const next: Record<string, number> = {};
    order.lines.forEach((l) => { const m = menu.find((x) => x.id === l.itemId); if (m && m.stock > 0) next[l.itemId] = Math.min(l.qty, m.stock); });
    setCart(next); setType(order.type); if (order.tableId) setTableId(order.tableId);
    setView('menu'); say(`أُعيد طلب ${order.code} إلى السلة — راجعه وأكّد`);
  }
  function tableAction(t: Table, action: 'order' | 'bill' | 'free') {
    if (action === 'order') { setTableId(t.id); setType('dine-in'); setView('menu'); }
    if (action === 'bill') setState((s) => ({ ...s, tables: s.tables.map((x) => x.id === t.id ? { ...x, status: 'bill' } : x) }));
    if (action === 'free') setState((s) => ({
      ...s, tables: s.tables.map((x) => x.id === t.id ? { ...x, status: 'free' } : x),
      orders: s.orders.map((o) => o.tableId === t.id && o.status === 'served' ? { ...o, paid: true } : o),
    }));
    if (action !== 'order') say(action === 'bill' ? `طاولة ${t.id} طلبت الحساب` : `طاولة ${t.id} أصبحت فارغة وتم تسجيل الدفع`);
  }
  function doLogin(e: React.FormEvent) {
    e.preventDefault();
    if (login.email.trim().toLowerCase() === DEMO_MANAGER.email && login.password === DEMO_MANAGER.password) {
      sessionStorage.setItem('orderhub-manager', '1'); setManager(true); setLoginError(''); say('مرحبًا أيها المدير (حساب تجريبي)');
    } else setLoginError('بيانات الدخول غير صحيحة — استخدم الحساب التجريبي الموضح أسفل النموذج');
  }
  const filtered = visibleMenu.filter((m) =>
    (cat === 'الكل' || m.category === cat) && (!vegOnly || m.veg) &&
    (m.name.includes(query) || m.desc.includes(query)));
  const activeOrders = state.orders.filter((o) => ['new', 'preparing', 'ready'].includes(o.status));
  const days = salesByDay(state.orders, 7, now);
  const maxDay = Math.max(1, ...days.map((d) => d.revenue));
  const top = topItems(state.orders);
  const maxTop = Math.max(1, ...top.map((t) => t.qty));

  return (
    <div className="app">
      <a className="skip" href="#main">تخطَّ إلى المحتوى</a>
      <header className="topbar">
        <div className="brand"><span className="plate" aria-hidden="true"><i /></span>
          <div><strong>OrderHub</strong><small>منصة إدارة المطاعم والطلبات</small></div>
        </div>
        <nav aria-label="شاشات النظام">
          {VIEWS.map((v) => (
            <button key={v.id} className={view === v.id ? 'nav active' : 'nav'} aria-current={view === v.id ? 'page' : undefined}
              onClick={() => setView(v.id)}><span aria-hidden="true">{v.icon}</span> {v.label}
              {v.id === 'kitchen' && activeOrders.length > 0 && <b className="badge">{activeOrders.length}</b>}
            </button>
          ))}
        </nav>
        <span className="api" role="status">{apiStatus} · بيانات تجريبية</span>
      </header>

      <section className="hero">
        <div>
          <h1>من الطاولة للمطبخ…<br /><em>في ثوانٍ، ومن غير ورق.</em></h1>
          <p>منيو إلكتروني، طلبات صالة وتيك أواي، شاشة مطبخ لحظية، طاولات وفواتير وتقارير — جرّب: اطلب من المنيو، ثم افتح المطبخ في تبويب آخر وشاهد الحالة تتحدث فورًا.</p>
        </div>
        <dl className="hero-stats">
          <div><dt>مبيعات اليوم</dt><dd>{egp(stats.revenue)}</dd></div>
          <div><dt>طلبات اليوم</dt><dd>{stats.orders}</dd></div>
          <div><dt>طلبات نشطة الآن</dt><dd>{stats.active}</dd></div>
          <div><dt>متوسط الفاتورة</dt><dd>{egp(stats.avgTicket)}</dd></div>
        </dl>
      </section>

      <main id="main">
      {view === 'menu' && (
        <div className="layout">
          <section aria-labelledby="menu-h">
            <h2 id="menu-h">المنيو الإلكتروني</h2>
            <div className="toolbar">
              <label>ابحث في المنيو<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="كباب، باستا، كنافة…" /></label>
              <label className="check"><input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} /> نباتي فقط</label>
            </div>
            <div className="chips" role="group" aria-label="تصنيفات المنيو">
              {CATEGORIES.map((c) => <button key={c} className={cat === c ? 'chip active' : 'chip'} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
            </div>
            {filtered.length === 0 && <p className="empty">لا توجد أصناف مطابقة — جرّب كلمة أخرى.</p>}
            <ul className="menu-grid">
              {filtered.map((m) => (
                <li key={m.id} className={m.stock === 0 ? 'dish out' : 'dish'}>
                  <div className="dish-art" style={{ background: `radial-gradient(circle at 35% 35%, hsl(${m.hue} 85% 72%), hsl(${m.hue} 70% 42%) 62%, hsl(${m.hue} 65% 28%))` }} aria-hidden="true">
                    <span>{m.name.slice(0, 1)}</span>
                  </div>
                  <div className="dish-body">
                    <h3>{m.name} {m.popular && <span className="tag hot">الأكثر طلبًا</span>}</h3>
                    <p>{m.desc}</p>
                    <p className="meta">
                      <span>⏱ {m.prepMins} د</span>{m.veg && <span className="tag veg">نباتي</span>}
                      {!!m.spicy && <span className="tag spicy" aria-label={`حار مستوى ${m.spicy} من 3`}>{'🌶'.repeat(m.spicy)}</span>}
                      {m.stock === 0 ? <span className="tag out-tag">نفد اليوم (86)</span>
                        : m.stock <= 5 ? <span className="tag low">باقي {m.stock} فقط</span> : <span>متاح</span>}
                    </p>
                    <div className="dish-foot"><strong>{egp(m.price)}</strong>
                      <button className="btn primary" disabled={m.stock === 0} onClick={() => addToCart(m)}
                        aria-label={`أضف ${m.name} إلى السلة`}>{m.stock === 0 ? 'غير متاح' : 'أضف للسلة +'}</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <h2>طلبات حديثة — تابع الحالة لحظيًا</h2>
            <ul className="orders">
              {state.orders.slice(0, 6).map((o) => (
                <li key={o.id} className="order-card">
                  <div><strong>{o.code}</strong> · {o.customer} · {o.type === 'dine-in' ? `طاولة ${o.tableId}` : 'تيك أواي'} · {egp(o.bill.total)}</div>
                  <ol className="timeline" aria-label={`حالة الطلب: ${STATUS_AR[o.status]}`}>
                    {(['new', 'preparing', 'ready', 'served'] as OrderStatus[]).map((s, i) => {
                      const cur = ['new', 'preparing', 'ready', 'served'].indexOf(o.status);
                      return <li key={s} className={o.status === 'cancelled' ? 'cancelled' : i <= cur ? 'done' : ''}>{STATUS_AR[s]}</li>;
                    })}
                  </ol>
                  <div className="row-actions">
                    <button className="btn ghost" onClick={() => reorder(o)}>إعادة الطلب</button>
                    <button className="btn ghost" onClick={() => setInvoice(o)}>الفاتورة / طباعة</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <aside className="cart" aria-labelledby="cart-h">
            <h2 id="cart-h">سلة الطلب {cartLines.length > 0 && `(${cartLines.reduce((s, l) => s + l.qty, 0)})`}</h2>
            <div className="seg" role="group" aria-label="نوع الطلب">
              <button className={type === 'dine-in' ? 'active' : ''} aria-pressed={type === 'dine-in'} onClick={() => setType('dine-in')}>من طاولة</button>
              <button className={type === 'takeaway' ? 'active' : ''} aria-pressed={type === 'takeaway'} onClick={() => setType('takeaway')}>تيك أواي</button>
            </div>
            {pricedLines.length === 0 ? <p className="empty">السلة فارغة — أضف أطباقًا من المنيو.</p> : (
              <ul className="cart-lines">
                {pricedLines.map((l) => (
                  <li key={l.itemId}><span>{l.name}<small>{egp(l.price)}</small></span>
                    <span className="qty">
                      <button aria-label={`إنقاص ${l.name}`} onClick={() => setQty(l.itemId, l.qty - 1)}>−</button>
                      <b aria-label={`الكمية ${l.qty}`}>{l.qty}</b>
                      <button aria-label={`زيادة ${l.name}`} onClick={() => setQty(l.itemId, l.qty + 1)}>+</button>
                    </span><strong>{egp(l.price * l.qty)}</strong></li>
                ))}
              </ul>
            )}
            <form onSubmit={(e) => { e.preventDefault(); placeOrder(); }} noValidate>
              <label>اسم العميل *<input value={customer} onChange={(e) => setCustomer(e.target.value)} autoComplete="name" placeholder="مثال: عميل تجريبي" /></label>
              <label>رقم الموبايل (اختياري)<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="01012345678" /></label>
              {type === 'dine-in' && (
                <label>الطاولة *
                  <select value={tableId ?? ''} onChange={(e) => setTableId(Number(e.target.value) || null)}>
                    <option value="">اختر طاولة…</option>
                    {state.tables.map((t) => <option key={t.id} value={t.id}>طاولة {t.id} — {t.seats} أفراد ({t.status === 'free' ? 'فارغة' : t.status === 'occupied' ? 'مشغولة' : 'طلبت الحساب'})</option>)}
                  </select></label>
              )}
              <label>ملاحظة للمطبخ<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="من غير شطة، تسوية زيادة…" /></label>
              <label>كود خصم<input value={promo} onChange={(e) => setPromo(e.target.value)} placeholder="جرّب WELCOME10" /></label>
              <label>تقسيم الحساب على (أفراد)
                <input type="number" min={1} max={20} value={people} onChange={(e) => setPeople(Math.max(1, Number(e.target.value) || 1))} /></label>
              <dl className="bill">
                <div><dt>المجموع الفرعي</dt><dd>{egp(bill.subtotal)}</dd></div>
                {bill.discount > 0 && <div className="save"><dt>خصم {bill.discountPct}%</dt><dd>−{egp(bill.discount)}</dd></div>}
                {type === 'dine-in' && <div><dt>خدمة 12%</dt><dd>{egp(bill.service)}</dd></div>}
                <div><dt>ضريبة قيمة مضافة 14%</dt><dd>{egp(bill.tax)}</dd></div>
                <div className="total"><dt>الإجمالي</dt><dd>{egp(bill.total)}</dd></div>
                {people > 1 && bill.total > 0 && <div><dt>نصيب الفرد ({people})</dt><dd>{egp(splitBill(bill.total, people))}</dd></div>}
              </dl>
              {cartLines.length > 0 && <p className="prep">⏱ وقت تحضير تقديري: {estPrepMins(cartLines, menu)} دقيقة</p>}
              {errors.length > 0 && <ul className="errors" role="alert">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
              <button className="btn primary big" type="submit">إرسال الطلب للمطبخ ←</button>
            </form>
          </aside>
        </div>
      )}

      {view === 'tables' && (
        <section aria-labelledby="tables-h">
          <h2 id="tables-h">خريطة الطاولات — حالة لحظية</h2>
          <p className="legend"><span className="dot free" /> فارغة <span className="dot occupied" /> مشغولة <span className="dot bill" /> طلبت الحساب</p>
          <ul className="tables-grid">
            {state.tables.map((t) => {
              const open = state.orders.filter((o) => o.tableId === t.id && !['cancelled'].includes(o.status) && !o.paid);
              const due = open.reduce((s, o) => s + o.bill.total, 0);
              return (
                <li key={t.id} className={`table-card ${t.status}`}>
                  <div className="table-top"><strong>طاولة {t.id}</strong><span>{t.seats} أفراد · {t.zone}</span></div>
                  <p className="table-status">{t.status === 'free' ? 'فارغة' : t.status === 'occupied' ? 'مشغولة' : 'طلبت الحساب'}
                    {due > 0 && t.status !== 'free' && <> · المستحق {egp(due)}</>}</p>
                  {open.slice(0, 2).map((o) => <p key={o.id} className="mini">{o.code} — {STATUS_AR[o.status]}</p>)}
                  <div className="row-actions">
                    <button className="btn ghost" onClick={() => tableAction(t, 'order')}>طلب جديد</button>
                    {t.status === 'occupied' && <button className="btn ghost" onClick={() => tableAction(t, 'bill')}>طلب الحساب</button>}
                    {t.status === 'bill' && <button className="btn primary" onClick={() => tableAction(t, 'free')}>دفع وتحرير</button>}
                    <button className="btn ghost" onClick={() => setQrTable(t.id)} aria-label={`عرض كود QR لطاولة ${t.id}`}>QR الطاولة</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {view === 'kitchen' && (
        <section aria-labelledby="kds-h">
          <h2 id="kds-h">شاشة المطبخ KDS — الطلبات تصل وتتحرك لحظيًا</h2>
          <div className="kds">
            {(['new', 'preparing', 'ready'] as OrderStatus[]).map((col) => (
              <div key={col} className={`kds-col ${col}`}>
                <h3>{STATUS_AR[col]} ({activeOrders.filter((o) => o.status === col).length})</h3>
                {activeOrders.filter((o) => o.status === col).map((o) => {
                  const mins = Math.max(0, Math.floor((now - o.createdAt) / 60000));
                  return (
                    <article key={o.id} className={mins >= 15 ? 'ticket late' : 'ticket'}>
                      <header><strong>{o.code}</strong><span>{o.type === 'dine-in' ? `طاولة ${o.tableId}` : 'تيك أواي'}</span>
                        <time className={mins >= 15 ? 'age late-age' : 'age'}>{mins} د{mins >= 15 ? ' ⚠ تأخير' : ''}</time></header>
                      <ul>{o.lines.map((l) => <li key={l.itemId}><b>{l.qty}×</b> {l.name}</li>)}</ul>
                      {o.note && <p className="note">ملاحظة: {o.note}</p>}
                      <div className="row-actions">
                        <button className="btn primary" onClick={() => setStatus(o, col === 'new' ? 'preparing' : col === 'preparing' ? 'ready' : 'served')}>
                          {col === 'new' ? 'ابدأ التحضير' : col === 'preparing' ? 'جاهز ✓' : 'تم التقديم ✓'}</button>
                        {(col === 'new' || col === 'preparing') && <button className="btn danger" onClick={() => setStatus(o, 'cancelled')}>إلغاء</button>}
                      </div>
                    </article>
                  );
                })}
                {activeOrders.filter((o) => o.status === col).length === 0 && <p className="empty">لا طلبات هنا الآن.</p>}
              </div>
            ))}
          </div>
          <h3>قُدّم مؤخرًا</h3>
          <ul className="orders">{state.orders.filter((o) => o.status === 'served').slice(0, 4).map((o) =>
            <li key={o.id} className="order-card"><strong>{o.code}</strong> · {o.customer} · {egp(o.bill.total)} · تم التقديم ✓</li>)}</ul>
        </section>
      )}

      {(view === 'manager' || view === 'reports') && !manager && (
        <section className="login" aria-labelledby="login-h">
          <h2 id="login-h">دخول المدير</h2>
          <form onSubmit={doLogin} noValidate>
            <label>البريد الإلكتروني<input type="email" value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} autoComplete="username" /></label>
            <label>كلمة المرور<input type="password" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} autoComplete="current-password" /></label>
            {loginError && <p className="errors" role="alert">{loginError}</p>}
            <button className="btn primary big" type="submit">دخول لوحة التحكم</button>
          </form>
          <p className="demo-box">حساب مدير تجريبي جاهز:<br /><code>{DEMO_MANAGER.email}</code> / <code>{DEMO_MANAGER.password}</code>
            <button className="btn ghost" onClick={() => setLogin({ email: DEMO_MANAGER.email, password: DEMO_MANAGER.password })}>املأ تلقائيًا</button></p>
        </section>
      )}

      {view === 'manager' && manager && (
        <section aria-labelledby="mgr-h">
          <h2 id="mgr-h">لوحة تحكم المدير</h2>
          <dl className="kpis">
            <div><dt>مبيعات اليوم</dt><dd>{egp(stats.revenue)}</dd></div>
            <div><dt>طلبات اليوم</dt><dd>{stats.orders}</dd></div>
            <div><dt>نشطة في المطبخ</dt><dd>{stats.active}</dd></div>
            <div><dt>طاولات مشغولة</dt><dd>{state.tables.filter((t) => t.status !== 'free').length} / {state.tables.length}</dd></div>
          </dl>
          {low.length > 0 && <div className="alert" role="alert">⚠ تنبيه مخزون: {low.map((m) => `${m.name} (${m.stock})`).join('، ')} — أعد التموين أو أخفِ الصنف (86).</div>}
          <h3>إدارة المخزون وإتاحة الأصناف</h3>
          <div className="table-wrap"><table>
            <thead><tr><th>الصنف</th><th>السعر</th><th>المخزون</th><th>الحالة</th><th>إجراءات</th></tr></thead>
            <tbody>{menu.map((m) => (
              <tr key={m.id}><td>{m.name}</td><td>{egp(m.price)}</td>
                <td className={m.stock <= 5 ? 'low-num' : ''}>{m.stock}</td>
                <td>{state.hidden.includes(m.id) ? 'مخفي (86)' : m.stock === 0 ? 'نافد' : 'متاح'}</td>
                <td><div className="row-actions">
                  <button className="btn ghost" aria-label={`زيادة مخزون ${m.name} ٥`} onClick={() => setState((s) => ({ ...s, stock: { ...s.stock, [m.id]: m.stock + 5 } }))}>+5 تموين</button>
                  <button className="btn ghost" onClick={() => setState((s) => ({ ...s, hidden: s.hidden.includes(m.id) ? s.hidden.filter((x) => x !== m.id) : [...s.hidden, m.id] }))}>
                    {state.hidden.includes(m.id) ? 'إظهار' : 'إخفاء (86)'}</button>
                </div></td></tr>
            ))}</tbody></table></div>
          <h3>أكواد الخصم النشطة</h3>
          <ul className="promo-list">{Object.entries(PROMOS).map(([code, p]) => <li key={code}><code>{code}</code> — {p.label}</li>)}</ul>
          <h3>أحدث الطلبات</h3>
          <ul className="orders">{state.orders.slice(0, 8).map((o) => (
            <li key={o.id} className="order-card"><strong>{o.code}</strong> · {o.customer} · {STATUS_AR[o.status]} · {egp(o.bill.total)}
              <span className="row-actions"><button className="btn ghost" onClick={() => setInvoice(o)}>فاتورة</button>
              {['new', 'preparing'].includes(o.status) && <button className="btn danger" onClick={() => setStatus(o, 'cancelled')}>إلغاء الطلب</button>}</span></li>
          ))}</ul>
          <button className="btn ghost" onClick={() => { sessionStorage.removeItem('orderhub-manager'); setManager(false); }}>تسجيل الخروج</button>{' '}
          <button className="btn ghost" onClick={() => { localStorage.removeItem(KEY); setState({ orders: seedOrders(), tables: TABLES, stock: {}, hidden: [] }); say('أُعيد ضبط البيانات التجريبية'); }}>إعادة ضبط البيانات التجريبية</button>
        </section>
      )}

      {view === 'reports' && manager && (
        <section aria-labelledby="rep-h">
          <h2 id="rep-h">تقارير المبيعات</h2>
          <dl className="kpis">
            <div><dt>إيراد اليوم</dt><dd>{egp(stats.revenue)}</dd></div>
            <div><dt>طلبات اليوم</dt><dd>{stats.orders}</dd></div>
            <div><dt>متوسط الفاتورة</dt><dd>{egp(stats.avgTicket)}</dd></div>
            <div><dt>إيراد ٧ أيام</dt><dd>{egp(days.reduce((s, d) => s + d.revenue, 0))}</dd></div>
          </dl>
          <h3>المبيعات اليومية — آخر ٧ أيام</h3>
          <div className="chart" role="img" aria-label={`رسم أعمدة لمبيعات آخر سبعة أيام، الأعلى ${egp(maxDay)}`}>
            {days.map((d) => (
              <div key={d.day} className="bar-col">
                <span className="bar-val">{Math.round(d.revenue)}</span>
                <div className="bar" style={{ height: `${Math.max(4, (d.revenue / maxDay) * 100)}%` }} />
                <span>{d.label}<small>{d.orders} طلب</small></span>
              </div>
            ))}
          </div>
          <h3>الأصناف الأكثر مبيعًا</h3>
          <ul className="top-list">
            {top.map((t) => (
              <li key={t.name}><span>{t.name}</span>
                <span className="hbar"><i style={{ width: `${(t.qty / maxTop) * 100}%` }} /></span>
                <b>{t.qty} × · {egp(t.revenue)}</b></li>
            ))}
          </ul>
          <h3>حسب نوع الطلب (٧ أيام)</h3>
          <p>{(['dine-in', 'takeaway'] as OrderType[]).map((tp) => {
            const os = state.orders.filter((o) => o.type === tp && o.status !== 'cancelled');
            return `${tp === 'dine-in' ? 'صالة' : 'تيك أواي'}: ${os.length} طلب · ${egp(os.reduce((s, o) => s + o.bill.total, 0))}`;
          }).join('  |  ')}</p>
        </section>
      )}
      </main>

      <footer>
        <p>OrderHub — مشروع تجريبي ببيانات وهمية موسومة بوضوح، بلا أشخاص أو أرقام حقيقية. الطلبات والطاولات تُحفظ في متصفحك وتتزامن بين التبويبات لحظيًا.</p>
      </footer>

      {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}

      {qrTable && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="qr-h">
          <div className="modal-card">
            <h2 id="qr-h">كود QR — طاولة {qrTable}</h2>
            <p>امسحه من موبايل العميل ليفتح المنيو وطاولته مختارة تلقائيًا.</p>
            {qrUrl && <img src={qrUrl} alt={`كود QR لطلب طاولة ${qrTable}`} width={240} height={240} />}
            <p><code>{`${location.origin}${location.pathname}?table=${qrTable}`}</code></p>
            <div className="row-actions">
              <button className="btn ghost" onClick={() => { navigator.clipboard?.writeText(`${location.origin}${location.pathname}?table=${qrTable}`); say('نُسخ رابط الطاولة'); }}>نسخ الرابط</button>
              <button className="btn primary" onClick={() => setQrTable(null)}>إغلاق</button>
            </div>
          </div>
        </div>
      )}

      {invoice && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="inv-h">
          <div className="modal-card invoice">
            <h2 id="inv-h">فاتورة {invoice.code}</h2>
            <p>{invoice.customer} · {invoice.type === 'dine-in' ? `طاولة ${invoice.tableId}` : 'تيك أواي'} · {new Date(invoice.createdAt).toLocaleString('ar-EG')}</p>
            <table><tbody>
              {invoice.lines.map((l) => <tr key={l.itemId}><td>{l.qty}× {l.name}</td><td>{egp(l.price * l.qty)}</td></tr>)}
              <tr><td>المجموع الفرعي</td><td>{egp(invoice.bill.subtotal)}</td></tr>
              {invoice.bill.discount > 0 && <tr><td>خصم {invoice.promo}</td><td>−{egp(invoice.bill.discount)}</td></tr>}
              {invoice.bill.service > 0 && <tr><td>خدمة 12%</td><td>{egp(invoice.bill.service)}</td></tr>}
              <tr><td>ضريبة 14%</td><td>{egp(invoice.bill.tax)}</td></tr>
              <tr className="inv-total"><td>الإجمالي</td><td>{egp(invoice.bill.total)}</td></tr>
            </tbody></table>
            <p className="mini">فاتورة تجريبية — OrderHub</p>
            <div className="row-actions no-print">
              <button className="btn primary" onClick={() => window.print()}>طباعة الفاتورة</button>
              <button className="btn ghost" onClick={() => setInvoice(null)}>إغلاق</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
