CREATE TYPE "public"."therapeutic_appointment_status" AS ENUM('BOOKED', 'CANCELLED');--> statement-breakpoint
CREATE TABLE "therapeutic_appointments" (
	"id" text PRIMARY KEY NOT NULL,
	"therapist_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"appointment_date" date NOT NULL,
	"hour" integer NOT NULL,
	"status" "therapeutic_appointment_status" DEFAULT 'BOOKED' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "therapeutic_appointments" ADD CONSTRAINT "therapeutic_appointments_therapist_id_users_id_fk" FOREIGN KEY ("therapist_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "therapeutic_appointments" ADD CONSTRAINT "therapeutic_appointments_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "therapeutic_appointments_active_slot_idx" ON "therapeutic_appointments" USING btree ("therapist_id","appointment_date","hour") WHERE "therapeutic_appointments"."status" = 'BOOKED';