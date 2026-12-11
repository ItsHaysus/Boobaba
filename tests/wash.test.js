import assert from 'node:assert/strict';
import test from 'node:test';
import { createWash } from '../wash.js';

const spots = [0, 1, 2, 3, 4, 5];

test('each stage needs every spot and only unlocks the next tool', () => {
  const wash = createWash();
  assert.equal(wash.step.tool, 'soap');
  assert.equal(wash.select('rinse'), false);
  assert.equal(wash.select('scrub'), false);
  assert.equal(wash.apply(-1), false);
  assert.equal(wash.apply(6), false);
  for (const spot of spots) assert.equal(wash.apply(spot), true);
  assert.equal(wash.apply(0), false);
  assert.equal(wash.next.tool, 'scrub');
  assert.equal(wash.select('dry'), false);
  assert.equal(wash.select('scrub'), true);
  assert.equal(wash.done, 0);
  assert.equal(wash.next, undefined);
  for (const spot of spots) assert.equal(wash.apply(spot), true);
  assert.equal(wash.done, 0);
  assert.equal(wash.select('rinse'), false);
  for (const spot of spots) assert.equal(wash.apply(spot), true);
  assert.equal(wash.select('rinse'), true);
  for (const spot of spots) assert.equal(wash.apply(spot), true);
  assert.equal(wash.complete, false);
  assert.equal(wash.select('dry'), true);
  for (const spot of spots.slice(0, -1)) assert.equal(wash.apply(spot), true);
  assert.equal(wash.complete, false);
  assert.equal(wash.apply(spots.at(-1)), true);
  assert.equal(wash.complete, true);
  assert.equal(wash.apply(0), false);
  assert.equal(wash.next, undefined);
});

test('a new wash starts with every spot dirty regardless of another round', () => {
  const wash = createWash();
  wash.apply(0);
  const fresh = createWash();
  assert.equal(fresh.step.tool, 'soap');
  assert.equal(fresh.done, 0);
  assert.ok(spots.every(spot => fresh.remaining(spot) === 1));
  assert.equal(wash.done, 1);
});
