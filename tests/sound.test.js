import assert from 'node:assert/strict';
import test from 'node:test';
import { createSound } from '../sound.js';

function mockAudio(t) {
  const instances = [];
  class MockAudio extends EventTarget {
    paused = true;
    currentTime = 0;
    attempts = 0;
    blocked = false;

    constructor() {
      super();
      instances.push(this);
    }

    play() {
      this.attempts++;
      if (this.blocked) return Promise.reject(new DOMException('Playback blocked', 'NotAllowedError'));
      this.paused = false;
      return Promise.resolve();
    }

    pause() {
      if (this.paused) return;
      this.paused = true;
      this.dispatchEvent(new Event('pause'));
    }
  }

  globalThis.Audio = MockAudio;
  globalThis.document = { hidden: false };
  if (!globalThis.navigator) {
    globalThis.navigator = {};
    t.after(() => { delete globalThis.navigator; });
  }
  t.after(() => {
    delete globalThis.Audio;
    delete globalThis.document;
  });
  return instances;
}

test('an interrupted engine can retry on the same element and stays quiet after Stop', async t => {
  const instances = mockAudio(t);
  const sound = createSound();
  sound.loopEngine();
  const [engine] = instances;
  assert.equal(engine.loop, true);
  assert.equal(engine.paused, false);
  await Promise.resolve();

  engine.blocked = true;
  engine.pause();
  assert.equal(engine.attempts, 2);
  await Promise.resolve();
  engine.blocked = false;
  sound.loopEngine();
  await Promise.resolve();
  assert.equal(engine.paused, false);
  assert.equal(instances.length, 1);

  sound.stopAll();
  assert.equal(engine.paused, true);
  assert.equal(engine.attempts, 3);
  sound.loopEngine();
  assert.equal(engine.paused, false);
  assert.equal(instances.length, 1);
});

test('the whistle plays once on its own sound channel', async t => {
  const instances = mockAudio(t);
  const sound = createSound();
  const playback = sound.play('whistle', 'whistle');
  const [whistle] = instances;

  assert.match(whistle.src, /whistle\.mp3/);
  assert.equal(whistle.loop, false);
  whistle.dispatchEvent(new Event('ended'));
  await playback;
});

test('a greeting settles when it finishes, is muted, or cannot play', async t => {
  const instances = mockAudio(t);
  const sound = createSound();
  const first = sound.play('bear', 'voice');
  const [voice] = instances;
  assert.match(voice.src, /bear\.mp3/);
  voice.dispatchEvent(new Event('ended'));
  await first;

  const muted = sound.play('rabbit', 'voice');
  sound.stopAll();
  await muted;
  assert.equal(voice.paused, true);

  voice.blocked = true;
  await sound.play('cat', 'voice');
  assert.match(voice.src, /cat\.mp3/);
  assert.equal(instances.length, 1);
});
