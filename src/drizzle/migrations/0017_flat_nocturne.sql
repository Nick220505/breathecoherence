CREATE TABLE "therapist_schedule_blocks" (
	"id" text PRIMARY KEY NOT NULL,
	"therapist_id" text NOT NULL,
	"block_date" date NOT NULL,
	"hour" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "therapist_schedule_blocks" ADD CONSTRAINT "therapist_schedule_blocks_therapist_id_users_id_fk" FOREIGN KEY ("therapist_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "therapist_schedule_blocks_therapist_date_hour_idx" ON "therapist_schedule_blocks" USING btree ("therapist_id","block_date","hour");