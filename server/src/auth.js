import crypto from 'node:crypto';
import { config } from './config.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Telegram Mini App initData ni tekshiradi (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app).
 * To'g'ri bo'lsa foydalanuvchi obyektini qaytaradi, aks holda null.
 */
export function validateInitData(initData, botToken = config.botToken, maxAgeSec = 24 * 60 * 60) {
  if (!initData || !botToken) return null;

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = crypto.createHmac('sha256', secret).update(dataCheckString).digest('hex');

  // Qat'iy format: aynan 64 ta hex belgi (Buffer.from 'hex' noto'g'ri qismini jimgina kesib tashlaydi)
  if (!/^[0-9a-f]{64}$/i.test(hash)) return null;
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(hash, 'hex');
  if (!crypto.timingSafeEqual(a, b)) return null;

  const authDate = Number(params.get('auth_date'));
  if (!Number.isFinite(authDate) || Date.now() / 1000 - authDate > maxAgeSec) return null;

  try {
    const user = JSON.parse(params.get('user') || 'null');
    return user && Number.isFinite(user.id) ? user : null;
  } catch {
    return null;
  }
}

function userFromRequest(req) {
  const header = req.get('authorization') || '';
  if (!header.startsWith('tma ')) return null;
  return validateInitData(header.slice(4));
}

/** Oddiy mijoz so'rovlari uchun: Telegram foydalanuvchisi talab qilinadi. */
export function requireUser(req, res, next) {
  const user = userFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Telegram orqali kiring' });
  req.tgUser = user;
  next();
}

/** Admin so'rovlari uchun: ADMIN_IDS dagi foydalanuvchi yoki ADMIN_TOKEN. */
export function requireAdmin(req, res, next) {
  const user = userFromRequest(req);
  if (user && config.adminIds.includes(user.id)) {
    req.admin = { id: user.id, name: [user.first_name, user.last_name].filter(Boolean).join(' ') };
    return next();
  }

  const token = req.get('x-admin-token');
  if (config.adminToken && token) {
    const a = Buffer.from(token);
    const b = Buffer.from(config.adminToken);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      req.admin = { id: null, name: 'Admin (token)' };
      return next();
    }
  }

  return res.status(user ? 403 : 401).json({ error: 'Ruxsat yo\'q' });
}
