import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from './fixtures.mjs';
import { roll, buy, buildLandmark, settleRent, resolveEvent, START_BONUS } from '../src/game.ts';
import { getGameEffects } from '../src/effect-events.ts';

test('도시·명소 동시 구매는 두 연출을 만들고 원본 상태는 바꾸지 않는다', () => {
  const arrived = roll(createGame(['가', '나'], 6), [1, 2]);
  const purchased = buy(arrived, true);
  const snapshot = structuredClone(purchased);
  assert.deepEqual(getGameEffects(arrived, purchased), [
    { type: 'purchase', position: 3, player: 0 },
    { type: 'landmark', position: 3, player: 0 },
  ]);
  assert.deepEqual(purchased, snapshot);
  assert.deepEqual(getGameEffects(purchased, purchased), []);
});

test('재방문 명소 건설은 도시 구매 도장을 다시 찍지 않는다', () => {
  const initial = createGame(['가', '나'], 6);
  initial.owners[3] = 0;
  const arrived = roll(initial, [1, 2]);
  assert.deepEqual(getGameEffects(arrived, buildLandmark(arrived)), [{ type: 'landmark', position: 3, player: 0 }]);
});

test('통행료 확인 전에는 동전이 이동하지 않고 실제 정산액만 이동한다', () => {
  const initial = createGame(['가', '나'], 6);
  initial.owners[3] = 1;
  initial.players[0].money = 5;
  const arrived = roll(initial, [1, 2]);
  assert.deepEqual(getGameEffects(initial, arrived), []);
  const paid = settleRent(arrived);
  assert.deepEqual(getGameEffects(arrived, paid), [
    { type: 'rent', from: 0, to: 1, amount: 5 },
    { type: 'victory', player: 1 },
  ]);
});

test('출발 통과 효과는 이동 중 보여줬다면 결과 처리에서 반복하지 않는다', () => {
  const initial = createGame(['가', '나'], 6);
  initial.players[0].position = 19;
  const after = roll(initial, [1, 2]);
  assert.deepEqual(getGameEffects(initial, after), [{ type: 'bonus', player: 0, amount: START_BONUS }]);
  assert.deepEqual(getGameEffects(initial, after, true), []);
});

test('무인도 도착·탈출만 철창 연출을 만들며 실패 때 반복하지 않는다', () => {
  const initial = createGame(['가', '나'], 6);
  initial.players[0].position = 2;
  const arrived = roll(initial, [1, 2]);
  assert.deepEqual(getGameEffects(initial, arrived), [{ type: 'island', player: 0, position: 5 }]);
  const retry = { ...arrived, phase: 'roll' };
  assert.deepEqual(getGameEffects(retry, roll(retry, [1, 2])), []);
  assert.deepEqual(getGameEffects(retry, roll(retry, [1, 1])), [{ type: 'escape', player: 0, position: 5 }]);
});

test('무료 명소 이벤트도 건설 효과를 만들고 판매에는 건설 효과가 없다', () => {
  const initial = createGame(['가', '나'], 6);
  initial.owners[3] = 0;
  initial.phase = 'event';
  initial.activeEvent = { id: 'free', title: '', description: '', effect: { type: 'freeUpgrade' } };
  assert.deepEqual(getGameEffects(initial, resolveEvent(initial)), [{ type: 'landmark', position: 3, player: 0 }]);
  initial.activeEvent.effect = { type: 'sellHighest' };
  assert.deepEqual(getGameEffects(initial, resolveEvent(initial)), []);
});
