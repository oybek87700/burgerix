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

    // Backend ulangan: buyurtma serverga yuboriladi (narxni server o'zi hisoblaydi)
    if (API_URL) {
        if (userPhone.replace(/\D/g, "").length < 9) {
            locationModal.classList.add("open");
            notify("Iltimos, telefon raqamingizni kiriting");
            return;
        }

        checkoutBtn.disabled = true;
        try {
            await apiFetch("/api/orders", {
                method: "POST",
                body: JSON.stringify({
                    items: cart.map(i => ({ id: i.id, qty: i.qty })),
                    type: orderType,
                    address: userAddress,
                    phone: userPhone,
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
    window.scrollTo(0, 0);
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
document.getElementById("locationBtn").addEventListener("click", () => locationModal.classList.add("open"));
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

// Dastlabki ishga tushirish
refreshUI();
renderOrders();
loadMenu();

// Buyurtmalar sahifasi ochiq bo'lsa, holatlar vaqti-vaqti bilan yangilanib turadi
setInterval(() => {
    if (API_URL && document.getElementById("tab-orders").classList.contains("active")) renderOrders();
}, 15000);
