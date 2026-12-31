const tg = window.Telegram ? window.Telegram.WebApp : null;

// Backend manzili config.js da. Bo'sh bo'lsa, ilova eski (faqat qurilmada saqlanadigan) rejimda ishlaydi.
const API_URL = (window.BURGERIX_API || "").replace(/\/$/, "");

async function apiFetch(path, options = {}) {
    const headers = { "Content-Type": "application/json" };
    if (tg && tg.initData) headers["Authorization"] = `tma ${tg.initData}`;
    const res = await fetch(`${API_URL}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Xatolik yuz berdi");
    return data;
}

function notify(message) {
    if (tg && tg.showAlert && tg.initData) tg.showAlert(message);
    else alert(message);
}

function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

if (tg) {
    tg.ready();
    tg.expand();

    const user = tg.initDataUnsafe?.user;
    if (user) {
        document.getElementById("tgUserName").textContent = `Salom, ${user.first_name}!`;
        document.getElementById("profileName").textContent = `${user.first_name} ${user.last_name || ""}`.trim();
        if (user.username) {
            document.getElementById("profileUsername").textContent = `@${user.username}`;
        }
    }
}

// ================= SILLIQ SKROLL (Lenis) va SEKIN ANIMATSIYALAR (GSAP) =================
// Animatsiyalar kam va sekin: sahifa almashganda, birinchi ochilganda va qadamlar almashganda.
// Kutubxonalar yuklanmasa yoki foydalanuvchi "harakatni kamaytirish"ni yoqsa, hammasi shunchaki o'chadi.
const reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const hasGsap = typeof gsap !== "undefined" && !reduceMotion;

let lenis = null;
if (typeof Lenis !== "undefined" && !reduceMotion) {
    lenis = new Lenis({ lerp: 0.07, smoothWheel: true, wheelMultiplier: 0.8 });
    if (typeof gsap !== "undefined") {
        gsap.ticker.add((time) => lenis.raf(time * 1000));
        gsap.ticker.lagSmoothing(0);
    } else {
        const raf = (time) => { lenis.raf(time); requestAnimationFrame(raf); };
        requestAnimationFrame(raf);
    }
}

const motion = {
    fadeIn(target, duration = 0.9, y = 14) {
        if (!hasGsap || !target) return;
        gsap.fromTo(target, { opacity: 0, y }, { opacity: 1, y: 0, duration, ease: "power2.out", clearProps: "opacity,transform" });
    },
    stagger(targets, duration = 0.9, each = 0.1) {
        if (!hasGsap || !targets || !targets.length) return;
        gsap.fromTo(targets, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration, ease: "power2.out", stagger: each, clearProps: "opacity,transform" });
    }
};

function animateGrid(gridId) {
    motion.stagger(document.querySelectorAll(`#${gridId} .product-card`));
}

function scrollToTop() {
    if (lenis) lenis.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
}

// Tillar lug'ati (Default: O'zbekcha Lotin)
const translations = {
    uz: {
        delivery: "🛵 Yetkazish",
        takeaway: "🛍 Olib ketish",
        promo_title: "Birinchi buyurtmaga -20%",
        popular_title: "🔥 Mashhur taomlar",
        see_all: "Barchasi →",
        cat_all: "Barchasi",
        cat_beef: "Mol go'shtli",
        cat_chicken: "Tovuq go'shtli",
        cat_combo: "Kombo Set",
        cat_snacks: "Sneklar",
        cat_drinks: "Ichimliklar",
        tag_spicy: "🌶 Achchiq",
        tag_cheese: "🧀 Pishloqli",
        tag_new: "✨ Yangi",
        nav_home: "Asosiy",
        nav_menu: "Menyu",
        nav_cart: "Savat",
        nav_orders: "Buyurtmalarim",
        add_btn: "+ Qo'shish",
        lang_label: "Ilova tili",
        theme_label: "Mavzu (Kunduz / Tun)",
        my_address: "Mening manzilim",
        delivery_type: "Buyurtma turi:",
        address_label: "Manzil:",
        total_label: "Jami summa:",
        order_btn: "Buyurtma berish",
        enter_address: "Manzilni kiriting",
        save_btn: "Saqlash"
    },
    ru: {
        delivery: "🛵 Доставка",
        takeaway: "🛍 Самовывоз",
        promo_title: "Скидка -20% на первый заказ",
        popular_title: "🔥 Популярные блюда",
        see_all: "Все →",
        cat_all: "Все",
        cat_beef: "Говядина",
        cat_chicken: "Курица",
        cat_combo: "Комбо Сеты",
        cat_snacks: "Снеки",
        cat_drinks: "Напитки",
        tag_spicy: "🌶 Острое",
        tag_cheese: "🧀 Сырное",
        tag_new: "✨ Новинка",
        nav_home: "Главная",
        nav_menu: "Меню",
        nav_cart: "Корзина",
        nav_orders: "Мои заказы",
        add_btn: "+ Добавить",
        lang_label: "Язык приложения",
        theme_label: "Тема (День / Ночь)",
        my_address: "Мой адрес",
        delivery_type: "Тип заказа:",
        address_label: "Адрес:",
        total_label: "Итого:",
        order_btn: "Оформить заказ",
        enter_address: "Введите адрес",
        save_btn: "Сохранить"
    },
    en: {
        delivery: "🛵 Delivery",
        takeaway: "🛍 Takeaway",
        promo_title: "-20% off first order",
        popular_title: "🔥 Popular dishes",
        see_all: "See all →",
        cat_all: "All",
        cat_beef: "Beef",
        cat_chicken: "Chicken",
        cat_combo: "Combo Sets",
        cat_snacks: "Snacks",
        cat_drinks: "Drinks",
        tag_spicy: "🌶 Spicy",
        tag_cheese: "🧀 Cheesy",
        tag_new: "✨ New",
        nav_home: "Home",
        nav_menu: "Menu",
        nav_cart: "Cart",
        nav_orders: "My Orders",
        add_btn: "+ Add",
        lang_label: "App Language",
        theme_label: "Theme (Day / Night)",
        my_address: "My Address",
        delivery_type: "Order type:",
        address_label: "Address:",
        total_label: "Total:",
        order_btn: "Place Order",
        enter_address: "Enter address",
        save_btn: "Save"
    }
};

let currentLang = "uz";
let isDarkMode = false;

// Mahsulotlar (backend ulangan bo'lsa, loadMenu() ularni serverdan almashtiradi)
let products = [
    {
        id: 1,
        name: "BurgeriX Signature",
        category: "beef",
        tags: ["new", "cheese"],
        price: 42000,
        desc: "Ikki qavatli mol go'shti, chedder pishlog'i va maxsus sous.",
        image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=500&q=80"
    },
    {
        id: 2,
        name: "Chili Diablo",
        category: "beef",
        tags: ["spicy"],
        price: 39000,
        desc: "Mol go'shti, achchiq xalapenyo va chili sous.",
        image: "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=500&q=80"
    },
    {
        id: 3,
        name: "Crispy Chicken",
        category: "chicken",
        tags: ["new"],
        price: 34000,
        desc: "Qarsildoq tovuq filesi, aysberg va sarimsoqli sous.",
        image: "https://images.unsplash.com/photo-1615297928064-24977384d0da?auto=format&fit=crop&w=500&q=80"
    },
    {
        id: 4,
        name: "Double Cheese",
        category: "chicken",
        tags: ["cheese"],
        price: 37000,
        desc: "Tovuq kotleti va ikki hissa eritilgan chedder.",
        image: "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=500&q=80"
    },
    {
        id: 5,
        name: "Maxi Kombo",
        category: "combo",
        tags: ["new", "cheese"],
        price: 58000,
        desc: "Signature Burger + Fri + Cola 0.4L + sous.",
        image: "https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=500&q=80"
    },
    {
        id: 6,
        name: "Talaba Set",
        category: "combo",
        tags: [],
        price: 44000,
        desc: "Crispy Chicken + Fri + Cola 0.3L.",
        image: "https://images.unsplash.com/photo-1561758033-d89a9ad46330?auto=format&fit=crop&w=500&q=80"
    },
    {
        id: 7,
        name: "Kartoshka Fri",
        category: "snacks",
        tags: [],
        price: 18000,
        desc: "Oltin rangli qarsildoq kartoshka fri.",
        image: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=500&q=80"
    },
    {
        id: 8,
        name: "Moxito 0.5L",
        category: "drinks",
        tags: ["new"],
        price: 16000,
        desc: "Yalpiz va laymli muzdek ichimlik.",
        image: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=500&q=80"
    }
];

let cart = [];
let ordersHistory = JSON.parse(localStorage.getItem("burgerix_orders") || "[]");
let activeCategory = "all";
let activeTag = null;
let orderType = "delivery";
let userAddress = "Toshkent";
let userPhone = "";

// Kartochka HTML generatsiyasi (+ Qo'shish yoki - [son] +)
function createProductCardHTML(product) {
    const inCart = cart.find(i => i.id === product.id);
    const badges = product.tags.map(tag => {
        if (tag === "new") return `<span class="badge badge-new">Yangi</span>`;
        if (tag === "spicy") return `<span class="badge badge-spicy">Achchiq</span>`;
        if (tag === "cheese") return `<span class="badge badge-cheese">Pishloqli</span>`;
        return "";
    }).join("");

    const actionControl = inCart
        ? `<div class="card-counter">
               <button onclick="changeQty(${product.id}, -1)">−</button>
               <span>${inCart.qty}</span>
               <button onclick="changeQty(${product.id}, 1)">+</button>
           </div>`
        : `<button class="add-btn" onclick="addToCart(${product.id})">${translations[currentLang].add_btn}</button>`;

    return `
        <div class="product-card">
            <div class="card-badges">${badges}</div>
            <img src="${product.image}" alt="${product.name}" class="product-img">
            <div class="product-info">
                <h3 class="product-title">${product.name}</h3>
                <p class="product-desc">${product.desc}</p>
                <span class="product-price">${product.price.toLocaleString()} so'm</span>
                ${actionControl}
            </div>
        </div>
    `;
}

// Barcha mahsulot gridlarini yangilash
function renderAllGrids() {
    // 1. Asosiy sahifa (dastlabki 4 ta mashhur taom)
    const homeGrid = document.getElementById("homeProductsGrid");
    homeGrid.innerHTML = products.slice(0, 4).map(createProductCardHTML).join("");

    // 2. Menyu sahifasi (filtrlangan)
    const filtered = products.filter(item => {
        const matchCat = activeCategory === "all" || item.category === activeCategory;
        const matchTag = !activeTag || item.tags.includes(activeTag);
        return matchCat && matchTag;
    });
    const menuGrid = document.getElementById("menuProductsGrid");
    menuGrid.innerHTML = filtered.map(createProductCardHTML).join("");
}

// Savatga qo'shish va miqdorni o'zgartirish
function addToCart(id) {
    if (tg?.HapticFeedback) tg.HapticFeedback.impactOccurred("light");
    const product = products.find(p => p.id === id);
    cart.push({ ...product, qty: 1 });
    refreshUI();
}

function changeQty(id, delta) {
    if (tg?.HapticFeedback) tg.HapticFeedback.selectionChanged();
    const item = cart.find(i => i.id === id);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) {
        cart = cart.filter(i => i.id !== id);
    }
    refreshUI();
}

