const fs = require("fs");
const http = require("http");
const path = require("path");
const crypto = require("crypto");
const { URL } = require("url");

const PORT = process.env.PORT || 3000;
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, "data");
const LEADS_FILE = path.join(DATA_DIR, "leads.json");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");
const PRODUCTS_FILE = path.join(DATA_DIR, "products.json");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const SESSIONS_FILE = path.join(DATA_DIR, "sessions.json");

const ORDER_STATUSES = ["Новый", "Принят", "В производстве", "Готов к отгрузке", "Отправлен", "Доставлен", "Отменён"];
const USER_ROLES = ["b2c", "b2b", "admin"];

function ensureFile(filePath, fallback) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2), "utf-8");
}

function readJson(filePath, fallback) {
  ensureFile(filePath, fallback);
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch (error) {
    fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2), "utf-8");
    return fallback;
  }
}

function writeJson(filePath, data) {
  ensureFile(filePath, Array.isArray(data) ? [] : {});
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(payload));
}

function sendFile(res, filePath) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentTypes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon"
  };

  res.writeHead(200, { "Content-Type": contentTypes[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
}

function collectBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
      if (body.length > 1_000_000) req.destroy(new Error("Payload too large"));
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(new Error("Некорректный JSON"));
      }
    });
    req.on("error", reject);
  });
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return { salt, hash };
}

function verifyPassword(password, user) {
  if (!user.passwordHash || !user.passwordSalt) return false;
  const { hash } = hashPassword(password, user.passwordSalt);
  const expected = Buffer.from(user.passwordHash, "hex");
  const actual = Buffer.from(hash, "hex");
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function publicUser(user) {
  if (!user) return null;
  const { passwordHash, passwordSalt, ...safeUser } = user;
  return safeUser;
}

function seedUsers() {
  const users = readJson(USERS_FILE, []);
  if (users.length) return;

  const defaults = [
    {
      id: "user-admin",
      name: "Администратор",
      email: "admin@stepseason.ru",
      password: "admin123",
      role: "admin",
      phone: "+7 (999) 000-00-01"
    },
    {
      id: "user-client",
      name: "Долина Лариса",
      email: "client@stepseason.ru",
      password: "client123",
      role: "b2c",
      phone: "+7 (999) 000-00-02",
      city: "Москва"
    },
    {
      id: "user-b2b",
      name: "Семен Лобанов",
      email: "b2b@stepseason.ru",
      password: "b2b123",
      role: "b2b",
      phone: "+7 (999) 000-00-03",
      company: "ООО MedicLook",
      inn: "7701234567"
    }
  ].map((item) => {
    const { salt, hash } = hashPassword(item.password);
    const { password, ...rest } = item;
    return {
      ...rest,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString()
    };
  });

  writeJson(USERS_FILE, defaults);
}

seedUsers();

function getToken(req) {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
  return String(req.headers["x-session-token"] || "").trim();
}

function getSessionUser(req) {
  const token = getToken(req);
  if (!token) return null;
  const sessions = readJson(SESSIONS_FILE, []);
  const session = sessions.find((item) => item.token === token);
  if (!session) return null;
  const users = readJson(USERS_FILE, []);
  return users.find((item) => item.id === session.userId) || null;
}

function requireUser(req, res, role = null) {
  const user = getSessionUser(req);
  if (!user) {
    sendJson(res, 401, { message: "Необходимо войти в аккаунт" });
    return null;
  }
  if (role && user.role !== role) {
    sendJson(res, 403, { message: "Недостаточно прав" });
    return null;
  }
  return user;
}

function createSession(userId) {
  const sessions = readJson(SESSIONS_FILE, []);
  const token = crypto.randomBytes(32).toString("hex");
  sessions.push({ token, userId, createdAt: new Date().toISOString() });
  writeJson(SESSIONS_FILE, sessions.slice(-200));
  return token;
}

function parsePrice(value) {
  const normalized = String(value || "").replace(/[^\d]/g, "");
  return Number(normalized || 0);
}

function prepareProduct(body, existing = {}) {
  const priceValue = Number(body.priceValue) || parsePrice(body.price) || existing.priceValue || 0;
  const gallery = Array.isArray(body.gallery)
    ? body.gallery.filter(Boolean)
    : String(body.gallery || "")
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean);
  const image = String(body.image || existing.image || "").trim();
  return {
    ...existing,
    id: String(body.id || existing.id || `product-${Date.now()}`).trim(),
    name: String(body.name || existing.name || "Без названия").trim(),
    category: String(body.category || existing.category || "casual").trim(),
    style: String(body.style || existing.style || "classic").trim(),
    season: String(body.season || existing.season || "demiseason").trim(),
    price: String(body.price || existing.price || `${priceValue.toLocaleString("ru-RU")} ₽`).trim(),
    priceValue,
    weightKg: Number(body.weightKg) || Number(existing.weightKg) || 1.5,
    leadTime: String(body.leadTime || existing.leadTime || "14 дней").trim(),
    material: String(body.material || existing.material || "Натуральная кожа").trim(),
    description: String(body.description || existing.description || "").trim(),
    image,
    gallery: gallery.length ? gallery : existing.gallery?.length ? gallery : image ? [image] : [],
    features: Array.isArray(body.features)
      ? body.features.filter(Boolean)
      : String(body.features || "")
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean)
  };
}

