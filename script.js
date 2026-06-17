
const body = document.body;
const menuToggle = document.querySelector("[data-menu-toggle]");
const nav = document.querySelector("[data-nav]");
const filterForm = document.querySelector("[data-filter-form]");
const productGrid = document.querySelector("[data-product-grid]");
const portfolioGrid = document.querySelector("[data-portfolio-grid]");
const relatedGrid = document.querySelector("[data-related-grid]");
const productDetail = document.querySelector("[data-product-detail]");
const checkoutSummary = document.querySelector("[data-checkout-summary]");
const favoritesGrid = document.querySelector("[data-favorites-grid]");
const cartGrid = document.querySelector("[data-cart-grid]");
const cartActions = document.querySelector("[data-cart-actions]");
const paginationWrap = document.querySelector("[data-pagination]");
const readyPaginationWrap = document.querySelector("[data-ready-pagination]");
const leadForms = document.querySelectorAll("[data-lead-form]");
const orderForm = document.querySelector("[data-order-form]");
const favoritesCount = document.querySelectorAll("[data-favorites-count]");
const cartCount = document.querySelectorAll("[data-cart-count]");

const ITEMS_PER_PAGE = 6;
const DELIVERY_FREE_FROM = 200000;
const DELIVERY_COST = 5000;
const STORAGE_KEYS = {
  favorites: "stepseason-favorites",
  cart: "stepseason-cart",
  token: "stepseason-session-token",
  user: "stepseason-current-user",
  localOrders: "stepseason-local-orders"
};
const FALLBACK_PRODUCTS = Array.isArray(window.STEPSEASON_PRODUCTS) ? window.STEPSEASON_PRODUCTS : [];

const routeToPage = {
  "/": "home",
  "/index.html": "home",
  "/catalog": "catalog",
  "/catalog.html": "catalog",
  "/product": "catalog",
  "/product.html": "catalog",
  "/about": "about",
  "/about.html": "about",
  "/portfolio": "portfolio",
  "/portfolio.html": "portfolio",
  "/contacts": "contacts",
  "/contacts.html": "contacts",
  "/b2b": "b2b",
  "/b2b.html": "b2b",
  "/auth": "auth",
  "/auth.html": "auth",
  "/profile": "profile",
  "/profile.html": "profile"
};

const productLabels = {
  kitchen: "Повседневная",
  wardrobe: "Классическая",
  living: "Спортивная",
  bathroom: "Домашняя",
  office: "Офисная",
  hall: "Лоферы"
};

const state = {
  currentPage: 1,
  catalogProducts: [],
  readyPage: 1,
  checkoutItems: [],
  checkoutTotals: null,
  currentUser: readObject(STORAGE_KEYS.user, null)
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatMoney(value) {
  return `${Math.round(Number(value) || 0).toLocaleString("ru-RU")} ₽`;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? escapeHtml(value) : date.toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" });
}

function parsePrice(value) {
  return Number(String(value || "").replace(/[^\d]/g, "")) || 0;
}

function readObject(key, fallback = []) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    return fallback;
  }
}

function writeObject(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getToken() {
  return localStorage.getItem(STORAGE_KEYS.token) || "";
}

async function apiFetch(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch (error) {
    throw new Error("API недоступен. Запустите сайт через npm start или Docker, а не как статический HTML.");
  }
  let data = {};
  const text = await response.text();
  try {
    data = text ? JSON.parse(text) : {};
  } catch (error) {
    data = {};
  }
  if (!response.ok) {
    if (data.message) throw new Error(data.message);
    if (response.status === 404) throw new Error("API не найден. Откройте сайт через сервер проекта: npm start.");
    throw new Error(`Не удалось выполнить запрос. Сервер вернул ${response.status}.`);
  }
  return data;
}

function setStoredUser(user, token = null) {
  state.currentUser = user || null;
  if (user) writeObject(STORAGE_KEYS.user, user);
  else localStorage.removeItem(STORAGE_KEYS.user);
  if (token) localStorage.setItem(STORAGE_KEYS.token, token);
  if (token === "") localStorage.removeItem(STORAGE_KEYS.token);
  renderAuthHeader();
}

async function refreshCurrentUser() {
  if (!getToken()) return state.currentUser;
  try {
    const user = await apiFetch("/api/auth/me");
    setStoredUser(user);
    return user;
  } catch (error) {
    setStoredUser(null, "");
    return null;
  }
}

function ensureGlobalNavLinks() {
  if (!nav) return;
  if (!nav.querySelector('[data-nav-link="b2b"]')) {
    const link = document.createElement("a");
    link.href = "b2b.html";
    link.dataset.navLink = "b2b";
    link.textContent = "Для бизнеса";
    const contacts = nav.querySelector('[data-nav-link="contacts"]');
    nav.insertBefore(link, contacts || null);
  }

  nav.querySelectorAll('a[href*="admin/admin.html"]').forEach((link) => {
    link.hidden = state.currentUser?.role !== "admin";
  });
}

function renderAuthHeader() {
  ensureGlobalNavLinks();
  const headerActions = document.querySelector(".header-actions");
  if (!headerActions) return;
  headerActions.querySelectorAll("[data-auth-header-link]").forEach((node) => node.remove());

  const accountLink = document.createElement("a");
  accountLink.className = "header-badge-link account-link";
  accountLink.dataset.authHeaderLink = "true";
  accountLink.href = state.currentUser ? "profile.html" : "auth.html";
  accountLink.textContent = state.currentUser ? `Кабинет · ${state.currentUser.name.split(" ")[0]}` : "Войти";

  const menuButton = headerActions.querySelector("[data-menu-toggle]");
  headerActions.insertBefore(accountLink, menuButton || null);

  if (state.currentUser?.role === "admin") {
    const adminLink = document.createElement("a");
    adminLink.className = "header-badge-link";
    adminLink.dataset.authHeaderLink = "true";
    adminLink.href = "admin/admin.html";
    adminLink.textContent = "Админ";
    headerActions.insertBefore(adminLink, accountLink);
  }

  ensureGlobalNavLinks();
}

function setActiveNav() {
  const path = window.location.pathname || "/index.html";
  const normalized = routeToPage[path] || routeToPage[`/${path.split("/").pop()}`] || "home";
  document.querySelectorAll("[data-nav-link]").forEach((link) => {
    link.classList.toggle("active", link.dataset.navLink === normalized);
  });
}

function initMenu() {
  if (!menuToggle || !nav) return;
  menuToggle.addEventListener("click", () => body.classList.toggle("menu-open"));
  nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => body.classList.remove("menu-open")));
}