function refreshUI() {
    renderAllGrids();
    updateCartPage();
}

// Savat sahifasini yangilash
function updateCartPage() {
    const totalItems = cart.reduce((sum, i) => sum + i.qty, 0);
    const totalPrice = cart.reduce((sum, i) => sum + (i.price * i.qty), 0);

    document.getElementById("navCartBadge").textContent = totalItems;
    document.getElementById("cartTotal").textContent = `${totalPrice.toLocaleString()} so'm`;
    document.getElementById("summaryAddress").textContent = userAddress;
    document.getElementById("summaryOrderType").textContent = orderType === "delivery" ? "Yetkazish" : "Olib ketish";

    const container = document.getElementById("cartItemsContainer");
    const summaryCard = document.getElementById("cartSummaryCard");

    if (cart.length === 0) {
        container.innerHTML = `<p style="text-align:center; color:var(--hint-color); padding:40px 0;">Savatingiz hozircha bo'sh 🍔</p>`;
        summaryCard.style.display = "none";
    } else {
        summaryCard.style.display = "block";
        container.innerHTML = cart.map(item => `
            <div class="cart-item-card">
                <div>
                    <strong style="font-size:14px;">${item.name}</strong>
                    <div style="font-size:12px; color:var(--hint-color);">${(item.price * item.qty).toLocaleString()} so'm</div>
                </div>
                <div class="card-counter" style="width:96px; height:32px;">
                    <button onclick="changeQty(${item.id}, -1)" style="width:24px; height:24px;">−</button>
                    <span>${item.qty}</span>
                    <button onclick="changeQty(${item.id}, 1)" style="width:24px; height:24px;">+</button>
                </div>
            </div>
        `).join("");
    }
}

