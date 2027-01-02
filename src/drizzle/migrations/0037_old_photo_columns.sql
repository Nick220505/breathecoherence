-- safe: nothing reads this column since the release of January 2, 2027
ALTER TABLE "products" DROP COLUMN "image_base64";
