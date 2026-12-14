-- Pawil Ventures website schema (MySQL 8). All DATETIME values are UTC.

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  job_title VARCHAR(120), location VARCHAR(120), avatar VARCHAR(300),
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','editor','sales') NOT NULL DEFAULT 'editor',
  totp_secret VARCHAR(255) NULL,
  totp_enabled TINYINT(1) NOT NULL DEFAULT 0,
  totp_last_step BIGINT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  username VARCHAR(60) NULL, recovery_codes TEXT NULL, setup_pending TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  ip VARCHAR(64), user_agent VARCHAR(300),
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS login_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL, email VARCHAR(190),
  success TINYINT(1) NOT NULL, reason VARCHAR(80),
  ip VARCHAR(64), user_agent VARCHAR(300),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS access_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL, method VARCHAR(10), path VARCHAR(300), status INT, ip VARCHAR(64),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (created_at)
);

CREATE TABLE IF NOT EXISTS blocked_ips (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ip VARCHAR(64) NOT NULL UNIQUE, reason VARCHAR(200),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS settings (
  k VARCHAR(80) PRIMARY KEY,
  v JSON NOT NULL
);

CREATE TABLE IF NOT EXISTS services (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(190) NOT NULL UNIQUE, title VARCHAR(190) NOT NULL,
  excerpt VARCHAR(400), body MEDIUMTEXT, image VARCHAR(300), image_alt VARCHAR(300), hero_image VARCHAR(300), hero_image_alt VARCHAR(300),
  faqs JSON NULL, sort_order INT NOT NULL DEFAULT 0,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  seo_title VARCHAR(70), seo_description VARCHAR(170),
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS locations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(190) NOT NULL UNIQUE, title VARCHAR(190) NOT NULL, county VARCHAR(80),
  excerpt VARCHAR(400), body MEDIUMTEXT, image VARCHAR(300), image_alt VARCHAR(300), hero_image VARCHAR(300), hero_image_alt VARCHAR(300),
  sort_order INT NOT NULL DEFAULT 0,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  seo_title VARCHAR(70), seo_description VARCHAR(170),
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(190) NOT NULL UNIQUE, title VARCHAR(190) NOT NULL,
  excerpt VARCHAR(400), body MEDIUMTEXT,
  builder_html MEDIUMTEXT, -- design made in the visual page builder; shown instead of body when set
  eyebrow VARCHAR(120), hero_image VARCHAR(300), hero_image_alt VARCHAR(300),
  cta_label VARCHAR(60), cta_url VARCHAR(300),
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  seo_title VARCHAR(70), seo_description VARCHAR(170),
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS industries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(190) NOT NULL UNIQUE, title VARCHAR(190) NOT NULL,
  excerpt VARCHAR(400), body MEDIUMTEXT, image VARCHAR(300), image_alt VARCHAR(300), hero_image VARCHAR(300), hero_image_alt VARCHAR(300),
  icon VARCHAR(30), sort_order INT NOT NULL DEFAULT 0,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  seo_title VARCHAR(70), seo_description VARCHAR(170),
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Small repeatable blocks: why-choose-us points, process steps, vision/mission/values, about check-list, headline figures.
CREATE TABLE IF NOT EXISTS highlights (
  id INT AUTO_INCREMENT PRIMARY KEY,
  group_key VARCHAR(30) NOT NULL, title VARCHAR(190) NOT NULL, text VARCHAR(600),
  value VARCHAR(40), icon VARCHAR(30), link VARCHAR(300),
  sort_order INT NOT NULL DEFAULT 0,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  INDEX (group_key, status, sort_order)
);

CREATE TABLE IF NOT EXISTS team (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(190) NOT NULL UNIQUE, name VARCHAR(190) NOT NULL, role VARCHAR(190),
  bio TEXT, photo VARCHAR(300), sort_order INT NOT NULL DEFAULT 0,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft'
);

CREATE TABLE IF NOT EXISTS posts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(190) NOT NULL UNIQUE, title VARCHAR(250) NOT NULL,
  excerpt VARCHAR(400), body MEDIUMTEXT, image VARCHAR(300), image_alt VARCHAR(300),
  category VARCHAR(100), tags VARCHAR(400), author_id INT NULL, service_slug VARCHAR(190),
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  publish_at DATETIME NULL,
  seo_title VARCHAR(70), seo_description VARCHAR(170),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (status, publish_at),
  FOREIGN KEY (author_id) REFERENCES team(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(190) NOT NULL UNIQUE, title VARCHAR(250) NOT NULL,
  excerpt VARCHAR(400), body MEDIUMTEXT, image VARCHAR(300), image_alt VARCHAR(300), gallery JSON NULL,
  category VARCHAR(100), county VARCHAR(80), client_type VARCHAR(100),
  value_band VARCHAR(100), duration VARCHAR(100), scope TEXT, outcome TEXT,
  project_status ENUM('unconfirmed','proposed','ongoing','completed') NOT NULL DEFAULT 'unconfirmed',
  client_name VARCHAR(120), client_phone VARCHAR(30), review_requested_at DATETIME NULL,
  featured TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  publish_at DATETIME NULL,
  seo_title VARCHAR(70), seo_description VARCHAR(170),
  location VARCHAR(160), client_public VARCHAR(160), year VARCHAR(20), size_area VARCHAR(100),
  length_m DECIMAL(6,2), width_m DECIMAL(6,2),
  extra_info MEDIUMTEXT, documents JSON NULL, plan JSON NULL,
  focus_keyword VARCHAR(120), og_image VARCHAR(300), noindex TINYINT(1) NOT NULL DEFAULT 0,
  video VARCHAR(300), video_title VARCHAR(160), video_text TEXT, layout_image VARCHAR(300), layout_image_alt VARCHAR(300),
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Documents visitors can read on the website, download and share (Resources > Downloads).
CREATE TABLE IF NOT EXISTS downloads (
  id INT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(190) NOT NULL UNIQUE, title VARCHAR(250) NOT NULL,
  excerpt VARCHAR(400), body MEDIUMTEXT, file VARCHAR(300), cover VARCHAR(300), cover_alt VARCHAR(300),
  category VARCHAR(100), sort_order INT NOT NULL DEFAULT 0, download_count INT NOT NULL DEFAULT 0,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  publish_at DATETIME NULL,
  seo_title VARCHAR(70), seo_description VARCHAR(170),
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- The website's own visit counter for Website Metrics. No cookies and no IP addresses are kept:
-- `visitor` is a hash that changes every day, so a person cannot be followed from one day to the next.
CREATE TABLE IF NOT EXISTS page_views (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  path VARCHAR(190) NOT NULL, referrer VARCHAR(120), source VARCHAR(80),
  device VARCHAR(10), browser VARCHAR(30), os VARCHAR(30), country VARCHAR(2),
  visitor CHAR(16) NOT NULL, first_visit TINYINT(1) NOT NULL DEFAULT 0,
  INDEX (at), INDEX (path)
);

CREATE TABLE IF NOT EXISTS faqs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  question VARCHAR(300) NOT NULL, answer TEXT NOT NULL, service_slug VARCHAR(190),
  sort_order INT NOT NULL DEFAULT 0,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft'
);

CREATE TABLE IF NOT EXISTS testimonials (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL, quote TEXT NOT NULL, source VARCHAR(60), source_url VARCHAR(300), rating TINYINT NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft'
);

CREATE TABLE IF NOT EXISTS certifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(190) NOT NULL, issuer VARCHAR(190), reference VARCHAR(120), image VARCHAR(300),
  sort_order INT NOT NULL DEFAULT 0,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft'
);

CREATE TABLE IF NOT EXISTS clients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(190) NOT NULL, image VARCHAR(300), url VARCHAR(300),
  sort_order INT NOT NULL DEFAULT 0,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft'
);

CREATE TABLE IF NOT EXISTS redirects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  from_path VARCHAR(190) NOT NULL UNIQUE, to_path VARCHAR(300) NOT NULL
);

