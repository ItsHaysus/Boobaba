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
