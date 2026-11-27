CREATE TABLE IF NOT EXISTS report_files (
  report_id BIGINT UNSIGNED PRIMARY KEY,
  object_key VARCHAR(180) NOT NULL UNIQUE,
  FOREIGN KEY (report_id) REFERENCES report_requests(id)
);
