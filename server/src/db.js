import Database from 'better-sqlite3';
import { config } from './config.js';

export const CATEGORIES = ['beef', 'chicken', 'combo', 'snacks', 'drinks'];
export const TAGS = ['new', 'spicy', 'cheese'];

export const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS products (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  category    TEXT    NOT NULL,
  tags        TEXT    NOT NULL DEFAULT '[]',
  price       INTEGER NOT NULL,
  description TEXT    NOT NULL DEFAULT '',
  image       TEXT    NOT NULL DEFAULT '',
  active      INTEGER NOT NULL DEFAULT 1,
  sort        INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        INTEGER NOT NULL,
  user_name      TEXT    NOT NULL DEFAULT '',
  username       TEXT    NOT NULL DEFAULT '',
  phone          TEXT    NOT NULL DEFAULT '',
  type           TEXT    NOT NULL DEFAULT 'delivery',
  address        TEXT    NOT NULL DEFAULT '',
  comment        TEXT    NOT NULL DEFAULT '',
  delivery_fee   INTEGER NOT NULL DEFAULT 0,
  total          INTEGER NOT NULL,
  status         TEXT    NOT NULL DEFAULT 'new',
  kitchen_msg_id INTEGER,
  courier_msg_id INTEGER,
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_user   ON orders(user_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS order_items (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER,
  name       TEXT    NOT NULL,
  price      INTEGER NOT NULL,
  qty        INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS order_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id    INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status   TEXT    NOT NULL,
  actor_id    INTEGER,
  actor_name  TEXT    NOT NULL DEFAULT '',
  created_at  TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Mijoz profili: tg_phone botga Telegram kontakti orqali kelgan raqam,
-- phone mijoz tasdiqlagan (yoki o'zi kiritgan) buyurtma raqami.
CREATE TABLE IF NOT EXISTS users (
  id         INTEGER PRIMARY KEY,
  first_name TEXT NOT NULL DEFAULT '',
  last_name  TEXT NOT NULL DEFAULT '',
  username   TEXT NOT NULL DEFAULT '',
  tg_phone   TEXT NOT NULL DEFAULT '',
  phone      TEXT NOT NULL DEFAULT '',
  address    TEXT NOT NULL DEFAULT '',
  lat        REAL,
  lon        REAL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`);

// Eski bazalar uchun: yetishmayotgan ustunlarni qo'shadi
function ensureColumn(table, column, definition) {
  const has = db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
  if (!has) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
ensureColumn('orders', 'lat', 'REAL');
ensureColumn('orders', 'lon', 'REAL');

// Boshlang'ich ma'lumotlar (faqat baza bo'sh bo'lsa)
const SEED = [
  ['BurgeriX Signature', 'beef', ['new', 'cheese'], 42000, "Ikki qavatli mol go'shti, chedder pishlog'i va maxsus sous.", 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=500&q=80'],
  ['Chili Diablo', 'beef', ['spicy'], 39000, "Mol go'shti, achchiq xalapenyo va chili sous.", 'https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=500&q=80'],
  ['Crispy Chicken', 'chicken', ['new'], 34000, 'Qarsildoq tovuq filesi, aysberg va sarimsoqli sous.', 'https://images.unsplash.com/photo-1615297928064-24977384d0da?auto=format&fit=crop&w=500&q=80'],
  ['Double Cheese', 'chicken', ['cheese'], 37000, 'Tovuq kotleti va ikki hissa eritilgan chedder.', 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=500&q=80'],
  ['Maxi Kombo', 'combo', ['new', 'cheese'], 58000, 'Signature Burger + Fri + Cola 0.4L + sous.', 'https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=500&q=80'],
  ['Talaba Set', 'combo', [], 44000, 'Crispy Chicken + Fri + Cola 0.3L.', 'https://images.unsplash.com/photo-1561758033-d89a9ad46330?auto=format&fit=crop&w=500&q=80'],
  ['Kartoshka Fri', 'snacks', [], 18000, 'Oltin rangli qarsildoq kartoshka fri.', 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=500&q=80'],
  ['Moxito 0.5L', 'drinks', ['new'], 16000, 'Yalpiz va laymli muzdek ichimlik.', 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=500&q=80'],
];

if (db.prepare('SELECT COUNT(*) AS c FROM products').get().c === 0) {
  const ins = db.prepare(
    'INSERT INTO products (name, category, tags, price, description, image, sort) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  db.transaction(() => {
    SEED.forEach(([name, cat, tags, price, desc, image], i) =>
      ins.run(name, cat, JSON.stringify(tags), price, desc, image, i)
    );
  })();
}

db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('delivery_fee', '0')").run();

export function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

export function setSetting(key, value) {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, String(value));
}

export function serializeProduct(row) {
  let tags = [];
  try {
    tags = JSON.parse(row.tags || '[]');
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    tags,
    price: row.price,
    desc: row.description,
    image: row.image,
    active: !!row.active,
  };
}
