import { settleRent } from '../src/game.ts';
import { createGame } from './fixtures.mjs';
import { declinePurchase } from '../src/game.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roll, buy, endTurn, buildLandmark, landmarkPrice, cityRent, STARTING_MONEY } from '../src/game.ts';

test('명소 추가 구매를 거절해도 도시·잔액과 더블 추가 기회는 유지한다', () => {
  const game = createGame(['가', '나'], 6);
  game.owners[2] = 0;
  const arrived = roll(game, [1, 1]);
  assert.equal(arrived.phase, 'upgrade');
  const declined = declinePurchase(arrived);
  assert.equal(declined.phase, 'end');
  assert.deepEqual(declined.owners, arrived.owners);
  assert.deepEqual(declined.landmarks, {});
  assert.equal(declined.players[0].money, arrived.players[0].money);
  assert.equal(endTurn(declined).current, 0);
  assert.equal(arrived.phase, 'upgrade');
});

test('시작 자금은 3000만 원이며 도시 가격에 따라 랜드마크 가격이 달라진다', () => {
  const game = createGame(['가', '나']);
  assert.equal(STARTING_MONEY, 3000);
  assert.ok(game.players.every(p => p.money === 3000));
  assert.ok(new Set(game.boardTiles.filter(t => t.price).map(landmarkPrice)).size > 10);
});

test('구매 안 하기는 금액·소유권을 유지하고 더블 추가 기회도 보존한다', () => {
  const initial = createGame(['가','나'],6);
  assert.equal(declinePurchase(initial),initial);
  const arrived = roll(initial,[1,1]);
  const declined = declinePurchase(arrived);
  assert.equal(declined.phase,'end');
  assert.equal(declined.players[0].money,3000);
  assert.deepEqual(declined.owners,{});
  assert.deepEqual(declined.landmarks,{});
  assert.equal(declined.extraRoll,true);
  assert.equal(endTurn(declined).current,0);
  assert.equal(arrived.phase,'purchase');
  assert.equal(declinePurchase(declined),declined);
});

for (const side of [6, 10]) {
  test(`${side}칸 판에서 도시와 랜드마크를 함께 구매하고 통행료를 3배 받는다`, () => {
    const initial = createGame(['가', '나'], side);
    const arrived = roll(initial, [1,2]);
    const tile = arrived.boardTiles[3];
    const purchased = buy(arrived, true);
    assert.equal(purchased.players[0].money, 3000 - tile.price - landmarkPrice(tile));
    assert.equal(purchased.owners[3], 0);
    assert.equal(purchased.landmarks[3], true);
    assert.ok(purchased.log[0].includes(tile.landmark));
    assert.equal(cityRent(purchased, 3), tile.rent * 3);
    assert.equal(arrived.landmarks[3], undefined);
    const paid = settleRent(roll(endTurn(purchased), [1,2]));
    assert.equal(paid.players[1].money, 3000 - tile.rent * 3);
    assert.equal(paid.players[0].money, purchased.players[0].money + tile.rent * 3);
    assert.equal(buy(purchased, true), purchased);
  });

  test(`${side}칸 판에서 도시만 산 뒤 자기 도시에 재방문해 추가 건설한다`, () => {
    const initial = createGame(['가', '나'], side);
    const owned = buy(roll(initial, [1,2]));
    assert.equal(owned.landmarks[3], undefined);
    assert.equal(cityRent(owned, 3), owned.boardTiles[3].rent);
    const revisit = endTurn(owned);
    revisit.current = 0;
    revisit.players[0].position = 0;
    const arrived = roll(revisit, [1,2]);
    assert.equal(arrived.phase, 'upgrade');
    const built = buildLandmark(arrived);
    assert.equal(built.players[0].money, owned.players[0].money - landmarkPrice(owned.boardTiles[3]));
    assert.equal(built.landmarks[3], true);
    assert.ok(built.log[0].includes(built.boardTiles[3].landmark));
    assert.equal(built.phase, 'end');
    assert.equal(buildLandmark(built), built);
    const again = endTurn(built);
    again.current = 0;
    again.players[0].position = 0;
    assert.equal(roll(again, [1,2]).phase, 'end');
    assert.equal(endTurn(arrived).current, 1); // 건설을 건너뛸 수도 있다.
  });

  test(`${side}칸 판에서 잔액·소유권·중복 건설을 검증한다`, () => {
    const arrived = roll(createGame(['가','나'], side), [1,2]);
    arrived.players[0].money = arrived.boardTiles[3].price;
    assert.equal(buy(arrived, true), arrived);
    const owned = buy(arrived);
    assert.equal(owned.players[0].money, 0);
    owned.phase = 'roll';
    owned.players[0].position = 0;
    owned.players[0].money = landmarkPrice(owned.boardTiles[3]) - 1;
    const poor = roll(owned, [1,2]);
    assert.equal(poor.phase, 'end');
    poor.phase = 'upgrade';
    assert.equal(buildLandmark(poor), poor);
    poor.players[0].money = 3000;
    poor.owners[3] = 1;
    assert.equal(buildLandmark(poor), poor);
    poor.owners[3] = 0;
    poor.landmarks[3] = true;
    assert.equal(buildLandmark(poor), poor);
  });
}

test('더블 후 건설을 마쳐야 추가 굴리기를 준비하고 탈락하면 랜드마크를 반납한다', () => {
  const game = createGame(['가','나','다'], 6);
  game.owners[2] = 0;
  const arrived = roll(game, [1,1]);
  assert.equal(arrived.phase, 'upgrade');
  assert.equal(roll(arrived, [1,2]), arrived);
  const ready = endTurn(buildLandmark(arrived));
  assert.equal(ready.current, 0);
  assert.equal(ready.phase, 'roll');
  ready.players[0].position = 0;
  ready.players[0].money = 10;
  ready.owners[3] = 1;
  ready.landmarks[3] = true;
  const lost = settleRent(roll(ready, [1,2]));
  assert.equal(lost.players[0].money, 0);
  assert.equal(lost.players[0].bankrupt, true);
  assert.equal(lost.owners[2], undefined);
  assert.equal(lost.landmarks[2], undefined);
  assert.equal(lost.landmarks[3], true);
});
