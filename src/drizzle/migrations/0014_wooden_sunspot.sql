ALTER TYPE "public"."appointment_notification_event" ADD VALUE 'REMINDER';--> statement-breakpoint
ALTER TABLE "therapeutic_appointments" ADD COLUMN "reminder_sent_at" timestamp;--> statement-breakpoint
CREATE INDEX "therapeutic_appointments_status_date_reminder_idx" ON "therapeutic_appointments" USING btree ("status","appointment_date","reminder_sent_at");