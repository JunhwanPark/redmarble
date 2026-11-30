import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, getBoardPositions, roll, START_BONUS } from '../src/game.ts';

test('PC판은 40칸으로 연결되며 각 코너까지 10칸을 이동한다', () => {
  const game = createGame(['가', '나']);
  assert.equal(game.boardSide, 11);
  assert.equal(game.boardTiles.length, 40);
  assert.deepEqual([0, 10, 20, 30].map(i => game.boardTiles[i].name), ['출발', '무인도', '여행선물', '여행기금']);
  const positions = getBoardPositions(11);
  assert.equal(new Set(positions.map(p => p.join(','))).size, 40);
  assert.deepEqual([0, 10, 20, 30].map(i => positions[i]), [[11, 11], [11, 1], [1, 1], [1, 11]]);
  positions.forEach(([row, column], i) => {
    const next = positions[(i + 1) % positions.length];
    assert.equal(Math.abs(row - next[0]) + Math.abs(column - next[1]), 1);
  });
  const nine = roll(game, [4, 5]);
  assert.equal(nine.players[0].islandTurns, 0);
  const ten = roll(game, [4, 6]);
  assert.equal(ten.players[0].position, 10);
  assert.equal(ten.players[0].islandTurns, 3);
});

test('확장판의 선물·기금과 출발 통과는 새 위치를 기준으로 처리한다', () => {
  const game = createGame(['가', '나']);
  game.travelFund = 250;
  game.players[0].position = 17;
  assert.deepEqual(roll(game, [1, 2]).pendingFund, { gift: true, amount: 250 });
  game.players[0].position = 27;
  assert.deepEqual(roll(game, [1, 2]).pendingFund, { gift: false, amount: 100 });
  game.players[0].position = 39;
  const crossed = roll(game, [1, 2]);
  assert.equal(crossed.players[0].position, 2);
  assert.equal(crossed.players[0].money, game.players[0].money + START_BONUS);
});
