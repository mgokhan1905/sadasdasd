// Ürün verileri (örnek)
const PRODUCTS = [
  { id: 1, name: "Premium Yetişkin Köpek Maması 15 kg", cat: "kopek", emoji: "🦴", bg: "#ffe8d6", price: 1249.9, old: 1499.9, rating: 4.8, reviews: 312, tag: "İndirim" },
  { id: 2, name: "Tahıl İçermeyen Kedi Maması 7 kg", cat: "kedi", emoji: "🐟", bg: "#e3f2fd", price: 899.9, rating: 4.9, reviews: 451, tag: "Çok Satan" },
  { id: 3, name: "Peluş Kedi Yatağı", cat: "kedi", emoji: "🛏️", bg: "#fce4ec", price: 459.0, rating: 4.7, reviews: 98 },
  { id: 4, name: "Ayarlanabilir Köpek Tasması", cat: "kopek", emoji: "🦮", bg: "#e8f5e9", price: 249.5, rating: 4.6, reviews: 187 },
  { id: 5, name: "Muhabbet Kuşu Kafesi (Büyük)", cat: "kus", emoji: "🦜", bg: "#fff8e1", price: 1150.0, rating: 4.5, reviews: 64, tag: "Yeni" },
  { id: 6, name: "Karışık Kuş Yemi 1 kg", cat: "kus", emoji: "🌾", bg: "#f1f8e9", price: 89.9, rating: 4.8, reviews: 220 },
  { id: 7, name: "60 L Başlangıç Akvaryum Seti", cat: "balik", emoji: "🐠", bg: "#e0f7fa", price: 2399.0, old: 2799.0, rating: 4.7, reviews: 76, tag: "İndirim" },
  { id: 8, name: "Tropikal Balık Yemi 250 ml", cat: "balik", emoji: "🫧", bg: "#e1f5fe", price: 119.9, rating: 4.6, reviews: 143 },
  { id: 9, name: "Hamster Oyun Tekerleği", cat: "kemirgen", emoji: "🐹", bg: "#fff3e0", price: 179.0, rating: 4.4, reviews: 52 },
  { id: 10, name: "Doğal Tavşan Samanı 1 kg", cat: "kemirgen", emoji: "🥕", bg: "#fbe9e7", price: 99.9, rating: 4.7, reviews: 88 },
  { id: 11, name: "Kedi Tırmalama Tahtası", cat: "kedi", emoji: "🧶", bg: "#f3e5f5", price: 599.0, old: 699.0, rating: 4.8, reviews: 265, tag: "İndirim" },
  { id: 12, name: "Kauçuk Köpek Oyuncağı", cat: "kopek", emoji: "🎾", bg: "#fffde7", price: 149.9, rating: 4.9, reviews: 398, tag: "Çok Satan" },
];

const CATEGORY_NAMES = { kopek: "Köpek", kedi: "Kedi", kus: "Kuş", balik: "Balık", kemirgen: "Kemirgen" };
const FREE_SHIPPING_LIMIT = 500;
const SHIPPING_FEE = 49.9;
const CART_KEY = "patidostu-cart";

const fmt = (n) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
const $ = (sel) => document.querySelector(sel);

// ---------- Durum ----------
let filter = "hepsi";
let query = "";
let sortBy = "default";
let cart = loadCart();

function loadCart() {
  try {
    const data = JSON.parse(localStorage.getItem(CART_KEY));
    return Array.isArray(data) ? data.filter((i) => PRODUCTS.some((p) => p.id === i.id)) : [];
  } catch {
    return [];
  }
}
function saveCart() {
  try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* yoksay */ }
}

// ---------- Ürün listesi ----------
function renderProducts() {
  const q = query.trim().toLocaleLowerCase("tr-TR");
  let list = PRODUCTS.filter((p) =>
    (filter === "hepsi" || p.cat === filter) &&
    (!q || p.name.toLocaleLowerCase("tr-TR").includes(q))
  );

  if (sortBy === "price-asc") list.sort((a, b) => a.price - b.price);
  if (sortBy === "price-desc") list.sort((a, b) => b.price - a.price);
  if (sortBy === "rating") list.sort((a, b) => b.rating - a.rating);

  $("#product-grid").innerHTML = list.map((p) => `
    <article class="product">
      <div class="product-media" style="background:${p.bg}">
        ${p.tag ? `<span class="product-tag ${p.tag === "İndirim" ? "sale" : ""}">${p.tag}</span>` : ""}
        <span aria-hidden="true">${p.emoji}</span>
      </div>
      <div class="product-body">
        <span class="product-cat">${CATEGORY_NAMES[p.cat]}</span>
        <h3>${p.name}</h3>
        <div class="rating">${"★".repeat(Math.round(p.rating))}${"☆".repeat(5 - Math.round(p.rating))} <small>${p.rating} (${p.reviews})</small></div>
        <div class="product-foot">
          <span class="price">${fmt(p.price)}${p.old ? `<del>${fmt(p.old)}</del>` : ""}</span>
          <button class="add-btn" data-id="${p.id}" aria-label="${p.name} sepete ekle">+</button>
        </div>
      </div>
    </article>`).join("");

  $("#empty-state").hidden = list.length > 0;
}

