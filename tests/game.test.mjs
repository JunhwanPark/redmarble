import { settleFund } from '../src/game.ts';
import { createGame } from './fixtures.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settleRent, roll, buy, endTurn, tiles, boardPositions, BOARD_SIDE, CORNER_INTERVAL, boardSideForWidth, getBoardTiles, getBoardPositions } from '../src/game.ts';

test('화면 너비 768px 경계에서 작은 판과 큰 판을 선택한다', () => {
  assert.equal(boardSideForWidth(390), 6);
  assert.equal(boardSideForWidth(767), 6);
  assert.equal(boardSideForWidth(768), 11);
  assert.equal(boardSideForWidth(1440), 11);
});

test('작은 판은 기존 도시 12개와 코너 4개로 연결한다', () => {
  const compact = getBoardTiles(5);
  assert.equal(compact.length, 16);
  assert.deepEqual(compact.map(t => t.name), ['출발','서울','타이베이','도쿄','무인도','시드니','두바이','카이로','여행선물','로마','파리','런던','여행기금','뉴욕','밴쿠버','하와이']);
  const positions = getBoardPositions(5);
  assert.equal(new Set(positions.map(p => p.join(','))).size, 16);
  positions.forEach(([row, column], index) => {
    assert.ok(row === 1 || row === 5 || column === 1 || column === 5);
    const next = positions[(index + 1) % positions.length];
    assert.equal(Math.abs(row - next[0]) + Math.abs(column - next[1]), 1);
  });
});

test('모바일 6칸 판은 도시 16개와 코너 4개를 연결하고 무인도 위치를 적용한다', () => {
  const game = createGame(['가','나'], 6);
  assert.equal(game.boardTiles.length, 20);
  assert.equal(game.boardTiles.filter(tile => tile.price > 0).length, 16);
  assert.deepEqual([0,5,10,15].map(i => game.boardTiles[i].name), ['출발','무인도','여행선물','여행기금']);
  const positions = getBoardPositions(6);
  assert.equal(new Set(positions.map(p => p.join(','))).size, 20);
  positions.forEach(([row, column], index) => {
    assert.ok(row === 1 || row === 6 || column === 1 || column === 6);
    const next = positions[(index + 1) % 20];
    assert.equal(Math.abs(row - next[0]) + Math.abs(column - next[1]), 1);
  });
  const landed = roll(game, [2,3]);
  assert.equal(landed.players[0].islandTurns, 3);
  landed.phase = 'roll';
  assert.equal(roll(landed, [1,2]).players[0].position, 5);
  const crossing = createGame(['가','나'], 6);
  crossing.players[0].position = 19;
  const next = roll(crossing, [1,2]);
  assert.equal(next.players[0].position, 2);
  assert.equal(next.players[0].money, 3100);
});

