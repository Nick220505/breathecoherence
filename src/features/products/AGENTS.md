# Product Photos and Catalog Cache

Read this before changing this module, `src/features/categories`, `src/lib/blob.ts`, `src/lib/catalog-cache.ts` or the store pages. The general rules are in the `AGENTS.md` at the root of the repository. They apply here too.

## Product Photos

Photos are files in a public Vercel Blob store, and `products.image_url` stores only their URL. Never store or return an encoded image from the database.

- **Blob client:** `src/lib/blob.ts` (the only place in `src` that calls `@vercel/blob`)
- **Product rules:** `src/features/products/image-storage.ts` decodes, names and deletes the file of a photo. Only `productService` calls it.
- **New photos:** the browser shrinks the photo (`read-product-image.ts`, next to the photo field) and sends it encoded in `image`. In an update, a missing `image` keeps the saved photo and `null` removes it. The API never accepts a URL.
- **Replaced photos:** every upload gets a new name, so the URL can be cached for a year. The earlier file is deleted after the product is saved, and the new one is deleted when saving fails.
- **Display:** `ProductImage` from `src/components` shows the photo, or a drawing made from the product ID when there is none: a flower for the essences and a sacred geometry figure for the rest. The product page says that it is an illustration. `next/image` serves only the photos of the staging and production stores, whose hosts are listed in `images.remotePatterns` in `next.config.ts`.

## Catalog Cache

The store reads names, texts, photos and prices from a saved catalog. The rules for prerendered pages are in the root `AGENTS.md`.

- **Saved:** `productService.getActive`, `productService.getByCategory` and `categoryService.getAllCached` keep the catalog of each language under the tag in `src/lib/catalog-cache.ts`. Only the store and the header use them. The dashboard, the chat, the cart validation and the checkout always read the database.
- **Never saved:** stock and whether a product is active. `getActive` reads both on every request and adds them to the saved catalog. Several components of the same page can call it: they share one query.
- **Product page:** it is built ahead of time for every active product, with the photo, the name and the text of the saved catalog. The price, the stock and the cart button come from `getLiveProduct`, inside `<Suspense>`, so an old price is never shown. A product that the saved catalog does not have yet is read live. The build needs at least one active product.
- **Outdated copies:** Next.js can keep a page with the earlier catalog when a product changes while the page is being built. `getActive` also reads the prices on every request, and reads the whole catalog again when a product is missing or its price is different.
- **Every change to a product or a category calls `expireCatalogCache()`** in its service method, after the data is saved, so the next visit shows it. A change made directly in the database appears within a day or with the next deployment.
- **Order of reads:** read the saved catalog before awaiting `params` or `searchParams` (use `Promise.all`), so the copy made while building the page is reused.
- **No session or request data in `'use cache'`**, and no `this`: write the cached function outside the service object.

## Cart

`cart-store.ts` keeps the cart in `localStorage` and in memory. Components read and change it with `useCart` from `use-cart.ts`, which needs no provider.

- **Refresh:** `CartButton` asks for the current products when the site opens and when the language changes. It is in the header of every page, so it also keeps the cart in memory: the store forgets it when the last component that uses `useCart` leaves.
- **Before the cart is read:** `isCartReady` is `false` on the server and while the page becomes interactive. Check it before saying that the cart is empty.
