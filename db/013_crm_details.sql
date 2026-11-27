CREATE TABLE IF NOT EXISTS lead_details (
  lead_id BIGINT UNSIGNED PRIMARY KEY,
  age TINYINT UNSIGNED NULL,
  city VARCHAR(100) NOT NULL DEFAULT '',
  address VARCHAR(500) NOT NULL DEFAULT '',
  birth_date DATE NULL,
  birth_time TIME NULL,
  birth_place VARCHAR(150) NOT NULL DEFAULT '',
  client_need VARCHAR(500) NOT NULL DEFAULT '',
  booking_status VARCHAR(80) NOT NULL DEFAULT '',
  consultation_status VARCHAR(80) NOT NULL DEFAULT '',
  project_value_paise BIGINT UNSIGNED NULL,
  payment_status VARCHAR(80) NOT NULL DEFAULT '',
  follow_up_on DATE NULL,
  INDEX follow_up_on (follow_up_on),
  FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS lead_notes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id BIGINT UNSIGNED NOT NULL,
  author_id BIGINT UNSIGNED NOT NULL,
  body VARCHAR(2000) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX lead_history (lead_id,id),
  FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS order_leads (
  order_id BIGINT UNSIGNED PRIMARY KEY,
  lead_id BIGINT UNSIGNED NOT NULL UNIQUE,
  FOREIGN KEY (order_id) REFERENCES store_orders(id),
  FOREIGN KEY (lead_id) REFERENCES leads(id)
);