for (const side of [5, 10]) {
  test(`${side}칸 판에서 더블 뒤 두 번의 도착 통행료를 각각 정산한다`, () => {
    const game = createGame(['가','나'], side);
    game.owners[2] = 1;
    game.owners[5] = 1;
    const first = settleRent(settleFund(roll(game, [1,1])));
    assert.equal(first.players[0].position, 2);
    assert.equal(first.players[0].money, 2960);
    assert.equal(first.players[1].money, 3040);
    assert.equal(first.extraRoll, true);
    const ready = endTurn(first);
    assert.equal(ready.phase, 'roll');
    assert.equal(ready.players[0].position, 2);
    assert.equal(ready.players[0].money, 2960);
    const second = settleRent(settleFund(roll(ready, [1,2])));
    assert.equal(second.players[0].position, 5);
    assert.equal(second.players[0].money, 2900);
    assert.equal(second.players[1].money, 3100);
    assert.equal(endTurn(second).current, 1);
  });
  test(`${side}칸 판에서 더블의 첫 도시와 추가 이동의 도시를 각각 구매한다`, () => {
    const first = roll(createGame(['가','나'], side), [1,1]);
    assert.equal(roll(first, [1,2]), first);
    const firstPurchase = buy(first);
    assert.equal(firstPurchase.owners[2], 0);
    assert.equal(firstPurchase.players[0].money, 2860);
    const second = roll(endTurn(firstPurchase), [1,2]);
    assert.equal(second.phase, 'purchase');
    const secondPurchase = buy(second);
    assert.equal(secondPurchase.owners[2], 0);
    assert.equal(secondPurchase.owners[5], 0);
    assert.equal(secondPurchase.players[0].money, 2660);
  });
  test(`${side}칸 판에서 더블의 선물을 수령한 후 추가 이동의 기금을 따로 낸다`, () => {
    const game = createGame(['가','나'], side);
    game.travelFund = 200;
    game.players[0].position = (side - 1) * 2 - 8;
    const first = settleFund(roll(game, [4,4]));
    assert.equal(first.players[0].money, 3200);
    assert.equal(first.travelFund, 0);
    const second = settleFund(roll(endTurn(first), side === 5 ? [1,3] : [4,5]));
    assert.equal(second.players[0].money, 3100);
    assert.equal(second.travelFund, 100);
  });
  test(`${side}칸 판에서 무인도는 도착 후 3회 실패하면 다음 차례에 출발한다`, () => {
    let game = createGame(['가','나'], side);
    game.players[0].position = side - 4;
    game = settleFund(roll(game, [1,2]));
    assert.equal(game.players[0].position, side - 1);
    assert.equal(game.players[0].islandTurns, 3);
    assert.equal(game.extraRoll, false);
    for (let remaining = 2; remaining >= 0; remaining--) {
      game.phase = 'roll'; // 다음 자기 차례
      const before = game;
      game = settleFund(roll(game, [1,2]));
      assert.equal(game.players[0].position, side - 1);
      assert.equal(game.players[0].islandTurns, remaining);
      assert.deepEqual(game.movement, []);
      assert.equal(game.phase, 'end');
      assert.equal(endTurn(game).current, 1);
      assert.equal(before.players[0].islandTurns, remaining + 1);
    }
    game.phase = 'roll';
    assert.equal(settleFund(roll(game, [1,2])).players[0].position, side + 2);
  });
  test(`${side}칸 판에서 더블로 무인도 탈출하고 다시 도착하면 추가 굴리기를 취소한다`, () => {
    const game = createGame(['가','나'], side);
    game.players[0].position = side - 1;
    game.players[0].islandTurns = 2;
    const escaped = settleFund(roll(game, [1,1]));
    assert.equal(escaped.players[0].position, side + 1);
    assert.equal(escaped.players[0].islandTurns, 0);
    assert.equal(escaped.extraRoll, true);
    assert.equal(endTurn(buy(escaped)).current, 0);
    game.players[0].position = side - 3;
    game.players[0].islandTurns = 0;
    const landed = settleFund(roll(game, [1,1]));
    assert.equal(landed.players[0].islandTurns, 3);
    assert.equal(landed.extraRoll, false);
    assert.equal(endTurn(landed).current, 1);
  });
  test(`${side}칸 판의 이동 경로는 출발점에서 순환하며 매 칸을 포함한다`, () => {
    const game = createGame(['가','나'], side);
    const count = getBoardTiles(side).length;
    game.players[0].position = count - 2;
    const result = roll(game, [2,3]);
    assert.deepEqual(result.movement, [count - 1, 0, 1, 2, 3]);
    assert.equal(result.players[0].money, 3100);
    assert.equal(game.players[0].position, count - 2);
  });
  test(`${side}칸 판에서 실제 납부액만 적립하고 선물 수령 후 초기화한다`, () => {
    const game = createGame(['가','나','다'], side);
    assert.equal(game.travelFund, 0);
    game.players[0].money = 25;
    game.players[0].position = (side - 1) * 3 - 3;
    const first = settleFund(roll(game, [1,2]));
    assert.equal(first.travelFund, 25);
    assert.equal(first.players[0].money, 0);
    assert.equal(first.players[0].bankrupt, true);
    assert.equal(game.travelFund, 0);
    const ready = endTurn(first);
    ready.players[1].position = (side - 1) * 3 - 3;
    const second = settleRent(settleFund(roll(ready, [1,2])));
    assert.equal(second.travelFund, 125);
    assert.equal(second.players[1].money, 2900);
    const recipient = endTurn(second);
    recipient.players[2].position = (side - 1) * 2 - 3;
    const gift = settleFund(roll(recipient, [1,2]));
    assert.equal(gift.players[2].money, 3125);
    assert.equal(gift.travelFund, 0);
    assert.equal(second.travelFund, 125);
    assert.equal(createGame(['가','나'], side).travelFund, 0);
  });
  test(`${side}칸 판의 출발 지원금과 두 여행의 변수 위치`, () => {
    const game = createGame(['가','나'], side);
    game.players[0].position = getBoardTiles(side).length - 1;
    const passed = settleFund(roll(game, [1,2]));
    assert.equal(passed.players[0].position, 2);
    assert.equal(passed.players[0].money, 3100);
    game.players[0].position = (side - 1) * 2 - 2;
    assert.equal(settleFund(roll(game, [1,1])).players[0].money, 3000);
    game.players[0].position = (side - 1) * 3 - 2;
    assert.equal(settleFund(roll(game, [1,1])).players[0].money, 2900);
  });
}