// Menyuni serverdan yuklash
async function loadMenu() {
    if (!API_URL) return;
    try {
        const data = await apiFetch("/api/menu");
        if (Array.isArray(data.products) && data.products.length) {
            products = data.products;
            // Menyudan olib tashlangan mahsulotlarni savatdan ham olib tashlaymiz
            cart = cart.filter(i => products.some(p => p.id === i.id));
            refreshUI();
        }
    } catch (err) {
        console.warn("Menyuni yuklab bo'lmadi, standart menyu ishlatiladi", err);
    }
}

const ORDER_STATUS_UZ = {
    new: "Yangi 🆕",
    accepted: "Qabul qilindi ✓",
    cooking: "Tayyorlanmoqda 👨‍🍳",
    ready: "Tayyor 🍔",
    delivering: "Yo'lda 🛵",
    done: "Yakunlandi 🏁",
    cancelled: "Bekor qilindi ❌"
};

// Buyurtmalar tarixini ko'rsatish
async function renderOrders() {
    const container = document.getElementById("ordersListContainer");
    let list = ordersHistory;

    if (API_URL && tg && tg.initData) {
        try {
            const remote = await apiFetch("/api/my-orders");
            list = remote.map(o => ({
                id: o.id,
                date: new Date(o.createdAt).toLocaleString("uz-UZ"),
                address: o.type === "delivery" ? o.address : "Olib ketish",
                itemsText: o.itemsText,
                total: o.total,
                status: o.status
            }));
        } catch (err) {
            console.warn("Buyurtmalarni yuklab bo'lmadi", err);
        }
    }

    if (list.length === 0) {
        container.innerHTML = `<p style="text-align:center; color:var(--hint-color); padding:40px 0;">Sizda hali buyurtmalar yo'q</p>`;
        return;
    }

    container.innerHTML = list.map(ord => `
        <div class="order-card" style="flex-direction:column; align-items:flex-start; gap:6px;">
            <div style="display:flex; justify-content:space-between; width:100%;">
                <strong>Buyurtma #${ord.id}</strong>
                <span style="color:var(--secondary); font-size:12px; font-weight:700;">${ORDER_STATUS_UZ[ord.status] || "Qabul qilindi ✓"}</span>
            </div>
            <div style="font-size:12px; color:var(--hint-color);">${escapeHtml(ord.date)} • ${escapeHtml(ord.address)}</div>
            <div style="font-size:13px;">${escapeHtml(ord.itemsText)}</div>
            <strong style="color:var(--primary); font-size:14px;">${ord.total.toLocaleString()} so'm</strong>
        </div>
    `).join("");
}

