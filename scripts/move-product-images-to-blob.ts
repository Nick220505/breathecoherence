import { randomUUID } from 'node:crypto';

import { del, put } from '@vercel/blob';
import postgres from 'postgres';

import { getVerifiedDatabaseUrl } from '../src/lib/database-url';

const ENCODED_IMAGE_PATTERN = /^data:(image\/(png|jpeg|webp));base64,(.+)$/;
const ONE_YEAR_IN_SECONDS = 365 * 24 * 60 * 60;

interface PendingProduct {
  id: string;
  name: string;
  kilobytes: number;
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('Missing DATABASE_URL environment variable');

const shouldApply = process.argv.includes('--apply');
const sql = postgres(getVerifiedDatabaseUrl(databaseUrl), { max: 1 });

const isSameFile = async (url: string, content: Buffer) => {
  const response = await fetch(url);
  if (!response.ok) return false;
  return content.equals(Buffer.from(await response.arrayBuffer()));
};

const moveImage = async ({ id }: PendingProduct): Promise<string> => {
  const [product] = await sql<{ image: string }[]>`
    select image_base64 as image from products where id = ${id}`;
  const encodedImage = ENCODED_IMAGE_PATTERN.exec(product.image);
  if (!encodedImage) throw new Error('The photo is not a PNG, JPEG or WebP');

  const [, contentType, extension, encodedContent] = encodedImage;
  const content = Buffer.from(encodedContent, 'base64');
  const { url } = await put(`products/${randomUUID()}.${extension}`, content, {
    access: 'public',
    contentType,
    cacheControlMaxAge: ONE_YEAR_IN_SECONDS,
  });

  try {
    if (!(await isSameFile(url, content)))
      throw new Error('The uploaded photo is not the same as the original');

    const { count } = await sql`
      update products set image_url = ${url}
      where id = ${id} and image_url is null
        and md5(image_base64) = md5(${product.image})`;
    if (count !== 1) throw new Error('The product changed during the move');
  } catch (error) {
    await del(url);
    throw error;
  }
  return url;
};

try {
  const pendingProducts = await sql<PendingProduct[]>`
    select id, name, (length(image_base64) / 1024)::int as kilobytes
    from products
    where image_url is null and trim(image_base64) <> ''
    order by name`;

  console.log(`Database: ${new URL(databaseUrl).host}`);
  console.log(`Photos to move: ${pendingProducts.length}`);

  for (const product of pendingProducts) {
    const label = `${product.name} (${product.kilobytes} KB)`;
    if (!shouldApply) {
      console.log(`- ${label}`);
      continue;
    }

    try {
      console.log(`- ${label}: ${await moveImage(product)}`);
    } catch (error) {
      console.error(`- ${label}: not moved.`, error);
      process.exitCode = 1;
    }
  }

  if (!shouldApply)
    console.log('Nothing was changed. Add --apply to move them.');
} finally {
  await sql.end();
}
