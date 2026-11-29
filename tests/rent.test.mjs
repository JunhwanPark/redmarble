import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from './fixtures.mjs';
import { roll, settleRent, endTurn, buy, buildLandmark, resolveEvent, cityRent } from '../src/game.ts';

test('다른 소유 도시 도착은 정산을 기다리고 확인 후 한 번만 금액을 이동한다', () => {
  const game = createGame(['가', '나'], 6);
  game.owners[3] = 1;
  const arrived = roll(game, [1, 2]);
  assert.equal(arrived.phase, 'rent');
  assert.deepEqual(arrived.players.map(p => p.money), [3000, 3000]);
  assert.equal(arrived.pendingRent.amount, cityRent(arrived, 3));
  for (const action of [g => roll(g, [1, 2]), endTurn, buy, buildLandmark, resolveEvent]) {
    assert.equal(action(arrived), arrived);
  }
  const paid = settleRent(arrived);
  const amount = arrived.pendingRent.amount;
  assert.deepEqual(paid.players.map(p => p.money), [3000 - amount, 3000 + amount]);
  assert.equal(paid.pendingRent, null);
  assert.equal(paid.phase, 'end');
  assert.equal(settleRent(paid), paid);
  assert.equal(arrived.players[0].money, 3000);
});

test('명소 통행료는 잔액까지만 표시하고 정산 뒤 탈락을 판정한다', () => {
  const game = createGame(['가', '나'], 6);
  game.owners[3] = 1;
  game.landmarks[3] = true;
  game.players[0].money = 1;
  const arrived = roll(game, [1, 2]);
  assert.equal(arrived.pendingRent.fullRent, arrived.boardTiles[3].rent * 3);
  assert.equal(arrived.pendingRent.amount, 1);
  assert.equal(arrived.players[0].bankrupt, false);
  const paid = settleRent(arrived);
  assert.equal(paid.players[0].money, 0);
  assert.equal(paid.players[1].money, 3001);
  assert.equal(paid.players[0].bankrupt, true);
  assert.equal(paid.phase, 'finished');
});

test('더블 추가 기회는 통행료 확인과 정산이 끝난 뒤 진행한다', () => {
  const game = createGame(['가', '나'], 6);
  game.owners[2] = 1;
  const arrived = roll(game, [1, 1]);
  assert.equal(arrived.extraRoll, true);
  assert.equal(endTurn(arrived), arrived);
  const ready = endTurn(settleRent(arrived));
  assert.equal(ready.current, 0);
  assert.equal(ready.phase, 'roll');
});
