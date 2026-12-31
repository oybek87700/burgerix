import { Bot, InlineKeyboard } from 'grammy';
import { config } from './config.js';
import { db } from './db.js';
import { events, changeStatus, getOrder, lastEvent, STATUS_LABELS } from './orders.js';
import { getUser, normalizePhone, saveTelegramPhone } from './profile.js';

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const money = (n) => `${Number(n).toLocaleString('en-US').replace(/,/g, ' ')} so'm`;

const timeOf = (iso) =>
  new Date(iso).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tashkent' });

const isAdmin = (id) => config.adminIds.includes(id);
// STAFF_IDS bo'sh bo'lsa, guruhdagi hamma tugma bosa oladi (guruhga faqat xodimlarni qo'shing)
const isStaff = (id) => isAdmin(id) || config.staffIds.length === 0 || config.staffIds.includes(id);

const typeLabel = (o) => (o.type === 'delivery' ? '🛵 Yetkazish' : '🛍 Olib ketish');
const itemLines = (o) => o.items.map((i) => `• ${esc(i.name)} × <b>${i.qty}</b>`).join('\n');

function actorLine(o) {
  const ev = lastEvent(o.id);
  if (!ev || ev.to_status === 'new' || !ev.actor_name) return '';
  return `\n\n<i>${esc(ev.actor_name)} • ${timeOf(ev.created_at)}</i>`;
}

/** Oshpazlar guruhi uchun matn: mijoz telefoni va manzili ko'rsatilmaydi. */
function kitchenText(o) {
  const comment = o.comment ? `\n💬 <i>${esc(o.comment)}</i>` : '';
  return (
    `<b>Buyurtma #${o.id}</b> • ${timeOf(o.created_at)}\n` +
    `${typeLabel(o)}\n\n` +
    `${itemLines(o)}${comment}\n\n` +
    `Holat: <b>${STATUS_LABELS[o.status]}</b>${actorLine(o)}`
  );
}

/** Kuryerlar uchun matn: manzil va telefon bilan. */
function courierText(o) {
  const addr = o.type === 'delivery' ? `\n📍 ${esc(o.address)}` : '';
  // Mijoz joylashuv yuborgan bo'lsa, kuryer xaritada bir bosishda ocha oladi
  const hasPin = o.type === 'delivery' && Number.isFinite(o.lat) && Number.isFinite(o.lon);
  const map = hasPin
    ? `\n🗺 <a href="https://www.google.com/maps?q=${o.lat},${o.lon}">Google</a> • <a href="https://yandex.com/maps/?pt=${o.lon},${o.lat}&amp;z=17&amp;l=map">Yandex</a>`
    : '';
  const user = o.username ? ` (@${esc(o.username)})` : '';
  return (
    `<b>Buyurtma #${o.id}</b> • ${timeOf(o.created_at)}\n` +
    `${typeLabel(o)}\n\n` +
    `${itemLines(o)}\n\n` +
    `👤 ${esc(o.user_name)}${user}\n📞 ${esc(o.phone)}${addr}${map}\n` +
    `💰 <b>${money(o.total)}</b>${o.comment ? `\n💬 <i>${esc(o.comment)}</i>` : ''}\n\n` +
    `Holat: <b>${STATUS_LABELS[o.status]}</b>${actorLine(o)}`
  );
}

const cb = (o, to) => `ord:${o.id}:${to}`;

function kitchenKeyboard(o) {
  const kb = new InlineKeyboard();
  const cancel = () => kb.row().text('❌ Bekor qilish', cb(o, 'cancelled'));
  switch (o.status) {
    case 'new':
      kb.text('✅ Qabul qilish', cb(o, 'accepted'));
      cancel();
      break;
    case 'accepted':
      kb.text('👨‍🍳 Tayyorlashni boshlash', cb(o, 'cooking'));
      cancel();
      break;
    case 'cooking':
      kb.text('🍔 Tayyor', cb(o, 'ready'));
      cancel();
      break;
    case 'ready':
      if (o.type === 'takeaway') kb.text('✅ Mijozga topshirildi', cb(o, 'done'));
      else if (!config.courierChatId) kb.text('🛵 Kuryerga berildi', cb(o, 'delivering'));
      break;
    case 'delivering':
      if (!config.courierChatId) kb.text('✅ Yetkazildi', cb(o, 'done'));
      break;
    default:
  }
  return kb;
}

