CREATE TYPE "public"."essence_base" AS ENUM('brandy', 'water');--> statement-breakpoint
CREATE TYPE "public"."return_request_type" AS ENUM('RETURN', 'EXCHANGE');--> statement-breakpoint
CREATE TABLE "return_request_items" (
	"id" varchar(255) PRIMARY KEY NOT NULL,
	"return_request_id" varchar(255) NOT NULL,
	"order_item_id" varchar(255) NOT NULL,
	"quantity" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "return_request_items_quantity_positive" CHECK ("return_request_items"."quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "return_requests" ALTER COLUMN "order_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "base" "essence_base";--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "paid_without_stock_at" timestamp;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "confirmation_email_sent_at" timestamp;--> statement-breakpoint
ALTER TABLE "return_requests" ADD COLUMN "superseded_order_id" varchar(255);--> statement-breakpoint
ALTER TABLE "return_requests" ADD COLUMN "type" "return_request_type" DEFAULT 'RETURN' NOT NULL;--> statement-breakpoint
ALTER TABLE "return_request_items" ADD CONSTRAINT "return_request_items_return_request_id_return_requests_id_fk" FOREIGN KEY ("return_request_id") REFERENCES "public"."return_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "return_request_items" ADD CONSTRAINT "return_request_items_order_item_id_order_items_id_fk" FOREIGN KEY ("order_item_id") REFERENCES "public"."order_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "return_request_items_request_item_idx" ON "return_request_items" USING btree ("return_request_id","order_item_id");--> statement-breakpoint
CREATE INDEX "return_request_items_order_item_id_idx" ON "return_request_items" USING btree ("order_item_id");--> statement-breakpoint
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_superseded_order_id_orders_id_fk" FOREIGN KEY ("superseded_order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "return_requests_superseded_order_id_idx" ON "return_requests" USING btree ("superseded_order_id");--> statement-breakpoint
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_one_order" CHECK (num_nonnulls("return_requests"."order_id", "return_requests"."superseded_order_id") = 1);--> statement-breakpoint
UPDATE "order_items" SET "base" = substring("product_description" from '^Base: (brandy|water);')::"essence_base" WHERE "custom_blend_essence_ids" IS NOT NULL AND "product_description" ~ '^Base: (brandy|water);';--> statement-breakpoint
UPDATE "orders" SET "confirmation_email_sent_at" = "created_at" WHERE "status" <> 'PENDING';