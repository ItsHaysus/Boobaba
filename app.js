import { createSound } from './sound.js?v=1.1.0';
import { createTrack, drawTrack, trainPosition } from './track.js?v=1.1.0';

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
  const stationGreeting = document.querySelector('#station-greeting');
  const scene = document.querySelector('#scene');
  const trackCanvas = document.querySelector('#track');
  const trackContext = trackCanvas.getContext('2d');
  const animalPicker = document.querySelector('#animal-picker');
  const animalButtons = [...animalPicker.querySelectorAll('button')];
  const pieceButtons = [...document.querySelectorAll('[data-piece]')];
  const animals = [
    { name: 'Bear', icon: '🐻', greeting: "Hello! I'm Bear." },
    { name: 'Rabbit', icon: '🐰', greeting: "Hi there! I'm Rabbit." },
    { name: 'Fox', icon: '🦊', greeting: "Hello, friend! I'm Fox." },
    { name: 'Panda', icon: '🐼', greeting: "Hi! I'm Panda." },
    { name: 'Frog', icon: '🐸', greeting: "Hi there! I'm Frog." },
    { name: 'Cat', icon: '🐱', greeting: "Hello! I'm Cat." },
  ];
  const pieces = [];
  const pieceLimit = 8;
  const audio = createSound();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let mode = 'go';
  let moving = false;
  let soundsOn = true;
  let stationFriend = animals[0];
  let track;
  let progress = 0;
  let rideFrame;
  let lastFrame;

  function positionTrain() {
    const { x, y, angle } = trainPosition(track, progress);
    train.style.left = `${x}px`;
    train.style.top = `${y}px`;
    train.style.setProperty('--train-angle', `${angle}rad`);
  }

  function layoutTrack() {
    const { clientWidth: width, clientHeight: height } = scene;
    if (gameScreen.hidden || !width || !height) return;
    track = createTrack(width, height, mode === 'build' ? pieces : undefined);
    const scale = window.devicePixelRatio || 1;
    trackCanvas.width = Math.round(width * scale);
    trackCanvas.height = Math.round(height * scale);
    if (trackContext) {
      trackContext.setTransform(scale, 0, 0, scale, 0, 0);
      drawTrack(trackContext, track);
    }
    positionTrain();
  }
  new ResizeObserver(layoutTrack).observe(scene);

  function setMoving(nextMoving) {
    window.cancelAnimationFrame(rideFrame);
    moving = nextMoving;
    train.setAttribute('aria-label', moving ? 'Stop the train' : 'Start the train');
    goLabel.textContent = moving ? 'Stop' : 'Go!';
    rideLabel.textContent = moving ? 'Stop' : 'Ride!';
    gameMessage.textContent = moving ? 'Chugga, chugga, choo-choo!' : 'Tap the train!';
    if (moving) {
      lastFrame = performance.now();
      rideFrame = window.requestAnimationFrame(advanceRide);
      if (soundsOn && !reducedMotion.matches) audio.play('train', 'engine');
    } else {
      audio.stop('engine');
    }
  }

  function advanceRide(now) {
    const duration = mode === 'go' ? 3900 : Math.max(1100, track.length * 10);
    progress = reducedMotion.matches ? 1 : Math.min(1, progress + Math.max(0, now - lastFrame) / duration);
    lastFrame = now;
    positionTrain();
    if (progress === 1) trainArrived();
    else rideFrame = window.requestAnimationFrame(advanceRide);
  }

  function trainArrived() {
    setMoving(false);
    if (mode === 'go') showAnimalMatch();
    else buildMessage.textContent = 'You made it! Try a different track.';
    if (soundsOn) audio.tone(660);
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
    if (!track?.length) return;
    if (progress === 1) progress = 0;
    positionTrain();
    animalPicker.hidden = true;
    if (!stationGreeting.hidden) {
      stationSign.textContent = stationFriend.name.toUpperCase();
      stationGreeting.hidden = true;
      audio.stop('cue');
    }
    setMoving(true);
    if (mode === 'build') buildMessage.textContent = 'Here we go! Choo-choo!';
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
    resetGame();
  }

  function resetGame() {
    setMoving(false);
    audio.stopAll();
    progress = 0;
    pieces.length = 0;
    stationFriend = animals[0];
    stationAnimal.textContent = stationFriend.icon;
    stationSign.textContent = 'HELLO!';
    stationGreeting.hidden = true;
    animalPicker.hidden = true;
    scene.classList.remove('whistling');
    layoutTrack();
    updateTrackControls();
  }

  function updateTrackControls() {
    const count = pieces.length;
    rideButton.disabled = undoButton.disabled = clearButton.disabled = count === 0;
    train.disabled = mode === 'build' && count === 0;
    pieceButtons.forEach(button => { button.disabled = count === pieceLimit; });
    buildMessage.textContent = count
      ? `${count} of ${pieceLimit} pieces. ${count === pieceLimit ? 'Ready to ride!' : 'Add more or ride!'}`
      : 'Tap a piece to start your track!';
  }

  function trackEdited() {
    setMoving(false);
    progress = 0;
    layoutTrack();
    updateTrackControls();
  }

  document.querySelectorAll('[data-mode]').forEach(button => {
    button.addEventListener('click', () => openMode(button.dataset.mode));
  });
  document.querySelector('#back-button').addEventListener('click', () => {
    gameScreen.hidden = true;
    homeScreen.hidden = false;
    resetGame();
  });
  goButton.addEventListener('click', toggleRide);
  train.addEventListener('click', toggleRide);
  document.querySelector('#whistle-button').addEventListener('click', () => {
    if (soundsOn) audio.play('whistle');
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
      stationGreeting.textContent = stationFriend.greeting;
      stationGreeting.hidden = false;
      gameMessage.textContent = `${stationFriend.name} says hello! Go again?`;
      if (soundsOn) audio.play(stationFriend.name.toLowerCase());
      goButton.focus();
    });
  });
  pieceButtons.forEach(button => {
    button.addEventListener('click', () => {
      if (pieces.length >= pieceLimit) return;
      pieces.push(button.dataset.piece);
      trackEdited();
      if (soundsOn) audio.tone(440 + pieces.length * 25);
    });
  });
  rideButton.addEventListener('click', toggleRide);
  undoButton.addEventListener('click', () => {
    pieces.pop();
    trackEdited();
  });
  clearButton.addEventListener('click', () => {
    pieces.length = 0;
    trackEdited();
  });
  soundToggle.addEventListener('click', () => {
    soundsOn = !soundsOn;
    soundToggle.setAttribute('aria-pressed', String(soundsOn));
    soundToggle.setAttribute('aria-label', soundsOn ? 'Turn sounds off' : 'Turn sounds on');
    soundIcon.textContent = soundsOn ? '🔊' : '🔇';
    if (soundsOn) {
      if (moving && !reducedMotion.matches) audio.play('train', 'engine');
      else audio.tone(520);
    } else {
      audio.stopAll();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (moving) toggleRide();
    audio.stopAll();
  });

  updateTrackControls();
})();
