import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, roll, resolveEvent, endTurn, buy, buildLandmark } from '../src/game.ts';
import { eventCards } from '../src/events.ts';

function eventGame(id, side = 6, names = ['가','나']) {
  const game = createGame(names, side);
  const position = game.boardTiles.findIndex(tile => tile.group === 'event');
  game.players[0].position = (position - 3 + game.boardTiles.length) % game.boardTiles.length;
  game.eventDeck = [structuredClone(eventCards.find(card => card.id === id))];
  return { game, position };
}

test('고유한 30종 카드를 제공한다', () => {
  assert.equal(eventCards.length, 30);
  assert.equal(new Set(eventCards.map(card => card.id)).size, 30);
  assert.ok(eventCards.every(card => card.title && card.description));
});

for (const side of [6,10,11]) {
  test(`${side}칸 판의 각 변에 도시를 대체하는 여행의 변수가 정확히 하나 있다`, () => {
    const configurations = new Set();
    for (let seed = 1; seed <= 40; seed++) {
      let value = seed;
      const random = () => ((value = (Math.imul(value,1664525)+1013904223)>>>0) / 4294967296);
      const game = createGame(['가','나'], side, random);
      assert.equal(game.boardTiles.length, (side-1)*4);
      const positions = [];
      for (let edge=0; edge<4; edge++) {
        const start=edge*(side-1);
        assert.equal(game.boardTiles[start].group, 'special');
        const event = game.boardTiles.slice(start+1,start+side-1).filter(tile => tile.group==='event');
        assert.equal(event.length,1);
        assert.equal(event[0].price,0);
        assert.equal(event[0].landmark,undefined);
        positions.push(game.boardTiles.indexOf(event[0]));
      }
      assert.equal(game.boardTiles.filter(tile=>tile.price).length,(side-3)*4);
      configurations.add(positions.join(','));
    }
    assert.ok(configurations.size>10);
  });
}

test('여행의 변수 도착은 확인 전까지 돈을 바꾸지 않고 다른 행동을 막는다', () => {
  const {game,position}=eventGame('scholarship');
  const arrived=roll(game,[1,2]);
  assert.equal(arrived.players[0].position,position);
  assert.equal(arrived.phase,'event');
  const before=arrived.players[0].money;
  assert.equal(endTurn(arrived),arrived);
  assert.equal(buy(arrived),arrived);
  assert.equal(buildLandmark(arrived),arrived);
  assert.equal(roll(arrived,[1,2]),arrived);
  const resolved=resolveEvent(arrived);
  assert.equal(resolved.players[0].money,before+100);
  assert.equal(resolved.phase,'end');
  assert.equal(resolveEvent(resolved),resolved);
  assert.equal(game.usedEvents.length,0);
});

test('30장씩 중복 없이 사용하고 소진하면 전체를 다시 섞어 이어간다', () => {
  let game=createGame(['가','나']);
  const position=game.boardTiles.findIndex(tile=>tile.group==='event');
  const seen=[];
  for(let i=0;i<65;i++) {
    game.phase='roll'; game.current=0;
    game.players[0].money=10000;
    game.players[0].position=(position-3+game.boardTiles.length)%game.boardTiles.length;
    const before=structuredClone(game);
    const arrived=roll(game,[1,2]);
    assert.ok(arrived.activeEvent);
    seen.push(arrived.activeEvent.id);
    assert.equal(arrived.usedEvents.length,(i%30)+1);
    assert.equal(arrived.eventDeck.length,29-(i%30));
    assert.deepEqual(game,before);
    game=resolveEvent(arrived);
  }
  assert.equal(new Set(seen.slice(0,30)).size,30);
  assert.equal(new Set(seen.slice(30,60)).size,30);
  assert.equal(new Set(seen.slice(60)).size,5);
  assert.equal(game.usedEvents.length,5);
  assert.equal(game.eventDeck.length,25);
  assert.equal(createGame(['가','나']).eventDeck.length,30);
});

test('반액 판매는 최고가 도시와 명소를 반납하고 도시 가격의 절반을 받는다', () => {
  const {game}=eventGame('sale',10);
  const cities=game.boardTiles.map((tile,i)=>({tile,i})).filter(({tile})=>tile.price).sort((a,b)=>b.tile.price-a.tile.price);
  const [expensive,cheap]=[cities[0],cities.at(-1)];
  game.owners[expensive.i]=0; game.landmarks[expensive.i]=true; game.owners[cheap.i]=0;
  const arrived=roll(game,[1,2]);
  const result=resolveEvent(arrived);
  assert.equal(result.players[0].money,arrived.players[0].money+Math.floor(expensive.tile.price/2));
  assert.equal(result.owners[expensive.i],undefined);
  assert.equal(result.landmarks[expensive.i],undefined);
  assert.equal(result.owners[cheap.i],0);
  const empty=eventGame('sale');
  const noAssets=roll(empty.game,[1,2]);
  assert.equal(resolveEvent(noAssets).players[0].money,noAssets.players[0].money);
});

test('부족한 잔액은 0까지만 납부하고 여행의 변수 탈락·승리를 판정한다', () => {
  const {game,position}=eventGame('speeding');
  game.players[0].position=position-2;
  game.players[0].money=10;
  const arrived=roll(game,[1,1]);
  assert.equal(arrived.extraRoll,true);
  const result=resolveEvent(arrived);
  assert.equal(result.players[0].money,0);
  assert.equal(result.phase,'finished');
  assert.equal(result.extraRoll,false);
});

test('공동 기금 적립·수령과 무료 명소 건설을 적용한다', () => {
  const donation=eventGame('donation');
  const paid=resolveEvent(roll(donation.game,[1,2]));
  assert.equal(paid.travelFund,50);
  const gift=eventGame('gift'); gift.game.travelFund=125;
  const arrived=roll(gift.game,[1,2]);
  const collected=resolveEvent(arrived);
  assert.equal(collected.players[0].money,arrived.players[0].money+125);
  assert.equal(collected.travelFund,0);
  const upgrade=eventGame('upgrade');
  const city=upgrade.game.boardTiles.findIndex(tile=>tile.price);
  upgrade.game.owners[city]=0;
  const built=resolveEvent(roll(upgrade.game,[1,2]));
  assert.equal(built.landmarks[city],true);
});

test('보유 수에 따른 비용과 더블 후 추가 기회를 따로 처리한다', () => {
  const {game,position}=eventGame('lights');
  const cities=game.boardTiles.map((tile,i)=>tile.price?i:-1).filter(i=>i>=0);
  game.owners[cities[0]]=0; game.landmarks[cities[0]]=true;
  game.owners[cities[1]]=0;
  game.players[0].position=position-2;
  const arrived=roll(game,[1,1]);
  const resolved=resolveEvent(arrived);
  assert.equal(resolved.players[0].money,arrived.players[0].money-30);
  assert.equal(resolved.extraRoll,true);
  assert.equal(endTurn(resolved).current,0);
});
