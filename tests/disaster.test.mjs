import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from './fixtures.mjs';
import { endTurn, roll, buy, buildLandmark, resolveDisaster, cityRent, DISASTER_CHANCE, DISASTER_COOLDOWN } from '../src/game.ts';
import { getGameEffects } from '../src/effect-events.ts';

function established() {
  const game = createGame(['가', '나', '다', '라'], 11);
  game.phase = 'end';
  game.turns = 20;
  game.owners = { 1: 0, 2: 0, 3: 1, 4: 1, 5: 2 };
  game.landmarks = { 1: true, 2: true, 3: true, 4: true };
  return game;
}

test('랜드마크 4개·2명 조건을 만족하지 못하면 재해 확률도 추첨하지 않는다', () => {
  for (const landmarks of [{}, { 1: true, 2: true, 3: true }]) {
    const game = established(); game.landmarks = landmarks;
    assert.equal(endTurn(game, () => { throw Error('조건 미달'); }).phase, 'roll');
  }
  const game = established();
  game.owners = { 1: 0, 2: 0, 3: 0, 4: 0 };
  assert.equal(endTurn(game, () => { throw Error('한 명만 보유'); }).phase, 'roll');
});

test('확률 5% 경계를 적용하며 더블 추가 굴리기 도중에는 재해가 발생하지 않는다', () => {
  const game = established();
  assert.equal(endTurn(game, () => DISASTER_CHANCE).phase, 'roll');
  assert.equal(endTurn(game, () => DISASTER_CHANCE - .001).phase, 'disaster');
  game.extraRoll = true;
  assert.equal(endTurn(game, () => { throw Error('더블 차례'); }).current, 0);
});

test('각 소유자에게서 랜드마크를 하나씩 추첨하고 확인 전에는 자산을 변경하지 않는다', () => {
  const game = established();
  const snapshot = structuredClone(game);
  const draws = [0, .99, 0];
  const notice = endTurn(game, () => draws.shift());
  assert.deepEqual(notice.activeDisaster, [{ player: 0, position: 2 }, { player: 1, position: 3 }]);
  assert.deepEqual(notice.landmarks, game.landmarks);
  assert.equal(notice.current, game.current);
  assert.deepEqual(game, snapshot);
  assert.deepEqual(getGameEffects(game, notice), []);
  assert.equal(endTurn(notice), notice);
  assert.equal(roll(notice, [1, 2]), notice);
  assert.equal(buy(notice), notice);
});

test('확인하면 명소만 사라지고 현금·도시·기금은 유지하며 한 번만 적용한다', () => {
  const game = established();
  const notice = endTurn(game, () => 0);
  const resolved = resolveDisaster(notice);
  assert.deepEqual(resolved.landmarks, { 2: true, 4: true });
  assert.deepEqual(resolved.players, notice.players);
  assert.deepEqual(resolved.owners, notice.owners);
  assert.equal(resolved.travelFund, notice.travelFund);
  assert.equal(resolved.phase, 'end');
  assert.equal(resolved.activeDisaster, null);
  assert.equal(resolveDisaster(resolved), resolved);
  assert.equal(cityRent(resolved, 1), resolved.boardTiles[1].rent);
  assert.deepEqual(getGameEffects(notice, resolved), [{ type: 'disaster', targets: notice.activeDisaster }]);
  assert.equal(Object.keys(notice.landmarks).length, 4);
});

test('다음 재해는 8차례 이후부터 가능하고 확인 직후에는 재추첨하지 않는다', () => {
  const resolved = resolveDisaster(endTurn(established(), () => 0));
  resolved.landmarks = { 1: true, 2: true, 3: true, 4: true };
  assert.equal(endTurn(resolved, () => { throw Error('확인 직후'); }).phase, 'roll');
  resolved.turns = resolved.lastDisasterTurn + DISASTER_COOLDOWN - 1;
  assert.equal(endTurn(resolved, () => { throw Error('재발 방지 기간'); }).phase, 'roll');
  resolved.turns++;
  assert.equal(endTurn(resolved, () => 0).phase, 'disaster');
});

test('랜드마크가 없는 여행자와 탈락자는 피해 대상에서 제외한다', () => {
  const game = established();
  game.landmarks[5] = true;
  game.players[2].bankrupt = true;
  const notice = endTurn(game, () => 0);
  assert.deepEqual(notice.activeDisaster.map(target => target.player), [0, 1]);
});

test('피해 명소는 자기 도시에 재방문하면 다시 건설할 수 있다', () => {
  const resolved = resolveDisaster(endTurn(established(), () => 0));
  resolved.phase = 'roll';
  resolved.players[0].position = resolved.boardTiles.length - 2;
  const arrived = roll(resolved, [1, 2]);
  assert.equal(arrived.players[0].position, 1);
  assert.equal(arrived.phase, 'upgrade');
  assert.equal(buildLandmark(arrived).landmarks[1], true);
});
