DROP INDEX "unique_translation";--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "order_items" SET "created_at" = "orders"."created_at", "updated_at" = "orders"."updated_at" FROM "orders" WHERE "order_items"."order_id" = "orders"."id";--> statement-breakpoint
CREATE INDEX "order_items_order_id_idx" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_items_product_id_idx" ON "order_items" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "orders_user_id_idx" ON "orders" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "return_requests_requester_id_idx" ON "return_requests" USING btree ("requester_id");--> statement-breakpoint
CREATE INDEX "return_requests_status_idx" ON "return_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "products_category_id_idx" ON "products" USING btree ("category_id");--> statement-breakpoint
DELETE FROM "translations" WHERE "id" IN (SELECT "id" FROM (SELECT "id", row_number() OVER (PARTITION BY "entity_type", "entity_id", "locale", "field" ORDER BY "updated_at" DESC, "id") AS "row_number" FROM "translations") AS "ranked" WHERE "ranked"."row_number" > 1);--> statement-breakpoint
CREATE UNIQUE INDEX "unique_translation" ON "translations" USING btree ("entity_type","entity_id","locale","field");