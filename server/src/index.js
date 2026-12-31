import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { db, CATEGORIES, TAGS, getSetting, setSetting, serializeProduct } from './db.js';
import { HttpError, requireUser, requireAdmin } from './auth.js';
import { createOrder, changeStatus, getOrder, nextStatuses, STATUS_LABELS } from './orders.js';
import { normalizePhone, upsertUser, savePhone, saveAddress, publicProfile } from './profile.js';
import { reverseGeocode } from './geocode.js';
import { startBot } from './bot.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((s) => s.trim()) }));
app.use(express.json({ limit: '100kb' }));

const wrap = (fn) => (req, res, next) => {
  try {
    Promise.resolve(fn(req, res, next)).catch(next);
  } catch (err) {
    next(err);
  }
};

// ---------------------------------------------------------------- Mijoz API

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.get('/api/menu', (req, res) => {
  const products = db
    .prepare('SELECT * FROM products WHERE active = 1 ORDER BY sort, id')
    .all()
    .map(serializeProduct);
  res.json({
    products,
    deliveryFee: parseInt(getSetting('delivery_fee', '0'), 10) || 0,
  });
});

// Oddiy xotirada saqlanadigan cheklov: 10 daqiqada 5 tadan ko'p MUVAFFAQIYATLI buyurtma yo'q
// (xato so'rovlar, masalan telefon kiritilmagan, hisobga olinmaydi)
const recent = new Map();
const recentOrders = (userId) => {
  const now = Date.now();
  const list = (recent.get(userId) || []).filter((t) => now - t < 10 * 60 * 1000);
  recent.set(userId, list);
  return list;
};

app.post(
  '/api/orders',
  requireUser,
  wrap((req, res) => {
    if (recentOrders(req.tgUser.id).length >= 5) {
      throw new HttpError(429, "Juda ko'p buyurtma. Birozdan keyin urinib ko'ring.");
    }
    // Faqat kerakli maydonlar olinadi: so'rov ichidagi "user" haqiqiy foydalanuvchini almashtira olmaydi
    const { items, type, comment } = req.body || {};
    const order = createOrder({ user: req.tgUser, items, type, comment });
    recentOrders(req.tgUser.id).push(Date.now());
    res.status(201).json(publicOrder(order));
  })
);

// ---- Mijoz profili: telefon (Telegram kontakti + tasdiq) va yetkazish manzili

