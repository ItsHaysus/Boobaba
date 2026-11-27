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
  const rideLabel = document.querySelector('#ride-label');
  const undoButton = document.querySelector('#undo-button');
  const clearButton = document.querySelector('#clear-button');
  const soundToggle = document.querySelector('#sound-toggle');
  const soundIcon = document.querySelector('#sound-icon');
  const stationAnimal = document.querySelector('#station-animal');
  const stationSign = document.querySelector('#station-sign');
  const scene = document.querySelector('#scene');
  const builtPieces = document.querySelector('#built-pieces');
  const animalPicker = document.querySelector('#animal-picker');
  const animalButtons = [...animalPicker.querySelectorAll('button')];
  const animals = [
    { name: 'Bear', icon: '🐻' }, { name: 'Rabbit', icon: '🐰' },
    { name: 'Fox', icon: '🦊' }, { name: 'Panda', icon: '🐼' },
    { name: 'Frog', icon: '🐸' }, { name: 'Cat', icon: '🐱' },
  ];
  let mode = 'go';
  let moving = false;
  let soundsOn = true;
  let stationFriend = animals[0];
  let rideTimer;
  let audioContext;

  function playTone(frequency, duration = 0.12, type = 'sine', volume = 0.045) {
    if (!soundsOn) return;
    try {
      // iOS Web Audio uses the ringer's mute setting unless the page requests media playback.
      if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
        navigator.audioSession.type = 'playback';
      }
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
    rideLabel.textContent = moving ? 'Stop' : 'Ride!';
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
    if (mode === 'go') showAnimalMatch();
    else buildMessage.textContent = 'You made it! Try a different track.';
    playTone(660, 0.22, 'sine', 0.05);
    window.setTimeout(() => playTone(790, 0.28, 'sine', 0.045), 150);
  }

  function showAnimalMatch() {
    const choices = animals.filter(animal => animal !== stationFriend);
    const buttons = animalButtons.map(() => choices.splice(Math.floor(Math.random() * choices.length), 1)[0]);
    stationFriend = buttons[Math.floor(Math.random() * buttons.length)];
    stationAnimal.textContent = stationFriend.icon;
    stationSign.textContent = stationFriend.name.toUpperCase();
    gameMessage.textContent = 'Find the matching animal!';
    animalButtons.forEach((button, index) => {
      const { name, icon } = buttons[index];
      button.textContent = icon;
      button.setAttribute('aria-label', name);
      button.value = name;
    });
    animalPicker.hidden = false;
  }

  function beginRide() {
    if (mode === 'build' && !builtPieces.childElementCount) return;
    animalPicker.hidden = true;
    setMoving(true);
    if (mode === 'build') buildMessage.textContent = 'Here we go! Choo-choo!';
    rideTimer = window.setTimeout(trainArrived, 3900);
  }

  function toggleRide() {
    if (!moving) {
      beginRide();
      return;
    }
    setMoving(false);
    if (mode === 'build') updateTrackControls();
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
    animalPicker.hidden = true;
    updateTrackControls();
    train.classList.remove('returning');
  }

  function updateTrackControls() {
    const count = builtPieces.childElementCount;
    rideButton.disabled = undoButton.disabled = clearButton.disabled = count === 0;
    train.disabled = mode === 'build' && count === 0;
    buildMessage.textContent = count
      ? `${count} of 8 pieces. ${count === 8 ? 'Ready to ride!' : 'Add more or ride!'}`
      : 'Tap a piece to start your track!';
  }

  document.querySelectorAll('[data-mode]').forEach(button => {
    button.addEventListener('click', () => openMode(button.dataset.mode));
  });
  document.querySelector('#back-button').addEventListener('click', () => {
    setMoving(false);
    gameScreen.hidden = true;
    homeScreen.hidden = false;
  });
  goButton.addEventListener('click', toggleRide);
  train.addEventListener('click', toggleRide);
  document.querySelector('#whistle-button').addEventListener('click', () => {
    playTone(740, 0.28, 'sine', 0.05);
    window.setTimeout(() => playTone(550, 0.25, 'sine', 0.04), 180);
    scene.classList.remove('whistling');
    void scene.offsetWidth;
    scene.classList.add('whistling');
  });
  animalButtons.forEach(button => {
    button.addEventListener('click', () => {
      if (button.value !== stationFriend.name) {
        gameMessage.textContent = `Look for the ${stationFriend.name.toLowerCase()}!`;
        return;
      }
      animalPicker.hidden = true;
      stationSign.textContent = 'ALL ABOARD!';
      gameMessage.textContent = `${stationFriend.name} says hello! Go again?`;
      playTone(880, 0.3, 'sine', 0.045);
      goButton.focus();
    });
  });
  document.querySelectorAll('[data-piece]').forEach(button => {
    button.addEventListener('click', () => {
      if (builtPieces.childElementCount >= 8) return;
      if (moving) setMoving(false);
      const piece = document.createElement('span');
      piece.className = `track-piece ${button.dataset.piece}`;
      piece.textContent = button.dataset.piece === 'curve' ? '⌒' : button.dataset.piece === 'bridge' ? '🌉' : '';
      builtPieces.append(piece);
      updateTrackControls();
      playTone(440 + builtPieces.childElementCount * 25, 0.1);
    });
  });
  rideButton.addEventListener('click', toggleRide);
  undoButton.addEventListener('click', () => {
    setMoving(false);
    builtPieces.lastElementChild?.remove();
    updateTrackControls();
  });
  clearButton.addEventListener('click', () => {
    setMoving(false);
    builtPieces.replaceChildren();
    updateTrackControls();
  });
  soundToggle.addEventListener('click', () => {
    soundsOn = !soundsOn;
    soundToggle.setAttribute('aria-pressed', String(soundsOn));
    soundToggle.setAttribute('aria-label', soundsOn ? 'Turn sounds off' : 'Turn sounds on');
    soundIcon.textContent = soundsOn ? '🔊' : '🔇';
    if (soundsOn) playTone(520);
  });

  updateTrackControls();
})();
