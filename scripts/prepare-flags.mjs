import { mkdir, writeFile } from 'node:fs/promises';
import { cityPool } from '../src/cities.ts';
import { getBoardTiles } from '../src/game.ts';
import { flagCode } from '../src/flags.ts';

const version = '7.3.2';
const source = `https://raw.githubusercontent.com/lipis/flag-icons/v${version}`;
const output = new URL('../public/flags/', import.meta.url);
await mkdir(output, { recursive: true });
const codes = [...new Set([...cityPool, ...getBoardTiles(11)].map(city => flagCode(city.icon)).filter(Boolean))].sort();
async function download(path) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(`${source}/${path}`, { signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw Error(`HTTP ${response.status}: ${path}`);
      return await response.text();
    } catch (error) {
      if (attempt >= 2) throw error;
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
}
const queue = [...codes];
await Promise.all(Array.from({ length: 5 }, async () => {
  while (queue.length) {
    const code = queue.shift();
    const svg = await download(`flags/4x3/${code}.svg`);
    if (!svg.includes('<svg') || /<(script|foreignObject|image)\b/i.test(svg)) throw Error(`Invalid flag SVG: ${code}`);
    await writeFile(new URL(`${code}.svg`, output), svg);
  }
}));
await writeFile(new URL('LICENSE', output), await download('LICENSE'));
await writeFile(new URL('README.md', output), `# Country flags\n\nSource: [flag-icons v${version}](https://github.com/lipis/flag-icons/tree/v${version}) (MIT).\n\nThese ${codes.length} SVG flags are bundled locally. See LICENSE for copyright and terms.\nRegenerate with: node scripts/prepare-flags.mjs\n`);
console.log(`Prepared ${codes.length} local SVG flags with the upstream MIT license.`);
