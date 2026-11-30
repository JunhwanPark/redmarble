import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cityPool, pickCities } from '../src/cities.ts';
import { createGame, roll, buy, endTurn, getBoardTiles } from '../src/game.ts';

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

test('도시 후보에 중복 이름이 없고 나라와 국기를 제공한다', () => {
  assert.ok(cityPool.length >= 100);
  assert.ok(new Set(cityPool.map(city => city.country)).size >= 60);
  assert.equal(new Set(cityPool.map(city => city.name)).size, cityPool.length);
  assert.ok(cityPool.every(city => city.country && city.icon));
  assert.ok(cityPool.every(city => typeof city.landmark === 'string' && city.landmark.trim().length > 0), '모든 도시에 실명 명소가 필요하다');
  assert.equal(cityPool.find(city => city.name === '파리').landmark, '에펠탑');
  assert.equal(cityPool.find(city => city.name === '서울').landmark, 'N서울타워');
  assert.throws(() => pickCities(cityPool.length + 1));
  assert.equal(new Set(pickCities(cityPool.length, seeded(3)).map(city => city.name)).size, cityPool.length);
});

for (const side of [5, 6, 10, 11]) {
  test(`${side}칸 판을 여러 번 생성해도 도시가 중복되지 않고 여러 나라를 뽑는다`, () => {
    const seen = new Set();
    for (let seed = 1; seed <= 100; seed++) {
      const game = createGame(['가', '나'], side, seeded(seed));
      const cities = game.boardTiles.filter(tile => tile.price > 0);
      assert.equal(cities.length, (side - 3) * 4);
      assert.equal(new Set(cities.map(city => city.name)).size, cities.length);
      assert.equal(new Set(cities.map(city => city.country)).size, cities.length);
      const template = getBoardTiles(side);
      game.boardTiles.forEach((tile, i) => {
        if (tile.group === 'event') return;
        assert.equal(tile.price, template[i].price);
        assert.equal(tile.rent, template[i].rent);
        assert.equal(tile.group, template[i].group);
        if (!tile.price) assert.equal(tile.name, template[i].name);
      });
      cities.forEach(city => seen.add(city.name));
    }
    assert.ok(seen.size > 80);
  });

  test(`${side}칸 판의 도시와 가격은 이동·구매·차례 변경 중 유지된다`, () => {
    const initial = createGame(['가', '나'], side, seeded(10));
    const snapshot = structuredClone(initial.boardTiles);
    const position = initial.boardTiles.findIndex((tile, i) => i >= 2 && i <= 12 && tile.price);
    const dice = position <= 7 ? [1, position - 1] : [6, position - 6];
    const moved = roll(initial, dice);
    const purchased = buy(moved);
    const next = endTurn(purchased);
    assert.deepEqual(next.boardTiles, snapshot);
    assert.deepEqual(initial.boardTiles, snapshot);
    assert.ok(purchased.log[0].includes(snapshot[position].name));
    assert.equal(purchased.owners[position], 0);
    const another = createGame(['가', '나'], side, seeded(20));
    assert.notDeepEqual(another.boardTiles, snapshot);
  });
}
