const assetVersion = new URL(import.meta.url).search;
const clips = ['train', 'whistle', 'tap', 'arrival', 'all-aboard', 'bear', 'rabbit', 'fox', 'panda', 'frog', 'cat'];

function requestPlaybackAudioSession() {
  const session = globalThis.navigator?.audioSession;
  if (session && session.type !== 'playback') session.type = 'playback';
}

export function createSound() {
  if (globalThis.__BOOBABA_NATIVE__) {
    const handler = globalThis.webkit?.messageHandlers?.gameAudio;
    return handler ? createNativeSound(handler) : createMediaSound();
  }

  const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AudioContext) return createMediaSound();

  const contextOptions = { latencyHint: 'interactive' };
  let context = new AudioContext(contextOptions);
  const buffers = new Map();
  const players = new Map();

  function loadBuffer(name, decoder) {
    if (!buffers.has(name)) {
      const buffer = fetch(`./audio/${name}.mp3${assetVersion}`)
        .then(response => {
          if (!response.ok) throw new Error(`Audio request failed: ${response.status}`);
          return response.arrayBuffer();
        })
        .then(data => decoder.decodeAudioData(data))
        .catch(error => {
          buffers.delete(name);
          throw error;
        });
      buffers.set(name, buffer);
    }
    return buffers.get(name);
  }

  for (const clip of clips) {
    loadBuffer(clip, context).catch(error => {
      console.error(`Unable to preload audio clip "${clip}".`, error);
    });
  }

  function getPlayer(channel) {
    if (!players.has(channel)) players.set(channel, { loop: channel === 'engine', token: 0 });
    return players.get(channel);
  }

  function finish(player) {
    const resolve = player.resolve;
    player.resolve = undefined;
    player.token++;
    player.source?.disconnect();
    player.source = undefined;
    resolve?.();
  }

  function resumeContext(playbackContext) {
    return playbackContext.state === 'running' ? Promise.resolve() : playbackContext.resume();
  }

  function stop(channel) {
    const player = players.get(channel);
    if (!player) return;
    if (player.source) {
      player.source.onended = null;
      player.source.stop();
    }
    finish(player);
  }

  function stopAll() {
    for (const channel of players.keys()) stop(channel);
  }

  function pause() {
    stopAll();
    // WebKit can report a running context after an interruption even when it is silent.
    const interruptedContext = context;
    context = undefined;
    if (interruptedContext && interruptedContext.state !== 'closed') {
      interruptedContext.close().catch(error => console.error('Unable to close audio context.', error));
    }
  }

  function play(name, channel) {
    requestPlaybackAudioSession();
    if (context?.state === 'closed') pause();
    const playbackContext = context ??= new AudioContext(contextOptions);
    const player = getPlayer(channel);
    stop(channel);
    const token = player.token;
    return new Promise(resolve => {
      player.resolve = resolve;
      Promise.all([resumeContext(playbackContext), loadBuffer(name, playbackContext)]).then(([, buffer]) => {
        if (player.token !== token || !player.resolve) return;
        const source = playbackContext.createBufferSource();
        source.buffer = buffer;
        source.loop = player.loop;
        source.connect(playbackContext.destination);
        player.source = source;
        source.onended = () => {
          if (player.source !== source || player.token !== token) return;
          source.disconnect();
          player.source = undefined;
          finish(player);
        };
        source.start();
      }).catch(error => {
        if (player.token !== token || !player.resolve) return;
        console.error(`Unable to play audio clip "${name}".`, error);
        finish(player);
      });
    });
  }

  function loopEngine() {
    const player = players.get('engine');
    if (player?.source && context.state !== 'closed') {
      resumeContext(context).catch(error => console.error('Unable to resume audio playback.', error));
    } else {
      // A foreground event may have requested playback before a tap could unlock it.
      play('train', 'engine');
    }
  }

  return { play, loopEngine, stop, stopAll, pause };
}

function createNativeSound(handler) {
  async function send(request) {
    try {
      await handler.postMessage(request);
    } catch (error) {
      console.error('Unable to play bundled game audio.', error);
    }
  }

  const play = (name, channel) => send({ action: 'play', name, channel: name === 'tap' ? 'tap' : channel });
  const stop = channel => send({ action: 'stop', channel });
  const stopAll = () => send({ action: 'stopAll' });
  const loopEngine = () => play('train', 'engine');
  return { play, loopEngine, stop, stopAll, pause: stopAll };
}

function createMediaSound() {
  const players = new Map();

  function finish(player) {
    const resolve = player.resolve;
    player.resolve = undefined;
    player.starting = undefined;
    resolve?.();
  }

  function start(player) {
    if (!player.resolve || player.starting || !player.media.paused) return;
    const attempt = player.media.play();
    player.starting = attempt;
    attempt.then(() => {
      if (player.starting === attempt) player.starting = undefined;
    }, error => {
      if (player.starting !== attempt) return;
      player.starting = undefined;
      // Keep the engine ready to try again after an interruption or the next tap.
      const canRetry = error.name === 'NotAllowedError' || error.name === 'AbortError';
      if (player.media.loop && canRetry) return;
      if (!canRetry) player.name = undefined;
      finish(player);
    });
  }

  function getPlayer(channel) {
    if (players.has(channel)) return players.get(channel);

    // Reuse the media element so browsers can retain its permission to play.
    const media = new Audio();
    media.loop = channel === 'engine';
    const player = { media };
    players.set(channel, player);
    media.addEventListener('ended', () => finish(player));
    media.addEventListener('error', () => {
      player.name = undefined;
      finish(player);
    });
    return player;
  }

  function stop(channel) {
    const player = players.get(channel);
    if (!player) return;
    finish(player);
    player.media.pause();
    if (player.media.currentTime) player.media.currentTime = 0;
  }

  function stopAll() {
    for (const channel of players.keys()) stop(channel);
  }

  function play(name, channel) {
    requestPlaybackAudioSession();
    const player = getPlayer(channel);
    stop(channel);
    if (player.name !== name) {
      player.media.src = `./audio/${name}.mp3${assetVersion}`;
      player.name = name;
    }
    return new Promise(resolve => {
      player.resolve = resolve;
      start(player);
    });
  }

  function loopEngine() {
    const player = players.get('engine');
    if (player?.resolve) start(player);
    else play('train', 'engine');
  }

  return { play, loopEngine, stop, stopAll, pause: stopAll };
}
