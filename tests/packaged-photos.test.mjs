import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPackagedPhoto } from '../src/packaged-photos.ts';
import { readFile } from 'node:fs/promises';
import { cityPool } from '../src/cities.ts';

const photo = { url: 'photos/abc123.jpg', landmark: '에펠탑', title: '에펠탑', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Example.jpg', articleUrl: 'https://ko.wikipedia.org/wiki/에펠탑', artist: '사진가', license: 'CC BY-SA', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' };
const signal = new AbortController().signal;

test('저장소의 전체 도시 사진 목록을 실제 명소 이름으로 빠짐없이 조회한다', async () => {
  const catalog = JSON.parse(await readFile(new URL('../public/photos/index.json', import.meta.url), 'utf8'));
  let calls = 0;
  const fetcher = async (url, options) => {
    calls++;
    assert.equal(url, '/bundled/redmarble/photos/index.json');
    assert.equal(options.cache, 'no-cache');
    return { ok: true, json: async () => catalog };
  };
  for (const city of cityPool) {
    const result = await loadPackagedPhoto(city.name, city.landmark, signal, '/bundled/redmarble/', fetcher);
    assert.ok(result, `${city.name} 사진 누락`);
    assert.equal(result.url, `/bundled/redmarble/${catalog.photos[city.name].url}`);
  }
  assert.equal(calls, 1);
});
test('게임과 같은 하위 경로에서 사진 목록과 이미지를 읽고 목록을 캐시한다', async () => {
  let calls = 0;
  const fetcher = async url => {
    calls++;
    assert.equal(url, '/redmarble/photos/index.json');
    return { ok: true, json: async () => ({ photos: { '파리': photo } }) };
  };
  const result = await loadPackagedPhoto('파리', '에펠탑', signal, '/redmarble/', fetcher);
  assert.equal(result.url, '/redmarble/photos/abc123.jpg');
  assert.equal(result.artist, '사진가');
  await loadPackagedPhoto('파리', '에펠탑', signal, '/redmarble/', fetcher);
  assert.equal(calls, 1);
});
test('명소가 바뀌거나 사진이 없으면 외부 API에 연결하지 않는다', async () => {
  const fetcher = async () => { throw Error('추가 요청 금지'); };
  assert.equal(await loadPackagedPhoto('파리', '다른 명소', signal, '/redmarble/', fetcher), null);
  assert.equal(await loadPackagedPhoto('없는 도시', undefined, signal, '/redmarble/', fetcher), null);
});
test('패키지 파일이 아닌 외부 URL과 경로 이동을 거절한다', async () => {
  for (const [i, url] of ['https://upload.wikimedia.org/a.jpg', '../secret.jpg', 'photos/../a.jpg'].entries()) {
    const fetcher = async () => ({ ok: true, json: async () => ({ photos: { '파리': { ...photo, url } } }) });
    assert.equal(await loadPackagedPhoto('파리', '에펠탑', signal, `/invalid-${i}/`, fetcher), null);
  }
});
test('사진 목록이 아직 배포되지 않았으면 null로 처리하고 재시도할 수 있다', async () => {
  assert.equal(await loadPackagedPhoto('파리', '에펠탑', signal, '/missing/', async () => ({ ok: false })), null);
  const result = await loadPackagedPhoto('파리', '에펠탑', signal, '/missing/', async () => ({ ok: true, json: async () => ({ photos: { '파리': photo } }) }));
  assert.ok(result);
});
