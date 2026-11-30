import type { DestinationPhoto } from './photos.ts';

export type PhotoCatalog = { photos: Record<string, DestinationPhoto & { landmark: string }> };
const catalogs = new Map<string, PhotoCatalog>();

export async function loadPackagedPhoto(city: string, landmark: string | undefined, signal: AbortSignal, base: string, fetcher: typeof fetch = fetch): Promise<DestinationPhoto | null> {
  let catalog = catalogs.get(base);
  if (!catalog) {
    const response = await fetcher(`${base}photos/index.json`, { signal, credentials: 'omit', cache: 'no-cache' });
    if (!response.ok) return null;
    catalog = await response.json() as PhotoCatalog;
    if (!catalog.photos || typeof catalog.photos !== 'object') return null;
    catalogs.set(base, catalog);
  }
  const photo = catalog.photos[city];
  // Only allow packaged relative files, never a runtime third-party image URL.
  if (!photo || photo.landmark !== (landmark ?? '') || !/^photos\/[a-f0-9]+\.(jpg|png|webp)$/.test(photo.url)) return null;
  return { ...photo, url: `${base}${photo.url}` };
}
