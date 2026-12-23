ALTER TABLE "categories" ADD COLUMN "slug" varchar(255);--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "min_stock" integer DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_slug_unique" UNIQUE("slug");--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "min_stock_non_negative" CHECK ("products"."min_stock" >= 0);--> statement-breakpoint
UPDATE "categories" SET "slug" = 'flower-essence' WHERE "name" = 'Flower Essence';--> statement-breakpoint
UPDATE "categories" SET "slug" = 'sacred-geometry' WHERE "name" = 'Sacred Geometry';