import { boardPoint, createPuzzle, difficulties, isComplete, pieceEdges, placePiece, puzzleSlot, sceneNames } from './jigsaw.js?v=1.3.5';

const artWidth = 960;
const artHeight = 600;
const padding = .25;
const oversize = 1 + 2 * padding;

function piecePath(path, left, top, width, height, edges) {
  path.moveTo(left, top);
  const sides = [
    [left, top, width, 0, 0, -height],
    [left + width, top, 0, height, width, 0],
    [left + width, top + height, -width, 0, 0, height],
    [left, top + height, 0, -height, -width, 0],
  ];
  sides.forEach(([x, y, dx, dy, nx, ny], index) => {
    const sign = edges[index];
    const point = (along, outward) => [
      x + dx * along + nx * sign * outward,
      y + dy * along + ny * sign * outward,
    ];
    if (sign) {
      path.lineTo(...point(.40, 0));
      path.bezierCurveTo(...point(.47, 0), ...point(.32, .19), ...point(.50, .19));
      path.bezierCurveTo(...point(.68, .19), ...point(.53, 0), ...point(.60, 0));
    }
    path.lineTo(...point(1, 0));
  });
  path.closePath();
}

function cropPiece(art, puzzle, piece) {
  const width = artWidth / puzzle.columns;
  const height = artHeight / puzzle.rows;
  const left = padding * width;
  const top = padding * height;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * oversize);
  canvas.height = Math.ceil(height * oversize);
  const context = canvas.getContext('2d');
  const path = new Path2D();
  piecePath(path, left, top, width, height, pieceEdges(puzzle, piece));
  context.save();
  context.clip(path);
  context.drawImage(art, left - (piece % puzzle.columns) * width,
    top - Math.floor(piece / puzzle.columns) * height);
  context.restore();
  return canvas.toDataURL();
}

