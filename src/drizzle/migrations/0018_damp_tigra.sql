ALTER TABLE "appointment_notifications" ADD COLUMN "read_at" timestamp;--> statement-breakpoint
UPDATE "appointment_notifications" SET "read_at" = "created_at";
