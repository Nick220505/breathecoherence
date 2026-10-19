ALTER TABLE "order_items" ADD COLUMN "price_cents" integer;--> statement-breakpoint
UPDATE "order_items" SET "price_cents" = ROUND("price"::numeric * 100)::integer;--> statement-breakpoint
ALTER TABLE "order_items" ALTER COLUMN "price_cents" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "price_cents_non_negative" CHECK ("order_items"."price_cents" >= 0);--> statement-breakpoint
ALTER TABLE "order_items" DROP COLUMN "price";--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "total_cents" integer;--> statement-breakpoint
UPDATE "orders" SET "total_cents" = ROUND("total"::numeric * 100)::integer;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "total_cents" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "total_cents_non_negative" CHECK ("orders"."total_cents" >= 0);--> statement-breakpoint
ALTER TABLE "orders" DROP COLUMN "total";--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "price_cents" integer;--> statement-breakpoint
UPDATE "products" SET "price_cents" = ROUND("price"::numeric * 100)::integer;--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "price_cents" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "price_cents_non_negative" CHECK ("products"."price_cents" >= 0);--> statement-breakpoint
ALTER TABLE "products" DROP COLUMN "price";
