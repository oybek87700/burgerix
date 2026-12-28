import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { db, CATEGORIES, TAGS, getSetting, setSetting, serializeProduct } from './db.js';
import { HttpError, requireUser, requireAdmin } from './auth.js';
import { createOrder, changeStatus, getOrder, nextStatuses, STATUS_LABELS } from './orders.js';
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
    const order = createOrder({ user: req.tgUser, ...req.body });
    recentOrders(req.tgUser.id).push(Date.now());
    res.status(201).json(publicOrder(order));
  })
);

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

  res.json({ ...today, active, byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r.c])) });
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