function initReveal() {
  const revealItems = document.querySelectorAll("[data-reveal]:not(.revealed)");
  if (!revealItems.length) return;
  if (!("IntersectionObserver" in window)) {
    revealItems.forEach((item) => item.classList.add("revealed"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("revealed");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  revealItems.forEach((item) => observer.observe(item));
}

function getParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function readStorage(key) {
  const result = readObject(key, []);
  return Array.isArray(result) ? result : [];
}

function writeStorage(key, items) {
  writeObject(key, items);
}

function normalizeCartItem(item) {
  return {
    ...item,
    quantity: Math.max(1, Number(item.quantity) || 1),
    priceValue: Number(item.priceValue) || parsePrice(item.price),
    weightKg: Number(item.weightKg) || 1.5
  };
}

function hasInventoryItem(type, id) {
  return readStorage(STORAGE_KEYS[type]).some((item) => String(item.id) === String(id));
}

function toggleInventoryItem(type, item) {
  const key = STORAGE_KEYS[type];
  const items = readStorage(key);
  const exists = items.some((entry) => String(entry.id) === String(item.id));
  let next;
  if (exists) next = items.filter((entry) => String(entry.id) !== String(item.id));
  else next = [...items, type === "cart" ? normalizeCartItem(item) : item];
  writeStorage(key, next);
  updateInventoryCounters();
  syncActionButtons();
  renderInventoryPages();
  return !exists;
}

function updateInventoryCounters() {
  const favoriteItems = readStorage(STORAGE_KEYS.favorites).length;
  const cartItems = readStorage(STORAGE_KEYS.cart).reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
  favoritesCount.forEach((node) => (node.textContent = String(favoriteItems)));
  cartCount.forEach((node) => (node.textContent = String(cartItems)));
}

function makeInventoryPayload(element) {
  return {
    id: element.dataset.itemId,
    name: element.dataset.itemName,
    image: element.dataset.itemImage || "",
    price: element.dataset.itemPrice || "",
    priceValue: Number(element.dataset.itemPriceValue) || parsePrice(element.dataset.itemPrice),
    weightKg: Number(element.dataset.itemWeight) || 1.5,
    leadTime: element.dataset.itemLeadTime || "",
    link: element.dataset.itemLink || "",
    type: element.dataset.itemType || "solution",
    quantity: 1
  };
}

function updateButtonState(button, type) {
  const isActive = hasInventoryItem(type, button.dataset.itemId);
  if (type === "favorites") {
    button.textContent = isActive ? "Убрать из избранного" : "В избранное";
  } else {
    button.textContent = isActive ? "Убрать из корзины" : "В корзину";
  }
  button.classList.toggle("is-active", isActive);
}

function syncActionButtons(scope = document) {
  scope.querySelectorAll("[data-add-favorite]").forEach((button) => updateButtonState(button, "favorites"));
  scope.querySelectorAll("[data-add-cart]").forEach((button) => updateButtonState(button, "cart"));
}

function initInventoryButtons() {
  document.addEventListener("click", (event) => {
    const favoriteButton = event.target.closest("[data-add-favorite]");
    const cartButton = event.target.closest("[data-add-cart]");
    if (favoriteButton) toggleInventoryItem("favorites", makeInventoryPayload(favoriteButton));
    if (cartButton) toggleInventoryItem("cart", makeInventoryPayload(cartButton));
  });
}

function inventoryMeta(product) {
  return `
    data-item-id="${escapeHtml(product.id)}"
    data-item-name="${escapeHtml(product.name)}"
    data-item-image="${escapeHtml(product.image)}"
    data-item-price="${escapeHtml(product.price)}"
    data-item-price-value="${Number(product.priceValue) || parsePrice(product.price)}"
    data-item-weight="${Number(product.weightKg) || 1.5}"
    data-item-lead-time="${escapeHtml(product.leadTime)}"
    data-item-link="product.html?id=${encodeURIComponent(product.id)}"
    data-item-type="product"
  `;
}

function renderProductCard(product) {
  return `
    <article class="product-card" data-reveal>
      <div class="product-media"><img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}"></div>
      <div class="product-body">
        <div class="price-row"><span class="tag">${escapeHtml(productLabels[product.category] || product.category)}</span><span class="tag">${escapeHtml(product.price)}</span></div>
        <h3>${escapeHtml(product.name)}</h3>
        <p class="product-meta">${escapeHtml(product.description)}</p>
        <div class="product-tags"><span class="chip">${escapeHtml(product.leadTime)}</span><span class="chip">${escapeHtml(product.style)}</span><span class="chip">≈ ${Number(product.weightKg) || 1.5} кг</span></div>
        <div class="ready-actions">
          <button class="btn btn-secondary" type="button" ${inventoryMeta(product)} data-add-favorite>В избранное</button>
          <button class="btn btn-secondary" type="button" ${inventoryMeta(product)} data-add-cart>В корзину</button>
        </div>
        <div class="hero-actions">
          <a class="btn btn-secondary" href="product.html?id=${encodeURIComponent(product.id)}">Подробнее</a>
          <a class="btn btn-primary" href="checkout.html?product=${encodeURIComponent(product.id)}">Заказать</a>
        </div>
      </div>
    </article>`;
}

function renderPortfolioCard(product) {
  return `
    <article class="portfolio-card" data-reveal>
      <div class="portfolio-media"><img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}"></div>
      <div class="portfolio-overlay"><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.description)}</p><a class="btn btn-secondary" href="product.html?id=${encodeURIComponent(product.id)}">Смотреть модель</a></div>
    </article>`;
}

function renderInventoryCard(item, kind) {
  const meta = `data-item-id="${escapeHtml(item.id)}" data-item-name="${escapeHtml(item.name)}" data-item-image="${escapeHtml(item.image)}" data-item-price="${escapeHtml(item.price)}" data-item-price-value="${Number(item.priceValue) || parsePrice(item.price)}" data-item-weight="${Number(item.weightKg) || 1.5}" data-item-lead-time="${escapeHtml(item.leadTime)}" data-item-link="${escapeHtml(item.link)}" data-item-type="${escapeHtml(item.type)}"`;
  return `
    <article class="product-card" data-reveal>
      <div class="product-media"><img src="${escapeHtml(item.image || "https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=1200&q=80")}" alt="${escapeHtml(item.name)}"></div>
      <div class="product-body">
        <div class="price-row"><span class="tag">${item.type === "product" ? "Модель" : "Решение"}</span><span class="tag">${escapeHtml(item.price || "Индивидуальный расчёт")}</span></div>
        <h3>${escapeHtml(item.name)}</h3>
        <div class="product-tags">${item.leadTime ? `<span class="chip">${escapeHtml(item.leadTime)}</span>` : ""}</div>
        <div class="ready-actions">
          <button class="btn btn-secondary" type="button" ${meta} data-add-favorite>${kind === "favorites" ? "Убрать из избранного" : "В избранное"}</button>
          <button class="btn ${kind === "favorites" ? "btn-primary" : "btn-secondary"}" type="button" ${meta} data-add-cart>${kind === "favorites" ? "В корзину" : "Убрать из корзины"}</button>
        </div>
      </div>
    </article>`;
}

function renderPagination(totalItems) {
  if (!paginationWrap) return;
  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
  paginationWrap.innerHTML = totalPages <= 1 ? "" : `
    <div class="pagination">
      <button class="pagination-btn" type="button" data-page-action="prev" ${state.currentPage === 1 ? "disabled" : ""}>Назад</button>
      <span class="pagination-state">Страница ${state.currentPage} из ${totalPages}</span>
      <button class="pagination-btn" type="button" data-page-action="next" ${state.currentPage === totalPages ? "disabled" : ""}>Вперёд</button>
    </div>`;
}

function renderReadyPagination(totalItems) {
  if (!readyPaginationWrap) return;
  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
  readyPaginationWrap.innerHTML = totalPages <= 1 ? "" : `
    <div class="pagination">
      <button class="pagination-btn" type="button" data-ready-page-action="prev" ${state.readyPage === 1 ? "disabled" : ""}>Назад</button>
      <span class="pagination-state">Страница ${state.readyPage} из ${totalPages}</span>
      <button class="pagination-btn" type="button" data-ready-page-action="next" ${state.readyPage === totalPages ? "disabled" : ""}>Вперёд</button>
    </div>`;
}

function initPagination() {
  paginationWrap?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-page-action]");
    if (!button) return;
    const totalPages = Math.max(1, Math.ceil(state.catalogProducts.length / ITEMS_PER_PAGE));
    if (button.dataset.pageAction === "prev") state.currentPage = Math.max(1, state.currentPage - 1);
    if (button.dataset.pageAction === "next") state.currentPage = Math.min(totalPages, state.currentPage + 1);
    renderProductPage();
    productGrid?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function renderReadyPage() {
  const cards = Array.from(document.querySelectorAll(".ready-grid .ready-card"));
  if (!cards.length) return;
  const start = (state.readyPage - 1) * ITEMS_PER_PAGE;
  cards.forEach((card, index) => (card.hidden = !(index >= start && index < start + ITEMS_PER_PAGE)));
  renderReadyPagination(cards.length);
}

function initReadyPagination() {
  readyPaginationWrap?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-ready-page-action]");
    if (!button) return;
    const totalItems = document.querySelectorAll(".ready-grid .ready-card").length;
    const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
    if (button.dataset.readyPageAction === "prev") state.readyPage = Math.max(1, state.readyPage - 1);
    if (button.dataset.readyPageAction === "next") state.readyPage = Math.min(totalPages, state.readyPage + 1);
    renderReadyPage();
  });
}

