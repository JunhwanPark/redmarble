import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from './fixtures.mjs';
import { roll, endTurn, chooseTravelDestination, buy, declinePurchase, settleRent, settleFund, resolveEvent, buildLandmark, START_BONUS, TRAVEL_DEAL_CHANCE, TRAVEL_DEAL_COOLDOWN } from '../src/game.ts';

function offered(side = 11, dice = [1, 2]) {
  const game = createGame(['가', '나'], side);
  game.travelDeal = { position: dice[0] + dice[1], used: false };
  return roll(game, dice);
}

test('일반 차례 종료 시 5% 확률로 비어 있는 미구매 도시 하나만 특가가 된다', () => {
  const game = createGame(['가', '나'], 11);
  game.phase = 'end'; game.turns = 8; game.lastTravelDealTurn = null;
  game.owners = { 1: 0, 2: 1, 3: 0 };
  game.players[1].position = 4;
  const snapshot = structuredClone(game.boardTiles);
  assert.equal(endTurn(game, () => TRAVEL_DEAL_CHANCE).travelDeal, null);
  const spawned = endTurn(game, () => 0);
  assert.equal(spawned.travelDeal.position, 5);
  assert.equal(spawned.travelDeal.used, false);
  assert.deepEqual(spawned.boardTiles, snapshot);
  assert.equal(game.travelDeal, null);
  spawned.phase = 'end';
  assert.equal(endTurn(spawned, () => { throw Error('중복 생성 금지'); }).travelDeal.position, 5);
});

test('초반·더블·재발 방지 기간에는 생성하지 않고 12차례 후 다시 허용한다', () => {
  const game = createGame(['가', '나'], 11);
  game.phase = 'end'; game.owners = { 1: 0, 2: 1, 3: 0 }; game.lastTravelDealTurn = null;
  assert.equal(endTurn(game, () => { throw Error('초반'); }).travelDeal, null);
  game.turns = 20; game.extraRoll = true;
  assert.equal(endTurn(game, () => { throw Error('더블'); }).travelDeal, null);
  game.extraRoll = false; game.lastTravelDealTurn = 20;
  game.turns += TRAVEL_DEAL_COOLDOWN - 1;
  assert.equal(endTurn(game, () => { throw Error('재발 방지'); }).travelDeal, null);
  game.turns++;
  assert.ok(endTurn(game, () => 0).travelDeal);
});

test('특가 도착은 도시 구매 대신 목적지 선택을 기다리고 다른 행동을 막는다', () => {
  const game = offered();
  assert.equal(game.phase, 'travel');
  assert.equal(game.players[0].money, 3000);
  for (const action of [buy, endTurn, settleRent, buildLandmark, g => roll(g, [1, 2])]) assert.equal(action(game), game);
  for (const target of [-1, 40, 1.5, NaN]) assert.equal(chooseTravelDestination(game, target), game);
});

for (const side of [6, 11]) {
  test(`${side}칸 판에서 무료 이동은 정방향 경로와 출발 통과 지원금을 한 번만 적용한다`, () => {
    const game = offered(side);
    const arrived = chooseTravelDestination(game, 1);
    assert.equal(arrived.players[0].position, 1);
    assert.equal(arrived.players[0].money, 3000 + START_BONUS);
    assert.deepEqual(arrived.movement, [...Array.from({ length: game.boardTiles.length - 4 }, (_, i) => i + 4), 0, 1]);
    assert.equal(arrived.phase, 'purchase');
    assert.equal(arrived.travelDeal.used, true);
    const bought = buy(arrived);
    assert.equal(bought.travelDeal, null);
    assert.equal(bought.owners[1], 0);
    assert.equal(chooseTravelDestination(bought, 2), bought);
    assert.equal(game.players[0].position, 3);
  });
  test(`${side}칸 판에서 출발 도착도 지원금을 받으며 빈 이동에는 주지 않는다`, () => {
    const game = offered(side);
    const start = chooseTravelDestination(game, 0);
    assert.equal(start.players[0].money, 3000 + START_BONUS);
    assert.equal(start.travelDeal, null);
    const stay = chooseTravelDestination(game, 3);
    assert.deepEqual(stay.movement, []);
    assert.equal(stay.players[0].money, 3000);
    assert.equal(stay.phase, 'purchase');
    assert.equal(declinePurchase(stay).travelDeal, null);
  });
  test(`${side}칸 판에서 무인도는 3회를 쉬게 하고 원래 더블 추가 기회를 취소한다`, () => {
    const game = offered(side, [1, 1]);
    assert.equal(game.extraRoll, true);
    const island = chooseTravelDestination(game, side - 1);
    assert.equal(island.players[0].islandTurns, 3);
    assert.equal(island.extraRoll, false);
    assert.equal(island.travelDeal, null);
  });
}

test('상대 도시의 통행료를 정산한 뒤 특가가 끝나고 더블 추가 기회는 유지한다', () => {
  const game = offered(11, [1, 1]);
  game.owners[4] = 1;
  const arrived = chooseTravelDestination(game, 4);
  assert.equal(arrived.phase, 'rent');
  assert.equal(arrived.players[0].money, game.players[0].money);
  assert.equal(arrived.travelDeal.used, true);
  const paid = settleRent(arrived);
  assert.equal(paid.players[0].money, 3000 - game.boardTiles[4].rent);
  assert.equal(paid.travelDeal, null);
  assert.equal(paid.extraRoll, true);
  assert.equal(endTurn(paid).current, 0);
});

test('축제 배율·자기 도시 명소 추가 구매에도 목적지 규칙을 적용한다', () => {
  const game = offered();
  game.owners[4] = 1;
  game.landmarks[4] = true;
  game.festival = { positions: [4, 6, 7], remainingPlayers: [0, 1], startedTurn: 1 };
  assert.equal(chooseTravelDestination(game, 4).pendingRent.fullRent, game.boardTiles[4].rent * 6);
  game.owners[4] = 0; delete game.landmarks[4];
  const arrived = chooseTravelDestination(game, 4);
  assert.equal(arrived.phase, 'upgrade');
  assert.equal(buildLandmark(arrived).travelDeal, null);
});

test('선물·기금·여행의 변수 처리가 끝날 때까지 특가 표시는 유지한다', () => {
  const game = offered(); game.travelFund = 200;
  const gift = chooseTravelDestination(game, 20);
  assert.equal(gift.phase, 'fund'); assert.equal(gift.travelDeal.used, true);
  assert.equal(settleFund(gift).players[0].money, 3200);
  assert.equal(settleFund(gift).travelDeal, null);
  const fund = chooseTravelDestination(game, 30);
  assert.equal(settleFund(fund).players[0].money, 2900);
  game.boardTiles[4] = { name: '여행의 변수', icon: '🃏', price: 0, rent: 0, group: 'event' };
  const event = chooseTravelDestination(game, 4);
  assert.equal(event.phase, 'event'); assert.equal(event.usedEvents.length, 1);
  assert.equal(event.travelDeal.used, true);
  assert.equal(resolveEvent(event).travelDeal, null);
});
