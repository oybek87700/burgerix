# BurgeriX server

Backend: API + Telegram bot (oshpazlar/kuryerlar guruhi) + admin panel. Bitta Node.js jarayonida ishlaydi.

## Ishga tushirish

```bash
cd server
npm install
cp .env.example .env     # qiymatlarni to'ldiring
npm start
```

Node.js 18 yoki yangiroq kerak. Server HTTPS orqali ochiq bo'lishi shart (Telegram Mini App faqat HTTPS bilan ishlaydi): VPS + Nginx/Caddy, Railway, Render va hokazo.

## Sozlash qadamlari

1. **Bot:** @BotFather da bot oching, tokenni `BOT_TOKEN` ga yozing.
2. **Oshpazlar guruhi:** Telegram'da guruh oching, botni qo'shing va **admin** qiling (xabarlarni tahrirlash uchun). Guruhda `/chatid` yozing, chiqqan manfiy sonni (`-100...`) `KITCHEN_CHAT_ID` ga yozing.
3. **Kuryerlar guruhi (ixtiyoriy):** xuddi shunday, `COURIER_CHAT_ID`. Bo'sh qolsa, yetkazish tugmalari oshpazlar guruhida chiqadi.
4. **Adminlar:** o'zingizning Telegram ID ingizni `ADMIN_IDS` ga yozing (ID ni @userinfobot dan bilish mumkin).
5. **Frontend:** repo ildizidagi `config.js` ga serveringiz manzilini yozing: `window.BURGERIX_API = "https://api.sizning-domen.uz";`
6. **Mini App:** `WEBAPP_URL` ga frontend manzilini yozing. Bot menyu tugmasi va `/start` shu manzilni ochadi.
7. **Admin panel:** botga `/admin` yozing (faqat `ADMIN_IDS` dagilarga ishlaydi) yoki brauzerda `PUBLIC_URL/admin/` ni oching (`ADMIN_TOKEN` kerak).

## Buyurtma oqimi

```
Mijoz (Mini App) → POST /api/orders → bazaga yoziladi → oshpazlar guruhiga xabar + tugmalar

🆕 Yangi → ✅ Qabul qilindi → 👨‍🍳 Tayyorlanmoqda → 🍔 Tayyor → 🛵 Yetkazilmoqda → 🏁 Yakunlandi
   (olib ketish: Tayyor → Yakunlandi)          ❌ Bekor qilish: faqat ADMIN_IDS
```

- Har bir holat o'zgarganda guruhdagi xabar yangilanadi va mijozga shaxsiy xabar boradi.
- Oshpazlar guruhida mijozning telefoni va manzili **ko'rsatilmaydi**; ular faqat kuryerlar xabarida chiqadi.
- Ikki xodim bir vaqtda bossa, faqat bittasi o'tadi (atomik yangilash); ikkinchisiga ogohlantirish chiqadi.
- Narxni server o'zi hisoblaydi, mijoz yuborgan narxlarga ishonilmaydi.
- Mijozga xabar yuborish uchun u botni kamida bir marta ochgan bo'lishi kerak (Mini App bot orqali ochilsa, shunday bo'ladi).

## Xavfsizlik

- Mini App so'rovlari `Authorization: tma <initData>` bilan keladi va bot tokeni orqali HMAC bilan tekshiriladi (24 soatdan eski bo'lsa rad etiladi).
- Admin API faqat `ADMIN_IDS` dagi foydalanuvchilarga (yoki `ADMIN_TOKEN` ga) ochiq.
- `.env` va `*.db` fayllari gitga qo'shilmaydi.
- `ADMIN_TOKEN` ni productionda ishlatmasangiz, bo'sh qoldiring.

## API

| Yo'l | Kim | Tavsif |
|------|-----|--------|
| `GET /api/menu` | hamma | Faol mahsulotlar va yetkazish narxi |
| `POST /api/orders` | mijoz | `{items:[{id,qty}], type, address, phone, comment}` |
| `GET /api/my-orders` | mijoz | Oxirgi 20 buyurtma va holatlari |
| `GET /api/admin/orders?status=active\|all\|<holat>` | admin | Buyurtmalar |
| `POST /api/admin/orders/:id/status` | admin | `{status}` |
| `GET/POST/PUT/DELETE /api/admin/products` | admin | Menyu boshqaruvi |
| `PUT /api/admin/settings` | admin | `{deliveryFee}` |
| `GET /api/admin/stats` | admin | Bugungi buyurtma va tushum |

## Keyingi qadamlar (hozircha yo'q)

- Click/Payme orqali to'lov
- Promokodlar (frontendda `BURGERIX` ko'rsatilgan, lekin hali hisoblanmaydi)
- Rasm yuklash (hozir rasm URL orqali beriladi)
- Webhook rejimi (hozir long polling)
- Buyurtma 3 daqiqa qabul qilinmasa, guruhga eslatma