function renderProductPage() {
  if (!productGrid) return;
  const resultCount = document.querySelector("[data-results-count]");
  if (resultCount) resultCount.textContent = `Найдено: ${state.catalogProducts.length}`;
  if (!state.catalogProducts.length) {
    productGrid.innerHTML = `<div class="empty-state"><h3>Подходящих моделей пока нет</h3><p>Измените параметры поиска или оставьте заявку на индивидуальный пошив.</p></div>`;
    renderPagination(0);
    initReveal();
    return;
  }
  const start = (state.currentPage - 1) * ITEMS_PER_PAGE;
  productGrid.innerHTML = state.catalogProducts.slice(start, start + ITEMS_PER_PAGE).map(renderProductCard).join("");
  renderPagination(state.catalogProducts.length);
  syncActionButtons(productGrid);
  initReveal();
}

function filterLocalProducts(products, filters) {
  const query = String(filters.query || "").trim().toLowerCase();
  const priceMax = Number(filters.priceMax) || 0;
  const result = products.filter((product) => {
    const categoryMatch = !filters.category || filters.category === "all" || product.category === filters.category;
    const styleMatch = !filters.style || filters.style === "all" || product.style === filters.style;
    const roomMatch = !filters.room || filters.room === "all" || product.room === filters.room;
    const textMatch = !query || `${product.name} ${product.description} ${product.material || ""}`.toLowerCase().includes(query);
    const priceMatch = !priceMax || (Number(product.priceValue) || parsePrice(product.price)) <= priceMax;
    return categoryMatch && styleMatch && roomMatch && textMatch && priceMatch;
  });
  if (filters.sort === "price-asc") result.sort((a, b) => parsePrice(a.price) - parsePrice(b.price));
  if (filters.sort === "price-desc") result.sort((a, b) => parsePrice(b.price) - parsePrice(a.price));
  if (filters.sort === "name-asc") result.sort((a, b) => a.name.localeCompare(b.name, "ru"));
  return result;
}

