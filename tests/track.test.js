import assert from 'node:assert/strict';
import test from 'node:test';
import { drawInfiniteTrack } from '../track.js';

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
