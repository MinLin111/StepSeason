const TOKEN_KEY = "stepseason-session-token";
const USER_KEY = "stepseason-current-user";
const ORDER_STATUSES = ["Новый", "Принят", "Готовится", "Готов", "Доставлен", "Отменён"];
const ROLE_LABELS = { b2c: "B2C", b2b: "B2B", admin: "ADMIN" };
const CATEGORY_LABELS = { 
    sneakers: "Кроссовки", 
    boots: "Ботинки", 
    loafers: "Лоферы", 
    sandals: "Сандалии", 
    oxfords: "Туфли", 
    slippers: "Домашняя обувь" 
};

const state = { products: [], orders: [], leads: [], users: [], currentUser: null, editingProductId: null };
const qs = (selector, scope = document) => scope.querySelector(selector);
const qsa = (selector, scope = document) => [...scope.querySelectorAll(selector)];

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
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? escapeHtml(value || "—") : date.toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" });
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

async function api(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  try {
    const response = await fetch(url, { ...options, headers });
    const text = await response.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch (error) {
      data = {};
    }
    if (!response.ok) {
      if (data.message) throw new Error(data.message);
      if (response.status === 404) throw new Error("API не найден. Откройте сайт через сервер проекта: npm start.");
      throw new Error(`Ошибка запроса. Сервер вернул ${response.status}.`);
    }
    return data;
  } catch (error) {
    console.error("API Error:", error);
    throw error;
  }
}

function setGlobalStatus(message, isError = false) {
  const node = qs("[data-admin-status]");
  if (!node) return;
  node.textContent = message || "";
  node.classList.toggle("is-error", isError);
}

function showAccessDenied() {
  const accessDiv = qs("[data-admin-access]");
  if (accessDiv) accessDiv.hidden = false;
  const sidebar = qs(".admin-sidebar");
  if (sidebar) sidebar.setAttribute("hidden", "hidden");
  const main = qs(".admin-main");
  if (main) main.setAttribute("hidden", "hidden");
  setGlobalStatus("Доступ запрещён. Войдите как администратор.", true);
}

function statusClass(status) {
  return {
    "Новый": "status-new",
    "Принят": "status-accepted",
    "Готовится": "status-work",
    "Готов": "status-ready",
    "Доставлен": "status-done",
    "Отменён": "status-cancel"
  }[status] || "status-new";
}

function initTabs() {
  qsa("[data-admin-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      qsa("[data-admin-tab]").forEach((item) => item.classList.toggle("active", item === button));
      qsa(".admin-section").forEach((section) => section.classList.toggle("active", section.id === `${button.dataset.adminTab}-section`));
    });
  });
}

function productSearchValue() {
  return (qs("[data-product-search]")?.value || "").trim().toLowerCase();
}

