// Maintainer tool: prepare checked-in photos, never fetch third-party images during deployment.
import { mkdir, readFile, writeFile, copyFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { cityPool } from '../src/cities.ts';
import { parseDestinationPhoto, PHOTO_WIDTH } from '../src/photos.ts';

const cache = resolve('.photo-cache');
const output = resolve('public/photos');
await mkdir(cache, { recursive: true });
await mkdir(output, { recursive: true });
const cities = cityPool;
const englishFallbacks = {
  '조지타운': 'Cheong Fatt Tze Mansion',
  '카르타헤나': 'Castillo San Felipe de Barajas',
  '오클랜드': 'Sky Tower (Auckland)',
  '퀸스타운': 'Queenstown Gardens',
};
const queue = [];
const pending = [];
const photos = {};
let bundled = {};
try { bundled = JSON.parse(await readFile(resolve(output, 'index.json'), 'utf8')).photos ?? {}; } catch {}
let missing = 0;
async function prepare(city) {
  const key = createHash('sha256').update(`thumb-${PHOTO_WIDTH}|${city.name}|${city.landmark}`).digest('hex').slice(0, 20);
  const metaPath = resolve(cache, `${key}.json`);
  try {
    let photo;
    photo = city.cachedPhoto ?? city.bundledPhoto;
    if (!photo) {
      const candidates = [articles.get(city.landmark), articles.get(city.name)];
      candidates.push(englishArticles.get(englishFallbacks[city.name]));
      candidates.push(...candidates.map(article => englishArticles.get(article?.langlinks?.[0]?.title)).filter(Boolean));
      let remote, bytes, extension;
      const failures = [];
      for (const article of candidates) {
        if (!article?.pageimage) continue;
        const file = (article.language === 'en' ? englishFiles : files).get(`File:${article.pageimage}`);
        const candidate = file && parseDestinationPhoto(article, file, city.landmark);
        if (!candidate) continue;
        try {
          const response = await fetchRetry(candidate.url);
          const type = response.headers.get('content-type')?.split(';')[0];
          extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[type];
          if (!extension) throw Error('unsupported image type');
          bytes = Buffer.from(await response.arrayBuffer());
          if (!bytes.length || bytes.length > 2_000_000) throw Error('image size out of range');
          remote = candidate;
          break;
        } catch (error) { failures.push(error.message); }
      }
      if (!remote) throw Error(`no downloadable licensed photo: ${failures.join(', ')}`);
      const filename = `${key}.${extension}`;
      await writeFile(resolve(cache, filename), bytes);
      photo = { ...remote, landmark: city.landmark, filename };
      await writeFile(metaPath, JSON.stringify(photo));
    }
    if (!city.bundledPhoto) await copyFile(resolve(cache, photo.filename), resolve(output, photo.filename));
    const { filename, ...metadata } = photo;
    photos[city.name] = { ...metadata, url: `photos/${filename}` };
  } catch (error) {
    missing++;
    console.warn(`Photo unavailable: ${city.name} (${error.message})`);
  }
}
const USER_AGENT = 'RedmarblePhotoBuilder/1.0 (https://github.com/JunhwanPark/redmarble)';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function fetchRetry(url) {
  let error;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': USER_AGENT } });
      if (response.ok) return response;
      if (response.status !== 429 && response.status < 500) throw Error(`image HTTP ${response.status}`);
      error = Error(`image HTTP ${response.status}`);
    } catch (failure) { error = failure; }
    if (attempt < 2) await pause(1500 * (attempt + 1));
  }
  throw error;
}
async function queryTitles(titles, parameters, language = 'ko') {
  const result = new Map();
  for (let offset = 0; offset < titles.length; offset += 40) {
    const batch = titles.slice(offset, offset + 40);
    const url = new URL(`https://${language}.wikipedia.org/w/api.php`);
    url.search = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', titles: batch.join('|'), ...parameters });
    let data;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': USER_AGENT } });
        if (!response.ok) throw Error(`API HTTP ${response.status}`);
        data = await response.json();
        if (data.error || !data.query) throw Error('API returned no query results');
        break;
      } catch (error) {
        if (attempt === 2) throw error;
        await pause(5000 * (attempt + 1));
      }
    }
    const aliases = new Map([...(data.query.normalized ?? []), ...(data.query.redirects ?? [])].map(item => [item.from, item.to]));
    const pages = new Map((data.query.pages ?? []).map(page => [page.title, page]));
    for (const original of batch) {
      let title = original;
      for (let i = 0; aliases.has(title) && i < 10; i++) title = aliases.get(title);
      if (pages.has(title)) result.set(original, pages.get(title));
    }
    console.log(`Metadata ${language}: ${Math.min(offset + 40, titles.length)}/${titles.length}`);
    await pause(500);
  }
  return result;
}
for (const city of cities) {
  const bundledPhoto = bundled[city.name];
  if (bundledPhoto?.landmark === city.landmark && /^photos\/[a-f0-9]+\.(jpg|png|webp)$/.test(bundledPhoto.url)) {
    const filename = bundledPhoto.url.slice('photos/'.length);
    try {
      if ((await stat(resolve(output, filename))).size === 0) throw Error('empty photo');
      queue.push({ ...city, bundledPhoto: { ...bundledPhoto, filename } });
      continue;
    } catch {}
  }
  const key = createHash('sha256').update(`thumb-${PHOTO_WIDTH}|${city.name}|${city.landmark}`).digest('hex').slice(0, 20);
  try {
    const photo = JSON.parse(await readFile(resolve(cache, `${key}.json`), 'utf8'));
    if (!new RegExp(`^${key}\\.(jpg|png|webp)$`).test(photo.filename)) throw Error('bad cache filename');
    await stat(resolve(cache, photo.filename));
    queue.push({ ...city, cachedPhoto: photo });
  } catch { pending.push(city); }
}
console.log(`Photo cache: ${queue.length}; fetching metadata for ${pending.length} cities in batches.`);
const articles = await queryTitles([...new Set(pending.flatMap(city => [city.landmark, city.name]))], { prop: 'pageimages|info|langlinks', piprop: 'name', pilicense: 'free', inprop: 'url', lllang: 'en', lllimit: 'max' });
const files = await queryTitles([...new Set([...articles.values()].filter(page => page.pageimage).map(page => `File:${page.pageimage}`))], { prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: String(PHOTO_WIDTH) });
const englishArticles = await queryTitles([...new Set([...pending.map(city => englishFallbacks[city.name]).filter(Boolean), ...[...articles.values()].flatMap(page => page.langlinks?.map(link => link.title) ?? [])])], { prop: 'pageimages|info', piprop: 'name', pilicense: 'free', inprop: 'url' }, 'en');
for (const article of englishArticles.values()) article.language = 'en';
const englishFiles = await queryTitles([...new Set([...englishArticles.values()].filter(page => page.pageimage).map(page => `File:${page.pageimage}`))], { prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: String(PHOTO_WIDTH) }, 'en');
queue.push(...pending);
await Promise.all(Array.from({ length: 3 }, async () => {
  while (queue.length) await prepare(queue.shift());
}));
if (missing) throw Error(`${missing} cities have no photo. Deployment requires 100% photo coverage; retry or fix the destination photo source.`);
await writeFile(resolve(output, 'index.json'), JSON.stringify({ photos }, null, 2));
console.log(`Packaged ${Object.keys(photos).length}/${cities.length} destination photos (${missing} unavailable).`);