function courierKeyboard(o) {
  const kb = new InlineKeyboard();
  if (o.status === 'ready') kb.text('🛵 Oldim', cb(o, 'delivering'));
  else if (o.status === 'delivering') kb.text('✅ Yetkazildi', cb(o, 'done'));
  return kb;
}

// Tugma qolmagan bo'lsa, Telegramga aniq bo'sh klaviatura yuboramiz (eski tugmalar o'chadi)
const markup = (kb) => (kb.inline_keyboard.some((row) => row.length) ? kb : { inline_keyboard: [] });

const CUSTOMER_TEXT = {
  accepted: (o) => `✅ Buyurtmangiz #${o.id} qabul qilindi.`,
  cooking: (o) => `👨‍🍳 Buyurtmangiz #${o.id} tayyorlanmoqda.`,
  ready: (o) =>
    o.type === 'delivery'
      ? `🍔 Buyurtmangiz #${o.id} tayyor, kuryerga topshirilmoqda.`
      : `🍔 Buyurtmangiz #${o.id} tayyor! Olib ketishingiz mumkin.`,
  delivering: (o) => `🛵 Kuryer buyurtmangiz #${o.id} bilan yo'lda.`,
  done: (o) => `😋 Buyurtma #${o.id} yakunlandi. Yoqimli ishtaha!`,
  cancelled: (o) => `❌ Buyurtmangiz #${o.id} bekor qilindi. Savollar bo'lsa, biz bilan bog'laning.`,
};

