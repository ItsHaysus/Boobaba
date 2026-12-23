export const sceneNames = {
  steam: 'Steam locomotive',
  passenger: 'Passenger train',
  freight: 'Freight train',
};

export const difficulties = {
  6: { columns: 3, rows: 2, trayColumns: 2, showGuide: true },
  12: { columns: 4, rows: 3, trayColumns: 3, showGuide: true },
  24: { columns: 6, rows: 4, trayColumns: 4, showGuide: false },
  48: { columns: 8, rows: 6, trayColumns: 6, showGuide: false },
};

export function createPuzzle(count, random = Math.random) {
  const { columns, rows } = difficulties[count];
  const pieces = Array.from({ length: count }, (_, index) => index);
  for (let index = pieces.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [pieces[index], pieces[other]] = [pieces[other], pieces[index]];
  }
  if (pieces.every((piece, index) => piece === index)) pieces.push(pieces.shift());
  return { columns, rows, pieces, placed: new Set() };
}

export function boardPoint(rect, clientX, clientY, sideways) {
  const x = (clientX - rect.left) / rect.width;
  const y = (clientY - rect.top) / rect.height;
  return sideways ? { x: y, y: 1 - x } : { x, y };
}

export function puzzleSlot({ columns, rows }, { x, y }) {
  if (!(x >= 0 && x < 1 && y >= 0 && y < 1)) return -1;
  return Math.floor(y * rows) * columns + Math.floor(x * columns);
}

export function placePiece(puzzle, piece, slot) {
  if (piece !== slot || !puzzle.pieces.includes(piece) || puzzle.placed.has(piece)) return false;
  puzzle.placed.add(piece);
  return true;
}

export function isComplete(puzzle) {
  return puzzle.placed.size === puzzle.pieces.length;
}

export function pieceEdges({ columns, rows }, piece) {
  const row = Math.floor(piece / columns);
  const column = piece % columns;
  const horizontal = (x, y) => (x + y * 3) % 3 === 1 ? -1 : 1;
  const vertical = (x, y) => (x * 3 + y) % 4 < 2 ? 1 : -1;
  return [
    row ? -horizontal(column, row - 1) : 0,
    column < columns - 1 ? vertical(column, row) : 0,
    row < rows - 1 ? horizontal(column, row) : 0,
    column ? -vertical(column - 1, row) : 0,
  ];
}
