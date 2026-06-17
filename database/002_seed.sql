SET NAMES utf8mb4;
SET time_zone = '+00:00';

INSERT INTO users (id,name,email,password_hash,role,phone,city,company,inn,discount,created_at,updated_at) VALUES 
('user-admin','Администратор','admin@stepseason.ru','$2y$12$eYhmNopWiDWqh2C79Tg0XeSK3wD53HBisHoRCEqAw2Iaxrpd4h04i','admin','+7 (999) 000-00-01','','','',0,'2026-06-14 13:55:26.886','2026-06-14 13:55:26.886') 
ON DUPLICATE KEY UPDATE name=VALUES(name), email=VALUES(email), role=VALUES(role), phone=VALUES(phone), city=VALUES(city), company=VALUES(company), inn=VALUES(inn), discount=VALUES(discount);

INSERT INTO users (id,name,email,password_hash,role,phone,city,company,inn,discount,created_at,updated_at) VALUES 
('user-client','Лариса Долина','client@stepseason.ru','$2y$12$LNAlQ.n5DKtZ9u2hsEMo9elKVUdKYkCOUbdwJduecwMhp65u4xO4q','b2c','+7 (999) 000-00-02','Москва','','',0,'2026-06-14 13:55:27.032','2026-06-14 13:55:27.032') 
ON DUPLICATE KEY UPDATE name=VALUES(name), email=VALUES(email), role=VALUES(role), phone=VALUES(phone), city=VALUES(city), company=VALUES(company), inn=VALUES(inn), discount=VALUES(discount);

INSERT INTO users (id,name,email,password_hash,role,phone,city,company,inn,discount,created_at,updated_at) VALUES 
('user-b2b','Семен Лобанов','b2b@stepseason.ru','$2y$12$6JG81aPzoPnPhnVkb3dz8.BCOKZFD0mXiMzlUD/bNzEe4Edb0fekW','b2b','+7 (999) 000-00-03','Санкт-Петербург','ООО MedicLook','7701234567',10,'2026-06-14 13:55:27.128','2026-06-14 13:55:27.128') 
ON DUPLICATE KEY UPDATE name=VALUES(name), email=VALUES(email), role=VALUES(role), phone=VALUES(phone), city=VALUES(city), company=VALUES(company), inn=VALUES(inn), discount=VALUES(discount);


-- Кроссовки
INSERT INTO products (id,name,category,style,room,price_label,price_value,weight_kg,lead_time,material,description,image,gallery_json,features_json,created_at,updated_at) VALUES 
('sneaker-urban','Urban Sneakers','sneakers','minimal','sneakers','от 7 500 ₽',7500,1.2,'14 дней','Эко-кожа, текстиль, термопластичная подошва','Лёгкие кроссовки для города с дышащим верхом и анатомической стелькой. Идеальны для повседневной носки.','https://i.pinimg.com/736x/ff/3a/a7/ff3aa7d26e1713fe510f7f357feb472c.jpg','["https://i.pinimg.com/736x/ff/3a/a7/ff3aa7d26e1713fe510f7f357feb472c.jpg","https://i.pinimg.com/736x/ff/3a/a7/ff3aa7d26e1713fe510f7f357feb472c.jpg","https://i.pinimg.com/736x/ff/3a/a7/ff3aa7d26e1713fe510f7f357feb472c.jpg"]','["Амортизирующая подошва","Сетчатый верх для вентиляции","Съёмная ортопедическая стелька"]',UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)) 
ON DUPLICATE KEY UPDATE name=VALUES(name), category=VALUES(category), style=VALUES(style), room=VALUES(room), price_label=VALUES(price_label), price_value=VALUES(price_value), weight_kg=VALUES(weight_kg), lead_time=VALUES(lead_time), material=VALUES(material), description=VALUES(description), image=VALUES(image), gallery_json=VALUES(gallery_json), features_json=VALUES(features_json);

