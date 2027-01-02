-- The site only reads scrypt passwords now. These people create a new one with "Forgot password".
UPDATE "accounts" SET "password" = NULL, "updated_at" = now() WHERE "provider_id" = 'credential' AND "password" LIKE '$2%';