const geoHits = new Map();
function allowGeocode(userId) {
  const now = Date.now();
  const list = (geoHits.get(userId) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (list.length >= 15) return false;
  list.push(now);
  geoHits.set(userId, list);
  return true;
}

app.get('/api/me', requireUser, (req, res) => {
  res.json(publicProfile(upsertUser(req.tgUser)));
});

// Raqam botga Telegram kontakti sifatida kelgan bo'lishi shart (tg_phone). Mijoz uni tasdiqlaydi
// yoki boshqa raqam kiritadi; ikkala holatda ham shu yerda saqlanadi.
app.post('/api/me/phone', requireUser, (req, res) => {
  const user = upsertUser(req.tgUser);
  if (!user.tg_phone) throw new HttpError(409, 'Avval Telegram orqali raqamingizni ulashing');
  const phone = normalizePhone(req.body?.phone);
  if (!phone) throw new HttpError(400, "Telefon raqami noto'g'ri");
  res.json(publicProfile(savePhone(user.id, phone)));
});

// Koordinatadan taxminiy manzil matnini topadi (saqlamaydi: mijoz tasdiqlagach /api/me/address saqlaydi)
app.post(
  '/api/me/location',
  requireUser,
  wrap(async (req, res) => {
    const lat = Number(req.body?.lat);
    const lon = Number(req.body?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      throw new HttpError(400, "Joylashuv noto'g'ri");
    }
    if (!allowGeocode(req.tgUser.id)) throw new HttpError(429, "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring.");
    res.json({ address: await reverseGeocode(lat, lon), lat, lon });
  })
);

app.put('/api/me/address', requireUser, (req, res) => {
  const address = String(req.body?.address || '').trim().slice(0, 300);
  if (address.length < 5) throw new HttpError(400, "Manzilni to'liq yozing");
  const lat = req.body?.lat == null ? null : Number(req.body.lat);
  const lon = req.body?.lon == null ? null : Number(req.body.lon);
  const valid = lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && Number.isFinite(lat) && Number.isFinite(lon);
  const user = upsertUser(req.tgUser);
  res.json(publicProfile(saveAddress(user.id, address, valid ? lat : null, valid ? lon : null)));
});

app.get('/api/my-orders', requireUser, (req, res) => {
  const ids = db
    .prepare('SELECT id FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 20')
    .all(req.tgUser.id);
  res.json(ids.map(({ id }) => publicOrder(getOrder(id))));
});

function publicOrder(o) {
  return {
    id: o.id,
    status: o.status,
    statusLabel: STATUS_LABELS[o.status],
    type: o.type,
    address: o.address,
    total: o.total,
    createdAt: o.created_at,
    itemsText: o.items.map((i) => `${i.name} (${i.qty}x)`).join(', '),
  };
}

// ---------------------------------------------------------------- Admin API

const admin = express.Router();
admin.use(requireAdmin);

const TZ_OFFSET_HOURS = 5; // Asia/Tashkent

admin.get('/me', (req, res) => res.json(req.admin));

admin.get('/stats', (req, res) => {
  const d = new Date(Date.now() + TZ_OFFSET_HOURS * 3600 * 1000);
  d.setUTCHours(0, 0, 0, 0);
  const since = new Date(d.getTime() - TZ_OFFSET_HOURS * 3600 * 1000).toISOString();

  const today = db
    .prepare(
      `SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
         FROM orders WHERE created_at >= ? AND status != 'cancelled'`
    )
    .get(since);
  const byStatus = db
    .prepare('SELECT status, COUNT(*) AS c FROM orders WHERE created_at >= ? GROUP BY status')
    .all(since);
  const active = db
    .prepare("SELECT COUNT(*) AS c FROM orders WHERE status NOT IN ('done', 'cancelled')")
    .get().c;

  // So'nggi 7 kun (Toshkent vaqti bilan), bo'sh kunlar ham 0 bilan chiqadi
  const DAY = 24 * 3600 * 1000;
  const sinceWeek = new Date(d.getTime() - 6 * DAY - TZ_OFFSET_HOURS * 3600 * 1000).toISOString();
  const weekRows = db
    .prepare(
      `SELECT date(created_at, '+${TZ_OFFSET_HOURS} hours') AS day, COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
         FROM orders WHERE created_at >= ? AND status != 'cancelled' GROUP BY day`
    )
    .all(sinceWeek);
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date(d.getTime() - i * DAY).toISOString().slice(0, 10);
    const row = weekRows.find((r) => r.day === day);
    week.push({ day, orders: row?.orders || 0, revenue: row?.revenue || 0 });
  }

  const since30 = new Date(d.getTime() - 29 * DAY - TZ_OFFSET_HOURS * 3600 * 1000).toISOString();
  const top = db
    .prepare(
      `SELECT oi.name AS name, SUM(oi.qty) AS qty
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE o.created_at >= ? AND o.status != 'cancelled'
        GROUP BY oi.name ORDER BY qty DESC LIMIT 5`
    )
    .all(since30);

  res.json({
    ...today,
    active,
    byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r.c])),
    week,
    top,
  });
});

admin.get('/customers', (req, res) => {
  const rows = db
    .prepare(
      `SELECT u.id, u.first_name, u.last_name, u.username, u.phone, u.tg_phone, u.address, u.created_at,
              COUNT(o.id) AS orders,
              COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total END), 0) AS spent,
              MAX(o.created_at) AS last_order
         FROM users u LEFT JOIN orders o ON o.user_id = u.id
        GROUP BY u.id
        ORDER BY last_order IS NULL, last_order DESC, u.created_at DESC
        LIMIT 200`
    )
    .all();
  res.json(rows);
});

// Sozlamalar sahifasi uchun: nimalar ulanganini ko'rsatadi (tokenlar ko'rsatilmaydi)
admin.get('/info', (req, res) => {
  res.json({
    kitchenChat: !!config.kitchenChatId,
    courierChat: !!config.courierChatId,
    bot: !!config.botToken && !config.disableBot,
    admins: config.adminIds.length,
  });
});

admin.get('/orders', (req, res) => {
  const filter = String(req.query.status || 'active');
  let where = '';
  const args = [];
  if (filter === 'active') where = "WHERE status NOT IN ('done', 'cancelled')";
  else if (STATUS_LABELS[filter]) {
    where = 'WHERE status = ?';
    args.push(filter);
  }
  const ids = db.prepare(`SELECT id FROM orders ${where} ORDER BY id DESC LIMIT 100`).all(...args);
  res.json(
    ids.map(({ id }) => {
      const o = getOrder(id);
      return { ...o, statusLabel: STATUS_LABELS[o.status], next: nextStatuses(o) };
    })
  );
});

