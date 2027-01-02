ALTER TABLE "order_items" ADD COLUMN "tax_cents" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "state_tax_cents" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "county_tax_cents" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "tax_county" text;