async function fetchProducts(filters = {}) {
  try {
    const params = new URLSearchParams(filters);
    return await apiFetch(`/api/products?${params.toString()}`);
  } catch (error) {
    return filterLocalProducts(FALLBACK_PRODUCTS, filters);
  }
}

async function renderProducts() {
  if (!productGrid) return;
  const filters = filterForm ? Object.fromEntries(new FormData(filterForm).entries()) : {};
  state.currentPage = 1;
  state.catalogProducts = await fetchProducts(filters);
  renderProductPage();
}

async function renderPortfolio() {
  if (!portfolioGrid) return;
  const products = await fetchProducts();
  portfolioGrid.innerHTML = products.map(renderPortfolioCard).join("");
  initReveal();
}

function setupFilters() {
  if (!filterForm) return;
  let timer;
  filterForm.addEventListener("change", renderProducts);
  filterForm.addEventListener("input", (event) => {
    if (!event.target.matches('input[name="query"], input[name="priceMax"]')) return;
    clearTimeout(timer);
    timer = setTimeout(renderProducts, 350);
  });
  filterForm.addEventListener("submit", (event) => {
    event.preventDefault();
    renderProducts();
  });
  filterForm.querySelector("[data-filter-reset]")?.addEventListener("click", () => {
    filterForm.reset();
    renderProducts();
  });
}

async function renderProductDetail() {
  if (!productDetail) return;
  const productId = getParam("id") || "aurora-shoe";
  let product;
  try {
    product = await apiFetch(`/api/products/${encodeURIComponent(productId)}`);
  } catch (error) {
    product = FALLBACK_PRODUCTS.find((item) => item.id === productId);
  }
  if (!product) {
    productDetail.innerHTML = `<div class="empty-state"><h2>Модель не найдена</h2><p>Вернитесь в каталог и выберите актуальную модель обуви.</p></div>`;
    return;
  }
  document.title = `${product.name} | StepSeason Factory`;
  const gallery = product.gallery?.length ? product.gallery : [product.image];
  productDetail.innerHTML = `
    <div class="gallery-main"><img src="${escapeHtml(gallery[0])}" alt="${escapeHtml(product.name)}" data-gallery-main></div>
    <div class="gallery-thumbs" data-gallery-thumbs>${gallery.map((image, index) => `<button type="button" class="${index === 0 ? "is-active" : ""}" data-image="${escapeHtml(image)}"><img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)} ${index + 1}"></button>`).join("")}</div>`;