function renderProducts() {
  const table = qs("[data-products-table]");
  if (!table) return;
  const query = productSearchValue();
  const products = state.products.filter((product) => !query || `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(query));
  table.innerHTML = products.length ? products.map((product) => `
    <tr>
      <td><img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" style="width:64px;height:64px;object-fit:cover;"></td>
      <td><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(product.material || "")}</small></td>
      <td>${escapeHtml(CATEGORY_LABELS[product.category] || product.category)}</td>
      <td>${escapeHtml(product.price)}</td>
      <td>${escapeHtml(product.leadTime)}</td>
      <td><div class="table-actions"><button class="edit-btn" type="button" data-edit-product="${escapeHtml(product.id)}">Изменить</button><button class="delete-btn" type="button" data-delete-product="${escapeHtml(product.id)}">Удалить</button></div></td>
    </tr>`).join("") : `<tr><td colspan="6" class="admin-empty">Товары не найдены</td></tr>`;
}

function orderMatches(order) {
  const query = (qs("[data-order-search]")?.value || "").trim().toLowerCase();
  const status = qs("[data-order-filter]")?.value || "all";
  const text = `${order.id} ${order.name} ${order.email} ${order.phone} ${order.productName}`.toLowerCase();
  return (!query || text.includes(query)) && (status === "all" || order.status === status);
}

function orderItemsLabel(order) {
  if (Array.isArray(order.items) && order.items.length) return order.items.map((item) => `${item.name} × ${item.quantity || 1}`).join(", ");
  return order.productName || "Индивидуальный проект";
}

function renderOrders() {
  const table = qs("[data-orders-table]");
  const lastTable = qs("[data-last-orders]");
  const orders = state.orders.filter(orderMatches);
  const row = (order, compact = false) => `
    <tr>
      <td><strong>${escapeHtml(order.id)}</strong></td>
      <td>${escapeHtml(order.name || "Гость")}${compact ? "" : `<small>${escapeHtml(order.customerRole || "guest")}</small>`}</td>
      ${compact ? "" : `<td>${escapeHtml(order.phone || "—")}<small>${escapeHtml(order.email || "")}</small></td>`}
      <td>${escapeHtml(orderItemsLabel(order))}</td>
      <td>${compact ? `<span class="status-badge ${statusClass(order.status)}">${escapeHtml(order.status)}</span>` : `<select class="status-select ${statusClass(order.status)}" data-order-status="${escapeHtml(order.id)}">${ORDER_STATUSES.map((status) => `<option ${status === order.status ? "selected" : ""}>${status}</option>`).join("")}</select>`}</td>
      <td>${order.total ? formatMoney(order.total) : escapeHtml(order.budget || "Уточняется")}</td>
      <td>${formatDate(order.createdAt)}</td>
    </tr>`;
  if (table) table.innerHTML = orders.length ? orders.map((item) => row(item)).join("") : `<tr><td colspan="7" class="admin-empty">Заказы не найдены</td></tr>`;
  if (lastTable) lastTable.innerHTML = state.orders.slice(0, 5).map((item) => row(item, true)).join("") || `<tr><td colspan="6" class="admin-empty">Заказов пока нет</td></tr>`;
}

function renderLeads() {
  const table = qs("[data-leads-table]");
  if (!table) return;
  const query = (qs("[data-lead-search]")?.value || "").trim().toLowerCase();
  const leads = state.leads.filter((lead) => !query || `${lead.name} ${lead.phone} ${lead.email} ${lead.company} ${lead.message}`.toLowerCase().includes(query));
  table.innerHTML = leads.length ? leads.map((lead) => `
    <tr>
      <td><strong>${escapeHtml(lead.name || "—")}</strong>${lead.company ? `<small>${escapeHtml(lead.company)}</small>` : ""}</td>
      <td>${escapeHtml(lead.phone || "—")}</td>
      <td>${escapeHtml(lead.email || "—")}</td>
      <td>${escapeHtml(lead.leadType === "b2b" ? "B2B" : "Обычная")}</td>
      <td class="message-cell">${escapeHtml(lead.message || "—")}</td>
      <td>${formatDate(lead.createdAt)}</td>
    </tr>`).join("") : `<tr><td colspan="6" class="admin-empty">Заявки не найдены</td></tr>`;
}

function renderUsers() {
  const table = qs("[data-users-table]");
  if (!table) return;
  const query = (qs("[data-user-search]")?.value || "").trim().toLowerCase();
  const users = state.users.filter((user) => !query || `${user.name} ${user.email} ${user.company} ${user.inn}`.toLowerCase().includes(query));
  table.innerHTML = users.length ? users.map((user) => `
    <tr>
      <td><strong>${escapeHtml(user.name)}</strong><small>${escapeHtml(user.email)}</small></td>
      <td>${escapeHtml(user.phone || "—")}<small>${escapeHtml(user.city || "")}</small></td>
      <td>${escapeHtml(user.company || "—")}<small>${escapeHtml(user.inn || "")}${user.role === "b2b" ? ` · скидка ${Number(user.discount) || 0}%` : ""}</small></td>
      <td><select class="role-select" data-user-role="${escapeHtml(user.id)}" ${user.id === state.currentUser?.id ? "disabled" : ""}><option value="b2c" ${user.role === "b2c" ? "selected" : ""}>B2C</option><option value="b2b" ${user.role === "b2b" ? "selected" : ""}>B2B</option><option value="admin" ${user.role === "admin" ? "selected" : ""}>ADMIN</option></select></td>
      <td>${formatDate(user.createdAt)}</td>
      <td><button class="delete-btn" type="button" data-delete-user="${escapeHtml(user.id)}" ${user.id === state.currentUser?.id ? "disabled" : ""}>Удалить</button></td>
    </tr>`).join("") : `<tr><td colspan="6" class="admin-empty">Пользователи не найдены</td></tr>`;
}

function updateStats() {
  if (qs("[data-total-products]")) qs("[data-total-products]").textContent = state.products.length;
  if (qs("[data-total-orders]")) qs("[data-total-orders]").textContent = state.orders.length;
  if (qs("[data-total-users]")) qs("[data-total-users]").textContent = state.users.length;
  if (qs("[data-new-orders]")) qs("[data-new-orders]").textContent = state.orders.filter((order) => order.status === "Новый").length;
  if (qs("[data-total-revenue]")) qs("[data-total-revenue]").textContent = formatMoney(state.orders.filter((order) => order.status !== "Отменён").reduce((sum, order) => sum + (Number(order.total) || 0), 0));
}

function renderAll() {
  renderProducts();
  renderOrders();
  renderLeads();
  renderUsers();
  updateStats();
}

async function loadData() {
  setGlobalStatus("Загружаем актуальные данные…");
  try {
    const [products, orders, leads, users] = await Promise.all([
      api("/api/products"),
      api("/api/orders"),
      api("/api/leads"),
      api("/api/users")
    ]);
    state.products = products || [];
    state.orders = orders || [];
    state.leads = leads || [];
    state.users = users || [];
    renderAll();
    setGlobalStatus(`Данные обновлены: ${new Date().toLocaleTimeString("ru-RU")}`);
  } catch (error) {
    console.error("Load data error:", error);
    setGlobalStatus(error.message || "Ошибка загрузки данных", true);
    throw error;
  }
}

function openProductModal(product = null) {
  const modal = qs("#product-modal");
  const form = qs("#product-form");
  state.editingProductId = product?.id || null;
  if (qs("[data-product-modal-title]")) qs("[data-product-modal-title]").textContent = product ? "Редактировать товар" : "Добавить товар";
  if (form) form.reset();
  if (form && form.elements.id) form.elements.id.value = product?.id || "";
  ["name", "category", "style", "room", "price", "priceValue", "leadTime", "weightKg", "material", "description", "image"].forEach((field) => {
    if (product && form && form.elements[field]) form.elements[field].value = product[field] ?? "";
  });
  if (form && form.elements.gallery) form.elements.gallery.value = product?.gallery?.join("\n") || "";
  if (form && form.elements.features) form.elements.features.value = product?.features?.join("\n") || "";
  if (qs("[data-product-form-status]")) qs("[data-product-form-status]").textContent = "";
  if (modal) {
    modal.classList.add("active");
    modal.setAttribute("aria-hidden", "false");
  }
}

function closeProductModal() {
  const modal = qs("#product-modal");
  if (modal) {
    modal.classList.remove("active");
    modal.setAttribute("aria-hidden", "true");
  }
}

function initProductModal() {
  if (qs("#add-product-btn")) qs("#add-product-btn").addEventListener("click", () => openProductModal());
  if (qs("#close-modal")) qs("#close-modal").addEventListener("click", closeProductModal);
  if (qs("#product-modal")) qs("#product-modal").addEventListener("click", (event) => { if (event.target.id === "product-modal") closeProductModal(); });
  if (qs("#product-form")) qs("#product-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const status = qs("[data-product-form-status]");
    const payload = Object.fromEntries(new FormData(form).entries());
    payload.priceValue = Number(payload.priceValue) || 0;
    payload.weightKg = Number(payload.weightKg) || 60;
    if (status) status.textContent = "Сохраняем…";
    try {
      const result = await api(state.editingProductId ? `/api/products/${encodeURIComponent(state.editingProductId)}` : "/api/products", { method: state.editingProductId ? "PUT" : "POST", body: JSON.stringify(payload) });
      if (status) status.textContent = result.message;
      await loadData();
      setTimeout(closeProductModal, 400);
    } catch (error) {
      if (status) status.textContent = error.message;
    }
  });
}

function initTables() {
  if (qs("[data-products-table]")) qs("[data-products-table]").addEventListener("click", async (event) => {
    const edit = event.target.closest("[data-edit-product]");
    const remove = event.target.closest("[data-delete-product]");
    if (edit) openProductModal(state.products.find((product) => String(product.id) === String(edit.dataset.editProduct)));
    if (remove && confirm("Удалить товар из каталога?")) {
      try { await api(`/api/products/${encodeURIComponent(remove.dataset.deleteProduct)}`, { method: "DELETE" }); await loadData(); } catch (error) { setGlobalStatus(error.message, true); }
    }
  });

  if (qs("[data-orders-table]")) qs("[data-orders-table]").addEventListener("change", async (event) => {
    const select = event.target.closest("[data-order-status]");
    if (!select) return;
    try {
      await api(`/api/orders/${encodeURIComponent(select.dataset.orderStatus)}/status`, { method: "PATCH", body: JSON.stringify({ status: select.value }) });
      await loadData();
    } catch (error) { setGlobalStatus(error.message, true); }
  });

  if (qs("[data-users-table]")) qs("[data-users-table]").addEventListener("change", async (event) => {
    const select = event.target.closest("[data-user-role]");
    if (!select) return;
    try {
      await api(`/api/users/${encodeURIComponent(select.dataset.userRole)}/role`, { method: "PATCH", body: JSON.stringify({ role: select.value }) });
      await loadData();
    } catch (error) { setGlobalStatus(error.message, true); }
  });

  if (qs("[data-users-table]")) qs("[data-users-table]").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-delete-user]");
    if (!button || !confirm("Удалить пользователя и его доступ к кабинету?")) return;
    try { await api(`/api/users/${encodeURIComponent(button.dataset.deleteUser)}`, { method: "DELETE" }); await loadData(); } catch (error) { setGlobalStatus(error.message, true); }
  });
}

function initSearch() {
  if (qs("[data-product-search]")) qs("[data-product-search]").addEventListener("input", renderProducts);
  if (qs("[data-order-search]")) qs("[data-order-search]").addEventListener("input", renderOrders);
  if (qs("[data-order-filter]")) qs("[data-order-filter]").addEventListener("change", renderOrders);
  if (qs("[data-lead-search]")) qs("[data-lead-search]").addEventListener("input", renderLeads);
  if (qs("[data-user-search]")) qs("[data-user-search]").addEventListener("input", renderUsers);
}

function initSettings() {
  const form = qs("[data-settings-form]");
  const saved = JSON.parse(localStorage.getItem("stepseason-admin-settings") || "null");
  if (saved && form) {
    Object.entries(saved).forEach(([key, value]) => { if (form.elements[key]) form.elements[key].value = value; });
  }
  if (form) form.addEventListener("submit", (event) => {
    event.preventDefault();
    localStorage.setItem("stepseason-admin-settings", JSON.stringify(Object.fromEntries(new FormData(form).entries())));
    if (qs("[data-settings-status]")) qs("[data-settings-status]").textContent = "Настройки сохранены в браузере";
  });
}

function initLogout() {
  if (qs("[data-admin-logout]")) qs("[data-admin-logout]").addEventListener("click", async () => {
    try { await api("/api/auth/logout", { method: "POST" }); } catch (error) { /* local cleanup */ }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.location.href = "../auth.html";
  });
}

async function init() {
  console.log("Admin panel initializing...");
  initTabs();
  initProductModal();
  initTables();
  initSearch();
  initSettings();
  initLogout();
  
  if (qs("#refresh-data-btn")) qs("#refresh-data-btn").addEventListener("click", () => loadData().catch((error) => setGlobalStatus(error.message, true)));

  const token = getToken();
  console.log("Token exists:", !!token);
  
  if (!token) {
    console.log("No token found, showing access denied");
    showAccessDenied();
    return;
  }
  
  try {
    console.log("Fetching current user...");
    state.currentUser = await api("/api/auth/me");
    console.log("Current user:", state.currentUser);
    
    if (state.currentUser.role !== "admin") {
      console.log("User is not admin");
      showAccessDenied();
      return;
    }
    
    console.log("Admin access granted, loading data...");
    await loadData();
  } catch (error) {
    console.error("Init error:", error);
    showAccessDenied();
  }
}

init();