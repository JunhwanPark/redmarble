import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDestinationPhoto } from '../src/photos.ts';

const response = pages => ({ ok: true, json: async () => ({ query: { pages } }) });
const article = title => ({ title, fullurl: 'https://ko.wikipedia.org/wiki/Example', pageimage: 'Example.jpg' });
const file = (overrides = {}) => ({ imageinfo: [{
  mime: 'image/jpeg', thumburl: 'https://upload.wikimedia.org/example.jpg',
  descriptionurl: 'https://commons.wikimedia.org/wiki/File:Example.jpg',
  extmetadata: { Artist: { value: '<a href="https://example.org">사진가</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' }, LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0/' } },
  ...overrides,
}] });

test('명소 사진과 출처·라이선스를 읽고 같은 사진 요청은 캐시한다', async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push(url);
    assert.equal(options.credentials, 'omit');
    return calls.length === 1 ? response([article('테스트 명소 A')]) : response([file()]);
  };
  const signal = new AbortController().signal;
  const result = await loadDestinationPhoto('테스트 도시 A', '테스트 명소 A', signal, fetcher);
  assert.equal(result.title, '테스트 명소 A');
  assert.equal(result.artist, '사진가');
  assert.equal(result.license, 'CC BY-SA 4.0');
  assert.ok(calls[0].includes('pilicense=free'));
  assert.ok(calls[0].includes('origin=*'));
  assert.equal(new URL(calls[1]).searchParams.get('iiurlwidth'), '320');
  assert.deepEqual(await loadDestinationPhoto('테스트 도시 A', '테스트 명소 A', signal, fetcher), result);
  assert.equal(calls.length, 2);
});

test('명소에 사진이 없으면 도시 사진으로 대체하고 실제 문서 제목을 유지한다', async () => {
  let calls = 0;
  const fetcher = async () => {
    calls++;
    if (calls === 1) return response([{ title: '사진 없는 명소' }]);
    if (calls === 2) return response([article('테스트 도시 B')]);
    return response([file()]);
  };
  const result = await loadDestinationPhoto('테스트 도시 B', '사진 없는 명소', new AbortController().signal, fetcher);
  assert.equal(result.title, '테스트 도시 B');
  assert.equal(calls, 3);
});

test('API 실패·사진 없음은 null로 반환해 게임을 막지 않는다', async () => {
  const signal = new AbortController().signal;
  assert.equal(await loadDestinationPhoto('실패 도시', '실패 명소', signal, async () => { throw Error('offline'); }), null);
  assert.equal(await loadDestinationPhoto('사진 없음 도시', undefined, signal, async () => response([])), null);
});

test('외부 이미지 주소나 저작권 정보가 빠진 파일은 표시하지 않는다', async () => {
  for (const [city, invalid] of [
    ['잘못된 호스트', { thumburl: 'https://example.com/untrusted.jpg' }],
    ['저작권 누락', { extmetadata: {} }],
    ['사진이 아닌 파일', { mime: 'image/svg+xml' }],
  ]) {
    let calls = 0;
    const result = await loadDestinationPhoto(city, undefined, new AbortController().signal, async () => ++calls === 1 ? response([article(city)]) : response([file(invalid)]));
    assert.equal(result, null);
  }
});

test('취소된 요청은 다른 도시 사진을 이어서 불러오지 않는다', async () => {
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(loadDestinationPhoto('취소 도시', '취소 명소', controller.signal, async () => {
    calls++;
    controller.abort();
    throw new Error('aborted');
  }));
  assert.equal(calls, 1);
});