// Buyurtma berish
const checkoutBtn = document.getElementById("checkoutBtn");
checkoutBtn.addEventListener("click", async () => {
    if (cart.length === 0 || checkoutBtn.disabled) return;

    // Backend ulangan: buyurtma serverga yuboriladi (narxni, telefon va manzilni server o'zi profildan oladi)
    if (API_URL) {
        if (!profile || !profile.phone) {
            startOnboarding("full");
            return;
        }
        if (orderType === "delivery" && !profile.address) {
            notify("Yetkazib berish uchun manzilni tasdiqlang");
            startOnboarding("address");
            return;
        }

        checkoutBtn.disabled = true;
        try {
            await apiFetch("/api/orders", {
                method: "POST",
                body: JSON.stringify({
                    items: cart.map(i => ({ id: i.id, qty: i.qty })),
                    type: orderType,
                    comment: document.getElementById("commentInput").value.trim()
                })
            });
            if (tg?.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
            cart = [];
            document.getElementById("commentInput").value = "";
            refreshUI();
            await renderOrders();
            switchTab("orders");
        } catch (err) {
            notify(err.message);
        } finally {
            checkoutBtn.disabled = false;
        }
        return;
    }

    // Eski rejim (backend yo'q): faqat shu qurilmada saqlanadi
    const total = cart.reduce((sum, i) => sum + (i.price * i.qty), 0);
    const newOrder = {
        id: Math.floor(1000 + Math.random() * 9000),
        date: new Date().toLocaleString("uz-UZ"),
        address: userAddress,
        itemsText: cart.map(i => `${i.name} (${i.qty}x)`).join(", "),
        total: total
    };

    ordersHistory.unshift(newOrder);
    localStorage.setItem("burgerix_orders", JSON.stringify(ordersHistory));

    if (tg && tg.initData) {
        tg.sendData(JSON.stringify(newOrder));
    } else {
        alert("Buyurtmangiz qabul qilindi!");
    }

    cart = [];
    refreshUI();
    renderOrders();
    switchTab("orders");
});

// Bo'limlar (Tablar) o'rtasida almashish
function switchTab(tabName) {
    document.querySelectorAll(".tab-view").forEach(v => v.classList.remove("active"));
    document.getElementById(`tab-${tabName}`).classList.add("active");

    document.querySelectorAll(".nav-item").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.tab === tabName);
    });

    const profileBtn = document.getElementById("profileCircleBtn");
    profileBtn.classList.toggle("active", tabName === "profile");

    if (tabName === "orders") renderOrders();
    scrollToTop();

    // Sekin animatsiya: menyu sahifalarida kartochkalar birin-ketin, qolganlarida sahifa o'zi
    if (tabName === "home") animateGrid("homeProductsGrid");
    else if (tabName === "menu") animateGrid("menuProductsGrid");
    else motion.fadeIn(document.querySelector(`#tab-${tabName} .page-container`), 0.8, 10);
}

