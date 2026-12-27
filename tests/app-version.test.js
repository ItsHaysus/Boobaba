import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { animals } from '../album.js';
import { sceneNames } from '../jigsaw.js';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const [html, app, worker, styles, manifestText, packageText, sound, nativeWebView, nativeHTML, nativeStyles, nativeApp, nativeProject, nativeLauncher, privacyPage, nativePrivacy] = await Promise.all([
  read('index.html'),
  read('app.js'),
  read('service-worker.js'),
  read('styles.css'),
  read('manifest.webmanifest'),
  read('package.json'),
  read('sound.js'),
  read('ios/BooBaba/WebGameView.swift'),
  read('ios/BooBaba/WebApp/index.html'),
  read('ios/BooBaba/WebApp/styles.css'),
  read('ios/BooBaba/WebApp/app.js'),
  read('ios/BooBaba.xcodeproj/project.pbxproj'),
  read('ios/BooBaba/BooBabaApp.swift'),
  read('privacy.html'),
  read('ios/BooBaba/WebApp/privacy.html'),
]);
const manifest = JSON.parse(manifestText);
const packageInfo = JSON.parse(packageText);

const origin = 'https://boobaba.test';
const version = packageInfo.version;
const base = new URL('/', origin);
const versionQuery = `?v=${version}`;
const workerUrl = new URL('service-worker.js', base);
const artPaths = [
  'train-transparent.png',
  'art/train/body.webp',
  'art/train/wheel.webp',
  ...['home', 'ride', 'wash', 'station'].map(scene => `art/scenery/${scene}.webp`),
  'art/scenery/ride-foreground.svg',
  ...['bubbles', 'sponge', 'rinse', 'jigsaw'].map(tool => `art/tools/${tool}.webp`),
  ...animals.map(animal => `art/animals/${animal.name.toLowerCase()}.webp`),
  ...Object.keys(sceneNames).map(scene => `art/jigsaws/${scene}.webp`),
];

async function installedShell() {
  const listeners = new Map();
  let urls;
  runInNewContext(worker, {
    URL,
    self: {
      location: workerUrl,
      addEventListener: (name, listener) => listeners.set(name, listener),
      skipWaiting() {},
    },
    caches: {
      open: async name => {
        assert.equal(name, `boobaba-${version}`);
        return { addAll: async assets => { urls = new Set(assets.map(asset => new URL(asset, workerUrl).href)); } };
      },
    },
  });
  let installation;
  listeners.get('install')({ waitUntil: promise => { installation = promise; } });
  await installation;
  assert.ok(urls, 'Service worker must precache the app shell');
  return urls;
}

