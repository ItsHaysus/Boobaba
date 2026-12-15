import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const [source, packageText] = await Promise.all([
  readFile(new URL('service-worker.js', root), 'utf8'),
  readFile(new URL('package.json', root), 'utf8'),
]);
const { version } = JSON.parse(packageText);

test('installs the current app shell and removes older Boo-baba caches on activation', async () => {
  const listeners = new Map();
  const opened = [];
  const deleted = [];
  let claimed = false;
  const self = {
    location: { href: 'https://example.test/service-worker.js?v=1.3.0' },
    addEventListener: (name, listener) => listeners.set(name, listener),
    skipWaiting: async () => {},
    clients: { claim: async () => { claimed = true; } },
  };
  const caches = {
    open: async name => {
      opened.push(name);
      return {
        addAll: async assets => {
          assert.ok(assets.includes(`./app.js?v=${version}`));
          for (const clip of ['train', 'whistle', 'tap', 'arrival', 'bear', 'rabbit', 'fox', 'panda', 'frog', 'cat']) {
            const path = `./audio/${clip}.mp3`;
            assert.ok(assets.includes(`${path}?v=${version}`));
            assert.ok((await readFile(new URL(path, root))).length > 0);
          }
        },
      };
    },
    keys: async () => ['boobaba-1.0.1', 'unrelated-cache'],
    delete: async name => { deleted.push(name); },
  };
  runInNewContext(source, { self, caches, URL, Promise });

  let install;
  listeners.get('install')({ waitUntil: promise => { install = promise; } });
  await install;
  let activate;
  listeners.get('activate')({ waitUntil: promise => { activate = promise; } });
  await activate;

  assert.deepEqual(opened, [`boobaba-${version}`]);
  assert.deepEqual(deleted, ['boobaba-1.0.1']);
  assert.equal(claimed, true);

  let reply;
  listeners.get('message')({
    data: { type: 'boobaba:get-version' },
    source: { postMessage: message => { reply = message; } },
  });
  assert.equal(reply.type, 'boobaba:version');
  assert.equal(reply.version, version);
});

test('opens the cached page on a temporary server error and retains real not-found responses', async () => {
  const rootURL = 'https://example.test/Boobaba/';
  const listeners = new Map();
  const cached = new Response('Offline app');
  let status = 503;
  runInNewContext(source, {
    URL,
    self: { location: new URL('service-worker.js', rootURL), addEventListener: (name, listener) => listeners.set(name, listener) },
    caches: { open: async () => ({ match: async ({ url }) => url === rootURL ? cached : undefined }) },
    fetch: async () => new Response(null, { status }),
  });

  const navigate = url => new Promise(resolve => listeners.get('fetch')({
    request: { method: 'GET', mode: 'navigate', url },
    respondWith: resolve,
  }));
  assert.equal(await navigate(rootURL), cached);
  assert.equal((await navigate(rootURL + 'other.html')).status, 503);
  status = 404;
  assert.equal((await navigate(rootURL)).status, 404);
});

test('serves Safari audio probes and seeks from the cached clip', async () => {
  const origin = 'https://example.test';
  const listeners = new Map();
  const self = {
    location: new URL('/service-worker.js', origin),
    addEventListener: (name, listener) => listeners.set(name, listener),
  };
  const clip = new Uint8Array([1, 2, 3, 4, 5]);
  const caches = { match: async () => new Response(clip, { headers: { 'Content-Type': 'audio/mpeg' } }) };
  runInNewContext(source, { self, caches, URL, Response });

  async function fetchClip(range) {
    const headers = range ? { Range: range } : undefined;
    const request = new Request(`${origin}/audio/train.mp3?v=${version}`, { headers });
    let response;
    listeners.get('fetch')({ request, respondWith: promise => { response = promise; } });
    return response;
  }

  for (const [range, contentRange, body] of [
    ['bytes=0-1', 'bytes 0-1/5', [1, 2]],
    ['bytes=2-', 'bytes 2-4/5', [3, 4, 5]],
    ['bytes=-2', 'bytes 3-4/5', [4, 5]],
  ]) {
    const response = await fetchClip(range);
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('Content-Range'), contentRange);
    assert.equal(response.headers.get('Content-Type'), 'audio/mpeg');
    assert.equal(response.headers.get('Content-Length'), String(body.length));
    assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], body);
  }

  const unsatisfiable = await fetchClip('bytes=5-');
  assert.equal(unsatisfiable.status, 416);
  assert.equal(unsatisfiable.headers.get('Content-Range'), 'bytes */5');
  assert.equal((await fetchClip()).status, 200);
});
