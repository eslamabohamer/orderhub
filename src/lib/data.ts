import { calcBill, type MenuItem, type Order, type Table } from './logic';

// DEMO DATA ONLY — fictional restaurant, items and orders. No real people or numbers.
export const CATEGORIES = ['الكل', 'مشويات', 'أطباق رئيسية', 'مقبلات', 'بيتزا وباستا', 'حلويات', 'مشروبات'];
export const MENU: MenuItem[] = [
  { id: 'kebab', name: 'كباب بلدي مشوي', desc: 'قطع لحم بلدي متبلة على الفحم مع طحينة وعيش بلدي', price: 285, category: 'مشويات', stock: 14, prepMins: 25, popular: true, hue: 18 },
  { id: 'kofta', name: 'كفتة الحاتي', desc: 'كفتة لحم ضأن بالأعشاب، أرز بسمتي وسلطة بلدي', price: 210, category: 'مشويات', stock: 18, prepMins: 20, popular: true, hue: 28 },
  { id: 'chicken-grill', name: 'فراخ مشوية نصف', desc: 'تتبيلة زبادي وليمون، بطاطس ودجز وصوص ثومية', price: 195, category: 'مشويات', stock: 4, prepMins: 30, hue: 38 },
  { id: 'mixed-grill', name: 'مشكل مشويات العيلة', desc: 'كباب وكفتة وريش وفراخ — يكفي ٣-٤ أفراد', price: 640, category: 'مشويات', stock: 7, prepMins: 40, popular: true, hue: 8 },
  { id: 'molokhia', name: 'ملوخية بالأرانب', desc: 'طشة ثوم وكزبرة، أرز أبيض ومخلل بلدي', price: 240, category: 'أطباق رئيسية', stock: 9, prepMins: 25, hue: 120 },
  { id: 'fatta', name: 'فتة موزة', desc: 'موزة ضأن، أرز وخبز محمص وصوص خل وثوم', price: 320, category: 'أطباق رئيسية', stock: 6, prepMins: 30, hue: 32 },
  { id: 'sayadeya', name: 'صيادية سمك', desc: 'فيليه قاروص، أرز صيادية بني وصوص طحينة بالليمون', price: 275, category: 'أطباق رئيسية', stock: 0, prepMins: 28, hue: 200 },
  { id: 'mahshi', name: 'محشي مشكل', desc: 'ورق عنب وكوسة وباذنجان بخلطة الأرز والأعشاب', price: 130, category: 'أطباق رئيسية', stock: 16, prepMins: 18, veg: true, hue: 95 },
  { id: 'hummus', name: 'حمص بالطحينة', desc: 'حمص كريمي، زيت زتون وبابريكا مدخنة', price: 65, category: 'مقبلات', stock: 30, prepMins: 5, veg: true, hue: 45 },
  { id: 'baba', name: 'بابا غنوج', desc: 'باذنجان مشوي على النار، طحينة ورمان', price: 60, category: 'مقبلات', stock: 22, prepMins: 5, veg: true, hue: 270 },
  { id: 'sambosa', name: 'سمبوسة جبنة', desc: '٦ قطع مقرمشة بحشوة جبن ونعناع', price: 75, category: 'مقبلات', stock: 3, prepMins: 10, veg: true, hue: 42 },
  { id: 'spicy-wings', name: 'أجنحة حارة', desc: 'صوص هريسة وعسل، سمسم وبصل أخضر', price: 120, category: 'مقبلات', stock: 12, prepMins: 15, spicy: 3, hue: 4 },
  { id: 'pizza', name: 'بيتزا سجق شرقي', desc: 'عجينة مخمرة ٤٨ ساعة، سجق بلدي وفلفل ألوان', price: 230, category: 'بيتزا وباستا', stock: 11, prepMins: 18, popular: true, spicy: 1, hue: 22 },
  { id: 'pasta', name: 'باستا ألفريدو فراخ', desc: 'صوص كريمة وبارميزان، مشروم وأعشاب', price: 185, category: 'بيتزا وباستا', stock: 15, prepMins: 16, hue: 48 },
  { id: 'pasta-arrabbiata', name: 'باستا أرابياتا', desc: 'طماطم سان مارزانو، شطة وثوم وريحان', price: 145, category: 'بيتزا وباستا', stock: 13, prepMins: 14, veg: true, spicy: 2, hue: 0 },
  { id: 'kunafa', name: 'كنافة نابلسية', desc: 'جبن عكاوي، فستق حلبي وقطر خفيف', price: 95, category: 'حلويات', stock: 10, prepMins: 12, popular: true, hue: 36 },
  { id: 'omali', name: 'أم علي بالمكسرات', desc: 'رقاق وحليب وقشطة، بندق ولوز محمص', price: 85, category: 'حلويات', stock: 8, prepMins: 10, veg: true, hue: 30 },
  { id: 'mint-lemon', name: 'ليمون بالنعناع', desc: 'ليمون طازج ونعناع مثلج', price: 45, category: 'مشروبات', stock: 40, prepMins: 3, veg: true, hue: 140 },
  { id: 'karkadeh', name: 'كركديه مثلج', desc: 'كركديه أسواني بلمسة قرفة', price: 40, category: 'مشروبات', stock: 35, prepMins: 3, veg: true, hue: 340 },
  { id: 'coffee', name: 'قهوة تركي', desc: 'بن محوج بالهيل — سادة أو زيادة حسب الطلب', price: 35, category: 'مشروبات', stock: 50, prepMins: 4, veg: true, hue: 25 },
];
export const TABLES: Table[] = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1, seats: [2, 2, 4, 4, 4, 6, 2, 4, 6, 4, 8, 2][i],
  zone: i < 6 ? 'الصالة الرئيسية' : i < 9 ? 'التراس' : 'ركن العائلات',
  status: i === 2 || i === 5 ? 'occupied' : i === 7 ? 'bill' : 'free',
}));

