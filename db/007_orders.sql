CREATE TABLE IF NOT EXISTS store_orders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_id BIGINT UNSIGNED NOT NULL,
  request_key CHAR(36) NOT NULL,
  gateway_order VARCHAR(80) NULL UNIQUE,
  gateway_payment VARCHAR(80) NULL UNIQUE,
  status ENUM('pending','paid','stock_review') NOT NULL DEFAULT 'pending',
  subtotal BIGINT UNSIGNED NOT NULL,
  tax BIGINT UNSIGNED NOT NULL,
  shipping INT UNSIGNED NOT NULL,
  delivery JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY customer_request (customer_id,request_key),
  FOREIGN KEY (customer_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS store_order_items (
  order_id BIGINT UNSIGNED NOT NULL,
  variant_id BIGINT UNSIGNED NOT NULL,
  label VARCHAR(300) NOT NULL,
  quantity SMALLINT UNSIGNED NOT NULL,
  price BIGINT UNSIGNED NOT NULL,
  tax BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (order_id,variant_id),
  FOREIGN KEY (order_id) REFERENCES store_orders(id),
  FOREIGN KEY (variant_id) REFERENCES product_variants(id)
);
