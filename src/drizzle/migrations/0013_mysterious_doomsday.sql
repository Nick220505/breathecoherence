CREATE TYPE "public"."appointment_notification_event" AS ENUM('BOOKED', 'CANCELLED', 'RESCHEDULED');--> statement-breakpoint
CREATE TABLE "appointment_notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"appointment_id" text NOT NULL,
	"recipient_id" text NOT NULL,
	"event" "appointment_notification_event" NOT NULL,
	"appointment_date" date NOT NULL,
	"hour" integer NOT NULL,
	"previous_appointment_date" date,
	"previous_hour" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "appointment_notifications" ADD CONSTRAINT "appointment_notifications_appointment_id_therapeutic_appointments_id_fk" FOREIGN KEY ("appointment_id") REFERENCES "public"."therapeutic_appointments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_notifications" ADD CONSTRAINT "appointment_notifications_recipient_id_users_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "appointment_notifications_recipient_created_idx" ON "appointment_notifications" USING btree ("recipient_id","created_at");--> statement-breakpoint
CREATE INDEX "therapeutic_appointments_customer_status_date_idx" ON "therapeutic_appointments" USING btree ("customer_id","status","appointment_date");