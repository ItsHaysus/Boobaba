const assetVersion = new URL(import.meta.url).search;

export function createSound() {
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
