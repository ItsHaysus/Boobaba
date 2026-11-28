import assert from 'node:assert/strict';
import test from 'node:test';
import { createTrack, drawInfiniteTrack, trainPosition } from '../track.js';

test('an empty build route has no rails or ride distance', () => {
  const empty = createTrack(418, 230, []);
  assert.equal(empty.length, 0);
  assert.equal(empty.points.length, 1);
  assert.ok(createTrack(418, 230).length > 0);
});

test('the train stays level on a straight and climbs, turns, and descends on a curve', () => {
  const straight = createTrack(418, 230, ['straight']);
  const curve = createTrack(418, 230, ['curve']);
  assert.deepEqual(trainPosition(straight, 0), trainPosition(curve, 0));
  assert.deepEqual(trainPosition(straight, 1), trainPosition(curve, 1));
  assert.equal(trainPosition(straight, 0.5).angle, 0);
  assert.ok(trainPosition(curve, 0.5).y < trainPosition(straight, 0.5).y);
  assert.ok(trainPosition(curve, 0.25).angle < 0);
  assert.ok(trainPosition(curve, 0.75).angle > 0);
  assert.ok(curve.length > straight.length);
});

test('the train crosses the bridge deck and respects the order and end of the built pieces', () => {
  const bridge = createTrack(418, 230, ['bridge']);
  const deck = trainPosition(bridge, 0.5);
  assert.equal(bridge.bridges.length, 1);
  assert.ok(Math.abs(deck.angle) < 0.001);
  assert.ok(deck.y < trainPosition(bridge, 0).y);

  const bridgeFirst = createTrack(418, 230, ['bridge', 'straight']);
  const straightFirst = createTrack(418, 230, ['straight', 'bridge']);
  assert.ok(trainPosition(bridgeFirst, 0.25).y < trainPosition(straightFirst, 0.25).y);
  assert.deepEqual(trainPosition(bridgeFirst, 1), trainPosition(straightFirst, 1));
  assert.ok(trainPosition(bridgeFirst, 1).x < trainPosition(createTrack(418, 230), 1).x);
});

test('an infinite straight track fills the scene and scrolls its sleepers', () => {
  const draws = [];
  const context = {
    beginPath() { this.path = []; },
    moveTo(x, y) { this.path.push([x, y]); },
    lineTo(x, y) { this.path.push([x, y]); },
    stroke() { draws.push(this.path); },
  };

  drawInfiniteTrack(context, 100, 80, 0);
  const initialTies = draws[0];
  assert.ok(initialTies.some(([x]) => x === 0));
  assert.ok(initialTies.some(([x]) => x === 96));
  assert.deepEqual(draws[1], [[0, 16], [100, 16]]);
  assert.deepEqual(draws[3], [[0, 30], [100, 30]]);

  draws.length = 0;
  drawInfiniteTrack(context, 100, 80, 6);
  assert.notDeepEqual(draws[0], initialTies);
  assert.deepEqual(draws[1], [[0, 16], [100, 16]]);
});
