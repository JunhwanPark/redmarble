import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { flagCode } from '../src/flags.ts';
import { cityPool } from '../src/cities.ts';
import { getBoardTiles } from '../src/game.ts';

test('국기 이모지는 이미지 파일용 국가 코드로 변환하고 특수칸 이모지는 유지한다', () => {
  assert.equal(flagCode('🇰🇷'), 'kr');
  assert.equal(flagCode('🇺🇸'), 'us');
  for (const icon of ['🏝️', '🃏', '🚩', '🎁', '💰', '../', 'KR', '']) assert.equal(flagCode(icon), null);
});

test('모든 도시와 준비 화면의 국기를 정적 SVG로 제공하고 라이선스를 포함한다', async () => {
  const cities = [...cityPool, ...getBoardTiles(11).filter(tile => tile.price)];
  const codes = new Set();
  for (const city of cities) {
    const code = flagCode(city.icon);
    assert.ok(code, `${city.name} 국가 코드 누락`);
    codes.add(code);
  }
  for (const code of codes) {
    const svg = await readFile(new URL(`../public/flags/${code}.svg`, import.meta.url), 'utf8');
    assert.match(svg, /<svg\b/);
    assert.doesNotMatch(svg, /<(script|foreignObject|image)\b/i);
    assert.doesNotMatch(svg, /(?:href|src)\s*=\s*["'](?:https?:|\/\/|data:)/i);
  }
  assert.match(await readFile(new URL('../public/flags/LICENSE', import.meta.url), 'utf8'), /MIT License/);
});