CREATE TABLE IF NOT EXISTS media (
  id INT AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(200) NOT NULL, url VARCHAR(300) NOT NULL, alt VARCHAR(300) NOT NULL,
  title VARCHAR(200), caption VARCHAR(300), description TEXT,
  mime VARCHAR(80), size INT, uploaded_by INT NULL,
  kind VARCHAR(12) NOT NULL DEFAULT 'image', status VARCHAR(12) NOT NULL DEFAULT 'ready',
  poster VARCHAR(300), fallback VARCHAR(300), error VARCHAR(300),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS revisions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  entity VARCHAR(60) NOT NULL, entity_id INT NOT NULL, user_id INT NULL,
  action VARCHAR(20) NOT NULL, data JSON,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (entity, entity_id)
);

CREATE TABLE IF NOT EXISTS leads (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ref VARCHAR(20) NOT NULL UNIQUE,
  type ENUM('quote','contact','callback','booking','estimate','profile') NOT NULL,
  name VARCHAR(120) NOT NULL, email VARCHAR(190), phone VARCHAR(30),
  service VARCHAR(100), county VARCHAR(60), town VARCHAR(80), location VARCHAR(190), message TEXT, budget VARCHAR(80),
  details JSON NULL, attachment VARCHAR(200),
  source VARCHAR(190), page VARCHAR(300), device VARCHAR(20), utm JSON NULL, ip VARCHAR(64),
  stage ENUM('new','contacted','quoted','won','lost') NOT NULL DEFAULT 'new',
  assigned_to INT NULL, follow_up_at DATETIME NULL, follow_up_notified TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (stage), INDEX (created_at)
);

