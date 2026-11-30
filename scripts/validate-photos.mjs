import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { cityPool } from '../src/cities.ts';

const root = resolve('public');
const { photos } = JSON.parse(await readFile(resolve(root, 'photos/index.json'), 'utf8'));
const failures = [];
let totalBytes = 0;
for (const city of cityPool) {
  try {
    const photo = photos[city.name];
    if (!photo || photo.landmark !== city.landmark) throw Error('missing or outdated metadata');
    if (!/^photos\/[a-f0-9]+\.(jpg|png|webp)$/.test(photo.url)) throw Error('invalid local path');
    for (const field of ['title', 'artist', 'license', 'sourceUrl', 'articleUrl', 'licenseUrl']) {
      if (!photo[field]?.trim()) throw Error(`missing ${field}`);
    }
    const bytes = await readFile(resolve(root, photo.url));
    const valid = photo.url.endsWith('.jpg') ? bytes[0] === 0xff && bytes[1] === 0xd8
      : photo.url.endsWith('.png') ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
      : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
    if (!valid || bytes.length > 2_000_000) throw Error('invalid image data');
    totalBytes += bytes.length;
  } catch (error) { failures.push(`${city.name}: ${error.message}`); }
}
if (failures.length) throw Error(`Photo validation failed:\n${failures.join('\n')}`);
console.log(`Verified ${cityPool.length}/${cityPool.length} local destination photos (${(totalBytes / 1024 / 1024).toFixed(2)} MiB).`);