// KUNDUZ VA TUN REJIMI
function toggleTheme() {
    isDarkMode = !isDarkMode;
    document.body.classList.toggle("dark-theme", isDarkMode);
    document.body.classList.toggle("light-theme", !isDarkMode);

    const icon = document.getElementById("themeIcon");
    const profileBtn = document.getElementById("profileThemeBtn");
    if (isDarkMode) {
        icon.className = "fa-solid fa-sun";
        profileBtn.textContent = "Tungi rejim 🌙";
    } else {
        icon.className = "fa-solid fa-moon";
        profileBtn.textContent = "Kunduzgi ☀️";
    }
}

document.getElementById("themeToggleBtn").addEventListener("click", toggleTheme);
document.getElementById("profileThemeBtn").addEventListener("click", toggleTheme);

// TILNI O'ZGARTIRISH (Profil ichida, default: uz)
document.getElementById("langSelect").addEventListener("change", (e) => {
    currentLang = e.target.value;
    document.querySelectorAll("[data-i18n]").forEach(el => {
        const key = el.dataset.i18n;
        if (translations[currentLang][key]) {
            el.textContent = translations[currentLang][key];
        }
    });
    renderAllGrids();
});

// Kategoriya va teg filtrlar
document.querySelectorAll(".cat-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".cat-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeCategory = btn.dataset.category;
        renderAllGrids();
    });
});

document.querySelectorAll(".tag-filter").forEach(btn => {
    btn.addEventListener("click", () => {
        if (activeTag === btn.dataset.tag) {
            activeTag = null;
            btn.classList.remove("active");
        } else {
            document.querySelectorAll(".tag-filter").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            activeTag = btn.dataset.tag;
        }
        renderAllGrids();
    });
});

// Yetkazish / Olib ketish
document.querySelectorAll(".toggle-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".toggle-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        orderType = btn.dataset.type;
        updateCartPage();
    });
});

// Manzil modali
const locationModal = document.getElementById("locationModal");

// Backend ulangan bo'lsa manzil onboarding oynasida (joylashuv orqali) o'zgaradi, aks holda eski oyna ochiladi
function openAddressEditor() {
    if (API_URL && tg && tg.initData && profile) startOnboarding("address");
    else locationModal.classList.add("open");
}

function openPhoneEditor() {
    if (API_URL && tg && tg.initData && profile) startOnboarding("phone");
    else locationModal.classList.add("open");
}

document.getElementById("locationBtn").addEventListener("click", openAddressEditor);
document.getElementById("closeModalBtn").addEventListener("click", () => locationModal.classList.remove("open"));

