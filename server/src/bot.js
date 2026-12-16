import { Bot, InlineKeyboard } from 'grammy';
import { config } from './config.js';
import { db } from './db.js';
import { events, changeStatus, getOrder, lastEvent, STATUS_LABELS } from './orders.js';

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
  const user = o.username ? ` (@${esc(o.username)})` : '';
  return (
    `<b>Buyurtma #${o.id}</b> • ${timeOf(o.created_at)}\n` +
    `${typeLabel(o)}\n\n` +
    `${itemLines(o)}\n\n` +
    `👤 ${esc(o.user_name)}${user}\n📞 ${esc(o.phone)}${addr}\n` +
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

  // ---- Buyruqlar
  bot.command('start', (ctx) => {
    if (ctx.chat.type !== 'private') return;
    const kb = config.webAppUrl ? new InlineKeyboard().webApp('🍔 Buyurtma berish', config.webAppUrl) : undefined;
    return ctx.reply('Salom! BurgeriX ga xush kelibsiz 🍔\nBuyurtma berish uchun quyidagi tugmani bosing.', {
      reply_markup: kb,
    });
  });

  bot.command('chatid', (ctx) => ctx.reply(`Chat ID: <code>${ctx.chat.id}</code>`, { parse_mode: 'HTML' }));

  bot.command('admin', (ctx) => {
    if (ctx.chat.type !== 'private' || !isAdmin(ctx.from.id)) return;
    if (!config.adminUrl.startsWith('https://')) {
      return ctx.reply("Admin panel uchun PUBLIC_URL (https) sozlanmagan.");
    }
    return ctx.reply('Admin panel:', { reply_markup: new InlineKeyboard().webApp('🛠 Admin panel', config.adminUrl) });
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
