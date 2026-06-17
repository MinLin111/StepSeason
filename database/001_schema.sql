SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(80) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('b2c','b2b','admin') NOT NULL DEFAULT 'b2c',
    phone VARCHAR(80) NOT NULL DEFAULT '',
    city VARCHAR(160) NOT NULL DEFAULT '',
    company VARCHAR(190) NOT NULL DEFAULT '',
    inn VARCHAR(20) NOT NULL DEFAULT '',
    discount TINYINT UNSIGNED NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    INDEX idx_users_role (role),
    INDEX idx_users_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
    token_hash CHAR(64) PRIMARY KEY,
    user_id VARCHAR(80) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    expires_at DATETIME(3) NOT NULL,
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_sessions_user (user_id),
    INDEX idx_sessions_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(128) PRIMARY KEY,
    name VARCHAR(190) NOT NULL,
    category VARCHAR(80) NOT NULL,
    style VARCHAR(80) NOT NULL,
    room VARCHAR(80) NOT NULL,
    price_label VARCHAR(100) NOT NULL,
    price_value DECIMAL(12,2) NOT NULL DEFAULT 0,
    weight_kg DECIMAL(10,2) NOT NULL DEFAULT 0,
    lead_time VARCHAR(100) NOT NULL DEFAULT '',
    material TEXT NOT NULL,
    description TEXT NOT NULL,
    image TEXT NOT NULL,
    gallery_json JSON NOT NULL,
    features_json JSON NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    INDEX idx_products_filters (category, style, room),
    INDEX idx_products_price (price_value),
    FULLTEXT INDEX ft_products_search (name, description, material)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(96) PRIMARY KEY,
    user_id VARCHAR(80) NULL,
    customer_role ENUM('guest','b2c','b2b','admin') NOT NULL DEFAULT 'guest',
    status VARCHAR(40) NOT NULL DEFAULT 'Новый',
    name VARCHAR(160) NOT NULL,
    email VARCHAR(190) NOT NULL DEFAULT '',
    phone VARCHAR(80) NOT NULL,
    city VARCHAR(160) NOT NULL DEFAULT '',
    address VARCHAR(255) NOT NULL DEFAULT '',
    delivery_method VARCHAR(160) NOT NULL DEFAULT '',
    payment_method VARCHAR(160) NOT NULL DEFAULT '',
    budget VARCHAR(160) NOT NULL DEFAULT '',
    deadline VARCHAR(160) NOT NULL DEFAULT '',
    message TEXT NOT NULL,
    product_name TEXT NOT NULL,
    subtotal DECIMAL(14,2) NOT NULL DEFAULT 0,
    delivery_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
    total DECIMAL(14,2) NOT NULL DEFAULT 0,
    total_weight DECIMAL(12,2) NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_orders_user (user_id),
    INDEX idx_orders_email (email),
    INDEX idx_orders_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id VARCHAR(96) NOT NULL,
    product_id VARCHAR(128) NULL,
    product_snapshot_id VARCHAR(128) NOT NULL DEFAULT '',
    name VARCHAR(190) NOT NULL,
    image TEXT NOT NULL,
    price_label VARCHAR(100) NOT NULL DEFAULT '',
    price_value DECIMAL(12,2) NOT NULL DEFAULT 0,
    weight_kg DECIMAL(10,2) NOT NULL DEFAULT 0,
    lead_time VARCHAR(100) NOT NULL DEFAULT '',
    link TEXT NOT NULL,
    item_type VARCHAR(40) NOT NULL DEFAULT 'product',
    quantity INT UNSIGNED NOT NULL DEFAULT 1,
    CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
    INDEX idx_order_items_order (order_id),
    INDEX idx_order_items_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leads (
    id VARCHAR(96) PRIMARY KEY,
    lead_type VARCHAR(40) NOT NULL DEFAULT 'regular',
    name VARCHAR(160) NOT NULL,
    phone VARCHAR(80) NOT NULL,
    email VARCHAR(190) NOT NULL DEFAULT '',
    company VARCHAR(190) NOT NULL DEFAULT '',
    project_type VARCHAR(120) NOT NULL DEFAULT '',
    budget VARCHAR(160) NOT NULL DEFAULT '',
    message TEXT NOT NULL,
    payload_json JSON NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX idx_leads_created (created_at),
    INDEX idx_leads_type (lead_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