document.getElementById("saveAddressBtn").addEventListener("click", () => {
    const city = document.getElementById("citySelect").value;
    const addr = document.getElementById("addressInput").value.trim();
    userPhone = document.getElementById("phoneInput").value.trim();
    userAddress = addr ? `${city}, ${addr}` : city;
    document.getElementById("selectedRegion").textContent = userAddress;
    document.getElementById("profileAddressPreview").textContent = `${userAddress} ›`;
    locationModal.classList.remove("open");
    updateCartPage();
});

// ================= BIRINCHI KIRISH: telefon → tasdiq → joylashuv → manzil =================
// Faqat backend ulangan va Telegram ichida ochilganda ishlaydi.
let profile = null;
const obRoot = document.getElementById("onboarding");
const obEl = (id) => document.getElementById(id);
const ob = { flow: "full", candidate: "", geo: null, poll: null, pollUntil: 0 };

function fmtPhone(p) {
    const m = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(p || "");
    return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : (p || "");
}

// Serverdagi normalizePhone bilan bir xil qoida: 9 xonali raqamga 998 qo'shiladi, 11-15 raqam bo'lishi kerak
function normalizePhoneClient(value) {
    let d = String(value || "").replace(/\D/g, "");
    if (d.length === 9) d = "998" + d;
    return d.length >= 11 && d.length <= 15 ? "+" + d : null;
}

function obShow(step) {
    obRoot.hidden = false;
    document.body.classList.add("ob-open");
    if (lenis) lenis.stop();

    obRoot.querySelectorAll(".ob-step").forEach(s => s.classList.toggle("active", s.dataset.step === step));
    const filled = { phone: 1, confirm: 2, other: 2, location: 3, address: 3 }[step] || 1;
    obRoot.querySelectorAll(".ob-progress span").forEach((dot, i) => dot.classList.toggle("on", i < filled));

    // Telefon birinchi marta majburiy; keyinroq profildan ochilganda yopish mumkin
    obEl("obClose").hidden = ob.flow === "full";
    motion.fadeIn(obRoot.querySelector(".ob-step.active"), 0.9, 14);
}

function obClose() {
    obStopPolling();
    obRoot.hidden = true;
    document.body.classList.remove("ob-open");
    if (lenis) lenis.start();
}

function applyProfile() {
    if (!profile) return;
    userPhone = profile.phone || "";
    userAddress = profile.address || "Manzil kiritilmagan";
    const short = profile.address
        ? (profile.address.length > 22 ? profile.address.slice(0, 22) + "…" : profile.address)
        : "Manzil";
    obEl("selectedRegion").textContent = short;
    obEl("profileAddressPreview").textContent = `${profile.address ? short : "Kiritilmagan"} ›`;
    obEl("profilePhonePreview").textContent = `${profile.phone ? fmtPhone(profile.phone) : "Kiritilmagan"} ›`;
    updateCartPage();
}

function obShowConfirm() {
    obEl("obNumber").textContent = fmtPhone(ob.candidate);
    obEl("obConfirmTitle").textContent = profile && ob.candidate === profile.tgPhone
        ? "Bu sizning raqamingizmi?"
        : "Bu raqam to'g'rimi?";
    obShow("confirm");
}

function obShowLocation() {
    obEl("obLocationNote").textContent = profile && profile.address ? `Hozirgi manzil: ${profile.address}` : "";
    obEl("obShareLocation").disabled = false;
    obShow("location");
}

function startOnboarding(flow = "full") {
    if (!profile) return;
    ob.flow = flow;

    if (flow === "address") return obShowLocation();

    if (flow === "phone") {
        if (!profile.tgPhone) return obShow("phone");
        ob.candidate = profile.phone || profile.tgPhone;
        return obShowConfirm();
    }

    // flow === "full": nima yetishmasa, shundan boshlanadi
    if (!profile.tgPhone) return obShow("phone");
    if (!profile.phone) {
        ob.candidate = profile.tgPhone;
        return obShowConfirm();
    }
    if (!profile.address) return obShowLocation();
}

// ---- 1. Telefonni Telegram orqali ulashish
function obStartPolling() {
    obStopPolling();
    ob.pollUntil = Date.now() + 90000;
    ob.poll = setInterval(obCheckContact, 1500);
}