test('작은 판의 구매와 통행료는 작은 판 도시를 참조하고 판 크기를 유지한다', () => {
  const game = createGame(['가','나'], 5);
  game.players.forEach(p => { p.position = 3; });
  const bought = buy(settleFund(roll(game, [1,2])));
  assert.equal(bought.players[0].money, 2780); // 두바이 220만
  const paid = settleRent(roll(endTurn(bought), [1,2]));
  assert.equal(paid.players[0].money, 2850); // 통행료 70만
  assert.equal(paid.players[1].money, 2930);
  assert.equal(paid.owners[6], 0);
  assert.equal(paid.boardSide, 5);
  assert.equal(game.players[0].money, 3000);
});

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
  assert.equal(createGame(['가','나']).players[0].money, 3000);
});

for (const side of [6, 10]) {
  test(`${side}칸 판에서 출발점에 멈추거나 통과하면 100만 원을 한 번 지급한다`, () => {
    const count = getBoardTiles(side).length;
    const game = createGame(['가','나'], side);
    game.players[0].position = count - 3;
    const landed = settleFund(roll(game, [1,2]));
    assert.equal(landed.players[0].position, 0);
    assert.equal(landed.players[0].money, 3100);
    const passed = roll(game, [2,3]);
    assert.equal(passed.players[0].position, 2);
    assert.equal(passed.players[0].money, 3100);
    assert.equal(passed.log.filter(line => line.includes('여행 지원금')).length, 1);
    const notYet = settleFund(roll(game, [1,1]));
    assert.equal(notYet.players[0].position, count - 1);
    assert.equal(notYet.players[0].money, 3000);
    const next = endTurn(landed);
    next.current = 0;
    assert.equal(roll(next, [1,2]).players[0].money, 3100);
  });
}
test('구매, 통행료와 상태 불변성', () => {
  const initial = createGame(['가','나']);
  const arrived = roll(initial, [1,2]);
  assert.equal(arrived.phase, 'purchase');
  const purchased = buy(arrived);
  assert.equal(purchased.owners[3], 0);
  assert.equal(purchased.players[0].money, 2820);
  assert.equal(initial.players[0].position, 0);
  const paid = settleRent(roll(endTurn(purchased), [1,2]));
  assert.equal(paid.players[0].money, 2870);
  assert.equal(paid.players[1].money, 2950);
});
test('출발점 통과, 선물, 기금', () => {
  const game = createGame(['가','나']);
  game.players[0].position = tiles.length - 1;
  const passed = settleFund(roll(game, [1,2]));
  assert.equal(passed.players[0].money, 3100);
  assert.equal(passed.players[0].position, 2);
  game.players[0].position = CORNER_INTERVAL * 2 - 8;
  assert.equal(settleFund(roll(game, [4,4])).players[0].money, 3000);
  game.players[0].position = CORNER_INTERVAL * 3 - 12;
  assert.equal(settleFund(roll(game, [6,6])).players[0].money, 2900);
});

