export type DestinationPhoto = {
  url: string;
  sourceUrl: string;
  articleUrl: string;
  title: string;
  artist: string;
  license: string;
  licenseUrl: string;
};
export const PHOTO_WIDTH = 320;

const API = 'https://ko.wikipedia.org/w/api.php';
const cache = new Map<string, DestinationPhoto>();
export type Page = {
  title?: string; fullurl?: string; pageimage?: string;
  imageinfo?: { thumburl?: string; url?: string; descriptionurl?: string; mime?: string; extmetadata?: Record<string, { value?: string }> }[];
};

export function parseDestinationPhoto(article: Page, file: Page, fallbackTitle: string): DestinationPhoto | null {
  const info = file.imageinfo?.[0];
  const meta = info?.extmetadata;
  const url = trustedUrl(info?.thumburl ?? info?.url, 'wikimedia.org');
  const sourceUrl = trustedUrl(info?.descriptionurl, 'wikimedia.org') ?? trustedUrl(info?.descriptionurl, 'wikipedia.org');
  const artist = plain(meta?.Artist?.value ?? meta?.Credit?.value ?? '');
  const license = plain(meta?.LicenseShortName?.value ?? '');
  if (!url || !sourceUrl || !artist || !license || !['image/jpeg', 'image/png', 'image/webp'].includes(info?.mime ?? '')) return null;
  const licenseUrl = trustedUrl(meta?.LicenseUrl?.value, 'creativecommons.org') ?? sourceUrl;
  return { url, sourceUrl, articleUrl: trustedUrl(article.fullurl, 'wikipedia.org') ?? sourceUrl, title: article.title ?? fallbackTitle, artist, license, licenseUrl };
}

function plain(value: string): string {
  return value.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
}

function trustedUrl(value: string | undefined, domain: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === domain || url.hostname.endsWith(`.${domain}`)) ? url.href : null;
  } catch { return null; }
}

async function pages(parameters: Record<string, string>, signal: AbortSignal, fetcher: typeof fetch): Promise<Page[]> {
  const query = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', ...parameters });
  const response = await fetcher(`${API}?${query}`, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error('사진 정보를 불러오지 못했어요.');
  const data = await response.json();
  return data.query?.pages ?? [];
}

export async function loadDestinationPhoto(
  city: string, landmark: string | undefined, signal: AbortSignal, fetcher: typeof fetch = fetch,
): Promise<DestinationPhoto | null> {
  const key = `${city}|${landmark ?? ''}`;
  if (cache.has(key)) return cache.get(key)!;
  for (const name of new Set([landmark, city].filter((value): value is string => Boolean(value)))) {
    try {
      const [article] = await pages({ titles: name, redirects: '1', prop: 'pageimages|info', piprop: 'name', pilicense: 'free', inprop: 'url' }, signal, fetcher);
      if (!article?.pageimage) continue;
      const [file] = await pages({ titles: `File:${article.pageimage}`, prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: String(PHOTO_WIDTH) }, signal, fetcher);
      const photo = file ? parseDestinationPhoto(article, file, name) : null;
      if (!photo) continue;
      cache.set(key, photo);
      return photo;
    } catch (error) {
      if (signal.aborted) throw error;
      // Try the city if the landmark page or image cannot be loaded.
    }
  }
  return null;
}
