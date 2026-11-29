import { test } from 'node:test';
import assert from 'node:assert/strict';
import { interpolateBalance } from '../src/balances.ts';

test('증가·감소 시 금액은 목표를 넘지 않고 마지막에 정확히 일치한다', () => {
  for (const [from, to] of [[1000, 500], [500, 1500], [100, 0], [3000, 3000]]) {
    let previous = from;
    assert.equal(interpolateBalance(from, to, 0), from);
    for (let i = 1; i <= 100; i++) {
      const value = interpolateBalance(from, to, i / 100);
      assert.ok(Number.isInteger(value));
      assert.ok(value >= Math.min(from, to) && value <= Math.max(from, to));
      assert.ok(to >= from ? value >= previous : value <= previous);
      previous = value;
    }
    assert.equal(previous, to);
  }
});

test('전환 범위를 벗어난 프레임도 시작·최종 금액으로 제한한다', () => {
  assert.equal(interpolateBalance(1000, 500, -1), 1000);
  assert.equal(interpolateBalance(1000, 500, 2), 500);
});
