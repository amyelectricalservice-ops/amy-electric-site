-- AMY Electric — lead platform schema (D1)
-- Apply with:
--   npx wrangler d1 execute amy-electric-confirmed --remote --file=scripts/lead-schema.sql
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS leads (
  id                TEXT PRIMARY KEY,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  -- contact
  name              TEXT NOT NULL,
  phone             TEXT NOT NULL,
  phone_norm        TEXT NOT NULL,
  email             TEXT,
  email_norm        TEXT,
  city              TEXT,
  -- request
  service           TEXT,
  request_type      TEXT,
  message           TEXT,
  estimate_json     TEXT,
  -- classification
  segment           TEXT NOT NULL DEFAULT 'residential',   -- residential | commercial
  urgency           TEXT NOT NULL DEFAULT 'standard',      -- emergency | same-day | standard | planning
  score             INTEGER NOT NULL DEFAULT 0,            -- 0-100
  score_reasons     TEXT,                                  -- JSON array
  -- attribution
  source_page       TEXT,
  referrer          TEXT,
  utm_source        TEXT,
  utm_medium        TEXT,
  utm_campaign      TEXT,
  utm_term          TEXT,
  utm_content       TEXT,
  gclid             TEXT,
  fbclid            TEXT,
  -- pipeline
  status            TEXT NOT NULL DEFAULT 'new',           -- new | contacted | qualified | quoted | won | lost | duplicate
  owner             TEXT,
  follow_up_at      TEXT,
  -- crm
  crm_provider      TEXT,
  crm_status        TEXT NOT NULL DEFAULT 'pending',       -- pending | synced | failed | skipped
  crm_contact_id    TEXT,
  crm_deal_id       TEXT,
  crm_task_id       TEXT,
  crm_error         TEXT,
  -- guards
  dedupe_key        TEXT NOT NULL,
  duplicate_of      TEXT,
  ip_hash           TEXT,
  user_agent        TEXT,
  turnstile_ok      INTEGER
);