function fixEncoding(str) {
  if (!str) return '';
  try {
    // Декодируем строку как ISO-8859-1 и превращаем в правильный UTF-8
    return decodeURIComponent(escape(str));
  } catch (e) {
    // Если строка уже была нормальной, возвращаем как есть
    return str;
  }
}
  const detailCard = document.querySelector("[data-detail-card]");
  if (detailCard) {
    detailCard.innerHTML = `
      <span class="eyebrow">Модель под заказ</span><h1>${escapeHtml(product.name)}</h1><p class="product-description">${escapeHtml(product.description)}</p>
      <div class="price-row"><span class="tag">${escapeHtml(product.price)}</span><span class="tag">Срок ${escapeHtml(product.leadTime)}</span></div>
      <ul class="detail-list"><li>${escapeHtml(product.material)}</li>${(product.features || []).map((feature) => `<li>${escapeHtml(feature)}</li>`).join("")}<li>Ориентировочный вес пары: ${Number(product.weightKg) || 1.5} кг</li></ul>
      <div class="ready-actions"><button class="btn btn-secondary" type="button" ${inventoryMeta(product)} data-add-favorite>В избранное</button><button class="btn btn-secondary" type="button" ${inventoryMeta(product)} data-add-cart>В корзину</button></div>
      <div class="hero-actions"><a class="btn btn-primary" href="checkout.html?product=${encodeURIComponent(product.id)}">Оформить заказ</a><a class="btn btn-secondary" href="contacts.html#lead-form">Оставить заявку</a></div>`;
    syncActionButtons(detailCard);
  }

  const thumbs = document.querySelector("[data-gallery-thumbs]");
  const mainImage = document.querySelector("[data-gallery-main]");
  thumbs?.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || !mainImage) return;
    mainImage.src = button.dataset.image;
    thumbs.querySelectorAll("button").forEach((item) => item.classList.remove("is-active"));
    button.classList.add("is-active");
  });

  if (relatedGrid) {
    const related = (await fetchProducts()).filter((item) => item.id !== product.id).slice(0, 3);
    relatedGrid.innerHTML = related.map(renderProductCard).join("");
    syncActionButtons(relatedGrid);
  }
  initReveal();
}

function calculateCart(items = readStorage(STORAGE_KEYS.cart)) {
  const normalized = items.map(normalizeCartItem);
  const subtotal = normalized.reduce((sum, item) => sum + item.priceValue * item.quantity, 0);
  const totalWeight = normalized.reduce((sum, item) => sum + item.weightKg * item.quantity, 0);
  const totalItems = normalized.reduce((sum, item) => sum + item.quantity, 0);
  const deliveryCost = subtotal > 0 && subtotal < DELIVERY_FREE_FROM ? DELIVERY_COST : 0;
  return { items: normalized, subtotal, totalWeight, totalItems, deliveryCost, total: subtotal + deliveryCost };
}

function setCartQuantity(id, quantity) {
  const next = readStorage(STORAGE_KEYS.cart).map(normalizeCartItem).map((item) => (String(item.id) === String(id) ? { ...item, quantity: Math.max(1, Number(quantity) || 1) } : item));
  writeStorage(STORAGE_KEYS.cart, next);
  updateInventoryCounters();
  renderInventoryPages();
}

function renderCartPage() {
  if (!cartGrid) return;
  const summary = calculateCart();
  if (!summary.items.length) {
    cartGrid.innerHTML = `<div class="empty-state"><h3>Корзина пока пустая</h3><p>Добавьте модели из каталога или готовые решения, чтобы перейти к оформлению заказа.</p></div>`;
    if (cartActions) cartActions.hidden = true;
    return;
  }

  cartGrid.innerHTML = `
    <div class="cart-layout">
      <div class="cart-list">
        ${summary.items.map((item) => `
          <article class="cart-row" data-cart-id="${escapeHtml(item.id)}">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}">
            <div class="cart-row-copy"><span class="eyebrow">${item.type === "product" ? "Модель" : "Готовое решение"}</span><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.leadTime || "Срок уточняется")}, ориентировочно ${item.weightKg} кг/пара</p></div>
            <div class="quantity-control" aria-label="Количество">
              <button type="button" data-cart-minus="${escapeHtml(item.id)}">−</button>
              <input type="number" min="1" value="${item.quantity}" data-cart-quantity="${escapeHtml(item.id)}">
              <button type="button" data-cart-plus="${escapeHtml(item.id)}">+</button>
            </div>
            <div class="cart-row-price"><strong>${formatMoney(item.priceValue * item.quantity)}</strong><small>${formatMoney(item.priceValue)} за пару</small></div>
            <button class="cart-remove" type="button" data-cart-remove="${escapeHtml(item.id)}">Удалить</button>
          </article>`).join("")}
      </div>
      <aside class="cart-summary-card">
        <span class="eyebrow">Итого</span>
        <div class="summary-line"><span>Позиций</span><strong>${summary.totalItems}</strong></div>
        <div class="summary-line"><span>Ориентировочный вес</span><strong>${summary.totalWeight} кг</strong></div>
        <div class="summary-line"><span>Товары</span><strong>${formatMoney(summary.subtotal)}</strong></div>
        <div class="summary-line"><span>Доставка</span><strong>${summary.deliveryCost ? formatMoney(summary.deliveryCost) : "Бесплатно"}</strong></div>
        <div class="summary-line summary-total"><span>К оплате</span><strong>${formatMoney(summary.total)}</strong></div>
        <p class="form-note">Бесплатная доставка при предварительной сумме от ${formatMoney(DELIVERY_FREE_FROM)}. Финальная стоимость подтверждается после примерки.</p>
        <a class="btn btn-primary" href="checkout.html">Перейти к оформлению</a>
        <button class="btn btn-secondary" type="button" data-cart-clear>Очистить корзину</button>
      </aside>
    </div>`;
  if (cartActions) cartActions.hidden = true;
}