function obStopPolling() {
    if (ob.poll) clearInterval(ob.poll);
    ob.poll = null;
}

function obContactTimedOut(message) {
    obStopPolling();
    obEl("obShareContact").disabled = false;
    obEl("obPhoneNote").textContent = message;
    obEl("obOpenBot").hidden = false;
}

async function obCheckContact() {
    if (obRoot.hidden || !obRoot.querySelector('.ob-step.active[data-step="phone"]')) return obStopPolling();
    if (Date.now() > ob.pollUntil) {
        return obContactTimedOut("Raqam hali kelmadi. Qayta urinib ko'ring yoki botga o'tib /start bosing.");
    }
    try {
        const me = await apiFetch("/api/me");
        if (me.tgPhone) {
            obStopPolling();
            profile = me;
            ob.candidate = me.tgPhone;
            obShowConfirm();
        }
    } catch (err) {
        // keyingi urinishda qayta tekshiriladi
    }
}

obEl("obShareContact").addEventListener("click", () => {
    const note = obEl("obPhoneNote");
    const supported = tg && typeof tg.requestContact === "function" &&
        (typeof tg.isVersionAtLeast !== "function" || tg.isVersionAtLeast("6.9"));

    if (!supported) {
        // Eski Telegram: botning o'zida "Raqamni ulashish" tugmasi bor
        note.textContent = "Telegram versiyangiz eski. Botga o'ting va «📱 Raqamni ulashish» tugmasini bosing, so'ng ilovaga qayting.";
        obEl("obOpenBot").hidden = false;
        obStartPolling();
        return;
    }

    obEl("obShareContact").disabled = true;
    note.textContent = "Telegram so'rovida «Ulashish» tugmasini bosing…";
    try {
        tg.requestContact(() => {});
    } catch (err) {
        console.warn("requestContact", err);
    }
    obStartPolling();
});

obEl("obOpenBot").addEventListener("click", () => { if (tg) tg.close(); });

if (tg && typeof tg.onEvent === "function") {
    tg.onEvent("contactRequested", (e) => {
        if (e && e.status === "cancelled") {
            obContactTimedOut("Raqam ulashilmadi. Davom etish uchun raqamingizni ulashing.");
            obEl("obOpenBot").hidden = true;
        }
    });
}

// Botdan qaytganda raqam allaqachon kelgan bo'lishi mumkin
document.addEventListener("visibilitychange", () => {
    if (!document.hidden && ob.poll) obCheckContact();
});

// ---- 2. Raqamni tasdiqlash yoki boshqasini kiritish
obEl("obConfirmYes").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
        profile = await apiFetch("/api/me/phone", { method: "POST", body: JSON.stringify({ phone: ob.candidate }) });
        applyProfile();
        if (ob.flow === "phone" || profile.address) obClose();
        else obShowLocation();
    } catch (err) {
        notify(err.message);
    } finally {
        btn.disabled = false;
    }
});

obEl("obConfirmNo").addEventListener("click", () => {
    obEl("obOtherInput").value = "";
    obEl("obOtherError").textContent = "";
    obShow("other");
});

obEl("obOtherNext").addEventListener("click", () => {
    const phone = normalizePhoneClient(obEl("obOtherInput").value);
    if (!phone) {
        obEl("obOtherError").textContent = "Raqam noto'g'ri. Masalan: +998 90 123 45 67";
        return;
    }
    obEl("obOtherError").textContent = "";
    ob.candidate = phone;
    obShowConfirm();
});

obEl("obOtherBack").addEventListener("click", () => {
    ob.candidate = (profile && (profile.phone || profile.tgPhone)) || "";
    if (ob.candidate) obShowConfirm();
    else obShow("phone");
});

// ---- 3. Joylashuvni olish (Telegram LocationManager, bo'lmasa brauzer geolokatsiyasi)
function locationViaTelegram() {
    return new Promise((resolve, reject) => {
        const lm = tg.LocationManager;
        lm.init(() => {
            if (!lm.isLocationAvailable) return reject(new Error("unavailable"));
            lm.getLocation((data) => {
                if (data) resolve({ lat: data.latitude, lon: data.longitude });
                else reject(new Error("denied"));
            });
        });
    });
}

