<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path = '/' . ltrim(rawurldecode($path), '/');

try {
    if ($method === 'GET' && $path === '/api/health') {
        db()->query('SELECT 1');
        json_response(['ok' => true, 'database' => 'mysql']);
    }

    if ($method === 'GET' && $path === '/api/products') {
        $where = [];
        $params = [];
        foreach (['category', 'style', 'room'] as $field) {
            $value = trim((string)($_GET[$field] ?? ''));
            if ($value !== '' && $value !== 'all') {
                $where[] = "{$field} = ?";
                $params[] = $value;
            }
        }
        $query = trim((string)($_GET['query'] ?? ''));
        if ($query !== '') {
            $where[] = 'CONCAT_WS(" ", name, description, material) LIKE ?';
            $params[] = '%' . $query . '%';
        }
        $priceMax = (int)($_GET['priceMax'] ?? 0);
        if ($priceMax > 0) {
            $where[] = 'price_value <= ?';
            $params[] = $priceMax;
        }
        $sortMap = [
            'price-asc' => 'price_value ASC',
            'price-desc' => 'price_value DESC',
            'name-asc' => 'name ASC',
            'default' => 'created_at ASC',
        ];
        $sort = $sortMap[$_GET['sort'] ?? 'default'] ?? $sortMap['default'];
        $sql = 'SELECT * FROM products' . ($where ? ' WHERE ' . implode(' AND ', $where) : '') . " ORDER BY {$sort}";
        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        json_response(array_map('product_from_row', $stmt->fetchAll()));
    }

    if ($method === 'GET' && preg_match('#^/api/products/([^/]+)$#', $path, $matches)) {
        $stmt = db()->prepare('SELECT * FROM products WHERE id = ? LIMIT 1');
        $stmt->execute([$matches[1]]);
        $row = $stmt->fetch();
        if (!$row) json_response(['message' => 'Проект не найден'], 404);
        json_response(product_from_row($row));
    }

    if ($method === 'POST' && $path === '/api/auth/register') {
        $body = request_json();
        $email = normalize_email($body['email'] ?? '');
        $password = (string)($body['password'] ?? '');
        $name = text_value($body, 'name');
        $role = ($body['role'] ?? '') === 'b2b' ? 'b2b' : 'b2c';
        $company = $role === 'b2b' ? text_value($body, 'company') : '';
        $inn = $role === 'b2b' ? text_value($body, 'inn') : '';

        if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6) {
            json_response(['message' => 'Укажите имя, корректный email и пароль не короче 6 символов'], 400);
        }
        if ($role === 'b2b' && ($company === '' || !preg_match('/^\d{10}(\d{2})?$/', $inn))) {
            json_response(['message' => 'Для B2B-аккаунта укажите компанию и корректный ИНН'], 400);
        }

        $pdo = db();
        $check = $pdo->prepare('SELECT 1 FROM users WHERE email = ? LIMIT 1');
        $check->execute([$email]);
        if ($check->fetchColumn()) json_response(['message' => 'Пользователь с таким email уже существует'], 409);

        $id = make_id('user');
        $stmt = $pdo->prepare(
            'INSERT INTO users (id, name, email, password_hash, role, phone, city, company, inn, discount, created_at, updated_at) '
            . 'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())'
        );
        $stmt->execute([
            $id, $name, $email, password_hash($password, PASSWORD_DEFAULT), $role,
            text_value($body, 'phone'), text_value($body, 'city'), $company, $inn, $role === 'b2b' ? 5 : 0
        ]);
        $userStmt = $pdo->prepare('SELECT * FROM users WHERE id = ?');
        $userStmt->execute([$id]);
        $user = $userStmt->fetch();
        json_response(['message' => 'Регистрация завершена', 'token' => create_session($id), 'user' => public_user($user)], 201);
    }

    if ($method === 'POST' && $path === '/api/auth/login') {
        $body = request_json();
        $email = normalize_email($body['email'] ?? '');
        $stmt = db()->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        if (!$user || !password_verify((string)($body['password'] ?? ''), $user['password_hash'])) {
            json_response(['message' => 'Неверный email или пароль'], 401);
        }
        json_response(['message' => 'Вход выполнен', 'token' => create_session($user['id']), 'user' => public_user($user)]);
    }

    if ($method === 'POST' && $path === '/api/auth/logout') {
        $token = bearer_token();
        if ($token !== '') {
            $stmt = db()->prepare('DELETE FROM sessions WHERE token_hash = ?');
            $stmt->execute([hash('sha256', $token)]);
        }
        json_response(['ok' => true, 'message' => 'Вы вышли из аккаунта']);
    }

    if ($method === 'GET' && $path === '/api/auth/me') {
        json_response(public_user(require_user()));
    }

    if ($method === 'PUT' && $path === '/api/users/me') {
        $user = require_user();
        $body = request_json();
        $fields = [];
        $params = [];
        $map = ['name' => 'name', 'phone' => 'phone', 'city' => 'city', 'company' => 'company', 'inn' => 'inn'];
        foreach ($map as $key => $column) {
            if (array_key_exists($key, $body)) {
                $fields[] = "{$column} = ?";
                $params[] = text_value($body, $key);
            }
        }
        if (!empty($body['password'])) {
            if (strlen((string)$body['password']) < 6) json_response(['message' => 'Новый пароль должен содержать минимум 6 символов'], 400);
            $fields[] = 'password_hash = ?';
            $params[] = password_hash((string)$body['password'], PASSWORD_DEFAULT);
        }
        if ($fields) {
            $fields[] = 'updated_at = UTC_TIMESTAMP()';
            $params[] = $user['id'];
            $stmt = db()->prepare('UPDATE users SET ' . implode(', ', $fields) . ' WHERE id = ?');
            $stmt->execute($params);
        }
        $stmt = db()->prepare('SELECT * FROM users WHERE id = ?');
        $stmt->execute([$user['id']]);
        json_response(['message' => 'Профиль обновлён', 'user' => public_user($stmt->fetch())]);
    }

    if ($method === 'GET' && $path === '/api/users') {
        require_user('admin');
        $rows = db()->query('SELECT * FROM users ORDER BY created_at DESC')->fetchAll();
        json_response(array_map('public_user', $rows));
    }

    if ($method === 'PATCH' && preg_match('#^/api/users/([^/]+)/role$#', $path, $matches)) {
        require_user('admin');
        $body = request_json();
        $role = (string)($body['role'] ?? '');
        if (!in_array($role, USER_ROLES, true)) json_response(['message' => 'Некорректная роль'], 400);
        $exists = db()->prepare('SELECT 1 FROM users WHERE id = ?');
        $exists->execute([$matches[1]]);
        if (!$exists->fetchColumn()) json_response(['message' => 'Пользователь не найден'], 404);
        $discount = $role === 'b2b' ? 5 : 0;
        $stmt = db()->prepare('UPDATE users SET role = ?, discount = IF(? = "b2b" AND discount > 0, discount, ?), updated_at = UTC_TIMESTAMP() WHERE id = ?');
        $stmt->execute([$role, $role, $discount, $matches[1]]);
        $stmt = db()->prepare('SELECT * FROM users WHERE id = ?');
        $stmt->execute([$matches[1]]);
        json_response(['message' => 'Роль обновлена', 'user' => public_user($stmt->fetch())]);
    }

    if ($method === 'DELETE' && preg_match('#^/api/users/([^/]+)$#', $path, $matches)) {
        $admin = require_user('admin');
        if ($matches[1] === $admin['id']) json_response(['message' => 'Нельзя удалить собственный аккаунт'], 400);
        $stmt = db()->prepare('DELETE FROM users WHERE id = ?');
        $stmt->execute([$matches[1]]);
        if ($stmt->rowCount() === 0) json_response(['message' => 'Пользователь не найден'], 404);
        json_response(['message' => 'Пользователь удалён']);
    }

    if ($method === 'POST' && $path === '/api/leads') {
        $body = request_json();
        $name = text_value($body, 'name');
        $phone = text_value($body, 'phone');
        if ($name === '' || $phone === '') json_response(['message' => 'Укажите имя и телефон'], 400);
        $id = make_id('lead');
        $stmt = db()->prepare(
            'INSERT INTO leads (id, lead_type, name, phone, email, company, project_type, budget, message, payload_json, created_at) '
            . 'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())'
        );
        $stmt->execute([
            $id, text_value($body, 'leadType', 'regular'), $name, $phone, normalize_email($body['email'] ?? ''),
            text_value($body, 'company'), text_value($body, 'projectType'), text_value($body, 'budget'),
            text_value($body, 'message'), json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
        ]);
        json_response(['ok' => true, 'message' => 'Заявка отправлена. Мы свяжемся с вами в течение рабочего дня.'], 201);
    }

    if ($method === 'GET' && $path === '/api/leads') {
        require_user('admin');
        $rows = db()->query('SELECT * FROM leads ORDER BY created_at DESC')->fetchAll();
        $result = array_map(static fn(array $row): array => [
            'id' => $row['id'], 'createdAt' => iso_date($row['created_at']), 'type' => 'lead',
            'leadType' => $row['lead_type'], 'name' => $row['name'], 'phone' => $row['phone'],
            'email' => $row['email'], 'company' => $row['company'], 'projectType' => $row['project_type'],
            'budget' => $row['budget'], 'message' => $row['message']
        ], $rows);
        json_response($result);
    }

    if ($method === 'POST' && $path === '/api/orders') {
        $body = request_json();
        $user = current_user();
        $items = is_array($body['items'] ?? null) ? $body['items'] : [];
        $name = text_value($body, 'name', (string)($user['name'] ?? ''));
        $phone = text_value($body, 'phone', (string)($user['phone'] ?? ''));
        $productName = text_value($body, 'productName');
        if ($productName === '' && $items) $productName = implode(', ', array_map(fn($item) => (string)($item['name'] ?? ''), $items));
        if ($name === '' || $phone === '' || ($productName === '' && !$items)) {
            json_response(['message' => 'Заполните имя, телефон и добавьте товары в заказ'], 400);
        }

        $id = make_id('order');
        $pdo = db();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO orders (id, user_id, customer_role, status, name, email, phone, city, address, delivery_method, payment_method, budget, deadline, message, product_name, subtotal, delivery_cost, total, total_weight, created_at, updated_at) '
                . 'VALUES (?, ?, ?, "Новый", ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())'
            );
            $stmt->execute([
                $id, $user['id'] ?? null, $user['role'] ?? 'guest', $name,
                normalize_email($body['email'] ?? ($user['email'] ?? '')), $phone,
                text_value($body, 'city', (string)($user['city'] ?? '')), text_value($body, 'address'),
                text_value($body, 'deliveryMethod', 'Доставка'), text_value($body, 'paymentMethod', 'Оплата после согласования'),
                text_value($body, 'budget'), text_value($body, 'deadline'), text_value($body, 'message'), $productName,
                numeric_value($body['subtotal'] ?? null), numeric_value($body['deliveryCost'] ?? null),
                numeric_value($body['total'] ?? null), numeric_value($body['totalWeight'] ?? null)
            ]);
            $itemStmt = $pdo->prepare(
                'INSERT INTO order_items (order_id, product_id, product_snapshot_id, name, image, price_label, price_value, weight_kg, lead_time, link, item_type, quantity) '
                . 'VALUES (?, (SELECT id FROM products WHERE id = ? LIMIT 1), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            foreach ($items as $item) {
                $productId = text_value($item, 'id');
                $itemStmt->execute([
                    $id, $productId, $productId, text_value($item, 'name', 'Товар'), text_value($item, 'image'),
                    text_value($item, 'price'), (int)numeric_value($item['priceValue'] ?? null, parse_price($item['price'] ?? '')),
                    numeric_value($item['weightKg'] ?? null, 60), text_value($item, 'leadTime'), text_value($item, 'link'),
                    text_value($item, 'type', 'product'), max(1, (int)numeric_value($item['quantity'] ?? null, 1))
                ]);
            }
            $pdo->commit();
        } catch (Throwable $error) {
            $pdo->rollBack();
            throw $error;
        }
        $stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ?');
        $stmt->execute([$id]);
        $order = order_from_row($stmt->fetch());
        json_response(['ok' => true, 'order' => $order, 'message' => "Заказ {$id} оформлен. Менеджер подтвердит детали проекта."], 201);
    }

    if ($method === 'GET' && $path === '/api/orders') {
        $user = require_user();
        if ($user['role'] === 'admin') {
            $stmt = db()->query('SELECT * FROM orders ORDER BY created_at DESC');
        } else {
            $stmt = db()->prepare('SELECT * FROM orders WHERE user_id = ? OR (email <> "" AND email = ?) ORDER BY created_at DESC');
            $stmt->execute([$user['id'], $user['email']]);
        }
        json_response(array_map('order_from_row', $stmt->fetchAll()));
    }

    if ($method === 'PATCH' && preg_match('#^/api/orders/([^/]+)/status$#', $path, $matches)) {
        require_user('admin');
        $body = request_json();
        $status = (string)($body['status'] ?? '');
        if (!in_array($status, ORDER_STATUSES, true)) json_response(['message' => 'Некорректный статус'], 400);
        $exists = db()->prepare('SELECT 1 FROM orders WHERE id = ?');
        $exists->execute([$matches[1]]);
        if (!$exists->fetchColumn()) json_response(['message' => 'Заказ не найден'], 404);
        $stmt = db()->prepare('UPDATE orders SET status = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?');
        $stmt->execute([$status, $matches[1]]);
        $stmt = db()->prepare('SELECT * FROM orders WHERE id = ?');
        $stmt->execute([$matches[1]]);
        json_response(['message' => 'Статус обновлён', 'order' => order_from_row($stmt->fetch())]);
    }

    if ($method === 'POST' && $path === '/api/products') {
        require_user('admin');
        $product = normalize_product(request_json());
        $check = db()->prepare('SELECT 1 FROM products WHERE id = ?');
        $check->execute([$product['id']]);
        if ($check->fetchColumn()) $product['id'] .= '-' . bin2hex(random_bytes(2));
        $stmt = db()->prepare(
            'INSERT INTO products (id, name, category, style, room, price_label, price_value, weight_kg, lead_time, material, description, image, gallery_json, features_json, created_at, updated_at) '
            . 'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())'
        );
        $stmt->execute([
            $product['id'], $product['name'], $product['category'], $product['style'], $product['room'], $product['price'],
            $product['priceValue'], $product['weightKg'], $product['leadTime'], $product['material'], $product['description'],
            $product['image'], json_encode($product['gallery'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            json_encode($product['features'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
        ]);
        $stmt = db()->prepare('SELECT * FROM products WHERE id = ?');
        $stmt->execute([$product['id']]);
        json_response(['message' => 'Товар добавлен', 'product' => product_from_row($stmt->fetch())], 201);
    }

    if ($method === 'PUT' && preg_match('#^/api/products/([^/]+)$#', $path, $matches)) {
        require_user('admin');
        $stmt = db()->prepare('SELECT * FROM products WHERE id = ?');
        $stmt->execute([$matches[1]]);
        $row = $stmt->fetch();
        if (!$row) json_response(['message' => 'Товар не найден'], 404);
        $existing = product_from_row($row);
        $product = normalize_product(array_merge(request_json(), ['id' => $matches[1]]), $existing);
        $update = db()->prepare(
            'UPDATE products SET name=?, category=?, style=?, room=?, price_label=?, price_value=?, weight_kg=?, lead_time=?, material=?, description=?, image=?, gallery_json=?, features_json=?, updated_at=UTC_TIMESTAMP() WHERE id=?'
        );
        $update->execute([
            $product['name'], $product['category'], $product['style'], $product['room'], $product['price'], $product['priceValue'],
            $product['weightKg'], $product['leadTime'], $product['material'], $product['description'], $product['image'],
            json_encode($product['gallery'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            json_encode($product['features'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $matches[1]
        ]);
        $stmt->execute([$matches[1]]);
        json_response(['message' => 'Товар обновлён', 'product' => product_from_row($stmt->fetch())]);
    }

    if ($method === 'DELETE' && preg_match('#^/api/products/([^/]+)$#', $path, $matches)) {
        require_user('admin');
        $stmt = db()->prepare('DELETE FROM products WHERE id = ?');
        $stmt->execute([$matches[1]]);
        if ($stmt->rowCount() === 0) json_response(['message' => 'Товар не найден'], 404);
        json_response(['message' => 'Товар удалён']);
    }

    json_response(['message' => 'Маршрут API не найден'], 404);
} catch (PDOException $error) {
    error_log($error->__toString());
    json_response(['message' => 'Ошибка базы данных'], 500);
} catch (Throwable $error) {
    error_log($error->__toString());
    json_response(['message' => 'Ошибка сервера', 'detail' => env_value('APP_DEBUG') === '1' ? $error->getMessage() : null], 500);
}
