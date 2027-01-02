import { z } from 'zod';

const PAGE_SIZE = 50;

export interface PageRange {
  page: number;
  pageCount: number;
  limit: number;
  offset: number;
}

export interface Page<Item> {
  items: Item[];
  page: number;
  pageCount: number;
}

/** The `page` of a URL. Anything that is not a page number opens the first. */
export const pageNumberSchema = z.coerce.number().int().positive().catch(1);

/** A page after the last one, for example from an old link, opens the last. */
export function getPageRange(
  itemCount: number,
  requestedPage: number,
): PageRange {
  const pageCount = Math.max(1, Math.ceil(itemCount / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);

  return { page, pageCount, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE };
}
