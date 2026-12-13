import { describe, it, expect } from 'vitest';
import { calcBill, promoPct, canTransition, advance, validateOrder, lowStock, splitBill, estPrepMins, salesByDay, topItems, todayStats, type Order } from './logic';
import { MENU, seedOrders } from './data';

describe('cart & bill math', () => {
  it('subtotal, service (dine-in) and 14% tax', () => {
    const b = calcBill([{ price: 100, qty: 2 }, { price: 50, qty: 1 }], 'dine-in');
    expect(b.subtotal).toBe(250); expect(b.service).toBe(30); expect(b.tax).toBe(39.2); expect(b.total).toBe(319.2);
  });
  it('takeaway has no service charge', () => {
    const b = calcBill([{ price: 100, qty: 1 }], 'takeaway');
    expect(b.service).toBe(0); expect(b.total).toBe(114);
  });
  it('promo discount applies before service/tax', () => {
    const b = calcBill([{ price: 200, qty: 1 }], 'takeaway', 'WELCOME10');
    expect(b.discount).toBe(20); expect(b.total).toBe(205.2);
  });
  it('rejects unknown promo and FAMILY20 under minimum', () => {
    expect(calcBill([{ price: 100, qty: 1 }], 'takeaway', 'NOPE').promoError).toBeTruthy();
    expect(promoPct('FAMILY20', 300).error).toBeTruthy();
    expect(promoPct('FAMILY20', 600).pct).toBe(20);
    expect(promoPct(' student15 ', 100).pct).toBe(15);
  });
  it('split bill', () => { expect(splitBill(300, 4)).toBe(75); expect(splitBill(100, 0)).toBe(100); });
});

describe('order lifecycle', () => {
  it('only allows new→preparing→ready→served', () => {
    expect(canTransition('new', 'preparing')).toBe(true);
    expect(canTransition('new', 'ready')).toBe(false);
    expect(canTransition('ready', 'served')).toBe(true);
    expect(canTransition('served', 'preparing')).toBe(false);
    expect(canTransition('preparing', 'cancelled')).toBe(true);
    expect(canTransition('served', 'cancelled')).toBe(false);
  });
  it('advance walks the chain and stops at served', () => {
    let o = seedOrders()[1]; // new
    o = advance(o); expect(o.status).toBe('preparing');
    o = advance(o); expect(o.status).toBe('ready');
    o = advance(o); expect(o.status).toBe('served');
    expect(advance(o).status).toBe('served');
  });
});

describe('validation', () => {
  const base = { customer: 'عميل تجريبي', type: 'dine-in' as const, tableId: 3, lines: [{ itemId: 'kofta', qty: 1 }] };
  it('accepts a valid dine-in order', () => expect(validateOrder(base)).toEqual([]));
  it('requires name, table and non-empty cart', () => {
    expect(validateOrder({ ...base, customer: 'x' }).length).toBeGreaterThan(0);
    expect(validateOrder({ ...base, tableId: null }).length).toBeGreaterThan(0);
    expect(validateOrder({ ...base, lines: [] }).length).toBeGreaterThan(0);
  });
  it('validates Egyptian mobile when provided, takeaway needs no table', () => {
    expect(validateOrder({ ...base, phone: '123' }).length).toBeGreaterThan(0);
    expect(validateOrder({ ...base, phone: '01012345678' })).toEqual([]);
    expect(validateOrder({ ...base, type: 'takeaway', tableId: null })).toEqual([]);
  });
});

describe('inventory & prep', () => {
  it('flags low/out-of-stock items sorted ascending', () => {
    const low = lowStock(MENU);
    expect(low[0].stock).toBe(0);
    expect(low.every((m) => m.stock <= 5)).toBe(true);
    expect(low.map((m) => m.id)).toContain('sambosa');
  });
  it('estimates prep time from slowest dish + volume', () => {
    expect(estPrepMins([], MENU)).toBe(0);
    expect(estPrepMins([{ itemId: 'kofta', qty: 1 }], MENU)).toBe(20);
    expect(estPrepMins([{ itemId: 'kofta', qty: 6 }], MENU)).toBe(26);
  });
});

describe('reports', () => {
  const orders = seedOrders();
  it('salesByDay returns 7 days, excludes cancelled', () => {
    const days = salesByDay(orders, 7);
    expect(days).toHaveLength(7);
    expect(days[6].orders).toBeGreaterThanOrEqual(4);
    expect(days.reduce((s, d) => s + d.orders, 0)).toBe(orders.filter((o) => o.status !== 'cancelled').length);
  });
  it('topItems ranks by quantity with revenue', () => {
    const top = topItems(orders);
    expect(top.length).toBeGreaterThan(3);
    expect(top[0].qty).toBeGreaterThanOrEqual(top[1].qty);
    expect(top[0].revenue).toBeGreaterThan(0);
  });
  it('todayStats computes revenue/avg/active', () => {
    const s = todayStats(orders);
    expect(s.orders).toBeGreaterThanOrEqual(4);
    expect(s.revenue).toBeGreaterThan(0);
    expect(s.avgTicket).toBeCloseTo(s.revenue / s.orders, 1);
    expect(s.active).toBe(3);
  });
  it('seed data is demo-labelled and priced in EGP range', () => {
    expect(orders.every((o: Order) => o.customer.includes('تجريبي'))).toBe(true);
    expect(MENU.every((m) => m.price >= 35 && m.price <= 640)).toBe(true);
    expect(new Set(MENU.map((m) => m.category)).size).toBe(6);
  });
});