-- Ботинки зимние
INSERT INTO products (id,name,category,style,room,price_label,price_value,weight_kg,lead_time,material,description,image,gallery_json,features_json,created_at,updated_at) VALUES 
('boots-winter','Winter Boots Pro','boots','warm','boots','от 12 900 ₽',12900,1.8,'21 день','Натуральная кожа, мембрана Gore-Tex, утеплитель Thinsulate','Тёплые зимние ботинки с мембранной защитой от влаги и снега, нескользящей подошвой для комфортной ходьбы в гололёд.','https://i.pinimg.com/736x/8d/86/1d/8d861df6cc64bd6b5f1f711cd93d9976.jpg','["https://i.pinimg.com/736x/8d/86/1d/8d861df6cc64bd6b5f1f711cd93d9976.jpg","https://i.pinimg.com/736x/8d/86/1d/8d861df6cc64bd6b5f1f711cd93d9976.jpg","https://i.pinimg.com/736x/8d/86/1d/8d861df6cc64bd6b5f1f711cd93d9976.jpg"]','["Водонепроницаемая мембрана","Утеплитель до -25°C","Противоскользящая подошва"]',UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)) 
ON DUPLICATE KEY UPDATE name=VALUES(name), category=VALUES(category), style=VALUES(style), room=VALUES(room), price_label=VALUES(price_label), price_value=VALUES(price_value), weight_kg=VALUES(weight_kg), lead_time=VALUES(lead_time), material=VALUES(material), description=VALUES(description), image=VALUES(image), gallery_json=VALUES(gallery_json), features_json=VALUES(features_json);

-- Лоферы Autumn Loafers
INSERT INTO products (id,name,category,style,room,price_label,price_value,weight_kg,lead_time,material,description,image,gallery_json,features_json,created_at,updated_at) VALUES 
('loafers-autumn','Autumn Loafers','loafers','minimal','loafers','от 8 900 ₽',8900,1.1,'14 дней','Натуральная замша, резиновая подошва','Элегантные осенние лоферы из натуральной замши на мягкой подошве. Сочетают комфорт и стильный внешний вид.','https://i.pinimg.com/736x/38/67/69/38676918876e02784196b8da0ea903fb.jpg','["https://i.pinimg.com/736x/38/67/69/38676918876e02784196b8da0ea903fb.jpg","https://images.unsplash.com/photo-1533867617858-e7b97e060509?auto=format&fit=crop&w=1400&q=80","https://images.unsplash.com/photo-1603808033192-82e9225a8c3c?auto=format&fit=crop&w=1400&q=80"]','["Натуральная замша premium-класса","Мягкая стелька с супинатором","Противоскользящая подошва"]',UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)) 
ON DUPLICATE KEY UPDATE name=VALUES(name), category=VALUES(category), style=VALUES(style), room=VALUES(room), price_label=VALUES(price_label), price_value=VALUES(price_value), weight_kg=VALUES(weight_kg), lead_time=VALUES(lead_time), material=VALUES(material), description=VALUES(description), image=VALUES(image), gallery_json=VALUES(gallery_json), features_json=VALUES(features_json);

-- Сандалии летние Summer Breeze Sandals
INSERT INTO products (id,name,category,style,room,price_label,price_value,weight_kg,lead_time,material,description,image,gallery_json,features_json,created_at,updated_at) VALUES 
('sandals-summer','Summer Breeze Sandals','sandals','warm','sandals','от 5 900 ₽',5900,0.9,'10 дней','Натуральная кожа, мягкая подошва','Лёгкие летние сандалии с мягкой колодкой и регулируемыми ремешками. Идеальны для жаркой погоды.','https://i.pinimg.com/736x/38/67/69/38676918876e02784196b8da0ea903fb.jpg','["https://i.pinimg.com/736x/38/67/69/38676918876e02784196b8da0ea903fb.jpg","https://images.unsplash.com/photo-1518049362265-d5b248a2e5f2?auto=format&fit=crop&w=1400&q=80","https://images.unsplash.com/photo-1603481588273-2f908a9a7a1b?auto=format&fit=crop&w=1400&q=80"]','["Натуральная кожа","Анатомическая стелька","Лёгкая нескользящая подошва"]',UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)) 
ON DUPLICATE KEY UPDATE name=VALUES(name), category=VALUES(category), style=VALUES(style), room=VALUES(room), price_label=VALUES(price_label), price_value=VALUES(price_value), weight_kg=VALUES(weight_kg), lead_time=VALUES(lead_time), material=VALUES(material), description=VALUES(description), image=VALUES(image), gallery_json=VALUES(gallery_json), features_json=VALUES(features_json);

