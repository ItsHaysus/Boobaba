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

test('the sleepers stay above the foreground flowers on phone and tablet scenes', () => {
  for (const height of [294, 308, 738]) {
    const ties = [];
    const context = {
      beginPath() {},
      moveTo() {},
      lineTo(x, y) { if (this.strokeStyle === '#956344') ties.push(y); },
      stroke() {},
    };
    drawInfiniteTrack(context, 640, height, 0);
    assert.ok(ties.length > 0);
    assert.ok(Math.max(...ties) + 3 < height * .81, `Scene height ${height}`);
  }
});