CREATE INDEX IF NOT EXISTS idx_leads_created   ON leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_dedupe    ON leads(dedupe_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_status    ON leads(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_segment   ON leads(segment, created_at DESC);

-- Uploaded project photos / PDF plans. Objects live in R2 and are never
-- public: the key is random and downloads require the admin bearer token.
CREATE TABLE IF NOT EXISTS lead_files (
  id              TEXT PRIMARY KEY,
  upload_token    TEXT NOT NULL,
  lead_id         TEXT,
  created_at      TEXT NOT NULL,
  r2_key          TEXT NOT NULL,
  filename        TEXT NOT NULL,          -- sanitized display name
  content_type    TEXT NOT NULL,
  bytes           INTEGER NOT NULL,
  sha256          TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending',  -- pending | linked | deleted
  ip_hash         TEXT
);

CREATE INDEX IF NOT EXISTS idx_lead_files_token ON lead_files(upload_token);
CREATE INDEX IF NOT EXISTS idx_lead_files_lead  ON lead_files(lead_id);

-- Append-only funnel events, independent of Google Analytics.
CREATE TABLE IF NOT EXISTS lead_events (
  id          TEXT PRIMARY KEY,
  lead_id     TEXT,
  event       TEXT NOT NULL,
  label       TEXT,
  page        TEXT,
  meta        TEXT,
  created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_lead_events_created ON lead_events(created_at DESC);

-- Paid-media spend, for cost-per-qualified-lead reporting (AE-038).
CREATE TABLE IF NOT EXISTS ad_spend (
  id            TEXT PRIMARY KEY,
  day           TEXT NOT NULL,            -- YYYY-MM-DD
  channel       TEXT NOT NULL,            -- google-ads | lsa | organic | referral
  campaign      TEXT NOT NULL,
  spend_cents   INTEGER NOT NULL DEFAULT 0,
  impressions   INTEGER NOT NULL DEFAULT 0,
  clicks        INTEGER NOT NULL DEFAULT 0,
  leads         INTEGER NOT NULL DEFAULT 0,
  qualified     INTEGER NOT NULL DEFAULT 0,
  notes         TEXT,
  created_at    TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ad_spend_day ON ad_spend(day, channel, campaign);

-- Booked work and revenue (AE-045).
CREATE TABLE IF NOT EXISTS jobs (
  id            TEXT PRIMARY KEY,
  lead_id       TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'quoted',  -- quoted | scheduled | completed | cancelled
  service       TEXT,
  quoted_cents  INTEGER NOT NULL DEFAULT 0,
  revenue_cents INTEGER NOT NULL DEFAULT 0,
  scheduled_at  TEXT,
  completed_at  TEXT,
  notes         TEXT
);

CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status, created_at DESC);

-- Commercial prospect database (AE-036) and permit-monitor opportunities
-- (AE-037). A prospect is a company/person we may sell to; a permit row is an
-- opportunity discovered from LADBS open data.
CREATE TABLE IF NOT EXISTS prospects (
  id              TEXT PRIMARY KEY,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  company         TEXT,
  contact_name    TEXT,
  email           TEXT,
  phone           TEXT,
  city            TEXT,
  segment         TEXT NOT NULL DEFAULT 'general-contractor',
  source          TEXT NOT NULL DEFAULT 'manual',   -- manual | permit-monitor | referral | maps
  permit_ref      TEXT,
  project_address TEXT,
  zip             TEXT,
  project_type    TEXT,
  score           INTEGER NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'new',      -- new | contacted | qualified | won | lost
  notes           TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_prospects_permit ON prospects(source, permit_ref);
CREATE INDEX IF NOT EXISTS idx_prospects_status ON prospects(status, score DESC);

-- Joist-style client estimates created from the /admin Lead Desk.
CREATE TABLE IF NOT EXISTS crm_estimates (
  id              TEXT PRIMARY KEY,
  estimate_num    INTEGER NOT NULL,
  public_token    TEXT NOT NULL UNIQUE,
  lead_id         TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  expires_at      TEXT,
  status          TEXT NOT NULL DEFAULT 'draft',  -- draft | sent | viewed | approved | declined
  client_name     TEXT NOT NULL,
  client_email    TEXT,
  client_phone    TEXT,
  client_address  TEXT,
  project_title   TEXT NOT NULL,
  items_json      TEXT NOT NULL,                  -- JSON array: [{description, detail, qty, unit_price}]
  subtotal_cents  INTEGER NOT NULL DEFAULT 0,
  tax_rate        REAL NOT NULL DEFAULT 0,
  tax_cents       INTEGER NOT NULL DEFAULT 0,
  total_cents     INTEGER NOT NULL DEFAULT 0,
  deposit_cents   INTEGER NOT NULL DEFAULT 0,
  notes           TEXT,
  terms           TEXT,
  approved_by     TEXT,
  approved_at     TEXT
);

CREATE INDEX IF NOT EXISTS idx_crm_estimates_lead ON crm_estimates(lead_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_estimates_token ON crm_estimates(public_token);

-- Reusable line-item catalog for the Joist-style Estimate Builder.
CREATE TABLE IF NOT EXISTS estimate_catalog (
  id          TEXT PRIMARY KEY,
  category    TEXT NOT NULL DEFAULT 'general',
  description TEXT NOT NULL,
  detail      TEXT,
  unit_price  REAL NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

INSERT OR IGNORE INTO estimate_catalog (id, category, description, detail, unit_price, created_at, updated_at) VALUES
  ('cat_panel_200a', 'panel', '200A Main Service Panel Upgrade', 'Furnish and install new 200A UL-listed copper-bus main panel, new circuit breakers, grounding electrodes & bonding, circuit directory labeling, and testing.', 3500, '2026-12-16T00:00:00Z', '2026-12-16T00:00:00Z'),
  ('cat_panel_zinsco', 'panel', 'Zinsco / FPE Breaker Panel Replacement (100A/125A)', 'Remove hazardous Zinsco or Federal Pacific panel, furnish & install new UL-listed copper-bus breaker panel with new breakers, circuit labeling, grounding verification, and safety testing.', 2250, '2026-12-16T00:00:00Z', '2026-12-16T00:00:00Z'),
  ('cat_subpanel_100a', 'panel', '100A Garage / Back-to-Back Subpanel', 'Furnish and install 100A subpanel with feeder, breaker, ground/neutral separation, and labeling.', 1450, '2026-12-16T00:00:00Z', '2026-12-16T00:00:00Z'),
  ('cat_ev_tesla', 'ev', 'Tesla Wall Connector Installation (Level 2)', 'Furnish and install dedicated 60A 240V EV circuit, mount customer-supplied Tesla Wall Connector, configure ampacity, and test.', 850, '2026-12-16T00:00:00Z', '2026-12-16T00:00:00Z'),
  ('cat_ev_nema1450', 'ev', 'NEMA 14-50 EV Outlet Installation (50A)', 'Furnish and install dedicated 50A 240V circuit with commercial-grade Hubbell/Bryant NEMA 14-50 receptacle and GFCI breaker per NEC 625.', 500, '2026-12-16T00:00:00Z', '2026-12-16T00:00:00Z'),
  ('cat_ev_hardwired', 'ev', 'Hardwired J1772 / Universal Level 2 EVSE', 'Furnish and install dedicated 240V EV circuit, mount & hardwire customer-supplied EVSE, and test.', 850, '2026-12-16T00:00:00Z', '2026-12-16T00:00:00Z'),
  ('cat_permit_ladbs', 'permit', 'LADBS Electrical Permit, Inspection & Insurance Docs', 'Obtain electrical permit, schedule city inspection, and provide before/after photos, signed permit card, and licensed C-10 invoice for insurance compliance.', 450, '2026-12-16T00:00:00Z', '2026-12-16T00:00:00Z'),
  ('cat_hoa_coi', 'permit', 'Building / HOA Shutoff Coordination & COI', 'Coordinate shutoff window with building management/HOA and provide Certificate of Insurance (COI).', 150, '2026-12-16T00:00:00Z', '2026-12-16T00:00:00Z'),
  ('cat_circuit_20a', 'circuits', 'Dedicated 20A / 120V Branch Circuit', 'Run new dedicated 20A 12AWG copper circuit from panel to equipment location with breaker and receptacle.', 450, '2026-12-16T00:00:00Z', '2026-12-16T00:00:00Z'),
  ('cat_diag_repair', 'repair', 'Electrical Troubleshooting & Diagnostic', 'Licensed C-10 diagnostic, circuit tracing, thermal/voltage testing, and written repair recommendation.', 195, '2026-12-16T00:00:00Z', '2026-12-16T00:00:00Z');