-- Туфли классические Oxford Classic
INSERT INTO products (id,name,category,style,room,price_label,price_value,weight_kg,lead_time,material,description,image,gallery_json,features_json,created_at,updated_at) VALUES 
('oxford-classic','Oxford Classic','oxfords','modern','oxfords','от 10 500 ₽',10500,1.3,'18 дней','Натуральная кожа, кожаная подошва','Классические оксфорды ручной работы из итальянской кожи. Идеальны для делового стиля и официальных мероприятий.','https://i.pinimg.com/736x/66/6a/a2/666aa2b4a8a339171c6764ae2529a6bc.jpg','["https://i.pinimg.com/736x/66/6a/a2/666aa2b4a8a339171c6764ae2529a6bc.jpg","https://i.pinimg.com/736x/66/6a/a2/666aa2b4a8a339171c6764ae2529a6bc.jpg","https://i.pinimg.com/736x/66/6a/a2/666aa2b4a8a339171c6764ae2529a6bc.jpg"]','["Итальянская кожа премиум","Ручная работа","Кожаная подошва с набойкой"]',UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)) 
ON DUPLICATE KEY UPDATE name=VALUES(name), category=VALUES(category), style=VALUES(style), room=VALUES(room), price_label=VALUES(price_label), price_value=VALUES(price_value), weight_kg=VALUES(weight_kg), lead_time=VALUES(lead_time), material=VALUES(material), description=VALUES(description), image=VALUES(image), gallery_json=VALUES(gallery_json), features_json=VALUES(features_json);
-- Домашние тапочки Cozy Home Slippers
INSERT INTO products (id,name,category,style,room,price_label,price_value,weight_kg,lead_time,material,description,image,gallery_json,features_json,created_at,updated_at) VALUES 
('slippers-home','Cozy Home Slippers','slippers','minimal','slippers','от 3 900 ₽',3900,0.7,'7 дней','Шерсть, мягкий текстиль, нескользящая подошва','Уютные домашние тапочки из натуральной шерсти с мягкой стелькой и нескользящей подошвой для максимального комфорта дома.','https://i.pinimg.com/1200x/56/86/7b/56867bec86af775db8764485804d9845.jpg','["https://i.pinimg.com/1200x/56/86/7b/56867bec86af775db8764485804d9845.jpg","https://images.unsplash.com/photo-1635168989745-b025702be087?auto=format&fit=crop&w=1400&q=80","https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=1400&q=80"]','["Натуральная шерсть","Мягкая ортопедическая стелька","Нескользящая подошва"]',UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)) 
ON DUPLICATE KEY UPDATE name=VALUES(name), category=VALUES(category), style=VALUES(style), room=VALUES(room), price_label=VALUES(price_label), price_value=VALUES(price_value), weight_kg=VALUES(weight_kg), lead_time=VALUES(lead_time), material=VALUES(material), description=VALUES(description), image=VALUES(image), gallery_json=VALUES(gallery_json), features_json=VALUES(features_json);

-- Ботильоны Chelsea Ankle Boots
INSERT INTO products (id,name,category,style,room,price_label,price_value,weight_kg,lead_time,material,description,image,gallery_json,features_json,created_at,updated_at) VALUES 
('ankle-boots','Chelsea Ankle Boots','boots','modern','boots','от 11 500 ₽',11500,1.5,'16 дней','Натуральная кожа, эластичная вставка','Модные челси-ботильоны на тракторной подошве с эластичными вставками. Сочетают стиль и комфорт для города.','https://i.pinimg.com/736x/d9/b8/f8/d9b8f8b22b3b68167487cb8ec7a0e5b5.jpg','["https://i.pinimg.com/736x/d9/b8/f8/d9b8f8b22b3b68167487cb8ec7a0e5b5.jpg","https://images.unsplash.com/photo-1532771098148-525cefe10c23?auto=format&fit=crop&w=1400&q=80","https://images.unsplash.com/photo-1525966222134-4f3a9da5c6b0?auto=format&fit=crop&w=1400&q=80"]','["Эластичные вставки для комфорта","Тракторная подошва","Мягкая стелька с супинатором"]',UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)) 
ON DUPLICATE KEY UPDATE name=VALUES(name), category=VALUES(category), style=VALUES(style), room=VALUES(room), price_label=VALUES(price_label), price_value=VALUES(price_value), weight_kg=VALUES(weight_kg), lead_time=VALUES(lead_time), material=VALUES(material), description=VALUES(description), image=VALUES(image), gallery_json=VALUES(gallery_json), features_json=VALUES(features_json);


