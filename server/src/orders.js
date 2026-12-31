import { EventEmitter } from 'node:events';
import { db, getSetting } from './db.js';
import { HttpError } from './auth.js';
import { getUser } from './profile.js';

/** 'created' va 'changed' hodisalari: bot shularga obuna bo'lib guruhga xabar yuboradi. */
export const events = new EventEmitter();

export const STATUS_LABELS = {
  new: '🆕 Yangi',
  accepted: '✅ Qabul qilindi',
  cooking: '👨‍🍳 Tayyorlanmoqda',
  ready: '🍔 Tayyor',
  delivering: '🛵 Yetkazilmoqda',
  done: '🏁 Yakunlandi',
  cancelled: '❌ Bekor qilindi',
};

const FLOW = {
  new: ['accepted', 'cancelled'],
  accepted: ['cooking', 'cancelled'],
  cooking: ['ready', 'cancelled'],
  ready: ['delivering', 'done', 'cancelled'],
  delivering: ['done', 'cancelled'],
};

/** Buyurtmaning hozirgi holatidan o'tish mumkin bo'lgan keyingi holatlar. */
export function nextStatuses(order) {
  return (FLOW[order.status] || []).filter((to) => {
    if (order.status === 'ready' && to === 'delivering') return order.type === 'delivery';
    if (order.status === 'ready' && to === 'done') return order.type === 'takeaway';
    return true;
  });
}

export function getOrder(id) {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!order) return null;
  order.items = db
    .prepare('SELECT product_id, name, price, qty FROM order_items WHERE order_id = ? ORDER BY id')
    .all(id);
  return order;
}

export function lastEvent(orderId) {
  return db
    .prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY id DESC LIMIT 1')
    .get(orderId);
}

/**
 * Yangi buyurtma yaratadi. Narxlar HAR DOIM serverdagi bazadan olinadi,
 * mijoz yuborgan narxlarga ishonilmaydi.
 */
export function createOrder({ user, items, type, comment }) {
  if (!Array.isArray(items)) throw new HttpError(400, "Savat bo'sh");

  // Telefon va manzil har doim tasdiqlangan mijoz profilidan olinadi
  const profile = getUser(user.id);

  const qtyById = new Map();
  for (const it of items) {
    const id = Number(it?.id);
    const qty = Math.floor(Number(it?.qty));
    if (!Number.isInteger(id) || !(qty >= 1)) continue;
    qtyById.set(id, Math.min(50, (qtyById.get(id) || 0) + qty));
  }
  if (qtyById.size === 0) throw new HttpError(400, "Savat bo'sh");
  if (qtyById.size > 30) throw new HttpError(400, "Juda ko'p turdagi mahsulot");

  const orderType = type === 'takeaway' ? 'takeaway' : 'delivery';
  const cleanPhone = profile?.phone || '';
  const cleanAddress = profile?.address || '';
  const cleanComment = String(comment || '').trim().slice(0, 300);

  if (!cleanPhone) throw new HttpError(400, 'Avval telefon raqamingizni tasdiqlang');
  if (orderType === 'delivery' && !cleanAddress) throw new HttpError(400, 'Avval yetkazish manzilini tasdiqlang');

  const ids = [...qtyById.keys()];
  const rows = db
    .prepare(`SELECT * FROM products WHERE active = 1 AND id IN (${ids.map(() => '?').join(',')})`)
    .all(...ids);
  if (rows.length !== ids.length) {
    throw new HttpError(409, 'Ba\'zi mahsulotlar hozir mavjud emas. Menyuni yangilang.');
  }

  const subtotal = rows.reduce((sum, p) => sum + p.price * qtyById.get(p.id), 0);
  const deliveryFee = orderType === 'delivery' ? Math.max(0, parseInt(getSetting('delivery_fee', '0'), 10) || 0) : 0;
  const now = new Date().toISOString();
  const userName = [user.first_name, user.last_name].filter(Boolean).join(' ');

  const orderId = db.transaction(() => {
    const r = db
      .prepare(
        `INSERT INTO orders (user_id, user_name, username, phone, type, address, lat, lon, comment, delivery_fee, total, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?)`
      )
      .run(
        user.id,
        userName,
        user.username || '',
        cleanPhone,
        orderType,
        orderType === 'delivery' ? cleanAddress : '',
        orderType === 'delivery' ? profile.lat ?? null : null,
        orderType === 'delivery' ? profile.lon ?? null : null,
        cleanComment,
        deliveryFee,
        subtotal + deliveryFee,
        now,
        now
      );
    const id = Number(r.lastInsertRowid);
    const insItem = db.prepare(
      'INSERT INTO order_items (order_id, product_id, name, price, qty) VALUES (?, ?, ?, ?, ?)'
    );
    for (const p of rows) insItem.run(id, p.id, p.name, p.price, qtyById.get(p.id));
    db.prepare(
      'INSERT INTO order_events (order_id, from_status, to_status, actor_id, actor_name, created_at) VALUES (?, NULL, ?, ?, ?, ?)'
    ).run(id, 'new', user.id, userName, now);
    return id;
  })();

  const order = getOrder(orderId);
  events.emit('created', order);
  return order;
}

/**
 * Holatni o'zgartiradi. UPDATE ... WHERE status = <eski holat> atomik bo'lgani uchun
 * ikki xodim bir vaqtda bossa faqat bittasi o'tadi.
 */
export function changeStatus(id, to, actor = {}) {
  const order = getOrder(id);
  if (!order) return { ok: false, error: 'Buyurtma topilmadi' };

  if (!nextStatuses(order).includes(to)) {
    return { ok: false, error: `Hozirgi holat: ${STATUS_LABELS[order.status]}` };
  }

  const now = new Date().toISOString();
  const res = db
    .prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ? AND status = ?')
    .run(to, now, id, order.status);
  if (res.changes === 0) return { ok: false, error: "Boshqa xodim allaqachon o'zgartirdi" };

  db.prepare(
    'INSERT INTO order_events (order_id, from_status, to_status, actor_id, actor_name, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, order.status, to, actor.id ?? null, actor.name || '', now);

  const updated = getOrder(id);
  events.emit('changed', updated, order.status, actor);
  return { ok: true, order: updated };
}
