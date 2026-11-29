import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, roll, buy, endTurn } from '../src/game.ts';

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
  game.players[0].position = 15;
  assert.equal(roll(game, [1,2]).players[0].money, 1700);
  assert.equal(roll(createGame(['가','나']), [4,4]).players[0].money, 1650);
  assert.equal(roll(createGame(['가','나']), [6,6]).players[0].money, 1400);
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