CREATE TABLE IF NOT EXISTS lead_notes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  lead_id INT NOT NULL, user_id INT NULL, note TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  lead_id INT NOT NULL,
  kind ENUM('site_visit','consultation') NOT NULL,
  slot DATETIME NOT NULL, location VARCHAR(190),
  status ENUM('requested','confirmed','done','cancelled') NOT NULL DEFAULT 'requested',
  reminder_sent_at DATETIME NULL,
  -- NULL once cancelled, so the slot can be booked again
  active_slot DATETIME GENERATED ALWAYS AS (IF(status = 'cancelled', NULL, slot)) STORED,
  UNIQUE KEY (active_slot),
  FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS subscribers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL UNIQUE,
  status ENUM('pending','confirmed','unsubscribed') NOT NULL DEFAULT 'pending',
  token CHAR(48) NOT NULL, provider_synced TINYINT(1) NOT NULL DEFAULT 0,
  page VARCHAR(300),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  confirmed_at DATETIME NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  channel ENUM('email','whatsapp') NOT NULL,
  recipient VARCHAR(190) NOT NULL, subject VARCHAR(250), body TEXT NOT NULL,
  template VARCHAR(30),
  status ENUM('queued','sending','sent','failed','skipped') NOT NULL DEFAULT 'queued',
  attempts INT NOT NULL DEFAULT 0, error VARCHAR(500),
  send_after DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, sent_at DATETIME NULL,
  lead_id INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (status, send_after)
);

-- Comments on blog posts. New ones are 'draft' (waiting for approval) until approved in Dashboard > Blog > Comments.
CREATE TABLE IF NOT EXISTS comments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  post_id INT NOT NULL,
  name VARCHAR(120) NOT NULL, email VARCHAR(190) NULL, body TEXT NOT NULL,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  ip VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (post_id, status),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

-- Dashboard notifications (the bell): one row per person told, so each person reads and clears their own.
-- Not to be confused with `notifications` above, which is the queue of emails and WhatsApp messages sent out.
CREATE TABLE IF NOT EXISTS admin_alerts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  type VARCHAR(40) NOT NULL, title VARCHAR(250) NOT NULL, body TEXT NULL, link VARCHAR(300) NULL,
  meta TEXT NULL, actor VARCHAR(160) NULL, ip VARCHAR(64) NULL,
  read_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (user_id, id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  type VARCHAR(40) NOT NULL, page VARCHAR(300), source VARCHAR(190), device VARCHAR(20), utm JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (type, created_at)
);

