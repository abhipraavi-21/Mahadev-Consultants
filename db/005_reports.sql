CREATE TABLE IF NOT EXISTS report_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_id BIGINT UNSIGNED NOT NULL,
  lead_id BIGINT UNSIGNED NOT NULL UNIQUE,
  type_id TINYINT UNSIGNED NOT NULL,
  language ENUM('en','mr','hi') NOT NULL,
  revision INT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('requested','draft','approved') NOT NULL DEFAULT 'requested',
  sections JSON NULL,
  pdf MEDIUMBLOB NULL,
  approved_by BIGINT UNSIGNED NULL,
  approved_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (customer_id,id),
  FOREIGN KEY (customer_id) REFERENCES users(id),
  FOREIGN KEY (lead_id) REFERENCES leads(id),
  FOREIGN KEY (approved_by) REFERENCES users(id)
);