function initCartControls() {
  cartGrid?.addEventListener("click", (event) => {
    const minus = event.target.closest("[data-cart-minus]");
    const plus = event.target.closest("[data-cart-plus]");
    const remove = event.target.closest("[data-cart-remove]");
    const clear = event.target.closest("[data-cart-clear]");
    if (minus || plus) {
      const id = (minus || plus).dataset.cartMinus || (minus || plus).dataset.cartPlus;
      const item = readStorage(STORAGE_KEYS.cart).map(normalizeCartItem).find((entry) => String(entry.id) === String(id));
      if (item) setCartQuantity(id, item.quantity + (plus ? 1 : -1));
    }
    if (remove) {
      writeStorage(STORAGE_KEYS.cart, readStorage(STORAGE_KEYS.cart).filter((item) => String(item.id) !== String(remove.dataset.cartRemove)));
      updateInventoryCounters();
      renderInventoryPages();
      syncActionButtons();
    }
    if (clear) {
      writeStorage(STORAGE_KEYS.cart, []);
      updateInventoryCounters();
      renderInventoryPages();
      syncActionButtons();
    }
  });
  cartGrid?.addEventListener("change", (event) => {
    const input = event.target.closest("[data-cart-quantity]");
    if (input) setCartQuantity(input.dataset.cartQuantity, input.value);
  });
}

function renderInventoryPages() {
  if (favoritesGrid) {
    const favorites = readStorage(STORAGE_KEYS.favorites);
    favoritesGrid.innerHTML = favorites.length ? favorites.map((item) => renderInventoryCard(item, "favorites")).join("") : `<div class="empty-state"><h3>В избранном пока пусто</h3><p>Добавьте понравившиеся модели из каталога, чтобы вернуться к ним позже.</p></div>`;
    syncActionButtons(favoritesGrid);
  }
  renderCartPage();
  initReveal();
}

async function getCheckoutProduct(productId) {
  try {
    return await apiFetch(`/api/products/${encodeURIComponent(productId)}`);
  } catch (error) {
    return FALLBACK_PRODUCTS.find((item) => item.id === productId) || null;
  }
}

