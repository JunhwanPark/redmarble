// Runs on the build machine, not on the player's phone.
import { mkdir, readFile, writeFile, copyFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { cityPool } from '../src/cities.ts';
import { parseDestinationPhoto, PHOTO_WIDTH } from '../src/photos.ts';

const cache = resolve('.photo-cache');
const output = resolve('dist/photos');
await mkdir(cache, { recursive: true });
await mkdir(output, { recursive: true });
const limitArg = process.argv.find(arg => arg.startsWith('--limit='));
const cities = limitArg ? cityPool.slice(0, Number(limitArg.split('=')[1])) : cityPool;
const queue = [];
const pending = [];
const photos = {};
let missing = 0;
async function prepare(city) {
  const key = createHash('sha256').update(`thumb-${PHOTO_WIDTH}|${city.name}|${city.landmark}`).digest('hex').slice(0, 20);
  const metaPath = resolve(cache, `${key}.json`);
  try {
    let photo;
    photo = city.cachedPhoto;
    if (!photo) {
      const candidates = [articles.get(city.landmark), articles.get(city.name)];
      let remote;
      for (const article of candidates) {
        if (!article?.pageimage) continue;
        const file = files.get(`File:${article.pageimage}`);
        remote = file && parseDestinationPhoto(article, file, city.landmark);
        if (remote) break;
      }
      if (!remote) throw Error('no licensed photo');
      const response = await fetch(remote.url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': USER_AGENT } });
      if (!response.ok) throw Error(`image HTTP ${response.status}`);
      const type = response.headers.get('content-type')?.split(';')[0];
      const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[type];
      if (!extension) throw Error('unsupported image type');
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!bytes.length || bytes.length > 2_000_000) throw Error('image size out of range');
      const filename = `${key}.${extension}`;
      await writeFile(resolve(cache, filename), bytes);
      photo = { ...remote, landmark: city.landmark, filename };
      await writeFile(metaPath, JSON.stringify(photo));
    }
    await copyFile(resolve(cache, photo.filename), resolve(output, photo.filename));
    const { filename, ...metadata } = photo;
    photos[city.name] = { ...metadata, url: `photos/${filename}` };
  } catch (error) {
    missing++;
    console.warn(`Photo unavailable: ${city.name} (${error.message})`);
  }
}
const USER_AGENT = 'RedmarblePhotoBuilder/1.0 (https://github.com/JunhwanPark/redmarble)';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function queryTitles(titles, parameters) {
  const result = new Map();
  for (let offset = 0; offset < titles.length; offset += 40) {
    const batch = titles.slice(offset, offset + 40);
    const url = new URL('https://ko.wikipedia.org/w/api.php');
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
    await pause(500);
  }
  return result;
}
for (const city of cities) {
  const key = createHash('sha256').update(`thumb-${PHOTO_WIDTH}|${city.name}|${city.landmark}`).digest('hex').slice(0, 20);
  try {
    const photo = JSON.parse(await readFile(resolve(cache, `${key}.json`), 'utf8'));
    if (!new RegExp(`^${key}\\.(jpg|png|webp)$`).test(photo.filename)) throw Error('bad cache filename');
    await stat(resolve(cache, photo.filename));
    queue.push({ ...city, cachedPhoto: photo });
  } catch { pending.push(city); }
}
console.log(`Photo cache: ${queue.length}; fetching metadata for ${pending.length} cities in batches.`);
const articles = await queryTitles([...new Set(pending.flatMap(city => [city.landmark, city.name]))], { prop: 'pageimages|info', piprop: 'name', pilicense: 'free', inprop: 'url' });
const files = await queryTitles([...new Set([...articles.values()].filter(page => page.pageimage).map(page => `File:${page.pageimage}`))], { prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: String(PHOTO_WIDTH) });
queue.push(...pending);
await Promise.all(Array.from({ length: 3 }, async () => {
  while (queue.length) await prepare(queue.shift());
}));
if (Object.keys(photos).length < Math.ceil(cities.length * 0.7)) throw Error('Less than 70% of photos prepared. Check network access and retry; successful downloads remain cached.');
await writeFile(resolve(output, 'index.json'), JSON.stringify({ photos }, null, 2));
console.log(`Packaged ${Object.keys(photos).length}/${cities.length} destination photos (${missing} unavailable).`);
