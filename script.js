// Telegram WebApp obyektini ishga tushirish
const tg = window.Telegram ? window.Telegram.WebApp : null;

if (tg) {
    tg.ready();
    tg.expand(); // Mini App'ni to'liq ekranga ochish

    // Foydalanuvchi ismini Telegram profilidan olish
    const user = tg.initDataUnsafe?.user;
    if (user && user.first_name) {
        document.getElementById("tgUserName").textContent = `Salom, ${user.first_name}!`;
    }

    // Telegram MainButton sozlamalari
    tg.MainButton.setParams({
        color: "#FF5500",
        text_color: "#FFFFFF"
    });

    // Telegram MainButton bosilganda buyurtmani botga yuborish
    tg.MainButton.onClick(() => {
        submitOrderToTelegram();
    });
}

// Mahsulotlar bazasi
const products = [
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
let activeCategory = "all";
let activeTag = null;
let orderType = "delivery";
let userAddress = "Toshkent";
let userPhone = "";

const productsGrid = document.getElementById("productsGrid");

// Mahsulotlarni chiqarish
function renderProducts() {
    const filtered = products.filter(item => {
        const matchCat = activeCategory === "all" || item.category === activeCategory;
        const matchTag = !activeTag || item.tags.includes(activeTag);
        return matchCat && matchTag;
    });

    productsGrid.innerHTML = filtered.map(product => {
        const badges = product.tags.map(tag => {
            if (tag === "new") return `<span class="badge badge-new">Yangi</span>`;
            if (tag === "spicy") return `<span class="badge badge-spicy">Achchiq</span>`;
            if (tag === "cheese") return `<span class="badge badge-cheese">Pishloqli</span>`;
            return "";
        }).join("");

        return `
            <div class="product-card">
                <div class="card-badges">${badges}</div>
                <img src="${product.image}" alt="${product.name}" class="product-img">
                <div class="product-info">
                    <h3 class="product-title">${product.name}</h3>
                    <p class="product-desc">${product.desc}</p>
                    <span class="product-price">${product.price.toLocaleString()} so'm</span>
                    <button class="add-btn" onclick="addToCart(${product.id})">+ Qo'shish</button>
                </div>
            </div>
        `;
    }).join("");
}

// Savatga qo'shish + Telegram Haptic Feedback (tebranish)
function addToCart(id) {
    if (tg && tg.HapticFeedback) {
        tg.HapticFeedback.impactOccurred("light");
    }

    const product = products.find(p => p.id === id);
    const existing = cart.find(i => i.id === id);

    if (existing) {
        existing.qty += 1;
    } else {
        cart.push({ ...product, qty: 1 });
    }
    updateCartUI();
}

function changeQty(id, delta) {
    if (tg && tg.HapticFeedback) {
        tg.HapticFeedback.selectionChanged();
    }

    const item = cart.find(i => i.id === id);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) {
        cart = cart.filter(i => i.id !== id);
    }
    updateCartUI();
}

function updateCartUI() {
    const totalItems = cart.reduce((sum, i) => sum + i.qty, 0);
    const totalPrice = cart.reduce((sum, i) => sum + (i.price * i.qty), 0);

    document.getElementById("cartCount").textContent = totalItems;
    document.getElementById("cartTotal").textContent = `${totalPrice.toLocaleString()} so'm`;

    const container = document.getElementById("cartItemsContainer");
    if (cart.length === 0) {
        container.innerHTML = `<p style="text-align:center; color:#64748B; padding:25px 0;">Savatingiz bo'sh</p>`;
        if (tg) tg.MainButton.hide();
    } else {
        container.innerHTML = cart.map(item => `
            <div class="cart-item">
                <div>
                    <strong style="font-size:14px;">${item.name}</strong>
                    <div style="font-size:12px; color:#64748B;">${(item.price * item.qty).toLocaleString()} so'm</div>
                </div>
                <div class="cart-item-controls">
                    <button class="qty-btn" onclick="changeQty(${item.id}, -1)">-</button>
                    <strong>${item.qty}</strong>
                    <button class="qty-btn" onclick="changeQty(${item.id}, 1)">+</button>
                </div>
            </div>
        `).join("");

        // Telegram pastki asosiy tugmasini ko'rsatish
        if (tg) {
            tg.MainButton.setText(`Buyurtma berish • ${totalPrice.toLocaleString()} so'm`);
            tg.MainButton.show();
        }
    }
}

// Buyurtmani Telegram botga uzatish funksiyasi
function submitOrderToTelegram() {
    if (cart.length === 0) return;

    const orderData = {
        order_type: orderType,
        address: userAddress,
        phone: userPhone,
        items: cart.map(i => ({ name: i.name, qty: i.qty, price: i.price })),
        total: cart.reduce((sum, i) => sum + (i.price * i.qty), 0)
    };

    if (tg && tg.initData) {
        // Telegram botga JSON ma'lumot yuborish (KeyboardButton web_app orqali ochilganda)
        tg.sendData(JSON.stringify(orderData));
    } else {
        // Brauzerda yoki Inline tugma orqali ochilganda
        alert(`Buyurtma tayyor!\nManzil: ${userAddress}\nJami: ${orderData.total.toLocaleString()} so'm`);
        cart = [];
        updateCartUI();
        closeCart();
    }
}

// Kategoriya va teglar
document.querySelectorAll(".cat-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".cat-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeCategory = btn.dataset.category;
        renderProducts();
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
        renderProducts();
    });
});

// Yetkazish / Olib ketish
document.querySelectorAll(".toggle-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".toggle-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        orderType = btn.dataset.type;
    });
});

// Savatni ochish/yopish
const cartSheet = document.getElementById("cartSheet");
const cartOverlay = document.getElementById("cartOverlay");

document.getElementById("openCartBtn").addEventListener("click", () => {
    cartSheet.classList.add("open");
    cartOverlay.classList.add("open");
});

function closeCart() {
    cartSheet.classList.remove("open");
    cartOverlay.classList.remove("open");
}

document.getElementById("closeCartBtn").addEventListener("click", closeCart);
cartOverlay.addEventListener("click", closeCart);
document.getElementById("fallbackCheckoutBtn").addEventListener("click", submitOrderToTelegram);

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
    locationModal.classList.remove("open");
});

// Telegram ichida "Buyurtmani tasdiqlash" zaxira tugmasini yashirish (chunki MainButton bor)
if (tg && tg.initData) {
    document.getElementById("fallbackCheckoutBtn").style.display = "none";
}

renderProducts();
updateCartUI();
