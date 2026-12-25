CREATE TYPE "public"."activity_action" AS ENUM('ORDER_STATUS_CHANGED', 'RETURN_REVIEWED', 'REFUND_RETRIED', 'REFUND_MARKED_AS_REFUNDED', 'PRODUCT_CREATED', 'PRODUCT_PRICE_CHANGED', 'PRODUCT_STOCK_CHANGED', 'PRODUCT_DELETED', 'USER_ROLE_CHANGED');--> statement-breakpoint
CREATE TABLE "activity_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"action" "activity_action" NOT NULL,
	"staff_id" text,
	"staff_name" text NOT NULL,
	"entity_id" text NOT NULL,
	"entity_name" text,
	"previous_value" text,
	"new_value" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_staff_id_users_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_logs_created_at_idx" ON "activity_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "activity_logs_staff_id_idx" ON "activity_logs" USING btree ("staff_id");