test('확장된 도시는 여행의 변수가 아닌 구매 칸으로 처리한다', () => {
  const game = createGame(['가','나']);
  for (const dice of [[4,4], [6,6]]) {
    const next = roll(game, dice);
    assert.equal(next.players[0].money, 3000);
    assert.equal(next.phase, 'purchase');
  }
});
test('중복 입력, 잘못된 주사위와 구매 건너뛰기', () => {
  const game = createGame(['가','나']);
  assert.throws(() => roll(game, [0,7]));
  const arrived = settleFund(roll(game, [1,1]));
  assert.equal(roll(arrived, [2,2]), arrived);
  assert.equal(endTurn(arrived).current, 0);
  assert.equal(buy(game), game);
  game.players[0].money = 100;
  assert.equal(settleFund(roll(game, [1,1])).phase, 'end');
});
test('최종 탈락 시 통행료를 정산하고 도시·명소를 리뷰용으로 보존한다', () => {
  const game = createGame(['가','나']);
  game.players[0].money = 10;
  game.owners[2] = 1;
  game.owners[3] = 0;
  game.landmarks[3] = true;
  const next = settleRent(settleFund(roll(game, [1,1])));
  assert.equal(next.players[0].money, 0);
  assert.equal(next.players[1].money, 3010);
  assert.equal(next.players[0].bankrupt, true);
  assert.equal(next.owners[3], 0);
  assert.equal(next.landmarks[3], true);
  assert.equal(next.phase, 'finished');
  assert.equal(endTurn(next), next);
  assert.equal(roll(next, [1,2]), next);
  assert.deepEqual(createGame(['가','나']).owners, {});
});
test('탈락자 차례를 건너뛴다', () => {
  const game = createGame(['가','나','다']);
  game.players[1].bankrupt = true;
  game.phase = 'end';
  assert.equal(endTurn(game).current, 2);
});

for (const side of [5, 10]) {
  test(`${side}칸 판에서 더블 구매와 건너뛰기 후 같은 플레이어가 추가로 던진다`, () => {
    const arrived = roll(createGame(['가','나'], side), [1,1]);
    assert.equal(arrived.extraRoll, true);
    assert.equal(arrived.phase, 'purchase');
    assert.equal(roll(arrived, [2,3]), arrived);
    for (const resolved of [arrived, buy(arrived)]) {
      const ready = endTurn(resolved);
      assert.equal(ready.current, 0);
      assert.equal(ready.extraRoll, false);
      assert.equal(ready.phase, 'roll');
      const ordinary = settleFund(roll(ready, [1,2]));
      assert.equal(ordinary.extraRoll, false);
      assert.equal(endTurn(ordinary).current, 1);
    }
  });
}

test('연속 더블은 계속 추가 기회를 주고 탈락 시에는 기회를 취소한다', () => {
  let game = createGame(['가','나','다']);
  for (let i = 0; i < 3; i++) {
    game = endTurn(settleFund(roll(game, [1,1])));
    assert.equal(game.current, 0);
  }
  game.players[0].position = 0;
  game.players[0].money = 10;
  game.owners[2] = 1;
  const eliminated = settleRent(settleFund(roll(game, [1,1])));
  assert.equal(eliminated.extraRoll, false);
  assert.equal(endTurn(eliminated).current, 1);
});
