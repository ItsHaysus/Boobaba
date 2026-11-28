import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const [html, app, worker, styles, manifestText, packageText, sound, jigsawView] = await Promise.all([
  read('index.html'),
  read('app.js'),
  read('service-worker.js'),
  read('styles.css'),
  read('manifest.webmanifest'),
  read('package.json'),
  read('sound.js'),
  read('jigsaw-view.js'),
]);
const manifest = JSON.parse(manifestText);
const packageInfo = JSON.parse(packageText);

test('release version is consistent across the PWA shell and watermark', () => {
  const version = packageInfo.version;
  assert.match(html, new RegExp(`<meta name="pwa-version" content="${version.replaceAll('.', '\\.')}">`));
  assert.match(html, /watermark\.textContent = `v\$\{version\}`/);

  for (const asset of ['styles.css', 'app.js']) {
    assert.ok(html.includes(`./${asset}?v=${version}`));
    assert.ok(worker.includes(`./${asset}?v=${version}`));
  }
  for (const asset of ['track.js', 'sound.js', 'jigsaw-view.js']) {
    assert.ok(app.includes(`./${asset}?v=${version}`));
    assert.ok(worker.includes(`./${asset}?v=${version}`));
  }
  for (const asset of ['jigsaw.js', 'jigsaw-art.js']) {
    assert.ok(jigsawView.includes(`./${asset}?v=${version}`));
    assert.ok(worker.includes(`./${asset}?v=${version}`));
  }
});

test('PWA name and install icons reference the new branded assets', async () => {
  assert.equal(manifest.name, 'Boo-baba!');
  assert.equal(manifest.short_name, 'Boo-baba!');
  assert.ok(html.includes('<title>Boo-baba! — Little Train Play</title>'));
  assert.ok(html.includes('<span>Boo-baba!</span>'));
  assert.ok(html.includes('id="welcome-train" type="button" aria-label="Play the train whistle"'));
  assert.ok(html.includes('<h1 class="visually-hidden" id="game-title">'));
  assert.ok(styles.includes('.visually-hidden'));
  assert.ok(html.includes('data-mode="wash"'));
  assert.ok(html.includes('data-wash-tool="bubbles"'));
  assert.ok(html.includes('data-wash-tool="scrub"'));
  assert.ok(html.includes('data-wash-tool="rinse"'));
  assert.ok(html.includes('class="big-button whistle-button" id="whistle-button"'));
  assert.ok(html.includes('class="small-play-button" id="go-button"'));
  assert.ok(app.includes("audio.play('whistle', 'whistle')"));
  assert.ok(app.includes('const washStepLimit = 6'));
  assert.ok(app.includes("scene.style.setProperty('--wash-cleanliness'"));
  assert.ok(html.includes('id="wash-bubbles"'));
  assert.ok(styles.includes('.wash-mode.wash-wet .train-wet'));
  assert.ok(styles.includes('.wash-mode.scrub-selected .wash-sponge'));
  assert.ok(styles.includes('.wash-mode.wash-clean .train-button::after'));
  assert.ok(app.includes("welcomeTrain.classList.add('animating')"));
  assert.ok(styles.includes('.welcome-train-button.animating .welcome-train'));
  assert.ok(sound.includes("session.type = 'playback'"));
  assert.ok(app.includes("welcomeTrain.addEventListener('contextmenu', event => event.preventDefault())"));
  assert.ok(app.includes("welcomeTrain.addEventListener('dragstart', event => event.preventDefault())"));
  assert.ok(worker.includes("'train', 'whistle', 'tap'"));
  assert.ok(styles.includes('-webkit-touch-callout: none'));
  assert.ok(styles.includes('-webkit-user-select: none'));
  const iconPaths = manifest.icons.map(icon => icon.src);
  assert.ok(iconPaths.includes('./icon.svg'));
  assert.ok(iconPaths.includes('./icon-192.png'));
  assert.ok(iconPaths.includes('./icon-512.png'));
  assert.ok(html.includes('./icon-180.png'));
  assert.ok(html.includes('maximum-scale=1, user-scalable=no'));
  assert.ok(worker.includes('./train-transparent.png'));
  const paths = [...iconPaths, './icon-180.png'];
  await Promise.all(paths.map(path => readFile(new URL(path.slice(2), root))));
  const trainSprite = await readFile(new URL('train-transparent.png', root));
  assert.equal(trainSprite[25], 6);
  for (const [file, size] of [['icon-180.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
    const png = await readFile(new URL(file, root));
    assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size]);
  }
});
