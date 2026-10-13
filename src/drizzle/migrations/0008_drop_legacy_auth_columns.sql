ALTER TABLE "users" DROP CONSTRAINT "users_verify_token_unique";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "password";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "verify_token";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "verify_token_expiry";