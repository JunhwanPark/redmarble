import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from './fixtures.mjs';
import { roll } from '../src/game.ts';
import { getIslandNotice } from '../src/island-notice.ts';

for (const side of [6, 10, 11]) {
  test(`${side}칸 판 무인도 도착과 세 번의 실패를 남은 횟수로 안내한다`, () => {
    const initial = createGame(['가', '나'], side);
    initial.players[0].position = side - 3;
    let arrived = roll(initial, [1, 1]);
    assert.equal(getIslandNotice(initial, arrived).remaining, 3);
    for (const remaining of [2, 1, 0]) {
      const before = structuredClone(arrived);
      before.phase = 'roll';
      arrived = roll(before, [1, 2]);
      const notice = getIslandNotice(before, arrived);
      assert.equal(notice.remaining, remaining);
      assert.match(notice.description, remaining ? /다시 도전/ : /자유롭게 출발/);
    }
  });

  test(`${side}칸 판 더블 탈출 안내는 이동한 칸의 처리를 바꾸지 않는다`, () => {
    const before = createGame(['가', '나'], side);
    before.players[0].position = side - 1;
    before.players[0].islandTurns = 2;
    const after = roll(before, [1, 1]);
    const snapshot = structuredClone(after);
    const notice = getIslandNotice(before, after);
    assert.match(notice.title, /탈출 성공/);
    assert.equal(notice.remaining, null);
    assert.equal(after.phase, 'purchase');
    assert.deepEqual(after, snapshot);
  });
}

test('일반 도시 도착에는 무인도 안내를 만들지 않는다', () => {
  const before = createGame(['가', '나'], 6);
  assert.equal(getIslandNotice(before, roll(before, [1, 2])), null);
});
