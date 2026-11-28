const railSpacing = 7;
const tieSpacing = 24;

export function drawInfiniteTrack(context, width, height, distance) {
  const base = height - 57;
  const offset = distance % tieSpacing;

  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.strokeStyle = '#956344';
  context.lineWidth = 5;
  context.beginPath();
  for (let x = -offset; x <= width; x += tieSpacing) {
    context.moveTo(x, base - 12);
    context.lineTo(x, base + 12);
  }
  context.stroke();

  for (const offsetY of [-railSpacing, railSpacing]) {
    context.beginPath();
    context.moveTo(0, base + offsetY);
    context.lineTo(width, base + offsetY);
    context.strokeStyle = '#4b5a69';
    context.lineWidth = 5;
    context.stroke();
    context.strokeStyle = '#a8b7c2';
    context.lineWidth = 2;
    context.stroke();
  }
}

function elevation(kind, progress, width) {
  if (kind === 'curve') return Math.sin(Math.PI * progress) ** 2 * width * 0.22;
  if (kind === 'bridge') {
    const ramp = Math.min(1, progress / 0.30, (1 - progress) / 0.30);
    return ramp * ramp * (3 - 2 * ramp) * width * 0.16;
  }
  return 0;
}

export function createTrack(width, height, pieces) {
  const isBuild = pieces !== undefined;
  const base = height - 57;
  const start = isBuild ? 43 : 70;
  const kinds = pieces ?? ['straight'];
  // In Tap to go, stop before the station so the train leaves the animal visible.
  const endPadding = isBuild ? 43 : width * 0.10 + 130;
  const available = Math.max(0, width - start - endPadding);
  const pieceWidth = isBuild ? Math.min(120, available / Math.max(1, kinds.length)) : available;
  const points = [{ x: start, y: base, angle: 0, distance: 0 }];
  const bridges = [];

  kinds.forEach((kind, index) => {
    const left = start + index * pieceWidth;
    const steps = kind === 'straight' ? 1 : 24;
    const yAt = progress => base - elevation(kind, progress, pieceWidth);
    for (let step = 1; step <= steps; step++) {
      const progress = step / steps;
      const x = left + pieceWidth * progress;
      const y = yAt(progress);
      const previous = points.at(-1);
      const distance = previous.distance + Math.hypot(x - previous.x, y - previous.y);
      const slope = progress < 1 ? (yAt(progress + 0.001) - yAt(progress - 0.001)) / (0.002 * pieceWidth) : 0;
      points.push({ x, y, angle: Math.atan(slope), distance });
    }
    if (kind === 'bridge') {
      bridges.push({ left, width: pieceWidth, deck: yAt(0.5) });
    }
  });

  const end = points.at(-1);
  if (kinds.length) {
    const railStart = isBuild ? start - 27 : -8;
    const railEnd = isBuild ? end.x + 27 : width + 8;
    points.unshift({ x: railStart, y: base, angle: 0, distance: railStart - start });
    points.push({ x: railEnd, y: base, angle: 0, distance: end.distance + railEnd - end.x });
  }
  return { points, bridges, length: end.distance, base };
}

function sampleTrack(points, distance) {
  const next = points.findIndex(point => point.distance >= distance);
  if (next < 1) return next === 0 ? points[0] : points.at(-1);

  const before = points[next - 1];
  const after = points[next];
  const fraction = (distance - before.distance) / (after.distance - before.distance);
  return {
    x: before.x + (after.x - before.x) * fraction,
    y: before.y + (after.y - before.y) * fraction,
    angle: before.angle + (after.angle - before.angle) * fraction,
  };
}

function railPoint({ x, y, angle }, offset) {
  return { x: x - Math.sin(angle) * offset, y: y + Math.cos(angle) * offset, angle };
}

export function trainPosition(track, progress) {
  return railPoint(sampleTrack(track.points, progress * track.length), -railSpacing);
}

export function drawTrack(context, { points, bridges, base }) {
  if (points.length < 2) return;

  context.lineJoin = 'round';
  context.lineCap = 'round';
  for (const { left, width, deck } of bridges) {
    context.strokeStyle = '#a16b42';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(left + width * 0.22, base + 12);
    context.lineTo(left + width * 0.34, deck + 5);
    context.lineTo(left + width * 0.66, deck + 5);
    context.lineTo(left + width * 0.78, base + 12);
    context.moveTo(left + width * 0.31, base + 9);
    context.lineTo(left + width * 0.68, base + 9);
    context.stroke();
  }

  context.strokeStyle = '#956344';
  context.lineWidth = 5;
  context.beginPath();
  for (let distance = points[0].distance + 4; distance < points.at(-1).distance; distance += 12) {
    const tie = sampleTrack(points, distance);
    const top = railPoint(tie, -12);
    const bottom = railPoint(tie, 12);
    context.moveTo(top.x, top.y);
    context.lineTo(bottom.x, bottom.y);
  }
  context.stroke();

  for (const offset of [-railSpacing, railSpacing]) {
    const start = railPoint(points[0], offset);
    context.beginPath();
    context.moveTo(start.x, start.y);
    for (const point of points.slice(1)) {
      const { x, y } = railPoint(point, offset);
      context.lineTo(x, y);
    }
    context.strokeStyle = '#4b5a69';
    context.lineWidth = 5;
    context.stroke();
    context.strokeStyle = '#a8b7c2';
    context.lineWidth = 2;
    context.stroke();
  }
}
