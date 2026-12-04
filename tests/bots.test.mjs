import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/game.ts';
import { createGame as fixtureGame } from './fixtures.mjs';
import { botDecision, normalizeBots } from '../src/bots.ts';

test('봇 선택을 게임에 반영하고 전원 봇·잘못된 설정은 거절한다', () => {
  const game = createGame(['사람', '봇'], 6, () => .5, [false, true]);
  assert.deepEqual(game.players.map(p => p.isBot), [false, true]);
  assert.ok(createGame(['가', '나']).players.every(p => !p.isBot));
  for (const flags of [[true, true], [false], [true, 'no']]) assert.throws(() => createGame(['가', '나'], 6, () => .5, flags));
});

test('모든 인원수 변경 조합에서도 최소 한 명은 직접 플레이한다', () => {
  for (let mask = 0; mask < 16; mask++) {
    const flags = Array.from({ length: 4 }, (_, i) => Boolean(mask & (1 << i)));
    const original = [...flags];
    for (const count of [2, 3, 4]) {
      const normalized = normalizeBots(flags, count);
      assert.ok(normalized.slice(0, count).some(bot => !bot));
      assert.deepEqual(flags, original);
      assert.deepEqual(normalized.slice(count), flags.slice(count));
    }
  }
});

function botGame() { return fixtureGame(['봇', '사람'], 6, () => .5, [true, false]); }

test('사람·탈락자·종료된 게임에는 자동 행동을 만들지 않는다', () => {
  const game = botGame();
  game.current = 1;
  assert.equal(botDecision(game), null);
  game.current = 0; game.players[0].bankrupt = true;
  assert.equal(botDecision(game), null);
  game.players[0].bankrupt = false; game.phase = 'finished';
  assert.equal(botDecision(game), null);
});

test('구매·건설 때 잔액을 남기고 가능하면 도시와 명소를 함께 산다', () => {
  const game = botGame(); game.players[0].position = 2; game.phase = 'purchase';
  const tile = game.boardTiles[2];
  assert.deepEqual(botDecision(game), { type: 'buy', landmark: true });
  game.players[0].money = tile.price + 160;
  assert.deepEqual(botDecision(game), { type: 'buy', landmark: false });
  game.players[0].money = tile.price;
  assert.deepEqual(botDecision(game), { type: 'decline' });
  game.phase = 'upgrade'; game.players[0].money = 3000;
  assert.deepEqual(botDecision(game), { type: 'upgrade' });
  game.players[0].money = 1;
  assert.deepEqual(botDecision(game), { type: 'decline' });
});

test('주사위·차례 종료·모든 확인 단계의 행동을 결정한다', () => {
  const game = botGame();
  assert.deepEqual(botDecision(game), { type: 'roll' });
  game.phase = 'end'; assert.deepEqual(botDecision(game), { type: 'end' });
  for (const phase of ['event', 'rent', 'fund', 'festival', 'disaster']) {
    game.phase = phase;
    assert.deepEqual(botDecision(game), { type: 'confirm' });
  }
});

test('무료 여행은 공개 정보를 사용해 목적지를 고르고 상태를 변경하지 않는다', () => {
  const game = botGame(); game.phase = 'travel'; game.players[0].position = 3;
  game.travelFund = 10000;
  const snapshot = structuredClone(game);
  assert.deepEqual(botDecision(game), { type: 'travel', position: 10 });
  assert.deepEqual(game, snapshot);
  game.travelFund = 0;
  const decision = botDecision(game);
  assert.equal(decision.type, 'travel');
  assert.notEqual(decision.position, 5);
});
