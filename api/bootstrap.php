<?php
declare(strict_types=1);

date_default_timezone_set('UTC');
ini_set('display_errors', getenv('APP_DEBUG') === '1' ? '1' : '0');
error_reporting(E_ALL);

const ORDER_STATUSES = ['Новый', 'Принят', 'Готовится', 'Готов', 'Доставлен', 'Отменён'];
const USER_ROLES = ['b2c', 'b2b', 'admin'];

function env_value(string $key, string $default = ''): string
{
    $value = getenv($key);
    return $value === false ? $default : $value;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = env_value('DB_HOST', 'db');
    $port = env_value('DB_PORT', '3306');
    $name = env_value('DB_NAME', 'stepseason');
    $user = env_value('DB_USER', 'stepseason');
    $password = env_value('DB_PASSWORD', 'stepseason_password');
    $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";

    $lastError = null;
    for ($attempt = 1; $attempt <= 10; $attempt++) {
        try {
            $pdo = new PDO(
                $dsn . ";charset=utf8mb4",
                $user,
                $password,
                [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false,
                    PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4, time_zone = '+00:00'"
                ]
            );

            return $pdo;
        } catch (PDOException $error) {
            $lastError = $error;
            usleep(300_000);
        }
    }

    throw $lastError ?? new RuntimeException('Не удалось подключиться к базе данных');
}

function json_response(mixed $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function request_json(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        json_response(['message' => 'Некорректный JSON'], 400);
    }
    return $data;
}

function normalize_email(mixed $value): string
{
    return strtolower(trim((string)$value));
}

function text_value(array $source, string $key, string $default = ''): string
{
    return trim((string)($source[$key] ?? $default));
}

function numeric_value(mixed $value, float $default = 0): float
{
    return is_numeric($value) ? (float)$value : $default;
}

function parse_price(mixed $value): int
{
    $digits = preg_replace('/[^0-9]/u', '', (string)$value);
    return (int)($digits ?: 0);
}

function make_id(string $prefix): string
{
    return $prefix . '-' . (int)floor(microtime(true) * 1000) . '-' . bin2hex(random_bytes(3));
}

function iso_date(?string $value): ?string
{
    if (!$value) return null;
    $timestamp = strtotime($value . (str_contains($value, 'Z') || str_contains($value, '+') ? '' : ' UTC'));
    return $timestamp === false ? $value : gmdate('Y-m-d\TH:i:s.000\Z', $timestamp);
}

function decode_json_field(mixed $value, array $fallback = []): array
{
    if (is_array($value)) return $value;
    if (!is_string($value) || trim($value) === '') return $fallback;
    $decoded = json_decode($value, true);
    return is_array($decoded) ? $decoded : $fallback;
}

function bearer_token(): string
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if ($header === '' && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        $header = $headers['Authorization'] ?? $headers['authorization'] ?? '';
    }
    if (preg_match('/^Bearer\s+(.+)$/i', trim($header), $matches)) {
        return trim($matches[1]);
    }
    return trim((string)($_SERVER['HTTP_X_SESSION_TOKEN'] ?? ''));
}

function public_user(array $row): array
{
    return [
        'id' => $row['id'],
        'name' => $row['name'],
        'email' => $row['email'],
        'role' => $row['role'],
        'phone' => $row['phone'] ?? '',
        'city' => $row['city'] ?? '',
        'company' => $row['company'] ?? '',
        'inn' => $row['inn'] ?? '',
        'discount' => (int)($row['discount'] ?? 0),
        'createdAt' => iso_date($row['created_at'] ?? null),
    ];
}

function current_user(): ?array
{
    $token = bearer_token();
    if ($token === '') return null;
    $hash = hash('sha256', $token);
    $stmt = db()->prepare(
        'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id '
        . 'WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP() LIMIT 1'
    );
    $stmt->execute([$hash]);
    $user = $stmt->fetch();
    return $user ?: null;
}

function require_user(?string $role = null): array
{
    $user = current_user();
    if (!$user) json_response(['message' => 'Необходимо войти в аккаунт'], 401);
    if ($role !== null && $user['role'] !== $role) {
        json_response(['message' => 'Недостаточно прав'], 403);
    }
    return $user;
}

function create_session(string $userId): string
{
    $token = bin2hex(random_bytes(32));
    $hash = hash('sha256', $token);
    $pdo = db();
    $pdo->prepare('DELETE FROM sessions WHERE expires_at <= UTC_TIMESTAMP()')->execute();
    $stmt = $pdo->prepare(
        'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) '
        . 'VALUES (?, ?, UTC_TIMESTAMP(), DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY))'
    );
    $stmt->execute([$hash, $userId]);
    return $token;
}

