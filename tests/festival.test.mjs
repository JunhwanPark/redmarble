import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from './fixtures.mjs';
import { endTurn, roll, settleRent, cityRent, resolveFestival, resolveDisaster, FESTIVAL_CHANCE, FESTIVAL_COOLDOWN } from '../src/game.ts';
import { getGameEffects } from '../src/effect-events.ts';

function established(count = 3) {
  const game = createGame(['가', '나', '다', '라'].slice(0, count), 11);
  game.phase = 'end'; game.turns = 20;
  for (let position = 1; position <= 6; position++) game.owners[position] = position % count;
  return game;
}

test('조건 미달·더블에는 축제가 없고 8% 경계와 중복 없는 도시 추첨을 적용한다', () => {
  const small = established(); delete small.owners[6];
  assert.equal(endTurn(small, () => { throw Error('조건 미달'); }).phase, 'roll');
  const one = established(); Object.keys(one.owners).forEach(position => { one.owners[position] = 0; });
  assert.equal(endTurn(one, () => { throw Error('소유자 한 명'); }).phase, 'roll');
  const game = established();
  assert.equal(endTurn(game, () => FESTIVAL_CHANCE).phase, 'roll');
  const notice = endTurn(game, () => .001);
  assert.equal(notice.phase, 'festival');
  assert.equal(new Set(notice.pendingFestival).size, 3);
  assert.ok(notice.pendingFestival.every(position => game.owners[position] !== undefined));
  assert.equal(notice.festival, null);
  assert.equal(cityRent(notice, 1), game.boardTiles[1].rent);
  assert.equal(endTurn(notice), notice);
  game.extraRoll = true;
  assert.equal(endTurn(game, () => { throw Error('더블'); }).phase, 'roll');
});

test('시작 확인은 현금과 소유권을 유지하고 통행료만 2배로 만든다', () => {
  const notice = endTurn(established(), () => 0);
  const active = resolveFestival(notice);
  assert.deepEqual(active.players, notice.players);
  assert.deepEqual(active.owners, notice.owners);
  assert.equal(resolveFestival(active), active);
  assert.equal(cityRent(active, 1), active.boardTiles[1].rent * 2);
  assert.deepEqual(getGameEffects(notice, active), [{ type: 'festival-start', player: 0, positions: [1, 2, 3] }]);
  active.landmarks[1] = true;
  assert.equal(cityRent(active, 1), active.boardTiles[1].rent * 6);
  assert.equal(cityRent(active, 4), active.boardTiles[4].rent);
});

for (const count of [2, 3, 4]) {
  test(`${count}명 모두 한 차례씩 마쳐야 종료하며 더블과 시작 차례는 소모하지 않는다`, () => {
    let game = resolveFestival(endTurn(established(count), () => 0));
    game = endTurn(game, () => 1);
    assert.equal(game.festival.remainingPlayers.length, count);
    for (let i = 0; i < count; i++) {
      game.phase = 'end'; game.extraRoll = true;
      const bonus = endTurn(game, () => 1);
      assert.deepEqual(bonus.festival.remainingPlayers, game.festival.remainingPlayers);
      bonus.phase = 'end'; bonus.extraRoll = false;
      game = endTurn(bonus, () => 1);
      if (i < count - 1) assert.equal(game.festival.remainingPlayers.length, count - i - 1);
    }
    assert.equal(game.festival, null);
    assert.equal(cityRent(game, 1), game.boardTiles[1].rent);
    assert.match(game.log[0], /축제가 끝났어요/);
  });
}

test('축제 도착 폭죽과 실제 통행료 정산에 같은 배율을 적용한다', () => {
  const active = resolveFestival(endTurn(established(), () => 0));
  active.phase = 'roll'; active.players[0].position = 0;
  const arrived = roll(active, [1, 1]);
  const rent = active.boardTiles[2].rent * 2;
  assert.equal(arrived.pendingRent.fullRent, rent);
  assert.deepEqual(getGameEffects(active, arrived), [{ type: 'festival-arrival', player: 0, position: 2 }]);
  const paid = settleRent(arrived);
  assert.equal(paid.players[0].money, active.players[0].money - rent);
  assert.equal(paid.players[2].money, active.players[2].money + rent);
});

test('재해로 명소가 사라져도 축제 배율은 유지하고 재해 직후 축제를 연달아 열지 않는다', () => {
  const game = resolveFestival(endTurn(established(), () => 0));
  game.landmarks[1] = true;
  game.phase = 'disaster'; game.activeDisaster = [{ player: game.owners[1], position: 1 }];
  const resolved = resolveDisaster(game);
  assert.equal(cityRent(resolved, 1), resolved.boardTiles[1].rent * 2);
  assert.equal(endTurn(resolved, () => { throw Error('동시 발생'); }).phase, 'roll');
});

test('축제 재발 방지 기간과 탈락자의 남은 차례 제외를 적용한다', () => {
  const game = established(); game.lastFestivalTurn = game.turns - FESTIVAL_COOLDOWN + 1;
  assert.equal(endTurn(game, () => { throw Error('재발 방지'); }).phase, 'roll');
  game.turns++;
  const active = resolveFestival(endTurn(game, () => 0));
  active.players[2].bankrupt = true;
  let next = endTurn(active, () => 1);
  next.phase = 'end'; next = endTurn(next, () => 1);
  assert.deepEqual(next.festival.remainingPlayers, [0]);
  next.phase = 'end';
  assert.equal(endTurn(next, () => 1).festival, null);
});
