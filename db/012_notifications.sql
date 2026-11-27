CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  recipient_id BIGINT UNSIGNED NOT NULL,
  kind ENUM('report_ready','booking_created','booking_moved','booking_cancelled','order_paid','order_review') NOT NULL,
  reference_id BIGINT UNSIGNED NOT NULL,
  read_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX recipient_feed (recipient_id,id),
  INDEX recipient_unread (recipient_id,read_at),
  FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE
);