function locationViaBrowser() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error("unavailable"));
        navigator.geolocation.getCurrentPosition(
            (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
            (err) => reject(new Error(err.code === 1 ? "denied" : "unavailable")),
            { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 }
        );
    });
}

async function getLocation() {
    let timer;
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), 30000); });
    const attempt = (async () => {
        if (tg && tg.LocationManager && typeof tg.LocationManager.init === "function") {
            try {
                return await locationViaTelegram();
            } catch (err) {
                if (err.message === "denied") throw err;
            }
        }
        return locationViaBrowser();
    })();
    try {
        return await Promise.race([attempt, timeout]);
    } finally {
        clearTimeout(timer);
    }
}

const LOCATION_ERRORS = {
    denied: "Joylashuvga ruxsat berilmadi. Telefon sozlamalarida ruxsat bering yoki manzilni qo'lda yozing.",
    unavailable: "Joylashuvni aniqlab bo'lmadi. Manzilni qo'lda yozishingiz mumkin.",
    timeout: "Joylashuv juda uzoq aniqlandi. Qayta urinib ko'ring yoki manzilni qo'lda yozing."
};

function obOpenAddress(text, detected) {
    obEl("obAddressInput").value = text || "";
    obEl("obAddressError").textContent = "";
    obEl("obAddressTitle").textContent = detected ? "Manzilingiz to'g'rimi?" : "Manzilingizni yozing";
    obEl("obAddressHint").textContent = detected
        ? "Joylashuvingiz bo'yicha aniqlandi. Kerak bo'lsa tahrirlang va uy, kvartira yoki mo'ljalni qo'shing."
        : "Ko'cha, uy raqami va mo'ljalni yozing.";
    obShow("address");
}

obEl("obShareLocation").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const note = obEl("obLocationNote");
    btn.disabled = true;
    note.textContent = "Joylashuv aniqlanmoqda…";
    try {
        const pos = await getLocation();
        note.textContent = "Manzil aniqlanmoqda…";
        const res = await apiFetch("/api/me/location", { method: "POST", body: JSON.stringify(pos) });
        ob.geo = { lat: res.lat, lon: res.lon };
        obOpenAddress(res.address, !!res.address);
        note.textContent = "";
    } catch (err) {
        note.textContent = LOCATION_ERRORS[err.message] || err.message;
    } finally {
        btn.disabled = false;
    }
});

obEl("obManualAddress").addEventListener("click", () => {
    ob.geo = null;
    obOpenAddress(profile && profile.address ? profile.address : "", false);
});

obEl("obSkipLocation").addEventListener("click", obClose);

// ---- 4. Manzilni tasdiqlash
obEl("obAddressYes").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const text = obEl("obAddressInput").value.trim();
    if (text.length < 5) {
        obEl("obAddressError").textContent = "Manzilni to'liq yozing";
        return;
    }
    btn.disabled = true;
    try {
        profile = await apiFetch("/api/me/address", {
            method: "PUT",
            body: JSON.stringify({ address: text, lat: ob.geo ? ob.geo.lat : null, lon: ob.geo ? ob.geo.lon : null })
        });
        if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
        applyProfile();
        obClose();
    } catch (err) {
        obEl("obAddressError").textContent = err.message;
    } finally {
        btn.disabled = false;
    }
});

obEl("obAddressRetry").addEventListener("click", obShowLocation);
obEl("obClose").addEventListener("click", obClose);

async function bootProfile() {
    if (!API_URL || !tg || !tg.initData) return;
    try {
        profile = await apiFetch("/api/me");
    } catch (err) {
        console.warn("Profilni yuklab bo'lmadi", err);
        return;
    }
    applyProfile();
    startOnboarding("full");
}

function introAnimation() {
    motion.fadeIn(document.querySelector(".tg-promo"), 1.2, 16);
    animateGrid("homeProductsGrid");
}

// Dastlabki ishga tushirish
refreshUI();
renderOrders();
bootProfile();
loadMenu().then(introAnimation);

// Buyurtmalar sahifasi ochiq bo'lsa, holatlar vaqti-vaqti bilan yangilanib turadi
setInterval(() => {
    if (API_URL && document.getElementById("tab-orders").classList.contains("active")) renderOrders();
}, 15000);
