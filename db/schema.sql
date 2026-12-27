CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS app_users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 full_name varchar(120) NOT NULL,
 email varchar(254) NOT NULL UNIQUE,
 password_hash text NOT NULL,
 role varchar(32) NOT NULL CHECK (role IN ('director','administrator','project_manager','architect','engineer','quantity_surveyor','accountant','procurement','hr','staff')),
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS app_users_single_director_idx ON app_users(role) WHERE role='director';
CREATE TABLE IF NOT EXISTS business_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 module varchar(24) NOT NULL CHECK (module IN ('projects','clients','tasks','finance','procurement','staff','documents')),
 data jsonb NOT NULL,
 created_by uuid REFERENCES app_users(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS business_records_module_created_idx ON business_records(module, created_at DESC);
CREATE INDEX IF NOT EXISTS business_records_data_gin_idx ON business_records USING gin(data);
CREATE TABLE IF NOT EXISTS audit_logs (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor_id uuid REFERENCES app_users(id),
 action varchar(40) NOT NULL,
 table_name varchar(40) NOT NULL,
 record_id uuid,
 details jsonb NOT NULL DEFAULT '{}'::jsonb,
 occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_occurred_idx ON audit_logs(occurred_at DESC);
CREATE TABLE IF NOT EXISTS login_attempts (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 email varchar(254) NOT NULL,
 attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_attempts_email_time_idx ON login_attempts(email, attempted_at DESC);