admin.post('/orders/:id/status', (req, res) => {
  const to = String(req.body?.status || '');
  const result = changeStatus(Number(req.params.id), to, req.admin);
  if (!result.ok) return res.status(409).json({ error: result.error });
  res.json({ ok: true });
});

function readProduct(body) {
  const name = String(body?.name || '').trim();
  const price = Math.floor(Number(body?.price));
  const category = String(body?.category || '');
  if (!name) throw new HttpError(400, 'Nomi kerak');
  if (!Number.isFinite(price) || price < 0) throw new HttpError(400, "Narx noto'g'ri");
  if (!CATEGORIES.includes(category)) throw new HttpError(400, "Kategoriya noto'g'ri");
  const tags = (Array.isArray(body?.tags) ? body.tags : []).filter((t) => TAGS.includes(t));
  return {
    name: name.slice(0, 80),
    price,
    category,
    tags: JSON.stringify(tags),
    description: String(body?.desc || '').slice(0, 300),
    image: String(body?.image || '').slice(0, 500),
    active: body?.active === false ? 0 : 1,
  };
}

admin.get('/products', (req, res) => {
  res.json({
    products: db.prepare('SELECT * FROM products ORDER BY sort, id').all().map(serializeProduct),
    categories: CATEGORIES,
    tags: TAGS,
    deliveryFee: parseInt(getSetting('delivery_fee', '0'), 10) || 0,
  });
});

admin.post('/products', (req, res) => {
  const p = readProduct(req.body);
  const sort = db.prepare('SELECT COALESCE(MAX(sort), 0) + 1 AS s FROM products').get().s;
  const r = db
    .prepare(
      'INSERT INTO products (name, category, tags, price, description, image, active, sort) VALUES (@name, @category, @tags, @price, @description, @image, @active, @sort)'
    )
    .run({ ...p, sort });
  res.status(201).json(serializeProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(r.lastInsertRowid)));
});

admin.put('/products/:id', (req, res) => {
  const p = readProduct(req.body);
  const r = db
    .prepare(
      'UPDATE products SET name=@name, category=@category, tags=@tags, price=@price, description=@description, image=@image, active=@active WHERE id=@id'
    )
    .run({ ...p, id: Number(req.params.id) });
  if (r.changes === 0) throw new HttpError(404, 'Mahsulot topilmadi');
  res.json({ ok: true });
});

admin.delete('/products/:id', (req, res) => {
  // Buyurtmalarda nom va narx nusxasi saqlangani uchun o'chirish xavfsiz
  db.prepare('DELETE FROM products WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

admin.put('/settings', (req, res) => {
  const fee = Math.floor(Number(req.body?.deliveryFee));
  if (!Number.isFinite(fee) || fee < 0) throw new HttpError(400, "Yetkazish narxi noto'g'ri");
  setSetting('delivery_fee', fee);
  res.json({ ok: true });
});

app.use('/api/admin', admin);

// Admin panel (statik)
app.use('/admin', express.static(path.join(__dirname, '..', 'public', 'admin')));

// Mijoz ilovasi (Mini App) ham shu serverdan beriladi: bitta manzil yetarli (sinov uchun qulay).
// Faqat ro'yxatdagi fayllar beriladi, server/.env kabi fayllar hech qachon ochilmaydi.
const SITE_ROOT = path.join(__dirname, '..', '..');
const SITE_FILES = ['index.html', 'script.js', 'style.css', 'config.js'];
app.get('/', (req, res) => res.sendFile(path.join(SITE_ROOT, 'index.html')));
for (const file of SITE_FILES) {
  app.get(`/${file}`, (req, res) => res.sendFile(path.join(SITE_ROOT, file)));
}

// ---------------------------------------------------------------- Xatolar

app.use((req, res) => res.status(404).json({ error: 'Topilmadi' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: "JSON noto'g'ri" });
  console.error(err);
  res.status(500).json({ error: 'Server xatosi' });
});

app.listen(config.port, () => {
  console.log(`BurgeriX server: http://localhost:${config.port}  (admin: /admin/)`);
  if (!config.botToken) console.warn('⚠️  BOT_TOKEN yo\'q: Mini App foydalanuvchilarini tekshirib bo\'lmaydi.');
  if (config.adminIds.length === 0 && !config.adminToken) {
    console.warn('⚠️  ADMIN_IDS yoki ADMIN_TOKEN berilmagan: admin panelga hech kim kira olmaydi.');
  }
});

startBot();
