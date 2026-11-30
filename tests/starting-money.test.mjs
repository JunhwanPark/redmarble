import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, startingMoney, roll, declinePurchase, endTurn } from '../src/game.ts';

for (const [count, expected] of [[2, 2000], [3, 2500], [4, 3000]]) {
  for (const side of [6, 10, 11]) {
    test(`${count}인 ${side}칸 게임은 각자 ${expected}만 원으로 시작한다`, () => {
      const game = createGame(Array.from({ length: count }, (_, i) => `여행자 ${i + 1}`), side, () => 0.5);
      assert.equal(startingMoney(count), expected);
      assert.ok(game.players.every(player => player.money === expected));
      assert.match(game.log[0], new RegExp(`${expected.toLocaleString('ko-KR')}만 원`));
      const arrived = roll(game, [1, 1]);
      const next = endTurn(declinePurchase(arrived));
      assert.ok(next.players.every(player => player.money === expected));
    });
  }
}

test('지원하지 않는 인원수는 초기 자금을 만들지 않는다', () => {
  for (const count of [0, 1, 5, 2.5, NaN]) assert.throws(() => startingMoney(count));
});
