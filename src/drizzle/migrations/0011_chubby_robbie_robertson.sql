CREATE TABLE "therapist_schedules" (
	"id" text PRIMARY KEY NOT NULL,
	"therapist_id" text NOT NULL,
	"day_of_week" integer NOT NULL,
	"hour" integer NOT NULL,
	"is_available" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "therapist_schedules" ADD CONSTRAINT "therapist_schedules_therapist_id_users_id_fk" FOREIGN KEY ("therapist_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "therapist_schedules_therapist_day_hour_idx" ON "therapist_schedules" USING btree ("therapist_id","day_of_week","hour");