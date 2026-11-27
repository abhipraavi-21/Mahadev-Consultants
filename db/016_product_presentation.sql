CREATE TABLE IF NOT EXISTS product_presentation (
  product_id BIGINT UNSIGNED PRIMARY KEY,
  category VARCHAR(80) NOT NULL DEFAULT '',
  gallery JSON NOT NULL,
  INDEX public_category (category,product_id),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);
