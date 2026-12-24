ALTER TABLE "therapeutic_appointments" ADD COLUMN "reminder_email_sent_at" timestamp;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "locale" text;