import assert from 'node:assert/strict';
import test from 'node:test';
import { boardPoint, createPuzzle, difficulties, isComplete, pieceEdges, placePiece, puzzleSlot, sceneNames } from '../jigsaw.js';

test('each difficulty has a full shuffled set and matching interlocking edges', () => {
  assert.deepEqual(Object.keys(sceneNames), ['steam', 'passenger', 'freight']);
  for (const count of [6, 12, 24, 48]) {
    const puzzle = createPuzzle(count, () => .999);
    const { columns, rows, pieces } = puzzle;
    assert.equal(columns * rows, count);
    const ordered = Array.from({ length: count }, (_, index) => index);
    assert.notDeepEqual(pieces, ordered);
    assert.deepEqual([...pieces].sort((a, b) => a - b), ordered);

    for (const piece of pieces) {
      const [top, right, bottom, left] = pieceEdges(puzzle, piece);
      const column = piece % columns;
      const row = Math.floor(piece / columns);
      assert.equal(top, row ? 0 - pieceEdges(puzzle, piece - columns)[2] : 0);
      assert.equal(right, column + 1 < columns ? 0 - pieceEdges(puzzle, piece + 1)[3] : 0);
      assert.equal(bottom === 0, row + 1 === rows);
      assert.equal(left === 0, column === 0);
    }
  }
});

test('wrong and duplicate drops are rejected and every correct slot can be filled', () => {
  for (const count of [6, 12, 24, 48]) {
    const puzzle = createPuzzle(count, () => .23);
    const { columns, rows } = puzzle;
    assert.equal(isComplete(puzzle), false);
    assert.equal(placePiece(puzzle, -1, -1), false);
    for (const piece of puzzle.pieces) {
      assert.equal(placePiece(puzzle, piece, -1), false);
      assert.equal(placePiece(puzzle, piece, (piece + 1) % count), false);
      const slot = puzzleSlot(puzzle, {
        x: (piece % columns + .5) / columns,
        y: (Math.floor(piece / columns) + .5) / rows,
      });
      assert.equal(slot, piece);
      assert.equal(placePiece(puzzle, piece, slot), true);
      assert.equal(placePiece(puzzle, piece, slot), false);
    }
    assert.equal(isComplete(puzzle), true);
    assert.equal(createPuzzle(count).placed.size, 0);
  }
});

test('the reference guide starts on for the two smallest puzzles', () => {
  assert.deepEqual(Object.entries(difficulties).filter(([, { showGuide }]) => showGuide)
    .map(([count]) => Number(count)), [6, 12]);
});

test('scaled and rotated boards map pointer coordinates to the same slot', () => {
  const puzzle = difficulties[48];
  const landscape = { left: 20, top: 40, width: 160, height: 100 };
  const portrait = { left: 30, top: 60, width: 100, height: 160 };
  assert.equal(puzzleSlot(puzzle, boardPoint(landscape, 130, 120, false)), 37);
  assert.equal(puzzleSlot(puzzle, boardPoint(portrait, 50, 170, true)), 37);
  assert.equal(puzzleSlot(puzzle, boardPoint(portrait, 28, 170, true)), -1);
  assert.equal(puzzleSlot(puzzle, { x: 1, y: .5 }), -1);
});
