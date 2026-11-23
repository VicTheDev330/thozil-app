-- Migration 001: Add geolocation and address fields to jobs table
-- Safe to run multiple times; existing jobs without coordinates remain functional.

ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS latitude DECIMAL(9, 6),
  ADD COLUMN IF NOT EXISTS longitude DECIMAL(9, 6),
  ADD COLUMN IF NOT EXISTS full_address TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS landmark TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_jobs_coordinates ON jobs (latitude, longitude);
