CREATE TABLE IF NOT EXISTS services (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category VARCHAR(40) NOT NULL,
  slug VARCHAR(100) NOT NULL,
  name VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  price_rupees INT UNSIGNED NULL,
  gst_percent DECIMAL(5,2) NULL,
  pricing_note VARCHAR(500) NULL,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE KEY service_slug (category,slug)
);
CREATE TABLE IF NOT EXISTS consultant_slots (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  consultant_id BIGINT UNSIGNED NOT NULL,
  service_id BIGINT UNSIGNED NOT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  blocked BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE KEY consultant_start (consultant_id,starts_at),
  INDEX service_start (service_id,starts_at),
  FOREIGN KEY (consultant_id) REFERENCES users(id),
  FOREIGN KEY (service_id) REFERENCES services(id),
  CHECK (ends_at > starts_at)
);
CREATE TABLE IF NOT EXISTS booking_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slot_id BIGINT UNSIGNED NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  lead_id BIGINT UNSIGNED NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  cancelled_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX slot_requests (slot_id,expires_at),
  INDEX customer_requests (customer_id,id),
  FOREIGN KEY (slot_id) REFERENCES consultant_slots(id),
  FOREIGN KEY (customer_id) REFERENCES users(id),
  FOREIGN KEY (lead_id) REFERENCES leads(id)
);
