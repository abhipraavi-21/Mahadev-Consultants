CREATE TABLE IF NOT EXISTS store_stock_reservations (
  order_id BIGINT UNSIGNED PRIMARY KEY,
  expires_at DATETIME NOT NULL,
  INDEX (expires_at),
  FOREIGN KEY (order_id) REFERENCES store_orders(id)
);
CREATE TABLE IF NOT EXISTS reserved_stock (
  order_id BIGINT UNSIGNED NOT NULL,
  variant_id BIGINT UNSIGNED NOT NULL,
  quantity SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (order_id,variant_id),
  INDEX reserved_variant (variant_id,order_id),
  FOREIGN KEY (order_id) REFERENCES store_stock_reservations(order_id) ON DELETE CASCADE,
  FOREIGN KEY (variant_id) REFERENCES product_variants(id)
);
