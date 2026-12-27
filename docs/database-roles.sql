-- The role that the app uses to connect: it reads and writes rows, but it cannot
-- create, change or delete tables, nor edit the activity log.
--
-- Run it once per database with the role that owns the tables, after replacing
-- the password. It is safe to run again. In Neon, create the role here and not in
-- the console, because the console gives every role the powers of the owner.

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'breathecoherence_app') THEN
    CREATE ROLE breathecoherence_app LOGIN PASSWORD 'replace_with_a_long_random_password';
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO breathecoherence_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO breathecoherence_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO breathecoherence_app;

-- The tables of future migrations.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO breathecoherence_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO breathecoherence_app;

-- What the staff did can be added and read, never changed.
REVOKE UPDATE, DELETE ON activity_logs FROM breathecoherence_app;