async function renderCheckoutSummary() {
  if (!checkoutSummary) return;
  const productId = getParam("product");
  let items = readStorage(STORAGE_KEYS.cart).map(normalizeCartItem);
  if (productId) {
    const product = await getCheckoutProduct(productId);
    if (product && !items.some((item) => String(item.id) === String(product.id))) {
      items = [normalizeCartItem({ ...product, type: "product", link: `product.html?id=${product.id}`, quantity: 1 })];
    }
  }
  const summary = calculateCart(items);
  state.checkoutItems = summary.items;
  state.checkoutTotals = summary;

  if (!summary.items.length) {
    checkoutSummary.innerHTML = `<div class="empty-state"><h3>Нет товаров для оформления</h3><p>Добавьте модель в корзину или выберите товар в каталоге.</p><a class="btn btn-primary" href="catalog.html">Перейти в каталог</a></div>`;
    orderForm?.querySelector('button[type="submit"]')?.setAttribute("disabled", "disabled");
    return;
  }

  checkoutSummary.innerHTML = `
    <div class="order-summary checkout-order-summary">
      <div class="summary-lines">
        ${summary.items.map((item) => `<div class="checkout-item"><img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}"><div><strong>${escapeHtml(item.name)}</strong><span>${item.quantity} × ${formatMoney(item.priceValue)}</span></div><b>${formatMoney(item.priceValue * item.quantity)}</b></div>`).join("")}
        <div class="summary-line"><strong>Вес</strong><span>≈ ${summary.totalWeight} кг</span></div>
        <div class="summary-line"><strong>Доставка</strong><span>${summary.deliveryCost ? formatMoney(summary.deliveryCost) : "Бесплатно"}</span></div>
        <div class="summary-line summary-total"><strong>Предварительный итог</strong><span>${formatMoney(summary.total)}</span></div>
      </div>
      <p class="form-note">Финальная цена зависит от материалов, размера и колодки и подтверждается менеджером.</p>
    </div>`;

  const productInput = orderForm?.querySelector('input[name="productName"]');
  if (productInput) productInput.value = summary.items.map((item) => item.name).join(", ");
  prefillOrderForm();
}

function prefillOrderForm() {
  if (!orderForm || !state.currentUser) return;
  ["name", "phone", "email", "city"].forEach((name) => {
    const field = orderForm.elements[name];
    if (field && !field.value) field.value = state.currentUser[name] || "";
  });
}

async function submitOrder(form) {
  const status = form.querySelector("[data-form-status]");
  if (!state.checkoutItems.length) {
    if (status) status.textContent = "Добавьте товары в корзину.";
    return;
  }
  const formData = Object.fromEntries(new FormData(form).entries());
  const payload = {
    ...formData,
    items: state.checkoutItems,
    subtotal: state.checkoutTotals.subtotal,
    deliveryCost: state.checkoutTotals.deliveryCost,
    total: state.checkoutTotals.total,
    totalWeight: state.checkoutTotals.totalWeight
  };
  if (status) status.textContent = "Оформляем заказ…";
  try {
    const result = await apiFetch("/api/orders", { method: "POST", body: JSON.stringify(payload) });
    if (status) status.innerHTML = `<strong>${escapeHtml(result.message)}</strong><br><a href="profile.html">Открыть историю заказов</a>`;
  } catch (error) {
    const localOrders = readStorage(STORAGE_KEYS.localOrders);
    localOrders.unshift({ ...payload, id: `local-${Date.now()}`, status: "Новый", createdAt: new Date().toISOString() });
    writeStorage(STORAGE_KEYS.localOrders, localOrders);
    if (status) status.textContent = "Заказ сохранён локально. Для записи на сервер запустите сайт через npm start.";
  }
  writeStorage(STORAGE_KEYS.cart, []);
  updateInventoryCounters();
  form.querySelector('button[type="submit"]')?.setAttribute("disabled", "disabled");
}

async function submitLeadForm(form) {
  const status = form.querySelector("[data-form-status]");
  const formData = Object.fromEntries(new FormData(form).entries());
  if (status) status.textContent = "Отправляем данные…";
  try {
    const result = await apiFetch("/api/leads", { method: "POST", body: JSON.stringify(formData) });
    if (status) status.textContent = result.message || "Заявка отправлена";
    form.reset();
  } catch (error) {
    if (status) status.textContent = window.location.protocol === "file:" ? "Запустите сайт через npm start, чтобы форма записывала заявки на сервер." : error.message;
  }
}

function initForms() {
  leadForms.forEach((form) => form.addEventListener("submit", (event) => { event.preventDefault(); submitLeadForm(form); }));
  orderForm?.addEventListener("submit", (event) => { event.preventDefault(); submitOrder(orderForm); });
}

function initAuthPage() {
  const authShell = document.querySelector("[data-auth-shell]");
  if (!authShell) return;
  const tabs = authShell.querySelectorAll("[data-auth-tab]");
  const panels = authShell.querySelectorAll("[data-auth-panel]");
  const switchPanel = (name) => {
    tabs.forEach((tab) => tab.classList.toggle("is-active", tab.dataset.authTab === name));
    panels.forEach((panel) => (panel.hidden = panel.dataset.authPanel !== name));
  };
  tabs.forEach((tab) => tab.addEventListener("click", () => switchPanel(tab.dataset.authTab)));

  const roleSelect = authShell.querySelector('[name="role"]');
  const companyFields = authShell.querySelector("[data-company-fields]");
  const toggleCompany = () => {
    const isB2B = roleSelect?.value === "b2b";
    if (companyFields) companyFields.hidden = !isB2B;
    companyFields?.querySelectorAll("input").forEach((input) => { input.required = isB2B; });
  };
  roleSelect?.addEventListener("change", toggleCompany);
  toggleCompany();

  authShell.querySelector("[data-login-form]")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const status = form.querySelector("[data-form-status]");
    if (status) status.textContent = "Выполняем вход…";
    try {
      const result = await apiFetch("/api/auth/login", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(form).entries())) });
      setStoredUser(result.user, result.token);
      window.location.href = result.user.role === "admin" ? "admin/admin.html" : "profile.html";
    } catch (error) {
      if (status) status.textContent = error.message;
    }
  });

  authShell.querySelector("[data-register-form]")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form).entries());
    const status = form.querySelector("[data-form-status]");
    if (payload.password !== payload.passwordConfirm) {
      if (status) status.textContent = "Пароли не совпадают";
      return;
    }
    if (status) status.textContent = "Создаём аккаунт…";
    try {
      const result = await apiFetch("/api/auth/register", { method: "POST", body: JSON.stringify(payload) });
      setStoredUser(result.user, result.token);
      window.location.href = "profile.html";
    } catch (error) {
      if (status) status.textContent = error.message;
    }
  });
}

function roleLabel(role) {
  return { b2c: "Частный клиент", b2b: "Корпоративный клиент", admin: "Администратор" }[role] || role;
}

function renderProfileOrders(orders) {
  const wrap = document.querySelector("[data-profile-orders]");
  if (!wrap) return;
  if (!orders.length) {
    wrap.innerHTML = `<div class="empty-state"><h3>Заказов пока нет</h3><p>Добавьте модели в корзину и оформите первый заказ.</p><a class="btn btn-primary" href="catalog.html">Открыть каталог</a></div>`;
    return;
  }
  wrap.innerHTML = orders.map((order) => `
    <article class="profile-order-card">
      <div class="profile-order-head"><div><span class="eyebrow">${escapeHtml(order.id)}</span><h3>${escapeHtml(order.productName || "Заказ обуви")}</h3></div><span class="order-status status-${String(order.status || "Новый").toLowerCase().replaceAll(" ", "-")}">${escapeHtml(order.status || "Новый")}</span></div>
      <div class="profile-order-meta"><span>${formatDate(order.createdAt)}</span><span>${order.total ? formatMoney(order.total) : escapeHtml(order.budget || "Стоимость уточняется")}</span><span>${order.deliveryMethod ? escapeHtml(order.deliveryMethod) : "Доставка уточняется"}</span></div>
      <p>${escapeHtml(order.message || "Менеджер уточнит материалы, размеры и сроки.")}</p>
      ${Array.isArray(order.items) && order.items.length ? `<button class="btn btn-secondary" type="button" data-repeat-order="${escapeHtml(order.id)}">Повторить заказ</button>` : ""}
    </article>`).join("");

  wrap.onclick = (event) => {
    const button = event.target.closest("[data-repeat-order]");
    if (!button) return;
    const order = orders.find((item) => item.id === button.dataset.repeatOrder);
    if (order?.items?.length) {
      writeStorage(STORAGE_KEYS.cart, order.items.map(normalizeCartItem));
      updateInventoryCounters();
      window.location.href = "cart.html";
    }
  };
}

async function initProfilePage() {
  const shell = document.querySelector("[data-profile-shell]");
  if (!shell) return;
  const status = shell.querySelector("[data-profile-status]");
  let user = state.currentUser;
  try {
    user = await refreshCurrentUser();
  } catch (error) {
    user = state.currentUser;
  }
  if (!user) {
    shell.innerHTML = `<div class="empty-state"><h2>Войдите в аккаунт</h2><p>Личный кабинет хранит данные клиента, историю и статусы заказов.</p><a class="btn btn-primary" href="auth.html">Войти или зарегистрироваться</a></div>`;
    return;
  }

  shell.querySelector("[data-profile-name]").textContent = user.name;
  shell.querySelector("[data-profile-role]").textContent = roleLabel(user.role);
  const form = shell.querySelector("[data-profile-form]");
  ["name", "email", "phone", "city", "company", "inn"].forEach((name) => {
    if (form?.elements[name]) form.elements[name].value = user[name] || "";
  });
  shell.querySelector("[data-b2b-profile-fields]")?.toggleAttribute("hidden", user.role !== "b2b");
  const discountBox = shell.querySelector("[data-profile-discount]");
  if (discountBox) {
    discountBox.hidden = user.role !== "b2b";
    const discountValue = discountBox.querySelector("[data-profile-discount-value]");
    if (discountValue) discountValue.textContent = `${Number(user.discount) || 0}%`;
  }
  shell.querySelector("[data-admin-profile-link]")?.toggleAttribute("hidden", user.role !== "admin");

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (status) status.textContent = "Сохраняем…";
    const payload = Object.fromEntries(new FormData(form).entries());
    delete payload.email;
    try {
      const result = await apiFetch("/api/users/me", { method: "PUT", body: JSON.stringify(payload) });
      setStoredUser(result.user);
      if (status) status.textContent = result.message;
    } catch (error) {
      if (status) status.textContent = error.message;
    }
  });

  shell.querySelector("[data-logout]")?.addEventListener("click", async () => {
    try { await apiFetch("/api/auth/logout", { method: "POST" }); } catch (error) { /* local logout */ }
    setStoredUser(null, "");
    window.location.href = "index.html";
  });

  let orders = readStorage(STORAGE_KEYS.localOrders);
  try {
    orders = await apiFetch("/api/orders");
  } catch (error) {
    if (status) status.textContent = "Показаны локально сохранённые заказы.";
  }
  renderProfileOrders(orders);
}

function initB2BCalculator() {
  const form = document.querySelector("[data-b2b-calculator]");
  if (!form) return;
  const prices = { workplace: 12500, wardrobe: 18900, reception: 25900, kitchen: 35900 };
  const output = document.querySelector("[data-b2b-result]");
  const calculate = () => {
    const type = form.elements.type.value;
    const quantity = Math.max(1, Number(form.elements.quantity.value) || 1);
    const unitPrice = Number(form.elements.unitPrice.value) || prices[type] || 0;
    let discount = state.currentUser?.role === "b2b" ? (Number(state.currentUser.discount) || 0) / 100 : 0;
    if (quantity >= 100) discount = Math.max(discount, 0.15);
    else if (quantity >= 50) discount = Math.max(discount, 0.1);
    else if (quantity >= 20) discount = Math.max(discount, 0.05);
    const subtotal = unitPrice * quantity;
    const discountAmount = subtotal * discount;
    const total = subtotal - discountAmount;
    output.innerHTML = `
      <div class="summary-line"><span>Базовая стоимость</span><strong>${formatMoney(subtotal)}</strong></div>
      <div class="summary-line"><span>Корпоративная скидка</span><strong>${discount * 100}% · −${formatMoney(discountAmount)}</strong></div>
      <div class="summary-line summary-total"><span>Предварительный итог</span><strong>${formatMoney(total)}</strong></div>
      <p class="form-note">Скидка: 5% от 20 пар, 10% от 50, 15% от 100. Итог уточняется после технического задания.</p>`;
  };
  form.elements.type.addEventListener("change", () => {
    form.elements.unitPrice.value = prices[form.elements.type.value];
    calculate();
  });
  form.addEventListener("input", calculate);
  form.addEventListener("submit", (event) => { event.preventDefault(); calculate(); });
  calculate();
}

async function bootstrap() {
  renderAuthHeader();
  setActiveNav();
  initMenu();
  initReveal();
  setupFilters();
  initForms();
  initInventoryButtons();
  initCartControls();
  initPagination();
  initReadyPagination();
  initAuthPage();
  initB2BCalculator();
  updateInventoryCounters();
  renderReadyPage();
  renderInventoryPages();
  syncActionButtons();

  await Promise.allSettled([renderProducts(), renderPortfolio(), renderProductDetail(), renderCheckoutSummary(), initProfilePage()]);
  if (getToken()) await refreshCurrentUser();
  prefillOrderForm();
}

bootstrap();
