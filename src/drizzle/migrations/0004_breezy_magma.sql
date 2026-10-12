ALTER TABLE "order_items" ALTER COLUMN "product_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "product_name" varchar(255);--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "product_description" text;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "product_image_base64" text;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "custom_blend_essence_ids" jsonb;--> statement-breakpoint
UPDATE "order_items"
SET
	"product_name" = "products"."name",
	"product_description" = "products"."description"
FROM "products"
WHERE "order_items"."product_id" = "products"."id";--> statement-breakpoint
ALTER TABLE "order_items" ALTER COLUMN "product_name" SET NOT NULL;