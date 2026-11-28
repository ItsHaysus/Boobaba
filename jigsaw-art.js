export const artWidth = 960;
export const artHeight = 600;

export function drawTrainScene(canvas, scene) {
  canvas.width = artWidth;
  canvas.height = artHeight;
  const ctx = canvas.getContext('2d');
  const rect = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const oval = (color, x, y, rx, ry = rx) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  const polygon = (color, ...points) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fill();
  };
  const cloud = (color, x, y, scale) => {
    oval(color, x, y, 55 * scale, 18 * scale);
    oval(color, x - 15 * scale, y - 14 * scale, 26 * scale);
    oval(color, x + 17 * scale, y - 10 * scale, 22 * scale);
  };
  const pine = (x, y, size) => {
    rect('#715747', x - size * .06, y - size * .2, size * .12, size * .23);
    for (const offset of [0, .23, .45]) {
      polygon('#287565', [x, y - size * (1 - offset)],
        [x + size * .26, y - size * (.52 - offset)],
        [x - size * .26, y - size * (.52 - offset)]);
    }
  };
  const wheel = (x, y, radius, hub = '#c9e4e7') => {
    oval('#24394c', x, y, radius);
    oval(hub, x, y, radius * .66);
    oval('#324b5e', x, y, radius * .26);
  };
  function rails(ground, ballast) {
    rect(ground, 0, 412, 960, 188);
    rect(ballast, 0, 467, 960, 78);
    for (let x = -12; x < 960; x += 52) {
      polygon('#86684f', [x, 477], [x + 28, 477], [x + 45, 536], [x + 11, 536]);
    }
    rect('#435366', 0, 489, 960, 9);
    rect('#435366', 0, 522, 960, 10);
    rect('#e3edf1', 0, 489, 960, 3);
    rect('#e3edf1', 0, 522, 960, 3);
  }
  function passengerCar(x, color) {
    rect('#24394c', x + 12, 438, 241, 19);
    rect(color, x, 337, 264, 107);
    rect('#f8e6ad', x, 409, 264, 11);
    rect('#2f536c', x - 6, 328, 276, 13);
    for (let i = 0; i < 5; i++) {
      const left = x + 15 + 48 * i;
      rect('#29495e', left, 355, 42, 40);
      rect('#b8e7f3', left + 4, 359, 34, 32);
      polygon('#e5f8ff', [left + 7, 387], [left + 22, 361], [left + 31, 361], [left + 16, 387]);
    }
    wheel(x + 46, 471, 20);
    wheel(x + 216, 471, 20);
  }
  function freightCar(x, color, containers) {
    rect('#26394d', x, 438, 230, 18);
    for (let level = 0; level < containers; level++) {
      const top = 371 - level * 65;
      rect(level ? '#de9b46' : color, x + 4, top, 222, 65);
      for (let rib = x + 16; rib < x + 218; rib += 16) rect('#272a442e', rib, top + 8, 4, 49);
      rect('#f9edcbb3', x + 4, top, 222, 4);
    }
    wheel(x + 36, 473, 19);
    wheel(x + 194, 473, 19);
  }

  if (scene === 'steam') {
    rect('#a5def0', 0, 0, 960, 600);
    oval('#fff0a2', 155, 106, 61);
    cloud('#e9f7fa', 365, 90, 1.1);
    cloud('#edf8f6', 791, 149, 1.5);
    polygon('#7199b3', [0, 352], [179, 147], [326, 303], [502, 135], [755, 372], [960, 218], [960, 445], [0, 445]);
    polygon('#e8f4f5', [109, 227], [179, 147], [243, 215], [197, 200], [181, 228], [161, 205]);
    polygon('#e8f4f5', [421, 212], [502, 135], [582, 210], [528, 194], [510, 218], [486, 188]);
    oval('#86ba7c', 465, 426, 650, 89);
    for (const [x, y, size] of [[56, 419, 120], [141, 428, 89], [715, 410, 114], [842, 434, 161], [930, 421, 132]]) pine(x, y, size);
    rails('#72a976', '#cdb38d');
    cloud('#fff8dd', 649, 226, .8);
    cloud('#fff8dd', 710, 190, 1.04);
    cloud('#fff8dd', 791, 141, 1.18);
    rect('#26394d', 258, 400, 449, 49);
    rect('#bc4648', 277, 289, 151, 134);
    rect('#732f48', 262, 278, 178, 19);
    rect('#f8ce79', 300, 311, 90, 62);
    rect('#58798c', 309, 320, 34, 44);
    rect('#7db1bd', 352, 320, 29, 44);
    oval('#364e61', 533, 365, 136, 60);
    rect('#364e61', 425, 326, 234, 79);
    rect('#253a4b', 620, 273, 39, 58);
    rect('#253a4b', 607, 264, 64, 13);
    rect('#f1b757', 479, 325, 11, 82);
    rect('#f1b757', 586, 325, 11, 82);
    oval('#ffcf65', 676, 352, 17);
    polygon('#bc4648', [683, 410], [718, 410], [765, 476], [690, 476]);
    for (const x of [327, 440, 550]) wheel(x, 453, 43, '#dc6960');
    wheel(641, 468, 28, '#dc6960');
    rect('#f8d492', 323, 449, 233, 8);
    for (const x of [59, 102, 179, 255, 639, 736, 866, 912]) oval('#ffe18a', x, 562 + x % 24, 5, 7);
  } else if (scene === 'passenger') {
    rect('#83d8e6', 0, 0, 960, 600);
    oval('#fff1b3', 757, 104, 62);
    cloud('#f9fbeb', 167, 108, 1.3);
    cloud('#e6faf7', 457, 155, .9);
    oval('#77b9a3', 280, 376, 490, 122);
    oval('#4ca59e', 731, 392, 461, 138);
    rect('#69c9d8', 0, 351, 960, 80);
    for (let x = 35; x < 960; x += 110) rect('#a7eff0', x, 376 + x % 26, 48, 4);
    rect('#f6d8a0', 380, 220, 198, 120);
    polygon('#d45d52', [351, 232], [479, 164], [604, 232]);
    rect('#4a8391', 403, 247, 47, 47);
    rect('#4a8391', 505, 247, 47, 47);
    oval('#fcf2d0', 479, 201, 13);
    rect('#334e64', 477, 192, 3, 10);
    rails('#b0d390', '#c8bfa9');
    passengerCar(35, '#698ac1');
    passengerCar(313, '#5276b2');
    passengerCar(591, '#3b67a5');
    polygon('#3b67a5', [828, 337], [866, 339], [915, 393], [915, 444], [828, 444]);
    polygon('#b8e7f3', [855, 354], [865, 354], [894, 388], [855, 388]);
    rect('#fee196', 895, 408, 22, 10);
    for (const x of [36, 141, 248, 392, 610, 736, 914]) oval('#fff8c4', x, 560 + x % 20, 7, 4);
  } else {
    rect('#f7bd92', 0, 0, 960, 600);
    oval('#fff0ac', 284, 128, 75);
    cloud('#ffe1ad', 109, 112, .94);
    cloud('#ffe1ad', 706, 132, 1.5);
    polygon('#dc8e80', [0, 329], [124, 247], [300, 268], [374, 348], [526, 277],
      [580, 185], [717, 185], [761, 258], [882, 258], [960, 315], [960, 440], [0, 440]);
    polygon('#b8797b', [0, 388], [166, 334], [241, 358], [457, 322], [571, 378],
      [766, 303], [915, 332], [960, 372], [960, 450], [0, 450]);
    rails('#dba277', '#eac79c');
    freightCar(24, '#577a90', 2);
    freightCar(266, '#648c67', 1);
    freightCar(508, '#995e79', 2);
    rect('#283e52', 752, 430, 187, 26);
    rect('#3d766b', 761, 357, 170, 81);
    rect('#449284', 804, 307, 92, 113);
    rect('#264559', 796, 299, 109, 13);
    rect('#bce2d9', 819, 321, 62, 32);
    rect('#ffcd68', 761, 397, 170, 12);
    oval('#ffe19c', 930, 383, 10);
    wheel(794, 469, 23);
    wheel(897, 469, 23);
    for (const x of [47, 164, 463, 673, 925]) {
      rect('#4f836e', x, 538 + x % 19, 10, 51);
      rect('#4f836e', x - 11, 553 + x % 19, 28, 8);
      rect('#4f836e', x - 11, 544 + x % 19, 8, 14);
    }
  }
}