function seedOrder(n: number, daysAgo: number, hour: number, ids: [string, number][], type: 'dine-in' | 'takeaway', tableId: number | null, status: Order['status']): Order {
  const lines = ids.map(([id, qty]) => { const m = MENU.find((x) => x.id === id)!; return { itemId: id, name: m.name, price: m.price, qty }; });
  const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(hour, (n * 7) % 60, 0, 0);
  if (daysAgo === 0 && status !== 'served' && status !== 'cancelled') d.setTime(Date.now() - n * 4 * 60000); // active tickets always look freshly fired
  return { id: `seed-${n}`, code: `OH-${1000 + n}`, customer: `عميل تجريبي ${n}`, type, tableId, lines,
    bill: calcBill(lines, type), status, createdAt: d.getTime(), paid: status === 'served' };
}
export function seedOrders(): Order[] {
  return [
    seedOrder(1, 0, 13, [['kofta', 2], ['hummus', 1], ['mint-lemon', 2]], 'dine-in', 3, 'preparing'),
    seedOrder(2, 0, 13, [['pizza', 1], ['spicy-wings', 1]], 'takeaway', null, 'new'),
    seedOrder(3, 0, 12, [['mixed-grill', 1], ['kunafa', 2], ['karkadeh', 3]], 'dine-in', 6, 'ready'),
    seedOrder(4, 0, 12, [['mahshi', 2], ['baba', 1]], 'dine-in', 8, 'served'),
    seedOrder(5, 0, 11, [['pasta', 2], ['coffee', 2]], 'takeaway', null, 'served'),
    seedOrder(6, 1, 20, [['kebab', 2], ['fatta', 1], ['omali', 2]], 'dine-in', 4, 'served'),
    seedOrder(7, 1, 19, [['pizza', 2], ['mint-lemon', 2]], 'takeaway', null, 'served'),
    seedOrder(8, 2, 21, [['mixed-grill', 1], ['hummus', 2], ['kunafa', 1]], 'dine-in', 11, 'served'),
    seedOrder(9, 2, 14, [['kofta', 3], ['sambosa', 2]], 'dine-in', 5, 'served'),
    seedOrder(10, 3, 20, [['chicken-grill', 2], ['mahshi', 1]], 'takeaway', null, 'served'),
    seedOrder(11, 3, 13, [['pasta-arrabbiata', 2], ['baba', 1], ['karkadeh', 2]], 'dine-in', 2, 'served'),
    seedOrder(12, 4, 21, [['kebab', 1], ['kofta', 1], ['kunafa', 2], ['coffee', 2]], 'dine-in', 9, 'served'),
    seedOrder(13, 5, 19, [['pizza', 3], ['spicy-wings', 2], ['mint-lemon', 4]], 'takeaway', null, 'served'),
    seedOrder(14, 6, 20, [['fatta', 2], ['molokhia', 1], ['omali', 1]], 'dine-in', 10, 'served'),
    seedOrder(15, 6, 14, [['kofta', 2], ['hummus', 1]], 'takeaway', null, 'cancelled'),
  ];
}
export const DEMO_MANAGER = { email: 'manager@orderhub.demo', password: 'demo1234' };
