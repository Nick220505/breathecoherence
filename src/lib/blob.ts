import 'server-only';

import { del, put } from '@vercel/blob';

const ONE_YEAR_IN_SECONDS = 365 * 24 * 60 * 60;
const UPLOAD_TIMEOUT_MILLISECONDS = 20_000;
const DELETE_TIMEOUT_MILLISECONDS = 5_000;

interface PublicFile {
  pathname: string;
  content: Buffer;
  contentType: string;
}

export async function uploadPublicFile({
  pathname,
  content,
  contentType,
}: PublicFile): Promise<string> {
  const { url } = await put(pathname, content, {
    access: 'public',
    contentType,
    cacheControlMaxAge: ONE_YEAR_IN_SECONDS,
    abortSignal: AbortSignal.timeout(UPLOAD_TIMEOUT_MILLISECONDS),
  });
  return url;
}

export async function deletePublicFile(url: string): Promise<void> {
  await del(url, {
    abortSignal: AbortSignal.timeout(DELETE_TIMEOUT_MILLISECONDS),
  });
}
