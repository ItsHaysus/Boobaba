import assert from 'node:assert/strict';
import test from 'node:test';
import { animals, createAlbum } from '../album.js';

const names = album => album.postcards().map(({ name }) => name);

test('only a correct match awards its animal, and repeat matches preserve one postcard across reloads', () => {
  let saved;
  let writes = 0;
  const storage = {
    getItem: () => saved,
    setItem: (key, value) => { saved = value; writes++; },
  };
  const album = createAlbum(() => storage);
  album.awardMatch('Fox', 'Cat');
  album.awardMatch('Fox', undefined);
  album.awardMatch('Unknown', 'Unknown');
  assert.deepEqual(names(album), []);
  assert.equal(writes, 0);

  album.awardMatch('Fox', 'Fox');
  album.awardMatch('Fox', 'Fox');
  assert.equal(writes, 1);
  assert.deepEqual(names(createAlbum(() => storage)), ['Fox']);
});

test('each eligible completion awards an unearned animal and a full album stays unchanged', () => {
  let saved = '["Bear","Bear","Unknown",null]';
  let writes = 0;
  const album = createAlbum(() => ({
    getItem: () => saved,
    setItem: (key, value) => { saved = value; writes++; },
  }));
  assert.deepEqual(names(album), ['Bear']);
  for (let count = 2; count <= animals.length; count++) {
    album.awardCompletion();
    assert.deepEqual(names(album), animals.slice(0, count).map(({ name }) => name));
  }
  album.awardCompletion();
  assert.equal(writes, animals.length - 1);
});

test('missing, blocked, and invalid storage still allow postcards during play', () => {
  for (const getStorage of [
    () => undefined,
    () => { throw new Error('Storage blocked'); },
    () => ({
      getItem: () => 'invalid JSON',
      setItem: () => { throw new Error('Storage full'); },
    }),
  ]) {
    const album = createAlbum(getStorage);
    assert.deepEqual(names(album), []);
    album.awardMatch('Cat', 'Cat');
    album.awardCompletion();
    assert.deepEqual(names(album), ['Bear', 'Cat']);
  }
});
