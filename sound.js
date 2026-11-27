export function createSound() {
  const clips = new Map();
  const playing = new Map();
  let context;

  function getContext() {
    if (!context) {
      // Use media playback in installed iOS apps, including when the ringer is muted.
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
    }
    if (context.state !== 'running') {
      context.resume().catch(error => console.warn('Boo-baba audio could not resume:', error));
    }
    return context;
  }

  function loadClip(name) {
    if (!clips.has(name)) {
      const clip = fetch(`./audio/${name}.mp3`)
        .then(response => {
          if (!response.ok) throw new Error(`Audio returned HTTP ${response.status}`);
          return response.arrayBuffer();
        })
        .then(data => context.decodeAudioData(data))
        .catch(error => {
          clips.delete(name);
          throw error;
        });
      clips.set(name, clip);
    }
    return clips.get(name);
  }

  function stop(channel) {
    const pending = playing.get(channel);
    playing.delete(channel);
    pending?.source?.stop();
  }

  function stopAll() {
    for (const channel of playing.keys()) stop(channel);
  }

  function startSource(channel, pending, source, output = context.destination) {
    source.connect(output);
    source.onended = () => {
      source.disconnect();
      if (output !== context.destination) output.disconnect();
      if (playing.get(channel) === pending) playing.delete(channel);
    };
    source.start();
    pending.source = source;
  }

  async function play(name, channel = 'cue') {
    stop(channel);
    const pending = {};
    playing.set(channel, pending);
    try {
      if (!getContext()) return;
      const buffer = await loadClip(name);
      if (playing.get(channel) !== pending) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = channel === 'engine';
      startSource(channel, pending, source);
    } catch (error) {
      console.warn(`Boo-baba could not play ${name}:`, error);
    } finally {
      if (!pending.source && playing.get(channel) === pending) playing.delete(channel);
    }
  }

  function tone(frequency) {
    const channel = 'feedback';
    stop(channel);
    try {
      if (!getContext()) return;
      const source = context.createOscillator();
      const gain = context.createGain();
      const end = context.currentTime + 0.16;
      source.frequency.value = frequency;
      gain.gain.setValueAtTime(0.045, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, end);
      gain.connect(context.destination);
      const pending = {};
      startSource(channel, pending, source, gain);
      playing.set(channel, pending);
      source.stop(end);
    } catch (error) {
      console.warn('Boo-baba feedback sound is unavailable:', error);
    }
  }

  return { play, stop, stopAll, tone };
}
