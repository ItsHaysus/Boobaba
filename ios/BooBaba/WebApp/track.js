const railSpacing = 7;
const tieSpacing = 24;
const tieHalfLength = 12;

export function trackCenter(height) {
  // The blooms start below 80% of the backdrop. Leave room for the sleepers above them.
  return Math.min(height - 57, Math.round(height * .79) - tieHalfLength);
}

export function drawInfiniteTrack(context, width, height, distance) {
  const base = trackCenter(height);
  const offset = distance % tieSpacing;

  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.strokeStyle = '#956344';
  context.lineWidth = 5;
  context.beginPath();
  for (let x = -offset; x <= width; x += tieSpacing) {
    context.moveTo(x, base - tieHalfLength);
    context.lineTo(x, base + tieHalfLength);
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