function product_from_row(array $row): array
{
    return [
        'id' => $row['id'],
        'name' => $row['name'],
        'category' => $row['category'],
        'style' => $row['style'],
        'room' => $row['room'],
        'price' => $row['price_label'],
        'priceValue' => (int)$row['price_value'],
        'weightKg' => (float)$row['weight_kg'],
        'leadTime' => $row['lead_time'],
        'material' => $row['material'],
        'description' => $row['description'],
        'image' => $row['image'],
        'gallery' => decode_json_field($row['gallery_json']),
        'features' => decode_json_field($row['features_json']),
        'createdAt' => iso_date($row['created_at'] ?? null),
        'updatedAt' => iso_date($row['updated_at'] ?? null),
    ];
}

function normalize_list(mixed $value): array
{
    if (is_array($value)) {
        return array_values(array_filter(array_map(fn($item) => trim((string)$item), $value)));
    }
    return array_values(array_filter(array_map('trim', preg_split('/\r?\n/', (string)$value) ?: [])));
}

function normalize_product(array $body, ?array $existing = null): array
{
    $existing ??= [];
    $priceLabel = text_value($body, 'price', (string)($existing['price'] ?? ''));
    $priceValue = (int)numeric_value($body['priceValue'] ?? null, 0);
    if ($priceValue <= 0) $priceValue = parse_price($priceLabel);
    if ($priceValue <= 0) $priceValue = (int)($existing['priceValue'] ?? 0);
    if ($priceLabel === '') $priceLabel = 'от ' . number_format($priceValue, 0, ',', ' ') . ' ₽';

    $image = text_value($body, 'image', (string)($existing['image'] ?? ''));
    $gallery = array_key_exists('gallery', $body) ? normalize_list($body['gallery']) : ($existing['gallery'] ?? []);
    if (!$gallery && $image !== '') $gallery = [$image];
    $features = array_key_exists('features', $body) ? normalize_list($body['features']) : ($existing['features'] ?? []);

    $id = text_value($body, 'id');
    if ($id === '') $id = (string)($existing['id'] ?? make_id('product'));
    $name = text_value($body, 'name');
    if ($name === '') $name = (string)($existing['name'] ?? 'Без названия');
    $category = text_value($body, 'category');
    if ($category === '') $category = (string)($existing['category'] ?? 'living');
    $style = text_value($body, 'style');
    if ($style === '') $style = (string)($existing['style'] ?? 'modern');
    $room = text_value($body, 'room');
    if ($room === '') $room = (string)($existing['room'] ?? 'living');

    return [
        'id' => $id,
        'name' => $name,
        'category' => $category,
        'style' => $style,
        'room' => $room,
        'price' => $priceLabel,
        'priceValue' => $priceValue,
        'weightKg' => max(0, numeric_value($body['weightKg'] ?? null, (float)($existing['weightKg'] ?? 60))),
        'leadTime' => text_value($body, 'leadTime', (string)($existing['leadTime'] ?? '20 дней')),
        'material' => text_value($body, 'material', (string)($existing['material'] ?? 'Материалы уточняются')),
        'description' => text_value($body, 'description', (string)($existing['description'] ?? '')),
        'image' => $image,
        'gallery' => $gallery,
        'features' => $features,
    ];
}

function order_items(string $orderId): array
{
    $stmt = db()->prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC');
    $stmt->execute([$orderId]);
    return array_map(static function (array $item): array {
        return [
            'id' => $item['product_snapshot_id'] ?: ($item['product_id'] ?: (string)$item['id']),
            'name' => $item['name'],
            'image' => $item['image'],
            'price' => $item['price_label'],
            'priceValue' => (int)$item['price_value'],
            'weightKg' => (float)$item['weight_kg'],
            'leadTime' => $item['lead_time'],
            'link' => $item['link'],
            'type' => $item['item_type'],
            'quantity' => (int)$item['quantity'],
        ];
    }, $stmt->fetchAll());
}

function order_from_row(array $row): array
{
    return [
        'id' => $row['id'],
        'createdAt' => iso_date($row['created_at']),
        'updatedAt' => iso_date($row['updated_at']),
        'type' => 'order',
        'status' => $row['status'],
        'userId' => $row['user_id'],
        'customerRole' => $row['customer_role'],
        'name' => $row['name'],
        'email' => $row['email'],
        'phone' => $row['phone'],
        'city' => $row['city'],
        'address' => $row['address'],
        'deliveryMethod' => $row['delivery_method'],
        'paymentMethod' => $row['payment_method'],
        'budget' => $row['budget'],
        'deadline' => $row['deadline'],
        'message' => $row['message'],
        'productName' => $row['product_name'],
        'items' => order_items($row['id']),
        'subtotal' => (float)$row['subtotal'],
        'deliveryCost' => (float)$row['delivery_cost'],
        'total' => (float)$row['total'],
        'totalWeight' => (float)$row['total_weight'],
    ];
}
