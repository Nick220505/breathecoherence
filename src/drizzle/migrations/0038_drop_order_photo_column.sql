-- safe: nothing uses this column since the second release of January 2, 2027
ALTER TABLE "order_items" DROP COLUMN "product_image_base64";
