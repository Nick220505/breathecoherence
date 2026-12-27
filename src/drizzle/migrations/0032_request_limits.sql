CREATE TABLE "request_counts" (
	"id" varchar(255) PRIMARY KEY NOT NULL,
	"counter" text NOT NULL,
	"request_count" integer NOT NULL,
	"period_started_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "request_counts_counter_unique" UNIQUE("counter")
);
--> statement-breakpoint
CREATE INDEX "request_counts_period_started_at_idx" ON "request_counts" USING btree ("period_started_at");