const assetVersion = new URL(import.meta.url).search;
const clips = ['train', 'whistle', 'tap', 'arrival', 'bear', 'rabbit', 'fox', 'panda', 'frog', 'cat'];

function requestPlaybackAudioSession() {
  const session = globalThis.navigator?.audioSession;
  if (session && session.type !== 'playback') session.type = 'playback';
}

export function createSound() {
  const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AudioContext) return createMediaSound();

  const context = new AudioContext({ latencyHint: 'interactive' });
  const buffers = new Map();
  const players = new Map();

  function loadBuffer(name) {
    if (!buffers.has(name)) {
      const buffer = fetch(`./audio/${name}.mp3${assetVersion}`)
        .then(response => {
          if (!response.ok) throw new Error(`Audio request failed: ${response.status}`);
          return response.arrayBuffer();
        })
        .then(data => context.decodeAudioData(data));
      buffers.set(name, buffer);
    }
    return buffers.get(name);
  }

  for (const clip of clips) {
    loadBuffer(clip).catch(error => {
      console.error(`Unable to preload audio clip "${clip}".`, error);
      buffers.delete(clip);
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

  function resumeContext() {
    return context.state === 'running' ? Promise.resolve() : context.resume();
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

  function play(name, channel) {
    requestPlaybackAudioSession();
    const player = getPlayer(channel);
    stop(channel);
    const token = player.token;
    player.resolve = undefined;
    return new Promise(resolve => {
      player.resolve = resolve;
      Promise.all([resumeContext(), loadBuffer(name)]).then(([, buffer]) => {
        if (player.token !== token || !player.resolve) return;
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = player.loop;
        source.connect(context.destination);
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
    if (player?.resolve) {
      resumeContext().catch(error => console.error('Unable to resume audio playback.', error));
    } else {
      play('train', 'engine');
    }
  }

  return { play, loopEngine, stop, stopAll };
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
    if (media.loop) {
      media.addEventListener('pause', () => {
        if (!document.hidden && navigator.audioSession?.state !== 'interrupted') start(player);
      });
    }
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

  return { play, loopEngine, stop, stopAll };
}
