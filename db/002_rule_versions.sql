CREATE TABLE IF NOT EXISTS rule_versions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  rule_key VARCHAR(40) NOT NULL,
  formula JSON NOT NULL,
  samples JSON NOT NULL,
  author_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY rule_version_pair (rule_key,id),
  FOREIGN KEY (author_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS rule_publications (
  rule_key VARCHAR(40) PRIMARY KEY,
  version_id BIGINT UNSIGNED NOT NULL,
  approved_by BIGINT UNSIGNED NOT NULL,
  approved_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (rule_key,version_id) REFERENCES rule_versions(rule_key,id),
  FOREIGN KEY (approved_by) REFERENCES users(id)
);