const pages = {
  "/": "index.html",
  "/catalog": "catalog.html",
  "/product": "product.html",
  "/about": "about.html",
  "/portfolio": "portfolio.html",
  "/contacts": "contacts.html",
  "/checkout": "checkout.html",
  "/favorites": "favorites.html",
  "/cart": "cart.html",
  "/auth": "auth.html",
  "/profile": "profile.html",
  "/b2b": "b2b.html",
  "/admin": "admin/admin.html"
};

function handleProducts(url, res) {
  const products = readJson(PRODUCTS_FILE, []).map((item) => prepareProduct(item, item));
  const category = url.searchParams.get("category");
  const style = url.searchParams.get("style");
  const season = url.searchParams.get("season");
  const query = String(url.searchParams.get("query") || "").trim().toLowerCase();
  const priceMax = Number(url.searchParams.get("priceMax")) || 0;
  const sort = url.searchParams.get("sort") || "default";

  const filtered = products.filter((product) => {
    const categoryMatch = !category || category === "all" || product.category === category;
    const styleMatch = !style || style === "all" || product.style === style;
    const seasonMatch = !season || season === "all" || product.season === season;
    const queryMatch = !query || `${product.name} ${product.description} ${product.material}`.toLowerCase().includes(query);
    const priceMatch = !priceMax || product.priceValue <= priceMax;
    return categoryMatch && styleMatch && seasonMatch && queryMatch && priceMatch;
  });

  if (sort === "price-asc") filtered.sort((a, b) => a.priceValue - b.priceValue);
  if (sort === "price-desc") filtered.sort((a, b) => b.priceValue - a.priceValue);
  if (sort === "name-asc") filtered.sort((a, b) => a.name.localeCompare(b.name, "ru"));

  sendJson(res, 200, filtered);
}

function handleProductById(id, res) {
  const products = readJson(PRODUCTS_FILE, []);
  const product = products.find((item) => String(item.id) === String(id));
  if (!product) return sendJson(res, 404, { message: "Модель не найдена" });
  sendJson(res, 200, prepareProduct(product, product));
}

async function handleRegister(req, res) {
  const body = await collectBody(req);
  const email = normalizeEmail(body.email);
  const password = String(body.password || "");
  const name = String(body.name || "").trim();
  const role = body.role === "b2b" ? "b2b" : "b2c";

  if (!name || !email || password.length < 6) {
    return sendJson(res, 400, { message: "Укажите имя, корректный email и пароль не короче 6 символов" });
  }
  if (role === "b2b" && (!String(body.company || "").trim() || !/^\d{10}(\d{2})?$/.test(String(body.inn || "").trim()))) {
    return sendJson(res, 400, { message: "Для B2B-аккаунта укажите компанию и корректный ИНН" });
  }

  const users = readJson(USERS_FILE, []);
  if (users.some((item) => normalizeEmail(item.email) === email)) {
    return sendJson(res, 409, { message: "Пользователь с таким email уже существует" });
  }

  const { salt, hash } = hashPassword(password);
  const user = {
    id: `user-${Date.now()}`,
    name,
    email,
    phone: String(body.phone || "").trim(),
    city: String(body.city || "").trim(),
    role,
    company: role === "b2b" ? String(body.company || "").trim() : "",
    inn: role === "b2b" ? String(body.inn || "").trim() : "",
    discount: role === "b2b" ? 5 : 0,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString()
  };
  users.push(user);
  writeJson(USERS_FILE, users);
  const token = createSession(user.id);
  sendJson(res, 201, { message: "Регистрация завершена", token, user: publicUser(user) });
}

async function handleLogin(req, res) {
  const body = await collectBody(req);
  const email = normalizeEmail(body.email);
  const users = readJson(USERS_FILE, []);
  const user = users.find((item) => normalizeEmail(item.email) === email);
  if (!user || !verifyPassword(body.password, user)) {
    return sendJson(res, 401, { message: "Неверный email или пароль" });
  }
  const token = createSession(user.id);
  sendJson(res, 200, { message: "Вход выполнен", token, user: publicUser(user) });
}