-- Заказ #2: B2B клиент, оптовая партия кроссовок
INSERT INTO orders (id,user_id,customer_role,status,name,email,phone,city,address,delivery_method,payment_method,budget,deadline,message,product_name,subtotal,delivery_cost,total,total_weight,created_at,updated_at) VALUES 
('order-1002','user-b2b','b2b','Готовится','Семен Лобанов','b2b@stepseason.ru','+7 (999) 000-00-03','Санкт-Петербург','Невский пр., 100','Самовывоз со склада','По счёту для юридического лица','200 000+ ₽','В течение месяца','Партия кроссовок для розничного магазина.','Urban Sneakers (опт)',75000,0,75000,12,'2026-06-12 09:30:00.000','2026-06-13 11:10:00.000') 
ON DUPLICATE KEY UPDATE status=VALUES(status), updated_at=VALUES(updated_at);

INSERT INTO order_items (order_id,product_id,product_snapshot_id,name,image,price_label,price_value,weight_kg,lead_time,link,item_type,quantity) 
SELECT 'order-1002','sneaker-urban','sneaker-urban','Urban Sneakers','https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1400&q=80','от 7 500 ₽',7500,1.2,'14 дней','product.html?id=sneaker-urban','product',10 
WHERE NOT EXISTS (SELECT 1 FROM order_items WHERE order_id='order-1002' AND product_snapshot_id='sneaker-urban');

-- Заказ #3: Частный клиент, зимние ботинки
INSERT INTO orders (id,user_id,customer_role,status,name,email,phone,city,address,delivery_method,payment_method,budget,deadline,message,product_name,subtotal,delivery_cost,total,total_weight,created_at,updated_at) VALUES 
('order-1001','user-client','b2c','Принят','Лариса Долина','client@stepseason.ru','+7 (999) 000-00-02','Москва','Ленинградский проспект, 25','Доставка и примерка','Оплата после согласования','10 000–15 000 ₽','Через 1-2 месяца','Зимние ботинки, нужен точный размер и примерка.','Winter Boots Pro',12900,0,12900,1.8,'2026-06-10 12:15:00.000','2026-06-11 08:40:00.000') 
ON DUPLICATE KEY UPDATE status=VALUES(status), updated_at=VALUES(updated_at);

INSERT INTO order_items (order_id,product_id,product_snapshot_id,name,image,price_label,price_value,weight_kg,lead_time,link,item_type,quantity) 
SELECT 'order-1001','boots-winter','boots-winter','Winter Boots Pro','https://images.unsplash.com/photo-1542273917363-3b1817f69a2d?auto=format&fit=crop&w=1400&q=80','от 12 900 ₽',12900,1.8,'21 день','product.html?id=boots-winter','product',1 
WHERE NOT EXISTS (SELECT 1 FROM order_items WHERE order_id='order-1001' AND product_snapshot_id='boots-winter');


INSERT INTO leads (id,lead_type,name,phone,email,company,project_type,budget,message,payload_json,created_at) VALUES 
('lead-1001','b2b','Мария Волкова','+7 (999) 555-18-40','maria@example.ru','Trend Shoes','Оптовая закупка','до 500 000 ₽','Нужна партия осенне-зимней коллекции 2026 для розничного магазина. Интересуют ботинки и кроссовки.','{"id":"lead-1001","createdAt":"2026-06-13T10:20:00.000Z","type":"lead","leadType":"b2b","name":"Мария Волкова","phone":"+7 (999) 555-18-40","email":"maria@example.ru","company":"Trend Shoes","message":"Нужна партия осенне-зимней коллекции 2026 для розничного магазина."}','2026-06-13 10:20:00.000') 
ON DUPLICATE KEY UPDATE name=VALUES(name), phone=VALUES(phone), email=VALUES(email), company=VALUES(company), message=VALUES(message);