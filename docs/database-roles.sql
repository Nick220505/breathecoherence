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

-- A query that takes too long, waits too long for a locked row or leaves a
-- transaction open is stopped, so it cannot use up the connections of the store.
-- Only connections that open after this have the limits. Migrations use the role
-- of the owner, which has none. Creating an account sends an email inside its
-- transaction, so that limit is the longest.
ALTER ROLE breathecoherence_app SET statement_timeout = '30s';
ALTER ROLE breathecoherence_app SET lock_timeout = '10s';
ALTER ROLE breathecoherence_app SET idle_in_transaction_session_timeout = '60s';

-- The tables of future migrations.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO breathecoherence_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO breathecoherence_app;

-- What the staff did can be added and read, never changed.
REVOKE UPDATE, DELETE ON activity_logs FROM breathecoherence_app;