function handleLogout(req, res) {
  const token = getToken(req);
  const sessions = readJson(SESSIONS_FILE, []).filter((item) => item.token !== token);
  writeJson(SESSIONS_FILE, sessions);
  sendJson(res, 200, { ok: true, message: "Вы вышли из аккаунта" });
}

async function handleUpdateMe(req, res) {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await collectBody(req);
  const users = readJson(USERS_FILE, []);
  const index = users.findIndex((item) => item.id === user.id);
  if (index < 0) return sendJson(res, 404, { message: "Пользователь не найден" });

  const allowed = ["name", "phone", "city", "company", "inn"];
  allowed.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(body, field)) users[index][field] = String(body[field] || "").trim();
  });

  if (body.password) {
    if (String(body.password).length < 6) return sendJson(res, 400, { message: "Новый пароль должен содержать минимум 6 символов" });
    const { salt, hash } = hashPassword(body.password);
    users[index].passwordSalt = salt;
    users[index].passwordHash = hash;
  }

  writeJson(USERS_FILE, users);
  sendJson(res, 200, { message: "Профиль обновлён", user: publicUser(users[index]) });
}

async function handleOrder(body, req, res) {
  const orders = readJson(ORDERS_FILE, []);
  const user = getSessionUser(req);
  const items = Array.isArray(body.items) ? body.items : [];
  const payload = {
    id: `order-${Date.now()}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    type: "order",
    status: "Новый",
    userId: user?.id || null,
    customerRole: user?.role || "guest",
    name: String(body.name || user?.name || "").trim(),
    email: normalizeEmail(body.email || user?.email),
    phone: String(body.phone || user?.phone || "").trim(),
    city: String(body.city || user?.city || "").trim(),
    address: String(body.address || "").trim(),
    deliveryMethod: String(body.deliveryMethod || "Доставка СДЭКом").trim(),
    paymentMethod: String(body.paymentMethod || "Оплата после получения").trim(),
    budget: String(body.budget || "").trim(),
    deadline: String(body.deadline || "").trim(),
    message: String(body.message || "").trim(),
    productName: String(body.productName || items.map((item) => item.name).join(", ")).trim(),
    items,
    subtotal: Number(body.subtotal) || 0,
    deliveryCost: Number(body.deliveryCost) || 0,
    total: Number(body.total) || 0,
    totalWeight: Number(body.totalWeight) || 0
  };

  if (!payload.name || !payload.phone || (!payload.productName && !payload.items.length)) {
    return sendJson(res, 400, { message: "Заполните имя, телефон и добавьте модели в заказ" });
  }

  orders.unshift(payload);
  writeJson(ORDERS_FILE, orders);
  sendJson(res, 201, { ok: true, order: payload, message: `Заказ ${payload.id} оформлен. Менеджер подтвердит детали пошива.` });
}

async function router(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = decodeURIComponent(url.pathname);

  if (req.method === "GET" && pathname === "/api/products") return handleProducts(url, res);
  if (req.method === "GET" && pathname.startsWith("/api/products/")) return handleProductById(pathname.replace("/api/products/", ""), res);

  if (req.method === "POST" && pathname === "/api/auth/register") return handleRegister(req, res);
  if (req.method === "POST" && pathname === "/api/auth/login") return handleLogin(req, res);
  if (req.method === "POST" && pathname === "/api/auth/logout") return handleLogout(req, res);
  if (req.method === "GET" && pathname === "/api/auth/me") {
    const user = requireUser(req, res);
    if (user) sendJson(res, 200, publicUser(user));
    return;
  }
  if (req.method === "PUT" && pathname === "/api/users/me") return handleUpdateMe(req, res);

  if (req.method === "GET" && pathname === "/api/users") {
    if (!requireUser(req, res, "admin")) return;
    return sendJson(res, 200, readJson(USERS_FILE, []).map(publicUser));
  }
  if (req.method === "PATCH" && /^\/api\/users\/[^/]+\/role$/.test(pathname)) {
    if (!requireUser(req, res, "admin")) return;
    const body = await collectBody(req);
    if (!USER_ROLES.includes(body.role)) return sendJson(res, 400, { message: "Некорректная роль" });
    const id = pathname.split("/")[3];
    const users = readJson(USERS_FILE, []);
    const index = users.findIndex((item) => item.id === id);
    if (index < 0) return sendJson(res, 404, { message: "Пользователь не найден" });
    users[index].role = body.role;
    if (body.role === "b2b" && !Number(users[index].discount)) users[index].discount = 5;
    if (body.role !== "b2b") users[index].discount = 0;
    writeJson(USERS_FILE, users);
    return sendJson(res, 200, { message: "Роль обновлена", user: publicUser(users[index]) });
  }
  if (req.method === "DELETE" && pathname.startsWith("/api/users/")) {
    const admin = requireUser(req, res, "admin");
    if (!admin) return;
    const id = pathname.replace("/api/users/", "");
    if (id === admin.id) return sendJson(res, 400, { message: "Нельзя удалить собственный аккаунт" });
    const users = readJson(USERS_FILE, []);
    writeJson(USERS_FILE, users.filter((item) => item.id !== id));
    return sendJson(res, 200, { message: "Пользователь удалён" });
  }

  if (req.method === "POST" && pathname === "/api/leads") {
    const body = await collectBody(req);
    const leads = readJson(LEADS_FILE, []);
    const payload = { id: `lead-${Date.now()}`, createdAt: new Date().toISOString(), type: "lead", ...body };
    leads.unshift(payload);
    writeJson(LEADS_FILE, leads);
    return sendJson(res, 201, { ok: true, message: "Заявка отправлена. Мы свяжемся с вами в течение рабочего дня." });
  }
  if (req.method === "GET" && pathname === "/api/leads") {
    if (!requireUser(req, res, "admin")) return;
    return sendJson(res, 200, readJson(LEADS_FILE, []));
  }

  if (req.method === "POST" && pathname === "/api/orders") {
    const body = await collectBody(req);
    return handleOrder(body, req, res);
  }
  if (req.method === "GET" && pathname === "/api/orders") {
    const user = requireUser(req, res);
    if (!user) return;
    const orders = readJson(ORDERS_FILE, []);
    return sendJson(res, 200, user.role === "admin" ? orders : orders.filter((item) => item.userId === user.id || (item.email && item.email === user.email)));
  }
  if (req.method === "PATCH" && /^\/api\/orders\/[^/]+\/status$/.test(pathname)) {
    if (!requireUser(req, res, "admin")) return;
    const body = await collectBody(req);
    if (!ORDER_STATUSES.includes(body.status)) return sendJson(res, 400, { message: "Некорректный статус" });
    const id = pathname.split("/")[3];
    const orders = readJson(ORDERS_FILE, []);
    const index = orders.findIndex((item) => item.id === id);
    if (index < 0) return sendJson(res, 404, { message: "Заказ не найден" });
    orders[index].status = body.status;
    orders[index].updatedAt = new Date().toISOString();
    writeJson(ORDERS_FILE, orders);
    return sendJson(res, 200, { message: "Статус обновлён", order: orders[index] });
  }

  if (req.method === "POST" && pathname === "/api/products") {
    if (!requireUser(req, res, "admin")) return;
    const body = await collectBody(req);
    const products = readJson(PRODUCTS_FILE, []);
    const product = prepareProduct(body);
    if (products.some((item) => String(item.id) === String(product.id))) product.id = `${product.id}-${Date.now()}`;
    products.unshift(product);
    writeJson(PRODUCTS_FILE, products);
    return sendJson(res, 201, { message: "Модель добавлена", product });
  }
  if (req.method === "PUT" && pathname.startsWith("/api/products/")) {
    if (!requireUser(req, res, "admin")) return;
    const id = pathname.replace("/api/products/", "");
    const body = await collectBody(req);
    const products = readJson(PRODUCTS_FILE, []);
    const index = products.findIndex((item) => String(item.id) === String(id));
    if (index < 0) return sendJson(res, 404, { message: "Модель не найдена" });
    products[index] = prepareProduct({ ...body, id }, products[index]);
    writeJson(PRODUCTS_FILE, products);
    return sendJson(res, 200, { message: "Модель обновлена", product: products[index] });
  }
  if (req.method === "DELETE" && pathname.startsWith("/api/products/")) {
    if (!requireUser(req, res, "admin")) return;
    const id = pathname.replace("/api/products/", "");
    const products = readJson(PRODUCTS_FILE, []);
    writeJson(PRODUCTS_FILE, products.filter((item) => String(item.id) !== String(id)));
    return sendJson(res, 200, { message: "Модель удалена" });
  }

  if (req.method === "GET" && pages[pathname]) return sendFile(res, path.join(ROOT_DIR, pages[pathname]));

  if (req.method === "GET") {
    const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const filePath = path.resolve(ROOT_DIR, relative);
    if (filePath.startsWith(`${ROOT_DIR}${path.sep}`) || filePath === path.join(ROOT_DIR, "index.html")) {
      return sendFile(res, filePath);
    }
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not Found");
}

const server = http.createServer((req, res) => {
  router(req, res).catch((error) => {
    console.error(error);
    sendJson(res, 500, { message: "Ошибка сервера", detail: error.message });
  });
});

server.listen(PORT, () => {
  console.log(`StepSeason Factory server started on http://localhost:${PORT}`);
  console.log("Demo admin: admin@stepseason.ru / admin123");
});