export function startBot() {
  if (config.disableBot) {
    console.log('Bot o\'chirilgan (DISABLE_BOT=1).');
    return null;
  }
  if (!config.botToken) {
    console.warn("⚠️  BOT_TOKEN yo'q: bot ishga tushmadi.");
    return null;
  }
  if (!config.kitchenChatId) {
    console.warn("⚠️  KITCHEN_CHAT_ID yo'q: buyurtmalar oshpazlar guruhiga yuborilmaydi.");
  }

  const bot = new Bot(
    config.botToken,
    config.telegramApiRoot ? { client: { apiRoot: config.telegramApiRoot } } : undefined
  );
  const safe = async (label, fn) => {
    try {
      return await fn();
    } catch (err) {
      // "message is not modified" kabi zararsiz xatolarni ovozsiz o'tkazamiz
      if (!String(err?.description || err?.message).includes('not modified')) {
        console.error(`[bot] ${label}:`, err?.description || err?.message || err);
      }
      return null;
    }
  };

  // ---- Bosh oyna: admin (direktor) uchun boshqaruv paneli, mijoz uchun telefon so'rash yoki ilova

  const displayName = (from) => [from.first_name, from.last_name].filter(Boolean).join(' ') || 'do\'st';

  /** Bugungi qisqa hisobot (Toshkent vaqti bilan) */
  function todaySummary() {
    const d = new Date(Date.now() + 5 * 3600 * 1000);
    d.setUTCHours(0, 0, 0, 0);
    const since = new Date(d.getTime() - 5 * 3600 * 1000).toISOString();
    const t = db
      .prepare(
        "SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue FROM orders WHERE created_at >= ? AND status != 'cancelled'"
      )
      .get(since);
    const active = db.prepare("SELECT COUNT(*) AS c FROM orders WHERE status NOT IN ('done', 'cancelled')").get().c;
    return { ...t, active };
  }

  function adminHome(ctx) {
    const s = todaySummary();
    const kb = new InlineKeyboard();
    if (config.adminUrl.startsWith('https://')) kb.webApp('🛠 Boshqaruv paneli', config.adminUrl).row();
    if (config.webAppUrl.startsWith('https://')) kb.webApp('🍔 Mijoz ilovasi', config.webAppUrl);
    const text =
      `👑 <b>Assalomu alaykum, ${esc(displayName(ctx.from))}!</b>\n` +
      `BurgeriX boshqaruv paneliga xush kelibsiz.\n\n` +
      `📊 <b>Bugun</b>\n` +
      `• Buyurtmalar: <b>${s.orders}</b>\n` +
      `• Tushum: <b>${money(s.revenue)}</b>\n` +
      `• Jarayondagi buyurtmalar: <b>${s.active}</b>` +
      (config.adminUrl.startsWith('https://') ? '' : "\n\n⚠️ Panel tugmasi uchun PUBLIC_URL (https) sozlanmagan.");
    return ctx.reply(text, { parse_mode: 'HTML', reply_markup: kb });
  }

  function askContact(ctx) {
    return ctx.reply(
      `Salom, ${displayName(ctx.from)}! BurgeriX ga xush kelibsiz 🍔\n\n` +
        "Buyurtma berish uchun avval telefon raqamingizni ulashing. Pastdagi tugmani bosing 👇",
      {
        reply_markup: {
          keyboard: [[{ text: '📱 Raqamni ulashish', request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      }
    );
  }

  function customerHome(ctx) {
    const user = getUser(ctx.from.id);
    if (!user?.tg_phone) return askContact(ctx);
    const kb = config.webAppUrl ? new InlineKeyboard().webApp('🍔 Buyurtma berish', config.webAppUrl) : undefined;
    return ctx.reply('Salom! BurgeriX ga xush kelibsiz 🍔\nBuyurtma berish uchun quyidagi tugmani bosing.', {
      reply_markup: kb,
    });
  }

  const home = (ctx) => (isAdmin(ctx.from.id) ? adminHome(ctx) : customerHome(ctx));

  bot.command('start', (ctx) => {
    if (ctx.chat.type !== 'private') return;
    return home(ctx);
  });

  bot.command('chatid', (ctx) => ctx.reply(`Chat ID: <code>${ctx.chat.id}</code>`, { parse_mode: 'HTML' }));

  bot.command('admin', (ctx) => {
    if (ctx.chat.type !== 'private' || !isAdmin(ctx.from.id)) return;
    return adminHome(ctx);
  });

  // Mijoz "Raqamni ulashish" tugmasini bosganda (yoki Mini App ichidan so'raganda) kontakt shu yerga keladi
  bot.on('message:contact', async (ctx) => {
    if (ctx.chat.type !== 'private') return;
    const contact = ctx.message.contact;

    // Boshqa odamning kontaktini yuborib, uning raqamini "o'zinikidek" ko'rsatib bo'lmaydi
    if (contact.user_id !== ctx.from.id) {
      return ctx.reply("Iltimos, faqat o'zingizning raqamingizni ulashing: pastdagi «📱 Raqamni ulashish» tugmasini bosing.");
    }
    const phone = normalizePhone(contact.phone_number);
    if (!phone) return ctx.reply("Raqamni o'qib bo'lmadi. Iltimos, qayta urinib ko'ring.");

    saveTelegramPhone(ctx.from, phone);
    const kb = config.webAppUrl ? new InlineKeyboard().webApp('🍔 Ilovaga qaytish', config.webAppUrl) : undefined;
    return ctx.reply(`✅ Raqamingiz qabul qilindi: ${phone}\nEndi ilovaga qaytib, davom eting.`, { reply_markup: kb });
  });

  // Admin botga istalgan matn yozsa ham boshqaruv oynasi ochiladi; mijozga esa ilova/telefon so'raladi
  bot.on('message:text', (ctx) => {
    if (ctx.chat.type !== 'private') return;
    return home(ctx);
  });

  // ---- Inline tugmalar (oshpazlar / kuryerlar guruhi)
  bot.callbackQuery(/^ord:(\d+):(\w+)$/, async (ctx) => {
    const [, idStr, to] = ctx.match;
    const chatId = ctx.chat?.id;
    const allowedChats = [config.kitchenChatId, config.courierChatId].filter(Boolean);

    if (!allowedChats.includes(chatId) || !isStaff(ctx.from.id)) {
      return ctx.answerCallbackQuery({ text: "Sizda ruxsat yo'q", show_alert: true });
    }
    if (to === 'cancelled' && !isAdmin(ctx.from.id)) {
      return ctx.answerCallbackQuery({ text: 'Bekor qilish faqat admin uchun', show_alert: true });
    }

    const actor = {
      id: ctx.from.id,
      name: [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(' '),
    };
    const result = changeStatus(Number(idStr), to, actor);
    if (!result.ok) {
      await ctx.answerCallbackQuery({ text: result.error, show_alert: true });
      // Xabar eskirgan bo'lishi mumkin: hozirgi holatga yangilab qo'yamiz
      const fresh = getOrder(Number(idStr));
      if (fresh) await refreshMessages(fresh);
      return;
    }
    return ctx.answerCallbackQuery({ text: STATUS_LABELS[to] });
  });

  // ---- Xabarlarni yuborish / yangilash
  async function refreshMessages(o) {
    if (config.kitchenChatId && o.kitchen_msg_id) {
      await safe('kitchen edit', () =>
        bot.api.editMessageText(config.kitchenChatId, o.kitchen_msg_id, kitchenText(o), {
          parse_mode: 'HTML',
          reply_markup: markup(kitchenKeyboard(o)),
        })
      );
    }
    if (config.courierChatId && o.courier_msg_id) {
      await safe('courier edit', () =>
        bot.api.editMessageText(config.courierChatId, o.courier_msg_id, courierText(o), {
          parse_mode: 'HTML',
          reply_markup: markup(courierKeyboard(o)),
        })
      );
    }
  }

  events.on('created', async (order) => {
    if (!config.kitchenChatId) return;
    const msg = await safe('kitchen send', () =>
      bot.api.sendMessage(config.kitchenChatId, kitchenText(order), {
        parse_mode: 'HTML',
        reply_markup: markup(kitchenKeyboard(order)),
      })
    );
    if (msg) db.prepare('UPDATE orders SET kitchen_msg_id = ? WHERE id = ?').run(msg.message_id, order.id);
  });

  events.on('changed', async (order) => {
    let o = order;

    // Tayyor bo'lgan yetkazish buyurtmasi kuryerlar guruhiga o'tadi
    if (o.status === 'ready' && o.type === 'delivery' && config.courierChatId && !o.courier_msg_id) {
      const msg = await safe('courier send', () =>
        bot.api.sendMessage(config.courierChatId, courierText(o), {
          parse_mode: 'HTML',
          reply_markup: markup(courierKeyboard(o)),
        })
      );
      if (msg) {
        db.prepare('UPDATE orders SET courier_msg_id = ? WHERE id = ?').run(msg.message_id, o.id);
        o = getOrder(o.id);
      }
    }

    await refreshMessages(o);

    const text = CUSTOMER_TEXT[o.status]?.(o);
    if (text) await safe('notify customer', () => bot.api.sendMessage(o.user_id, text));
  });

  bot.catch((err) => console.error('[bot] xato:', err.error?.description || err.message));

  // Adminlar uchun menyu tugmasi boshqaruv panelini ochadi (ular botni kamida bir marta ochgan bo'lishi kerak)
  if (config.adminUrl.startsWith('https://')) {
    for (const adminId of config.adminIds) {
      bot.api
        .setChatMenuButton({
          chat_id: adminId,
          menu_button: { type: 'web_app', text: 'Boshqaruv', web_app: { url: config.adminUrl } },
        })
        .catch(() => {});
    }
  }

  if (config.webAppUrl.startsWith('https://')) {
    safe('menu button', () =>
      bot.api.setChatMenuButton({
        menu_button: { type: 'web_app', text: 'Menyu', web_app: { url: config.webAppUrl } },
      })
    );
  }

  bot
    .start({ onStart: (me) => console.log(`Bot ishga tushdi: @${me.username}`) })
    .catch((err) => console.error('[bot] to\'xtadi:', err?.description || err?.message || err));

  return bot;
}
