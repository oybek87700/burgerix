// Backend (server/) manzili.
//
// - Sayt backend serverning o'zidan ochilsa (tunnel yoki VPS), manzil avtomatik aniqlanadi,
//   hech narsa yozish shart emas.
// - Sayt GitHub Pages'da turgan bo'lsa, serveringiz manzilini shu yerga yozing,
//   masalan "https://api.burgerix.uz". Bo'sh qolsa, ilova eski rejimda ishlaydi
//   (buyurtmalar faqat shu qurilmada saqlanadi, oshpazlarga bormaydi).
const EXPLICIT_API = "";

const servedByBackend =
    /^https?:$/.test(location.protocol) && !location.hostname.endsWith("github.io");
window.BURGERIX_API = EXPLICIT_API || (servedByBackend ? location.origin : "");
