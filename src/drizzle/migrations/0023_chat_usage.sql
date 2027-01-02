CREATE TABLE "chat_usage" (
	"id" varchar(255) PRIMARY KEY NOT NULL,
	"sender" text NOT NULL,
	"message_count" integer NOT NULL,
	"period_started_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "chat_usage_sender_unique" UNIQUE("sender")
);
