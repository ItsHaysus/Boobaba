import assert from 'node:assert/strict';
import test from 'node:test';
import { createSound } from '../sound.js';

function mockAudio(t) {
  const instances = [];
  const previousAudioContext = globalThis.AudioContext;
  const previousWebkitAudioContext = globalThis.webkitAudioContext;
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
  delete globalThis.AudioContext;
  delete globalThis.webkitAudioContext;
  globalThis.document = { hidden: false };
  if (!globalThis.navigator) {
    globalThis.navigator = {};
    t.after(() => { delete globalThis.navigator; });
  }
  t.after(() => {
    delete globalThis.Audio;
    delete globalThis.document;
    if (previousAudioContext) globalThis.AudioContext = previousAudioContext;
    if (previousWebkitAudioContext) globalThis.webkitAudioContext = previousWebkitAudioContext;
  });
  return instances;
}

function mockWebAudio(t) {
  const contexts = [];
  const requests = [];
  const previousAudioContext = globalThis.AudioContext;
  const previousFetch = globalThis.fetch;
  class MockSource {
    connect() {}
    disconnect() {}
    start() { this.started = true; }
    stop() { this.stopped = true; }
  }
  class MockAudioContext {
    state = 'suspended';
    destination = {};
    sources = [];
    resumeCalls = 0;

    constructor() {
      contexts.push(this);
    }

    resume() {
      this.resumeCalls++;
      this.state = 'running';
      return Promise.resolve();
    }

    close() {
      assert.notEqual(this.state, 'closed');
      this.state = 'closed';
      return Promise.resolve();
    }

    decodeAudioData(data) {
      return Promise.resolve({ byteLength: data.byteLength });
    }

    createBufferSource() {
      const source = new MockSource();
      this.sources.push(source);
      return source;
    }
  }

  globalThis.AudioContext = MockAudioContext;
  globalThis.fetch = async url => {
    requests.push(url);
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
  };
  t.after(() => {
    if (previousAudioContext) globalThis.AudioContext = previousAudioContext;
    else delete globalThis.AudioContext;
    globalThis.fetch = previousFetch;
  });
  return { contexts, requests };
}

test('a paused engine waits for explicit recovery and stays quiet after Stop', async t => {
  const instances = mockAudio(t);
  const sound = createSound();
  sound.loopEngine();
  const [engine] = instances;
  assert.equal(engine.loop, true);
  assert.equal(engine.paused, false);
  await Promise.resolve();

  engine.blocked = true;
  engine.pause();
  assert.equal(engine.attempts, 1);
  sound.loopEngine();
  assert.equal(engine.attempts, 2);
  await Promise.resolve();
  engine.blocked = false;
  sound.loopEngine();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(engine.paused, false);
  assert.equal(instances.length, 1);

  sound.stopAll();
  assert.equal(engine.paused, true);
  assert.equal(engine.attempts, 3);
  sound.loopEngine();
  assert.equal(engine.paused, false);
  assert.equal(engine.attempts, 4);
  assert.equal(instances.length, 1);
});

test('preloaded Web Audio plays the whistle once', async t => {
  const { contexts, requests } = mockWebAudio(t);
  const sound = createSound();
  const playback = sound.play('whistle', 'whistle');
  await new Promise(resolve => setImmediate(resolve));
  const [context] = contexts;
  const [whistle] = context.sources;

  assert.ok(requests.some(url => url.includes('whistle.mp3')));
  assert.equal(whistle.loop, false);
  assert.equal(whistle.started, true);
  whistle.onended();
  await playback;
});

test('the engine loops on one Web Audio source and resumes after interruption', async t => {
  const { contexts } = mockWebAudio(t);
  const sound = createSound();
  const playback = sound.play('train', 'engine');
  await new Promise(resolve => setImmediate(resolve));
  const [context] = contexts;
  const [engine] = context.sources;

  assert.equal(engine.loop, true);
  context.state = 'suspended';
  sound.loopEngine();
  await Promise.resolve();
  assert.equal(context.resumeCalls, 2);
  assert.equal(context.sources.length, 1);

  sound.stopAll();
  await playback;
  assert.equal(engine.stopped, true);
});

test('returning to the PWA rebuilds a stale running context and reuses the decoded clips', async t => {
  const { contexts, requests } = mockWebAudio(t);
  const sound = createSound();
  const playback = sound.play('train', 'engine');
  await new Promise(resolve => setImmediate(resolve));
  const [previousContext] = contexts;
  const [previousEngine] = previousContext.sources;
  assert.equal(previousContext.state, 'running');

  sound.pause();
  sound.pause();
  await playback;
  assert.equal(previousEngine.stopped, true);
  assert.equal(previousContext.state, 'closed');
  assert.equal(contexts.length, 1);

  sound.loopEngine();
  await new Promise(resolve => setImmediate(resolve));
  const [, currentContext] = contexts;
  const [engine] = currentContext.sources;
  assert.equal(engine.started, true);
  assert.equal(engine.loop, true);
  assert.equal(engine.buffer, previousEngine.buffer);
  assert.equal(requests.filter(url => url.includes('train.mp3')).length, 1);

  const whistle = sound.play('whistle', 'whistle');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(currentContext.sources[1].started, true);
  sound.stopAll();
  await whistle;
  assert.equal(engine.stopped, true);
  assert.equal(currentContext.state, 'running');
});

test('a tap can start the engine if foreground playback is waiting for permission', async t => {
  const { contexts } = mockWebAudio(t);
  const sound = createSound();
  const [context] = contexts;
  const resume = context.resume.bind(context);
  let finishFirstResume;
  context.resume = () => new Promise(resolve => { finishFirstResume = resolve; });

  sound.loopEngine();
  context.resume = resume;
  sound.loopEngine();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(context.sources.length, 1);
  assert.equal(context.sources[0].started, true);

  finishFirstResume();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(context.sources.length, 1);
  sound.stopAll();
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

test('the native train loop stops for stations, pauses and screen changes', t => {
  const instances = mockAudio(t);
  const commands = [];
  const gameAudio = { postMessage: command => commands.push(command) };
  globalThis.__BOOBABA_NATIVE__ = true;
  globalThis.webkit = { messageHandlers: { gameAudio } };
  t.after(() => {
    delete globalThis.__BOOBABA_NATIVE__;
    delete globalThis.webkit;
  });

  const sound = createSound();
  sound.loopEngine();
  sound.stop('engine');
  sound.loopEngine();
  sound.pause();
  sound.loopEngine();
  sound.stopAll();
  const train = { action: 'play', name: 'train', channel: 'engine' };
  assert.deepEqual(commands, [
    train, { action: 'stop', channel: 'engine' },
    train, { action: 'stopAll' },
    train, { action: 'stopAll' },
  ]);
  assert.equal(instances.length, 0);
});

test('the native app uses bundled media playback instead of fetching audio', async t => {
  const instances = mockAudio(t);
  const { contexts, requests } = mockWebAudio(t);
  globalThis.__BOOBABA_NATIVE__ = true;
  t.after(() => { delete globalThis.__BOOBABA_NATIVE__; });

  const sound = createSound();
  const playback = sound.play('whistle', 'whistle');

  assert.equal(contexts.length, 0);
  assert.equal(requests.length, 0);
  assert.match(instances[0].src, /whistle\.mp3/);
  instances[0].dispatchEvent(new Event('ended'));
  await playback;
});