CREATE TABLE IF NOT EXISTS consent_log (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  visitor_id VARCHAR(64) NOT NULL,
  analytics TINYINT(1) NOT NULL, marketing TINYINT(1) NOT NULL, functional TINYINT(1) NOT NULL,
  policy_version VARCHAR(20) NOT NULL, ip_hash CHAR(64), user_agent VARCHAR(300),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- One row per browser that answered the cookie banner (the id lives in the pv_consent cookie). Linked to a CRM
-- contact when the same browser sends a form. Browsing is only recorded while analytics consent is on.
CREATE TABLE IF NOT EXISTS visitors (
  visitor_id VARCHAR(64) PRIMARY KEY,
  contact_id INT NULL,
  analytics TINYINT(1) NOT NULL DEFAULT 0, marketing TINYINT(1) NOT NULL DEFAULT 0, functional TINYINT(1) NOT NULL DEFAULT 0,
  consent_action VARCHAR(20), consent_at DATETIME NULL, policy_version VARCHAR(20),
  first_seen DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, last_seen DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  visits INT NOT NULL DEFAULT 1, pageviews INT NOT NULL DEFAULT 0, forms INT NOT NULL DEFAULT 0,
  first_source VARCHAR(190), first_utm JSON NULL, landing_page VARCHAR(300), last_source VARCHAR(190), device VARCHAR(20),
  interests JSON NULL,
  INDEX (contact_id), INDEX (last_seen), INDEX (marketing, analytics)
);

CREATE TABLE IF NOT EXISTS visitor_pageviews (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  visitor_id VARCHAR(64) NOT NULL, path VARCHAR(300) NOT NULL, title VARCHAR(190), source VARCHAR(190),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (visitor_id, created_at), INDEX (created_at)
);

-- How often the cookie banner was shown and answered, per day (no personal data).
CREATE TABLE IF NOT EXISTS consent_daily (
  day DATE PRIMARY KEY,
  shown INT NOT NULL DEFAULT 0, accept_all INT NOT NULL DEFAULT 0, reject_all INT NOT NULL DEFAULT 0,
  custom INT NOT NULL DEFAULT 0, withdraw INT NOT NULL DEFAULT 0, settings_opened INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS ai_crawler_hits (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  bot VARCHAR(60) NOT NULL, path VARCHAR(300) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX (created_at)
);

CREATE TABLE IF NOT EXISTS ai_referrals (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  engine VARCHAR(60) NOT NULL, page VARCHAR(300),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX (created_at)
);

CREATE TABLE IF NOT EXISTS ai_mentions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  engine VARCHAR(40) NOT NULL, query VARCHAR(250) NOT NULL, mentioned TINYINT(1) NOT NULL,
  notes TEXT, checked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, user_id INT NULL
);

CREATE TABLE IF NOT EXISTS analytics_cache (
  k VARCHAR(40) PRIMARY KEY, data JSON NOT NULL, fetched_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS backups (
  id INT AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(200), size BIGINT, status ENUM('ok','failed') NOT NULL, error VARCHAR(500),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

/* ---------- CRM and marketing ---------- */

CREATE TABLE IF NOT EXISTS contacts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(190), email VARCHAR(190) NULL UNIQUE, phone VARCHAR(30) NULL UNIQUE,
  company VARCHAR(190), source VARCHAR(190),
  email_status ENUM('none','subscribed','unsubscribed','bounced') NOT NULL DEFAULT 'none',
  wa_opt_in TINYINT(1) NOT NULL DEFAULT 0,
  tags JSON NULL, notes TEXT, owner_id INT NULL,
  token CHAR(32) NOT NULL UNIQUE,
  last_activity_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (email_status), INDEX (created_at)
);

CREATE TABLE IF NOT EXISTS lists (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE, description VARCHAR(300),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS contact_lists (
  contact_id INT NOT NULL, list_id INT NOT NULL,
  added_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (contact_id, list_id),
  FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE,
  FOREIGN KEY (list_id) REFERENCES lists(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS contact_activity (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  contact_id INT NOT NULL, type VARCHAR(40) NOT NULL, text VARCHAR(500),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (contact_id, id),
  FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS templates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL, channel ENUM('email','whatsapp') NOT NULL DEFAULT 'email',
  subject VARCHAR(250), preheader VARCHAR(250), header_image VARCHAR(300),
  body MEDIUMTEXT, cta_label VARCHAR(60), cta_url VARCHAR(300), wa_text TEXT,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS campaigns (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL, channel ENUM('email','whatsapp') NOT NULL DEFAULT 'email',
  status ENUM('draft','scheduled','sending','sent','paused','failed') NOT NULL DEFAULT 'draft',
  subject VARCHAR(250), preheader VARCHAR(250), header_image VARCHAR(300),
  body MEDIUMTEXT, cta_label VARCHAR(60), cta_url VARCHAR(300),
  wa_text TEXT, wa_template VARCHAR(120), wa_language VARCHAR(10) NOT NULL DEFAULT 'en',
  audience JSON NULL, scheduled_at DATETIME NULL, started_at DATETIME NULL, finished_at DATETIME NULL,
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (status, scheduled_at)
);

CREATE TABLE IF NOT EXISTS campaign_recipients (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  campaign_id INT NOT NULL, contact_id INT NOT NULL, token CHAR(32) NOT NULL UNIQUE,
  status ENUM('pending','sent','failed','skipped') NOT NULL DEFAULT 'pending',
  error VARCHAR(300), sent_at DATETIME NULL, opened_at DATETIME NULL, clicked_at DATETIME NULL,
  open_count INT NOT NULL DEFAULT 0, click_count INT NOT NULL DEFAULT 0,
  UNIQUE (campaign_id, contact_id), INDEX (campaign_id, status),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS automations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL, description VARCHAR(300),
  trigger_type VARCHAR(40) NOT NULL, trigger_value VARCHAR(120),
  steps JSON NOT NULL, status ENUM('draft','active','paused') NOT NULL DEFAULT 'draft',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS automation_runs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  automation_id INT NOT NULL, contact_id INT NOT NULL,
  step_index INT NOT NULL DEFAULT 0,
  status ENUM('active','done','failed','cancelled') NOT NULL DEFAULT 'active',
  next_run_at DATETIME NOT NULL, log TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (automation_id, contact_id), INDEX (status, next_run_at),
  FOREIGN KEY (automation_id) REFERENCES automations(id) ON DELETE CASCADE,
  FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS conversations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  channel ENUM('whatsapp','web') NOT NULL, external_id VARCHAR(80) NOT NULL,
  contact_id INT NULL, name VARCHAR(120),
  status ENUM('open','closed') NOT NULL DEFAULT 'open',
  assigned_to INT NULL, unread INT NOT NULL DEFAULT 0,
  last_message_at DATETIME NULL, last_inbound_at DATETIME NULL, preview VARCHAR(160),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (channel, external_id), INDEX (status, last_message_at)
);

CREATE TABLE IF NOT EXISTS messages (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL, direction ENUM('in','out') NOT NULL, body TEXT NOT NULL,
  sender_user_id INT NULL, status ENUM('received','sent','delivered','read','failed') NOT NULL DEFAULT 'sent',
  wa_id VARCHAR(120) NULL, error VARCHAR(300),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (conversation_id, id), INDEX (wa_id),
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);

/* ---------- Automated blog plan ---------- */

CREATE TABLE IF NOT EXISTS blog_plan (
  id INT AUTO_INCREMENT PRIMARY KEY,
  seq INT NOT NULL DEFAULT 0,
  slot_at DATETIME NULL,
  title VARCHAR(250), slug VARCHAR(190) NULL UNIQUE,
  category VARCHAR(100), tags VARCHAR(400), service_slug VARCHAR(190),
  description VARCHAR(300), outline TEXT, body MEDIUMTEXT,
  image VARCHAR(300), image_alt VARCHAR(300),
  status ENUM('planned','generating','ready','published','skipped','failed','needs_topic') NOT NULL DEFAULT 'planned',
  post_id INT NULL, attempts INT NOT NULL DEFAULT 0, error VARCHAR(300), note VARCHAR(300),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (status, slot_at)
);

CREATE TABLE IF NOT EXISTS uptime_checks (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, ok TINYINT(1) NOT NULL, ms INT NOT NULL DEFAULT 0, status SMALLINT NOT NULL DEFAULT 0,
  INDEX (at)
);

-- A design made in the page builder from a page of the website, keyed by its address. `html` is live, `draft` is not.
CREATE TABLE IF NOT EXISTS page_designs (
  path VARCHAR(190) PRIMARY KEY,
  title VARCHAR(250),
  html MEDIUMTEXT, draft MEDIUMTEXT,
  updated_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
