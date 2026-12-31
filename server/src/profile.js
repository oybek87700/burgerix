import { db } from './db.js';

/**
 * Telefon raqamini "+998901234567" ko'rinishiga keltiradi.
 * 9 xonali mahalliy raqamga (90 123 45 67) 998 qo'shiladi. Yaroqsiz bo'lsa null.
 */
export function normalizePhone(input) {
  let digits = String(input ?? '').replace(/\D/g, '');
  if (digits.length === 9) digits = `998${digits}`;
  if (digits.length < 11 || digits.length > 15) return null;
  return `+${digits}`;
}

export function getUser(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) || null;
}

/** Telegram foydalanuvchisini yaratadi yoki ismini yangilaydi. */
export function upsertUser(tgUser) {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (id, first_name, last_name, username, created_at, updated_at)
     VALUES (@id, @first, @last, @username, @now, @now)
     ON CONFLICT(id) DO UPDATE SET
       first_name = excluded.first_name,
       last_name  = excluded.last_name,
       username   = excluded.username`
  ).run({
    id: tgUser.id,
    first: tgUser.first_name || '',
    last: tgUser.last_name || '',
    username: tgUser.username || '',
    now,
  });
  return getUser(tgUser.id);
}

/** Botga kelgan Telegram kontakti (faqat bot chaqiradi). */
export function saveTelegramPhone(tgUser, phone) {
  upsertUser(tgUser);
  const now = new Date().toISOString();
  db.prepare('UPDATE users SET tg_phone = ?, updated_at = ? WHERE id = ?').run(phone, now, tgUser.id);
  return getUser(tgUser.id);
}

export function savePhone(userId, phone) {
  db.prepare('UPDATE users SET phone = ?, updated_at = ? WHERE id = ?').run(
    phone,
    new Date().toISOString(),
    userId
  );
  return getUser(userId);
}

export function saveAddress(userId, address, lat, lon) {
  db.prepare('UPDATE users SET address = ?, lat = ?, lon = ?, updated_at = ? WHERE id = ?').run(
    address,
    lat,
    lon,
    new Date().toISOString(),
    userId
  );
  return getUser(userId);
}

/** Mijozga qaytariladigan profil. */
export function publicProfile(u) {
  return {
    id: u.id,
    firstName: u.first_name,
    lastName: u.last_name,
    username: u.username,
    tgPhone: u.tg_phone,
    phone: u.phone,
    address: u.address,
    lat: u.lat,
    lon: u.lon,
  };
}
