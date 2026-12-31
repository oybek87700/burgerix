import 'dotenv/config';

const ids = (v) =>
  (v || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter(Number.isFinite);

const chatId = (v) => {
  const n = Number(String(v || '').trim());
  return Number.isFinite(n) && n !== 0 ? n : null;
};

const publicUrl = (process.env.PUBLIC_URL || '').replace(/\/$/, '');

export const config = {
  port: Number(process.env.PORT || 3000),
  botToken: process.env.BOT_TOKEN || '',
  // Ixtiyoriy: lokal Bot API serveri yoki sinov uchun soxta Telegram serveri manzili
  telegramApiRoot: process.env.TELEGRAM_API_ROOT || '',
  webAppUrl: process.env.WEBAPP_URL || '',
  publicUrl,
  adminUrl: process.env.ADMIN_URL || (publicUrl ? `${publicUrl}/admin/` : ''),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  // Manzilni koordinatadan topish xizmati (standart: OpenStreetMap Nominatim)
  geocoderUrl: (process.env.GEOCODER_URL || 'https://nominatim.openstreetmap.org').replace(/\/$/, ''),
  kitchenChatId: chatId(process.env.KITCHEN_CHAT_ID),
  courierChatId: chatId(process.env.COURIER_CHAT_ID),
  adminIds: ids(process.env.ADMIN_IDS),
  staffIds: ids(process.env.STAFF_IDS),
  adminToken: process.env.ADMIN_TOKEN || '',
  dbPath: process.env.DB_PATH || './burgerix.db',
  disableBot: process.env.DISABLE_BOT === '1',
};