// ---------- Sepet ----------
function addToCart(id) {
  const item = cart.find((i) => i.id === id);
  if (item) item.qty++;
  else cart.push({ id, qty: 1 });
  const p = PRODUCTS.find((p) => p.id === id);
  showToast(`${p.emoji} ${p.name} sepete eklendi`);
  updateCart(true);
}

function changeQty(id, delta) {
  const item = cart.find((i) => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) cart = cart.filter((i) => i.id !== id);
  updateCart();
}

function removeItem(id) {
  cart = cart.filter((i) => i.id !== id);
  updateCart();
}

function updateCart(bump = false) {
  saveCart();
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = cart.reduce((s, i) => s + PRODUCTS.find((p) => p.id === i.id).price * i.qty, 0);
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_LIMIT ? 0 : SHIPPING_FEE;

  const badge = $(".cart-count");
  badge.textContent = count;
  if (bump) {
    badge.classList.remove("bump");
    void badge.offsetWidth;
    badge.classList.add("bump");
  }

  $("#cart-items").innerHTML = cart.map((i) => {
    const p = PRODUCTS.find((p) => p.id === i.id);
    return `
      <li class="cart-item">
        <span class="thumb" style="background:${p.bg}">${p.emoji}</span>
        <div>
          <h4>${p.name}</h4>
          <span class="item-price">${fmt(p.price)}</span>
          <div class="qty">
            <button data-action="dec" data-id="${p.id}" aria-label="Azalt">−</button>
            <span>${i.qty}</span>
            <button data-action="inc" data-id="${p.id}" aria-label="Artır">+</button>
          </div>
        </div>
        <button class="remove" data-action="remove" data-id="${p.id}">Sil</button>
      </li>`;
  }).join("");

  $("#cart-empty").hidden = cart.length > 0;
  $("#cart-subtotal").textContent = fmt(subtotal);
  $("#cart-shipping").textContent = shipping === 0 && subtotal > 0 ? "Ücretsiz" : fmt(shipping);
  $("#cart-total").textContent = fmt(subtotal + shipping);
  $("#checkout").disabled = cart.length === 0;
  $("#checkout").style.opacity = cart.length === 0 ? 0.5 : 1;
}

function openCart() {
  const panel = $("#cart-panel");
  panel.inert = false;
  panel.setAttribute("aria-hidden", "false");
  panel.classList.add("open");
  $("#overlay").hidden = false;
  $(".close-cart").focus();
}
function closeCart() {
  const panel = $("#cart-panel");
  if (!panel.classList.contains("open")) return;
  panel.classList.remove("open");
  panel.inert = true;
  panel.setAttribute("aria-hidden", "true");
  $("#overlay").hidden = true;
  $(".cart-button").focus();
}

// ---------- Bildirim ----------
let toastTimer;
function showToast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}

// ---------- Olaylar ----------
document.querySelectorAll(".category").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".category").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    filter = btn.dataset.filter;
    renderProducts();
    $("#urunler").scrollIntoView({ behavior: "smooth" });
  });
});

$("#search").addEventListener("input", (e) => { query = e.target.value; renderProducts(); });
$("#sort").addEventListener("change", (e) => { sortBy = e.target.value; renderProducts(); });

$("#product-grid").addEventListener("click", (e) => {
  const btn = e.target.closest(".add-btn");
  if (btn) addToCart(Number(btn.dataset.id));
});

$("#cart-items").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const id = Number(btn.dataset.id);
  if (btn.dataset.action === "inc") changeQty(id, 1);
  if (btn.dataset.action === "dec") changeQty(id, -1);
  if (btn.dataset.action === "remove") removeItem(id);
});

$(".cart-button").addEventListener("click", openCart);
$(".close-cart").addEventListener("click", closeCart);
$("#overlay").addEventListener("click", closeCart);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeCart(); });

$("#checkout").addEventListener("click", () => {
  if (!cart.length) return;
  cart = [];
  updateCart();
  closeCart();
  showToast("🎉 Siparişiniz alındı! (Bu bir örnek sitedir)");
});

const menuToggle = $(".menu-toggle");
menuToggle.addEventListener("click", () => {
  const open = $(".nav-links").classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", open);
});
document.querySelectorAll(".nav-links a").forEach((a) =>
  a.addEventListener("click", () => {
    $(".nav-links").classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  })
);

$("#newsletter").addEventListener("submit", (e) => {
  e.preventDefault();
  e.target.reset();
  showToast("💌 Abone oldunuz! İndirim kodunuz yolda.");
});

$("#contact-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = new FormData(e.target).get("ad");
  e.target.reset();
  showToast(`🐾 Teşekkürler ${name}, en kısa sürede dönüş yapacağız!`);
});

// ---------- Başlat ----------
renderProducts();
updateCart();
