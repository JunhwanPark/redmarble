import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from './fixtures.mjs';
import { roll, settleFund, endTurn, buy, resolveEvent } from '../src/game.ts';

for (const gift of [true, false]) {
  test(`${gift ? '선물' : '기금'}은 확인 전 금액을 유지하고 정산은 한 번만 적용한다`, () => {
    const game = createGame(['가', '나'], 6);
    game.travelFund = 250;
    game.players[0].position = (gift ? 10 : 15) - 2;
    const arrived = roll(game, [1, 1]);
    assert.equal(arrived.phase, 'fund');
    assert.equal(arrived.players[0].money, 3000);
    assert.equal(arrived.travelFund, 250);
    assert.deepEqual(arrived.pendingFund, { gift, amount: gift ? 250 : 100 });
    for (const action of [endTurn, buy, resolveEvent, g => roll(g, [1, 2])]) {
      assert.equal(action(arrived), arrived);
    }
    const paid = settleFund(arrived);
    assert.equal(paid.players[0].money, gift ? 3250 : 2900);
    assert.equal(paid.travelFund, gift ? 0 : 350);
    assert.equal(paid.pendingFund, null);
    assert.equal(settleFund(paid), paid);
    assert.equal(endTurn(paid).current, 0);
    assert.equal(arrived.players[0].money, 3000);
  });
}

test('기금 납부로 인한 탈락은 확인 후 판정한다', () => {
  const game = createGame(['가', '나'], 6);
  game.players[0].position = 12;
  game.players[0].money = 25;
  const arrived = roll(game, [1, 2]);
  assert.equal(arrived.pendingFund.amount, 25);
  assert.equal(arrived.players[0].bankrupt, false);
  assert.equal(arrived.players[0].money, 25);
  const paid = settleFund(arrived);
  assert.equal(paid.players[0].bankrupt, true);
  assert.equal(paid.phase, 'finished');
  assert.equal(paid.travelFund, 25);
});
