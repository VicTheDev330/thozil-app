-- PostgreSQL Schema for Thozhil (Kerala Daily-Wage & Skilled Labour Platform)

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(16) NOT NULL CHECK (role IN ('hirer', 'worker', 'admin')),
  hirer_type VARCHAR(24) DEFAULT 'homeowner' CHECK (hirer_type IN ('homeowner', 'farmer', 'shop', 'contractor')),
  preferred_lang VARCHAR(4) NOT NULL DEFAULT 'ml' CHECK (preferred_lang IN ('ml', 'hi', 'bn', 'or', 'as', 'en')),
  district VARCHAR(60) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jobs (
  id SERIAL PRIMARY KEY,
  hirer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_key VARCHAR(32) NOT NULL CHECK (
    skill_key IN ('mason', 'painter', 'plumber', 'electrician', 'coconut_climber', 'farmhand', 'helper')
  ),
  district VARCHAR(60) NOT NULL,
  site_area VARCHAR(120) DEFAULT '',
  full_address TEXT DEFAULT '',
  landmark TEXT DEFAULT '',
  latitude DECIMAL(9, 6),
  longitude DECIMAL(9, 6),
  work_note VARCHAR(200) DEFAULT '',
  work_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '1 day'),
  daily_wage INTEGER NOT NULL CHECK (daily_wage > 0),
  workers_needed INTEGER NOT NULL DEFAULT 1 CHECK (workers_needed >= 1 AND workers_needed <= 50),
  perks TEXT[] NOT NULL DEFAULT '{}',
  fair_wage_badge BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(16) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'accepted', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS applications (
  id SERIAL PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  worker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(16) NOT NULL DEFAULT 'applied' CHECK (status IN ('applied', 'accepted', 'rejected', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (job_id, worker_id)
);

-- Worker Safety, Complaint & Dispute Resolution Tables
CREATE TABLE IF NOT EXISTS complaints (
  id SERIAL PRIMARY KEY,
  complaint_code VARCHAR(32) UNIQUE,
  worker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hirer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  category VARCHAR(48) NOT NULL CHECK (
    category IN (
      'unpaid_wages',
      'partial_payment',
      'harassment',
      'unsafe_conditions',
      'fake_job',
      'wrong_wage',
      'work_mismatch',
      'other'
    )
  ),
  description TEXT NOT NULL,
  expected_resolution TEXT NOT NULL,
  evidence_url TEXT DEFAULT '',
  evidence_name VARCHAR(160) DEFAULT '',
  evidence_type VARCHAR(64) DEFAULT '',
  anonymous_display BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(32) NOT NULL DEFAULT 'submitted' CHECK (
    status IN (
      'submitted',
      'delivered',
      'acknowledged',
      'under_review',
      'response_submitted',
      'resolved',
      'escalated'
    )
  ),
  resolution_notes TEXT DEFAULT '',
  admin_notes TEXT DEFAULT '',
  idempotency_key VARCHAR(64) DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS complaint_responses (
  id SERIAL PRIMARY KEY,
  complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_role VARCHAR(16) NOT NULL CHECK (sender_role IN ('worker', 'hirer', 'admin')),
  response_type VARCHAR(32) NOT NULL DEFAULT 'message' CHECK (
    response_type IN ('message', 'info_request', 'additional_info', 'admin_note', 'resolution')
  ),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  complaint_id INTEGER REFERENCES complaints(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  notification_type VARCHAR(48) NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS complaint_status_history (
  id SERIAL PRIMARY KEY,
  complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  old_status VARCHAR(32),
  new_status VARCHAR(32) NOT NULL,
  changed_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  remarks TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jobs_district_status ON jobs (district, status);
CREATE INDEX IF NOT EXISTS idx_jobs_skill_status ON jobs (skill_key, status);
CREATE INDEX IF NOT EXISTS idx_applications_job_id ON applications (job_id);
CREATE INDEX IF NOT EXISTS idx_applications_worker_id ON applications (worker_id);
CREATE INDEX IF NOT EXISTS idx_complaints_worker_id ON complaints (worker_id);
CREATE INDEX IF NOT EXISTS idx_complaints_hirer_id ON complaints (hirer_id);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints (status);
CREATE INDEX IF NOT EXISTS idx_complaint_responses_complaint_id ON complaint_responses (complaint_id);
CREATE INDEX IF NOT EXISTS idx_complaint_history_complaint_id ON complaint_status_history (complaint_id);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_read ON notifications (recipient_id, is_read);
