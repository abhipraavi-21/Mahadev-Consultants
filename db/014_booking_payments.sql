CREATE TABLE IF NOT EXISTS booking_payments (
  booking_id BIGINT UNSIGNED PRIMARY KEY,
  provider_order VARCHAR(80) NULL UNIQUE,
  provider_payment VARCHAR(80) NULL UNIQUE,
  amount INT UNSIGNED NOT NULL,
  status ENUM('pending','confirmed','review') NOT NULL DEFAULT 'pending',
  captured_at DATETIME NULL,
  FOREIGN KEY (booking_id) REFERENCES booking_requests(id)
);
ALTER TABLE notifications MODIFY kind ENUM('report_ready','booking_created','booking_moved','booking_cancelled','order_paid','order_review','booking_confirmed','booking_review') NOT NULL;
