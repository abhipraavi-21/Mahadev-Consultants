CREATE TABLE IF NOT EXISTS report_templates (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  type_id TINYINT UNSIGNED NOT NULL,
  language ENUM('en','mr','hi') NOT NULL,
  sections JSON NOT NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX template_versions (type_id,language,id),
  FOREIGN KEY (created_by) REFERENCES users(id)
);
