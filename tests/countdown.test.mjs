import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startCountdown } from '../src/countdown.ts';

test('3·2·1을 표시하고 3초에 한 번만 완료한다', t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const ticks = [];
  let completed = 0;
  startCountdown({ canTick: () => true, onTick: n => ticks.push(n), onComplete: () => completed++ });
  assert.deepEqual(ticks, [3]);
  t.mock.timers.tick(1000);
  t.mock.timers.tick(1000);
  assert.deepEqual(ticks, [3,2,1]);
  assert.equal(completed, 0);
  t.mock.timers.tick(1000);
  t.mock.timers.tick(5000);
  assert.equal(completed, 1);
});

test('수동 전달·재시작으로 취소하면 자동 전달이 실행되지 않는다', t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let completed = 0;
  const cancel = startCountdown({ canTick: () => true, onTick: () => {}, onComplete: () => completed++ });
  t.mock.timers.tick(1000);
  cancel();
  t.mock.timers.tick(5000);
  assert.equal(completed, 0);
});

test('도움말·백그라운드 등 일시 정지 중에는 카운트를 소비하지 않는다', t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let running = false;
  let completed = 0;
  const ticks = [];
  startCountdown({ canTick: () => running, onTick: n => ticks.push(n), onComplete: () => completed++ });
  t.mock.timers.tick(5000);
  assert.deepEqual(ticks, [3]);
  running = true;
  for (let i = 0; i < 3; i++) t.mock.timers.tick(1000);
  assert.equal(completed, 1);
});