function moduleImports(source) {
  const declarations = source.matchAll(/\b(?:import\s*(?:[^'";]*?\bfrom\s*)?|export\s+(?:\*[^'";]*?|\{[^}]*\})\s*from\s*)(['"])([^'"\n]+)\1/g);
  const dynamic = [...source.matchAll(/\bimport\s*\(\s*([^)]*)\)/g)].map(([, expression]) => {
    const literal = /^(['"`])([^'"`\n]+)\1\s*$/.exec(expression);
    assert.ok(literal && !literal[2].includes('${'), `Use a literal URL for an offline dynamic import: ${expression}`);
    return literal[2];
  });
  return [...Array.from(declarations, match => match[2]), ...dynamic];
}

test('module discovery follows static, re-exported, and literal dynamic dependencies', () => {
  assert.deepEqual(moduleImports(`
    import './side-effect.js';
    import {
      example
    } from './named.js';
    export * from '../shared.js';
    export { example } from './re-export.js';
    import('./lazy.js');
    const url = import.meta.url;
  `), ['./side-effect.js', './named.js', '../shared.js', './re-export.js', './lazy.js']);
  assert.throws(() => moduleImports('import(moduleUrl)'), /literal URL/);
});

test('release version and installed shell cover local assets and transitive module imports', async () => {
  assert.ok(html.includes(`<meta name="pwa-version" content="${version}">`));
  assert.match(html, /watermark\.textContent = `v\$\{version\}`/);
  assert.ok(html.includes("register('./service-worker.js'"));

  const shell = await installedShell();
  const checked = new Set();
  const queue = [
    [base, './'],
    [base, './index.html'],
    [base, manifest.start_url],
    ...manifest.icons.map(icon => [base, icon.src]),
    ...artPaths.map(path => [base, `./${path}${versionQuery}`]),
    ...[html, privacyPage].flatMap(page => Array.from(
      page.matchAll(/\b(?:src|href)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/g),
      ([, doubleQuoted, singleQuoted, unquoted]) => [base, doubleQuoted ?? singleQuoted ?? unquoted],
    )),
    ...(await readdir(new URL('audio/', root)))
      .filter(file => file.endsWith('.mp3'))
      .map(file => [base, `./audio/${file}${versionQuery}`]),
  ];

  for (const [parent, reference] of queue) {
    const url = new URL(reference, parent);
    if (url.origin !== origin || checked.has(url.href)) continue;
    checked.add(url.href);
    url.hash = '';
    const path = url.pathname.slice(1);
    const isModule = /\.m?js$/.test(path);
    const isStyle = path.endsWith('.css');
    if (isModule || isStyle || path.endsWith('.mp3') || artPaths.includes(path)) {
      assert.equal(url.search, versionQuery, `${parent.pathname} references ${reference}`);
    }
    assert.ok(shell.has(url.href), `Missing offline asset ${url.pathname}${url.search}`);

    if (isModule) {
      for (const dependency of moduleImports(await read(path))) {
        assert.match(dependency, /^(?:\.{1,2}\/|\/)/, `Expected a local URL in ${path}: ${dependency}`);
        queue.push([url, dependency]);
      }
    } else if (isStyle) {
      const source = await read(path);
      for (const [, resource, imported] of source.matchAll(/url\(\s*['"]?([^'"\s)]+)['"]?\s*\)|@import\s+['"]([^'"]+)['"]/g)) {
        const asset = resource ?? imported;
        if (!asset.startsWith('#')) queue.push([url, asset]);
      }
    }
  }

  for (const href of shell) {
    const url = new URL(href);
    assert.equal(url.origin, origin);
    if (url.pathname === '/') continue;
    assert.ok((await readFile(new URL(url.pathname.slice(1), root))).length > 0, `Empty offline asset ${url.pathname}`);
    if (/\.(?:m?js|css|mp3)$/.test(url.pathname)) assert.equal(url.search, versionQuery, url.pathname);
  }
});

test('PWA name and install icons reference the new branded assets', async () => {
  assert.equal(manifest.name, 'Boo-baba!');
  assert.equal(manifest.short_name, 'Boo-baba!');
  assert.ok(html.includes('<title>Boo-baba! | Free Train Games for Kids</title>'));
  assert.ok(html.includes('<span>Boo-baba!</span>'));
  assert.ok(html.includes('id="welcome-train" type="button" aria-label="Play the train whistle"'));
  assert.ok(html.includes('<h1 class="visually-hidden" id="game-title">'));
  assert.ok(styles.includes('.visually-hidden'));
  assert.ok(html.includes('data-mode="wash"'));
  assert.ok(html.includes('data-wash-tool="soap"'));
  assert.ok(html.includes('data-wash-tool="scrub"'));
  assert.ok(html.includes('data-wash-tool="rinse"'));
  assert.ok(html.includes('data-wash-tool="dry"'));
  assert.ok(html.includes('class="big-button whistle-button" id="whistle-button"'));
  assert.ok(html.includes('class="small-play-button" id="go-button"'));
  assert.ok(app.includes("audio.play('whistle', 'whistle')"));
  assert.ok(html.includes('id="wash-work"'));
  assert.ok(html.includes('id="wash-progress"'));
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
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/);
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

test('PWA playback survives transient focus loss and pauses for real interruptions', () => {
  assert.match(app, /window\.addEventListener\('blur',[\s\S]*?pauseGame\(false\);/);
  assert.match(app, /document\.addEventListener\('visibilitychange',[\s\S]*?if \(appFocused\) resumeGame\(\);\s*else pauseGame\(\);/);
  assert.match(app, /window\.addEventListener\('pagehide',[\s\S]*?pauseGame\(\);/);
  assert.match(app, /audioSession\?\.addEventListener\('statechange',[\s\S]*?if \(interrupted\) pauseGame\(\);\s*else resumeGame\(\);/);
  assert.match(app, /window\.addEventListener\('focus',[\s\S]*?resumeGame\(\);/);
  assert.equal(nativeApp, app, 'The iOS bundled PWA must use the same playback lifecycle');
});

test("native scheme responses allow the installed app's JavaScript modules to load", () => {
  assert.match(nativeWebView, /HTTPURLResponse\([\s\S]*?"Access-Control-Allow-Origin": "\*"/);
});

test('native app supports iPad rotation while keeping landscape play on both devices', () => {
  const landscape = 'UIInterfaceOrientationLandscapeLeft UIInterfaceOrientationLandscapeRight';
  const portrait = 'UIInterfaceOrientationPortrait UIInterfaceOrientationPortraitUpsideDown';
  for (const [device, orientations] of [['iPhone', landscape], ['iPad', `${portrait} ${landscape}`]]) {
    const settings = new RegExp(`INFOPLIST_KEY_UISupportedInterfaceOrientations_${device} = "([^"]+)"`, 'g');
    assert.deepEqual(Array.from(nativeProject.matchAll(settings), match => match[1]), [orientations, orientations]);
  }
  assert.match(nativeWebView, /window\.__BOOBABA_NATIVE__ = true/);
  assert.match(nativeHTML, /if \(window\.__BOOBABA_NATIVE__ \|\| installed/);
  assert.doesNotMatch(nativeHTML, /orientation-prompt/);
  assert.match(nativeStyles, /@media \(orientation: portrait\)\s*\{\s*\.installed body\s*\{[^}]*transform: rotate\(90deg\)/);
});

test('native bundle uses the same page and styles as the web app', () => {
  assert.equal(nativeHTML, html);
  assert.equal(nativeStyles, styles);
  assert.equal(nativeApp, app);
});

test('the website and PWA open Ko-fi directly and the native game bundles local privacy', () => {
  const tipLink = 'href="https://ko-fi.com/itshaysus" target="_blank" rel="noopener noreferrer">Buy me a Ko-fi</a>';
  assert.ok(html.includes(`<a ${tipLink}`));
  assert.ok(html.includes(`<a class="web-only" ${tipLink}`));
  assert.doesNotMatch(html, /grown-ups\.html/);
  assert.match(nativePrivacy, /<h1>Privacy notice<\/h1>/);
  assert.doesNotMatch(nativePrivacy, /(?:href|src)="https?:/);
});

test('native bundle includes the same rebuilt game art and audio as the web app', async () => {
  assert.match(nativeWebView, /case "webp":\s*return \("image\/webp", nil\)/);
  assert.match(nativeWebView, /case "svg":\s*return \("image\/svg\+xml", "utf-8"\)/);
  const audioPaths = (await readdir(new URL('audio/', root))).map(clip => `audio/${clip}`);
  const validationList = nativeLauncher.match(/static let requiredFiles = \[([^\]]+)\]/)[1];
  const required = new Set(Array.from(validationList.matchAll(/"([^"]+)"/g), match => match[1]));
  for (const path of [...artPaths, ...audioPaths, 'wash.js']) assert.ok(required.has(path), path);
  await Promise.all(Array.from(required, path => readFile(new URL(`ios/BooBaba/WebApp/${path}`, root))));
  for (const path of [...artPaths, ...audioPaths, 'album.js', 'jigsaw.js', 'jigsaw-view.js', 'sound.js', 'wash.js']) {
    const [web, native] = await Promise.all([
      readFile(new URL(path, root)),
      readFile(new URL(`ios/BooBaba/WebApp/${path}`, root)),
    ]);
    assert.deepEqual(native, web, path);
  }
});

test('home, ride, wash, and station use the illustrated scenery', () => {
  for (const [selector, scene] of [
    ['.welcome-art', 'home'],
    ['.scene', 'ride'],
    ['.scene.wash-mode', 'wash'],
    ['.station', 'station'],
  ]) {
    const rule = styles.split(`${selector} {`)[1]?.split('}')[0];
    assert.ok(rule?.includes(`./art/scenery/${scene}.webp${versionQuery}`), selector);
  }
});

test('ride flowers use a self-contained mask above the rails and below the train', async () => {
  const foreground = styles.match(/\.scene::after\s*\{([^}]*)\}/)?.[1];
  assert.ok(foreground?.includes(`ride-foreground.svg${versionQuery}`));
  assert.match(foreground, /background:\s*inherit;/);
  assert.match(foreground, /mask:\s*var\(--flower-mask\) center \/ cover no-repeat;/);
  assert.match(foreground, /z-index:\s*3;/);
  assert.doesNotMatch(await read('art/scenery/ride-foreground.svg'), /<image\b/);
  assert.match(styles, /\.scene\.wash-mode::after\s*\{\s*display:\s*none;/);
  assert.match(styles, /\.track\s*\{[^}]*z-index:\s*2;/);
  assert.match(styles, /\.train-button\s*\{[^}]*z-index:\s*4;/);
});

test('animal houses arrive sooner without waiting on the far edge of the scene', () => {
  assert.match(app, /const minHouseGap = 2000;/);
  assert.match(app, /const maxHouseGap = 4000;/);
  assert.match(app, /stationDistance = worldDistance \+ width \* 0\.4 \+ randomBetween\(minHouseGap, maxHouseGap\) \* goSpeed\(\);/);
});
