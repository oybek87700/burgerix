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

## Bepul sinov: o'z kompyuteringizda + Cloudflare Tunnel

Server mijoz ilovasini (`/`) va admin panelni (`/admin/`) o'zi beradi, shuning uchun bitta manzil yetarli.
Kompyuter yoqiq va internetga ulangan bo'lishi kerak.

1. Node.js 20+ (nodejs.org), Git va `cloudflared` o'rnating
   (Windows: `winget install Cloudflare.cloudflared`, Mac: `brew install cloudflared`).
2. `git clone https://github.com/oybek87700/burgerix.git`, so'ng `cd burgerix/server && npm install`.
3. `cp .env.example .env` (Windows: `copy .env.example .env`).
4. **1-terminal:** `cloudflared tunnel --url http://localhost:3000`. Chiqqan `https://....trycloudflare.com` manzilni nusxalang.
5. `.env` ga yozing: `BOT_TOKEN`, `ADMIN_IDS`, `PUBLIC_URL` va `WEBAPP_URL` (ikkalasiga ham shu tunnel manzili).
6. **2-terminal:** `npm start`.
7. Guruhga botni admin qilib qo'shib `/chatid` yozing, ID ni `.env` ga `KITCHEN_CHAT_ID` qilib yozing va serverni qayta ishga tushiring.

Eslatma: bepul tunnel manzili har yoqilganda o'zgaradi. O'zgarsa, `.env` dagi `PUBLIC_URL` va `WEBAPP_URL` ni yangilab, serverni qayta ishga tushiring. Doimiy ishlash uchun VPS ishlating.

## Sozlash qadamlari

1. **Bot:** @BotFather da bot oching, tokenni `BOT_TOKEN` ga yozing.
2. **Oshpazlar guruhi:** Telegram'da guruh oching, botni qo'shing va **admin** qiling (xabarlarni tahrirlash uchun). Guruhda `/chatid` yozing, chiqqan manfiy sonni (`-100...`) `KITCHEN_CHAT_ID` ga yozing.
3. **Kuryerlar guruhi (ixtiyoriy):** xuddi shunday, `COURIER_CHAT_ID`. Bo'sh qolsa, yetkazish tugmalari oshpazlar guruhida chiqadi.
4. **Adminlar:** o'zingizning Telegram ID ingizni `ADMIN_IDS` ga yozing (ID ni @userinfobot dan bilish mumkin).
5. **Frontend:** repo ildizidagi `config.js` ga serveringiz manzilini yozing: `window.BURGERIX_API = "https://api.sizning-domen.uz";`
6. **Mini App:** `WEBAPP_URL` ga frontend manzilini yozing. Bot menyu tugmasi va `/start` shu manzilni ochadi.
7. **Admin panel:** botga `/admin` yozing (faqat `ADMIN_IDS` dagilarga ishlaydi) yoki brauzerda `PUBLIC_URL/admin/` ni oching (`ADMIN_TOKEN` kerak).

## Mijoz birinchi marta kirganda (onboarding)

Mini App ochilganda mijoz 4 qadamdan o'tadi (bir marta; keyin profil sahifasidan o'zgartirish mumkin):

1. **Telefonni ulashish:** «📱 Raqamni ulashish» tugmasi Telegram'ning o'z so'rovini ochadi, raqam botga kontakt sifatida keladi.
   Telegram eski bo'lsa, botga o'tib `/start` bosiladi va bot «Raqamni ulashish» tugmasini beradi.
   Faqat o'zining kontakti qabul qilinadi (boshqa odamniki rad etiladi).
2. **Tasdiqlash:** raqam ekranda ko'rsatiladi, «Bu sizning raqamingizmi?». «Yo'q» bo'lsa, boshqa raqam kiritiladi va yana tasdiqlanadi.
3. **Joylashuv:** «📍 Joylashuvni ulashish» (Telegram LocationManager, bo'lmasa brauzer geolokatsiyasi). Ruxsat berilmasa, manzilni qo'lda yozish mumkin.
4. **Manzil:** koordinatadan matnli manzil topiladi (OpenStreetMap Nominatim), mijoz uni tahrirlab tasdiqlaydi.

Buyurtmada telefon va manzil har doim shu tasdiqlangan profildan olinadi (so'rov ichidagi qiymatlarga ishonilmaydi).
Kuryerlar xabarida manzil bilan birga Google/Yandex xarita havolasi chiqadi.

> Joylashuv xizmatini almashtirish kerak bo'lsa, `.env` ga `GEOCODER_URL` yozing (standart: `https://nominatim.openstreetmap.org`).
> Nominatim bepul, lekin soniyasiga 1 so'rov chegarasi bor; katta oqim uchun o'z xizmatingizni ulang.

## Admin (direktor) oynasi

`ADMIN_IDS` dagi foydalanuvchi botga `/start` yoki istalgan xabar yozsa, bugungi qisqa hisobot va **«🛠 Boshqaruv paneli»** tugmasi chiqadi.
Bu foydalanuvchilar uchun bot menyu tugmasi ham to'g'ridan-to'g'ri panelni ochadi (ular botni kamida bir marta ochgan bo'lishi kerak).
Panel bo'limlari: Boshqaruv (tushum, 7 kunlik grafik, eng ko'p sotilganlar), Buyurtmalar, Menyu, Mijozlar, Sozlamalar.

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
| `GET /api/me` | mijoz | Profil: `tgPhone`, `phone`, `address` |
| `POST /api/me/phone` | mijoz | `{phone}`: raqamni tasdiqlash (avval botga kontakt kelgan bo'lishi shart) |
| `POST /api/me/location` | mijoz | `{lat, lon}`: koordinatadan manzil matni (saqlamaydi) |
| `PUT /api/me/address` | mijoz | `{address, lat, lon}`: manzilni tasdiqlab saqlash |
| `POST /api/orders` | mijoz | `{items:[{id,qty}], type, comment}`: telefon va manzil profildan olinadi |
| `GET /api/my-orders` | mijoz | Oxirgi 20 buyurtma va holatlari |
| `GET /api/admin/orders?status=active\|all\|<holat>` | admin | Buyurtmalar |
| `POST /api/admin/orders/:id/status` | admin | `{status}` |
| `GET/POST/PUT/DELETE /api/admin/products` | admin | Menyu boshqaruvi |
| `PUT /api/admin/settings` | admin | `{deliveryFee}` |
| `GET /api/admin/stats` | admin | Bugungi tushum, 7 kunlik qator, eng ko'p sotilganlar |
| `GET /api/admin/customers` | admin | Mijozlar, buyurtma soni va jami summa |
| `GET /api/admin/info` | admin | Bot va guruhlar ulanganmi |

## Keyingi qadamlar (hozircha yo'q)

- Click/Payme orqali to'lov
- Promokodlar (frontendda `BURGERIX` ko'rsatilgan, lekin hali hisoblanmaydi)
- Rasm yuklash (hozir rasm URL orqali beriladi)
- Onboarding matnlari hozircha faqat o'zbekcha
- Webhook rejimi (hozir long polling)
- Buyurtma 3 daqiqa qabul qilinmasa, guruhga eslatma
