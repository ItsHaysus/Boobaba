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
    location: { href: `https://example.test/service-worker.js?v=${version}` },
    addEventListener: (name, listener) => listeners.set(name, listener),
    skipWaiting: async () => {},
    clients: { claim: async () => { claimed = true; } },
  };
  const caches = {
    open: async name => {
      opened.push(name);
      return { addAll: async assets => {
        assert.ok(assets.includes(`./app.js?v=${version}`));
        for (const clip of ['train', 'whistle', 'bear', 'rabbit', 'fox', 'panda', 'frog', 'cat']) {
          const path = `./audio/${clip}.mp3`;
          assert.ok(assets.includes(path));
          assert.ok((await readFile(new URL(path, root))).length > 0);
        }
      } };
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
});
