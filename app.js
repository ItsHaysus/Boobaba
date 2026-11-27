(() => {
  if (!document.documentElement.classList.contains('installed')) return;

  const app = document.querySelector('.app');
  const minimumWidth = 640;
  const minimumHeight = 360;
  new ResizeObserver(([{ contentRect: { width, height } }]) => {
    app.style.width = `${Math.max(minimumWidth, Math.min(width, 900))}px`;
    app.style.height = `${Math.max(minimumHeight, Math.min(height, 580))}px`;
    app.style.setProperty('--app-scale', Math.min(1, width / minimumWidth, height / minimumHeight));
  }).observe(document.body);

  const homeScreen = document.querySelector('#home-screen');
  const gameScreen = document.querySelector('#game-screen');
  const goControls = document.querySelector('#go-controls');
  const buildControls = document.querySelector('#build-controls');
  const train = document.querySelector('#train-button');
  const goButton = document.querySelector('#go-button');
  const goLabel = document.querySelector('#go-label');
  const gameTitle = document.querySelector('#game-title');
  const gameMessage = document.querySelector('#game-message');
  const buildMessage = document.querySelector('#build-message');
  const rideButton = document.querySelector('#ride-button');
  const soundToggle = document.querySelector('#sound-toggle');
  const soundIcon = document.querySelector('#sound-icon');
  const stationAnimal = document.querySelector('#station-animal');
  const stationSign = document.querySelector('#station-sign');
  const track = document.querySelector('#track');
  const scene = document.querySelector('#scene');
  const builtPieces = document.querySelector('#built-pieces');
  const animals = ['🐻', '🐰', '🦊', '🐼', '🐸', '🐱'];
  const stations = ['HELLO!', 'HAPPY!', 'WAVE!', 'YAY!', 'HI FRIEND!'];
  let mode = 'go';
  let moving = false;
  let soundsOn = true;
  let pieces = 0;
  let rideTimer;
  let audioContext;

  function playTone(frequency, duration = 0.12, type = 'sine', volume = 0.045) {
    if (!soundsOn) return;
    try {
      audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === 'suspended') audioContext.resume();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(volume, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + duration);
    } catch (error) {
      console.warn('Boo-baba sound is unavailable:', error);
    }
  }

  function chug() {
    playTone(190, 0.11, 'triangle', 0.035);
    window.setTimeout(() => playTone(150, 0.1, 'triangle', 0.03), 135);
  }

  function setMoving(nextMoving) {
    window.clearTimeout(rideTimer);
    rideTimer = undefined;
    if (nextMoving !== moving) {
      train.classList.toggle('returning', !nextMoving);
    }
    moving = nextMoving;
    train.classList.toggle('moving', moving);
    train.classList.toggle('rolling', moving);
    train.setAttribute('aria-label', moving ? 'Stop the train' : 'Start the train');
    goLabel.textContent = moving ? 'Stop' : 'Go!';
    gameMessage.textContent = moving ? 'Chugga, chugga, choo-choo!' : 'Tap the train!';
    if (moving) {
      chug();
      window.setTimeout(chug, 320);
      window.setTimeout(chug, 640);
    }
  }

  function trainArrived() {
    if (!moving) return;
    setMoving(false);
    stationAnimal.textContent = animals[Math.floor(Math.random() * animals.length)];
    stationSign.textContent = stations[Math.floor(Math.random() * stations.length)];
    gameMessage.textContent = 'A friend says hello!';
    playTone(660, 0.22, 'sine', 0.05);
    window.setTimeout(() => playTone(790, 0.28, 'sine', 0.045), 150);
  }

  function beginRide() {
    if (!moving) {
      setMoving(true);
      rideTimer = window.setTimeout(trainArrived, 3900);
    }
  }

  function openMode(selectedMode) {
    mode = selectedMode;
    homeScreen.hidden = true;
    gameScreen.hidden = false;
    const isBuild = mode === 'build';
    scene.classList.toggle('build-mode', isBuild);
    goControls.hidden = isBuild;
    buildControls.hidden = !isBuild;
    gameTitle.textContent = isBuild ? 'Build a track' : 'Tap to go!';
    setMoving(false);
    train.classList.remove('returning');
  }

  function clearTrack() {
    pieces = 0;
    track.dataset.pieces = '0';
    builtPieces.replaceChildren();
    rideButton.disabled = true;
    buildMessage.textContent = 'Tap a track piece to add it!';
  }

  document.querySelectorAll('[data-mode]').forEach(button => {
    button.addEventListener('click', () => openMode(button.dataset.mode));
  });
  document.querySelector('#back-button').addEventListener('click', () => {
    setMoving(false);
    gameScreen.hidden = true;
    homeScreen.hidden = false;
  });
  goButton.addEventListener('click', () => {
    if (moving) setMoving(false);
    else beginRide();
  });
  train.addEventListener('click', () => {
    if (moving) setMoving(false);
    else beginRide();
  });
  document.querySelector('#wave-button').addEventListener('click', () => {
    stationAnimal.textContent = animals[Math.floor(Math.random() * animals.length)];
    stationSign.textContent = stations[Math.floor(Math.random() * stations.length)];
    gameMessage.textContent = 'Hello, little friend!';
    playTone(730, 0.25, 'sine', 0.04);
  });
  document.querySelectorAll('[data-piece]').forEach(button => {
    button.addEventListener('click', () => {
      if (pieces >= 8) return;
      pieces += 1;
      track.dataset.pieces = String(pieces);
      const piece = document.createElement('span');
      piece.className = `track-piece ${button.dataset.piece}`;
      piece.textContent = button.dataset.piece === 'curve' ? '⌒' : button.dataset.piece === 'bridge' ? '🌉' : '';
      builtPieces.append(piece);
      rideButton.disabled = false;
      buildMessage.textContent = pieces >= 8 ? 'Your track is ready!' : 'More track! Or tap Ride!';
      playTone(440 + pieces * 25, 0.1);
    });
  });
  rideButton.addEventListener('click', () => {
    if (!pieces) return;
    buildMessage.textContent = 'Here we go! Choo-choo!';
    beginRide();
    window.setTimeout(() => {
      if (mode === 'build') buildMessage.textContent = 'That was fun! Add more track.';
    }, 4200);
  });
  document.querySelector('#clear-button').addEventListener('click', clearTrack);
  soundToggle.addEventListener('click', () => {
    soundsOn = !soundsOn;
    soundToggle.setAttribute('aria-pressed', String(soundsOn));
    soundToggle.setAttribute('aria-label', soundsOn ? 'Turn sounds off' : 'Turn sounds on');
    soundIcon.textContent = soundsOn ? '🔊' : '🔇';
    if (soundsOn) playTone(520);
  });

  clearTrack();
})();
