export type OrderStatus = 'new' | 'preparing' | 'ready' | 'served' | 'cancelled';
export type OrderType = 'dine-in' | 'takeaway';
export type TableStatus = 'free' | 'occupied' | 'bill';

export interface MenuItem {
  id: string; name: string; desc: string; price: number; category: string;
  stock: number; prepMins: number; veg?: boolean; spicy?: number; popular?: boolean; hue: number;
}
export interface CartLine { itemId: string; qty: number }
export interface OrderLine { itemId: string; name: string; price: number; qty: number }
export interface Bill { subtotal: number; discount: number; service: number; tax: number; total: number; discountPct: number }
export interface Order {
  id: string; code: string; customer: string; phone?: string; type: OrderType;
  tableId: number | null; lines: OrderLine[]; bill: Bill; promo?: string;
  status: OrderStatus; note?: string; createdAt: number; paid?: boolean;
}
export interface Table { id: number; seats: number; zone: string; status: TableStatus }

export const TAX_RATE = 0.14;
export const SERVICE_RATE = 0.12;
export const PROMOS: Record<string, { pct: number; label: string }> = {
  WELCOME10: { pct: 10, label: 'خصم ترحيبي 10%' },
  STUDENT15: { pct: 15, label: 'خصم طلاب 15%' },
  FAMILY20: { pct: 20, label: 'عرض العيلة 20% (حد أدنى 500 ج)' },
};
const r2 = (n: number) => Math.round(n * 100) / 100;

export function promoPct(code: string | undefined, subtotal: number): { pct: number; error?: string } {
  if (!code?.trim()) return { pct: 0 };
  const p = PROMOS[code.trim().toUpperCase()];
  if (!p) return { pct: 0, error: 'كود الخصم غير صحيح' };
  if (code.trim().toUpperCase() === 'FAMILY20' && subtotal < 500)
    return { pct: 0, error: 'عرض العيلة يحتاج طلبًا بقيمة 500 ج على الأقل قبل الخصم' };
  return { pct: p.pct };
}

export function calcBill(lines: { price: number; qty: number }[], type: OrderType, promoCode?: string): Bill & { promoError?: string } {
  const subtotal = r2(lines.reduce((s, l) => s + l.price * l.qty, 0));
  const { pct, error } = promoPct(promoCode, subtotal);
  const discount = r2((subtotal * pct) / 100);
  const afterDiscount = subtotal - discount;
  const service = type === 'dine-in' ? r2(afterDiscount * SERVICE_RATE) : 0;
  const tax = r2((afterDiscount + service) * TAX_RATE);
  return { subtotal, discount, service, tax, total: r2(afterDiscount + service + tax), discountPct: pct, promoError: error };
}

export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  new: 'preparing', preparing: 'ready', ready: 'served',
};
export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  if (to === 'cancelled') return from === 'new' || from === 'preparing';
  return NEXT_STATUS[from] === to;
}
export function advance(order: Order): Order {
  const next = NEXT_STATUS[order.status];
  return next ? { ...order, status: next } : order;
}

export function validateOrder(input: { customer: string; phone?: string; type: OrderType; tableId: number | null; lines: CartLine[] }): string[] {
  const errors: string[] = [];
  if (input.customer.trim().length < 2) errors.push('اكتب اسم العميل (حرفان على الأقل)');
  if (input.phone && !/^01[0125]\d{8}$/.test(input.phone.trim())) errors.push('رقم الموبايل المصري غير صحيح (مثال: 01012345678)');
  if (input.type === 'dine-in' && !input.tableId) errors.push('اختر الطاولة لطلب الصالة');
  if (!input.lines.length || input.lines.some((l) => l.qty < 1)) errors.push('السلة فارغة — أضف صنفًا واحدًا على الأقل');
  return errors;
}

export function tableStatusFromOrders(table: Table, orders: Order[]): TableStatus {
  if (table.status === 'bill') return 'bill';
  const active = orders.some((o) => o.tableId === table.id && o.type === 'dine-in' && !['served', 'cancelled'].includes(o.status));
  return active ? 'occupied' : table.status === 'occupied' ? 'occupied' : 'free';
}

export function lowStock(items: MenuItem[], threshold = 5): MenuItem[] {
  return items.filter((i) => i.stock <= threshold).sort((a, b) => a.stock - b.stock);
}
export function splitBill(total: number, people: number): number {
  if (people < 1) return total;
  return r2(total / people);
}
export function estPrepMins(lines: CartLine[], menu: MenuItem[]): number {
  if (!lines.length) return 0;
  const max = Math.max(...lines.map((l) => menu.find((m) => m.id === l.itemId)?.prepMins ?? 10));
  const extra = Math.max(0, lines.reduce((s, l) => s + l.qty, 0) - 3) * 2;
  return max + extra;
}

const localKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
export interface DaySales { day: string; label: string; revenue: number; orders: number }
export function salesByDay(orders: Order[], days = 7, now = Date.now()): DaySales[] {
  const out: DaySales[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now - i * 86400000);
    const key = localKey(d.getTime());
    const dayOrders = orders.filter((o) => o.status !== 'cancelled' && localKey(o.createdAt) === key);
    out.push({
      day: key,
      label: d.toLocaleDateString('ar-EG', { weekday: 'short' }),
      revenue: r2(dayOrders.reduce((s, o) => s + o.bill.total, 0)),
      orders: dayOrders.length,
    });
  }
  return out;
}
export function topItems(orders: Order[], limit = 6): { name: string; qty: number; revenue: number }[] {
  const map = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const o of orders.filter((x) => x.status !== 'cancelled'))
    for (const l of o.lines) {
      const cur = map.get(l.itemId) ?? { name: l.name, qty: 0, revenue: 0 };
      cur.qty += l.qty; cur.revenue = r2(cur.revenue + l.price * l.qty);
      map.set(l.itemId, cur);
    }
  return [...map.values()].sort((a, b) => b.qty - a.qty).slice(0, limit);
}
export function todayStats(orders: Order[], now = Date.now()) {
  const key = localKey(now);
  const today = orders.filter((o) => o.status !== 'cancelled' && localKey(o.createdAt) === key);
  const revenue = r2(today.reduce((s, o) => s + o.bill.total, 0));
  return { orders: today.length, revenue, avgTicket: today.length ? r2(revenue / today.length) : 0,
    active: orders.filter((o) => ['new', 'preparing', 'ready'].includes(o.status)).length };
}
export const egp = (n: number) => `${n.toLocaleString('ar-EG', { maximumFractionDigits: 2 })} ج`;
export const STATUS_AR: Record<OrderStatus, string> = {
  new: 'جديد', preparing: 'قيد التحضير', ready: 'جاهز', served: 'تم التقديم', cancelled: 'ملغي',
};
