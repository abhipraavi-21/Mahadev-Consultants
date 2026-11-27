CREATE TABLE IF NOT EXISTS content_pages (
  slug VARCHAR(100) NOT NULL,
  locale ENUM('en','mr','hi') NOT NULL,
  revision INT UNSIGNED NOT NULL,
  draft JSON NOT NULL,
  published JSON NULL,
  published_revision INT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (slug,locale)
);
CREATE TABLE IF NOT EXISTS content_versions (
  slug VARCHAR(100) NOT NULL,
  locale ENUM('en','mr','hi') NOT NULL,
  revision INT UNSIGNED NOT NULL,
  document JSON NOT NULL,
  actor_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (slug,locale,revision),
  FOREIGN KEY (slug,locale) REFERENCES content_pages(slug,locale),
  FOREIGN KEY (actor_id) REFERENCES users(id)
);
