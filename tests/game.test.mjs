import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, roll, buy, endTurn, tiles, boardPositions, BOARD_SIDE, CORNER_INTERVAL } from '../src/game.ts';

test('한 변 10칸, 네 코너와 각 변의 도시 8개로 총 36칸을 구성한다', () => {
  assert.equal(tiles.length, 36);
  assert.equal(new Set(boardPositions.map(p => p.join(','))).size, 36);
  for (let edge = 0; edge < 4; edge++) {
    const corner = edge * CORNER_INTERVAL;
    assert.equal(tiles[corner].group, 'special');
    assert.equal(tiles.slice(corner + 1, corner + CORNER_INTERVAL).filter(t => t.price > 0).length, 8);
  }
  assert.deepEqual([0,9,18,27].map(i => boardPositions[i]), [[10,10],[10,1],[1,1],[1,10]]);
  boardPositions.forEach(([row, column], index) => {
    assert.ok(row === 1 || row === BOARD_SIDE || column === 1 || column === BOARD_SIDE);
    const next = boardPositions[(index + 1) % tiles.length];
    assert.equal(Math.abs(row - next[0]) + Math.abs(column - next[1]), 1);
  });
});

test('인원 제한과 초기 자금', () => {
  assert.throws(() => createGame(['혼자']));
  assert.throws(() => createGame(['1','2','3','4','5']));
  assert.equal(createGame(['가','나']).players[0].money, 1500);
});
test('구매, 통행료와 상태 불변성', () => {
  const initial = createGame(['가','나']);
  const arrived = roll(initial, [1,1]);
  assert.equal(arrived.phase, 'purchase');
  const purchased = buy(arrived);
  assert.equal(purchased.owners[2], 0);
  assert.equal(purchased.players[0].money, 1360);
  assert.equal(initial.players[0].position, 0);
  const paid = roll(endTurn(purchased), [1,1]);
  assert.equal(paid.players[0].money, 1400);
  assert.equal(paid.players[1].money, 1460);
});
test('출발점 통과, 선물, 기금', () => {
  const game = createGame(['가','나']);
  game.players[0].position = tiles.length - 1;
  const passed = roll(game, [1,2]);
  assert.equal(passed.players[0].money, 1520);
  assert.equal(passed.players[0].position, 2);
  game.players[0].position = CORNER_INTERVAL * 2 - 8;
  assert.equal(roll(game, [4,4]).players[0].money, 1650);
  game.players[0].position = CORNER_INTERVAL * 3 - 12;
  assert.equal(roll(game, [6,6]).players[0].money, 1400);
});

test('확장된 도시는 이벤트가 아닌 구매 칸으로 처리한다', () => {
  const game = createGame(['가','나']);
  for (const dice of [[4,4], [6,6]]) {
    const next = roll(game, dice);
    assert.equal(next.players[0].money, 1500);
    assert.equal(next.phase, 'purchase');
  }
});
test('중복 입력, 잘못된 주사위와 구매 건너뛰기', () => {
  const game = createGame(['가','나']);
  assert.throws(() => roll(game, [0,7]));
  const arrived = roll(game, [1,1]);
  assert.equal(roll(arrived, [2,2]), arrived);
  assert.equal(endTurn(arrived).current, 1);
  assert.equal(buy(game), game);
  game.players[0].money = 100;
  assert.equal(roll(game, [1,1]).phase, 'end');
});
test('부족한 잔액의 통행료 정산, 도시 반납과 승리', () => {
  const game = createGame(['가','나']);
  game.players[0].money = 10;
  game.owners[2] = 1;
  game.owners[3] = 0;
  const next = roll(game, [1,1]);
  assert.equal(next.players[0].money, 0);
  assert.equal(next.players[1].money, 1510);
  assert.equal(next.players[0].bankrupt, true);
  assert.equal(next.owners[3], undefined);
  assert.equal(next.phase, 'finished');
});
test('탈락자 차례를 건너뛴다', () => {
  const game = createGame(['가','나','다']);
  game.players[1].bankrupt = true;
  game.phase = 'end';
  assert.equal(endTurn(game).current, 2);
});