export function createJigsaw(screen, { onHome, onComplete, sideways }) {
  const selection = screen.querySelector('#jigsaw-selection');
  const play = screen.querySelector('#jigsaw-play');
  const title = screen.querySelector('#jigsaw-title');
  const back = screen.querySelector('#jigsaw-back');
  const board = screen.querySelector('#jigsaw-board');
  const reference = screen.querySelector('#jigsaw-reference');
  const outline = screen.querySelector('#jigsaw-outline');
  const grid = screen.querySelector('#jigsaw-grid');
  const placed = screen.querySelector('#jigsaw-placed');
  const tray = screen.querySelector('#jigsaw-tray');
  const ghost = screen.querySelector('#jigsaw-ghost');
  const status = screen.querySelector('#jigsaw-status');
  const referenceButton = screen.querySelector('#jigsaw-reference-toggle');
  const restart = screen.querySelector('#jigsaw-restart');
  const complete = screen.querySelector('#jigsaw-complete');
  const selectionStatus = screen.querySelector('#jigsaw-selection-status');
  const replay = screen.querySelector('#jigsaw-replay');
  const scenes = selection.elements.scene;
  const counts = selection.elements.difficulty;
  const images = new Map();
  for (const radio of scenes) {
    images.set(radio.value, radio.labels[0].querySelector('img'));
  }

  let selectionRequest = 0;
  let puzzle;
  let rewarded;
  let drag;
  let selected;
  let currentScene;
  let count;
  let pieceImages;
  let trayButtons;

  function selectPiece(button) {
    selected?.setAttribute('aria-pressed', 'false');
    selected = button;
    selected?.setAttribute('aria-pressed', 'true');
    if (selected) status.textContent = 'Now tap where it goes!';
  }

  function clearDrag() {
    if (!drag) return;
    const { button, id } = drag;
    drag = undefined;
    ghost.hidden = true;
    button.classList.remove('dragging');
    if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
  }

  function setReference(visible) {
    reference.hidden = !visible;
    referenceButton.setAttribute('aria-pressed', String(visible));
  }

  function showSelection() {
    selectionRequest++;
    clearDrag();
    selectPiece(undefined);
    play.hidden = true;
    selection.hidden = false;
    selectionStatus.hidden = true;
    title.textContent = 'Train jigsaw';
    selection.querySelector('[name=scene]:checked').focus({ preventScroll: true });
  }

  function pieceImage(piece) {
    const image = document.createElement('img');
    image.src = pieceImages[piece];
    image.alt = '';
    image.draggable = false;
    return image;
  }

  function positionImage(image, x, y) {
    image.style.left = `${x * 100}%`;
    image.style.top = `${y * 100}%`;
  }

  function point(event) {
    return boardPoint(board.getBoundingClientRect(), event.clientX, event.clientY, sideways.matches);
  }

  function tryPlacement(button, slot) {
    const piece = Number(button.value);
    if (!placePiece(puzzle, piece, slot)) {
      status.textContent = 'Try another spot!';
      return false;
    }

    const image = pieceImage(piece);
    positionImage(image, (piece % puzzle.columns + .5) / puzzle.columns,
      (Math.floor(piece / puzzle.columns) + .5) / puzzle.rows);
    placed.append(image);
    button.hidden = true;
    grid.children[slot].disabled = true;
    selectPiece(undefined);

    if (isComplete(puzzle)) {
      if (!rewarded) {
        rewarded = true;
        onComplete?.();
      }
      status.textContent = 'Puzzle complete!';
      grid.hidden = true;
      outline.hidden = true;
      placed.hidden = true;
      reference.classList.add('finished');
      setReference(true);
      referenceButton.hidden = true;
      restart.hidden = true;
      tray.hidden = true;
      complete.hidden = false;
      replay.focus();
    } else {
      status.textContent = `${puzzle.placed.size} of ${puzzle.pieces.length} pieces placed`;
      trayButtons.find(candidate => !candidate.hidden).focus({ preventScroll: true });
    }
    return true;
  }

  function startPuzzle() {
    clearDrag();
    selectPiece(undefined);
    puzzle = createPuzzle(count);
    const { columns, rows, pieces } = puzzle;
    selection.hidden = true;
    play.hidden = false;
    complete.hidden = true;
    grid.hidden = outline.hidden = placed.hidden = tray.hidden = false;
    restart.hidden = referenceButton.hidden = false;
    title.textContent = sceneNames[currentScene];
    status.textContent = 'Tap or drag a piece!';
    const art = images.get(currentScene);
    reference.src = art.src;
    reference.alt = sceneNames[currentScene];
    reference.classList.remove('finished');
    const { showGuide, trayColumns } = difficulties[count];
    play.classList.toggle('jigsaw-guided', showGuide);
    play.dataset.difficulty = count;
    setReference(showGuide);
    play.style.setProperty('--jigsaw-columns', columns);
    play.style.setProperty('--jigsaw-rows', rows);
    play.style.setProperty('--tray-columns', trayColumns);
    play.style.setProperty('--tray-rows', Math.ceil(count / trayColumns));
    pieceImages = Array.from({ length: count }, (_, piece) => cropPiece(art, puzzle, piece));
    placed.replaceChildren();

    const context = outline.getContext('2d');
    const width = artWidth / columns;
    const height = artHeight / rows;
    context.clearRect(0, 0, artWidth, artHeight);
    context.strokeStyle = '#50738b';
    context.lineWidth = 2;
    grid.replaceChildren(...pieceImages.map((_, piece) => {
      const path = new Path2D();
      const row = Math.floor(piece / columns);
      const column = piece % columns;
      piecePath(path, column * width, row * height, width, height, pieceEdges(puzzle, piece));
      context.stroke(path);
      const button = document.createElement('button');
      button.type = 'button';
      button.value = piece;
      button.setAttribute('aria-label', `Row ${row + 1}, column ${column + 1}`);
      return button;
    }));

    trayButtons = pieces.map((piece, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.value = piece;
      button.style.gridArea = `${Math.floor(index / trayColumns) + 1} / ${index % trayColumns + 1}`;
      button.setAttribute('aria-label', `Puzzle piece ${index + 1}`);
      button.setAttribute('aria-pressed', 'false');
      button.append(pieceImage(piece));
      return button;
    });
    tray.replaceChildren(...trayButtons);
    trayButtons[0].focus({ preventScroll: true });
  }

  selection.addEventListener('change', () => {
    selectionRequest++;
    selectionStatus.hidden = true;
  });
  selection.addEventListener('submit', async event => {
    event.preventDefault();
    const request = ++selectionRequest;
    const scene = scenes.value;
    const difficulty = Number(counts.value);
    selectionStatus.hidden = true;
    try {
      await images.get(scene).decode();
    } catch {
      if (request !== selectionRequest) return;
      selectionStatus.textContent = 'This picture could not load. Try another one.';
      selectionStatus.hidden = false;
      return;
    }
    if (request !== selectionRequest) return;
    currentScene = scene;
    count = difficulty;
    rewarded = false;
    startPuzzle();
  });
  back.addEventListener('click', () => {
    if (selection.hidden) showSelection();
    else {
      selectionRequest++;
      onHome();
    }
  });
  restart.addEventListener('click', startPuzzle);
  replay.addEventListener('click', startPuzzle);
  screen.querySelector('#jigsaw-choose-again').addEventListener('click', showSelection);
  referenceButton.addEventListener('click', () => setReference(reference.hidden));

  tray.addEventListener('pointerdown', event => {
    const button = event.target.closest('button');
    if (!button || drag || event.button !== 0) return;
    const { pointerId: id, clientX: x, clientY: y } = event;
    drag = { button, id, x, y, moved: false };
    button.setPointerCapture(id);
  });
  tray.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
      drag.moved = true;
      selectPiece(undefined);
      drag.button.classList.add('dragging');
      ghost.src = pieceImages[Number(drag.button.value)];
      ghost.hidden = false;
    }
    const { x, y } = point(event);
    positionImage(ghost, x, y);
  });
  tray.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    const { button, moved } = drag;
    clearDrag();
    if (moved) tryPlacement(button, puzzleSlot(puzzle, point(event)));
    else selectPiece(button);
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    tray.addEventListener(type, event => {
      if (drag?.id === event.pointerId) clearDrag();
    });
  }
  tray.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button && event.detail === 0) selectPiece(button);
  });
  tray.addEventListener('contextmenu', event => event.preventDefault());
  grid.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button && selected) tryPlacement(selected, Number(button.value));
  });

  return showSelection;
}
