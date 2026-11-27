import { createSound } from './sound.js?v=1.2.13';
import { createTrack, drawTrack, trainPosition } from './track.js?v=1.2.13';

(() => {
  if (!document.documentElement.classList.contains('installed')) return;

  const app = document.querySelector('.app');
  const minimumWidth = 640;
  const minimumHeight = 360;
  new ResizeObserver(([{ contentRect: { width, height } }]) => {
    app.style.width = `${Math.max(minimumWidth, Math.min(width, 1200))}px`;
    app.style.height = `${Math.max(minimumHeight, Math.min(height, 720))}px`;
    app.style.setProperty('--app-scale', Math.min(1, width / minimumWidth, height / minimumHeight));
  }).observe(document.body);

  const homeScreen = document.querySelector('#home-screen');
  const gameScreen = document.querySelector('#game-screen');
  const goControls = document.querySelector('#go-controls');
  const buildControls = document.querySelector('#build-controls');
  const washControls = document.querySelector('#wash-controls');
  const train = document.querySelector('#train-button');
  const goButton = document.querySelector('#go-button');
  const goLabel = document.querySelector('#go-label');
  const gameTitle = document.querySelector('#game-title');
  const gameMessage = document.querySelector('#game-message');
  const buildMessage = document.querySelector('#build-message');
  const washMessage = document.querySelector('#wash-message');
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
  const washToolButtons = [...document.querySelectorAll('[data-wash-tool]')];
  const scrubButton = document.querySelector('[data-wash-tool="scrub"]');
  const washBubbles = document.querySelector('#wash-bubbles');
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
  const washStepLimit = 6;
  const audio = createSound();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = window.matchMedia('(orientation: portrait)');
  let appFocused = document.hasFocus();
  let mode = 'go';
  let activity = 'idle';
  let soundsOn = true;
  let stationFriend = animals[0];
  let track;
  let progress = 0;
  let direction = 1;
  let greeting;
  let rideFrame;
  let welcomeAnimationFrame;
  let washSteps = 0;
  let scrubGesture;
  let dryTimer;
  let lastFrame;

  function positionTrain() {
    if (mode === 'wash') {
      train.style.left = `${scene.clientWidth / 2}px`;
      train.style.top = `${scene.clientHeight * 0.72}px`;
      train.style.setProperty('--train-angle', '0rad');
      return;
    }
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
    if (trackContext && mode !== 'wash') {
      trackContext.setTransform(scale, 0, 0, scale, 0, 0);
      drawTrack(trackContext, track);
    }
    positionTrain();
  }
  new ResizeObserver(layoutTrack).observe(scene);

  function setDirection(nextDirection) {
    direction = nextDirection;
    train.classList.toggle('facing-left', direction === -1);
  }

  function setActivity(nextActivity) {
    activity = nextActivity;
    train.classList.toggle('rolling', activity === 'ride');
    const canStop = activity !== 'idle';
    train.setAttribute('aria-label', canStop ? 'Stop the train' : 'Start the train');
    goLabel.textContent = canStop ? 'Stop' : 'Go!';
    rideLabel.textContent = canStop ? 'Stop' : 'Ride!';
    if (activity !== 'ride') audio.stop('engine');
  }

  function recoverEngine() {
    if (activity === 'ride' && soundsOn && !reducedMotion.matches && appFocused && !document.hidden) {
      audio.loopEngine();
    }
  }

  function resumeGame() {
    if (!appFocused || document.hidden || (activity !== 'ride' && activity !== 'greeting')) return;
    if (rideFrame === undefined) {
      lastFrame = performance.now();
      rideFrame = window.requestAnimationFrame(advanceGame);
    }
    recoverEngine();
  }

  function pauseGame() {
    window.cancelAnimationFrame(rideFrame);
    rideFrame = undefined;
    audio.stopAll();
  }

  function advanceGame(now) {
    const elapsed = Math.min(150, Math.max(0, now - lastFrame));
    lastFrame = now;
    if (activity === 'ride') advanceRide(elapsed);
    else if (activity === 'greeting') {
      greeting.elapsed += elapsed;
      if ((greeting.finished && greeting.elapsed >= 1800) || greeting.elapsed >= 6000) beginRide();
    }
    rideFrame = activity === 'ride' || activity === 'greeting'
      ? window.requestAnimationFrame(advanceGame)
      : undefined;
  }

  function advanceRide(elapsed) {
    const minimumDuration = mode === 'go' ? 5600 : 1600;
    const duration = reducedMotion.matches ? 1200 : Math.max(minimumDuration, track.length * 16);
    progress = Math.min(1, Math.max(0, progress + direction * elapsed / duration));
    const reachedEnd = direction === 1 ? progress === 1 : progress === 0;
    if (!reducedMotion.matches || reachedEnd) positionTrain();
    if (!reachedEnd) return;

    if (mode === 'go' && direction === 1) {
      setActivity('match');
      showAnimalMatch();
      if (soundsOn) audio.play('arrival', 'feedback');
    } else {
      setDirection(-direction);
    }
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
    if (progress === 0 || progress === 1) setDirection(progress === 0 ? 1 : -1);
    greeting = undefined;
    animalPicker.hidden = true;
    if (!stationGreeting.hidden) {
      stationSign.textContent = stationFriend.name.toUpperCase();
      stationGreeting.hidden = true;
      audio.stop('voice');
    }
    setActivity('ride');
    gameMessage.textContent = 'Chugga, chugga, choo-choo!';
    if (mode === 'build') buildMessage.textContent = 'Here we go! Choo-choo!';
    resumeGame();
  }

  function toggleRide() {
    if (activity === 'idle') {
      if (soundsOn) audio.play('tap', 'feedback');
      beginRide();
      return;
    }
    stopRide();
    if (mode === 'build') updateTrackControls();
  }

  function stopRide() {
    setActivity('idle');
    window.cancelAnimationFrame(rideFrame);
    rideFrame = undefined;
    greeting = undefined;
    audio.stop('voice');
    animalPicker.hidden = true;
    gameMessage.textContent = 'Tap the train!';
  }

  function openMode(selectedMode) {
    mode = selectedMode;
    homeScreen.hidden = true;
    gameScreen.hidden = false;
    const isBuild = mode === 'build';
    const isWash = mode === 'wash';
    scene.classList.toggle('build-mode', isBuild);
    scene.classList.toggle('wash-mode', isWash);
    goControls.hidden = isBuild || isWash;
    buildControls.hidden = !isBuild;
    washControls.hidden = !isWash;
    gameTitle.textContent = isBuild ? 'Build a track' : isWash ? 'Train Wash!' : 'Tap to go!';
    resetGame();
  }

  function resetGame() {
    stopRide();
    audio.stopAll();
    progress = 0;
    setDirection(1);
    pieces.length = 0;
    stationFriend = animals[0];
    stationAnimal.textContent = stationFriend.icon;
    stationSign.textContent = 'HELLO!';
    stationGreeting.hidden = true;
    scene.classList.remove('whistling');
    window.clearTimeout(dryTimer);
    washBubbles.replaceChildren();
    selectScrub(false);
    scene.classList.remove('wash-clean', 'wash-wet');
    washSteps = 0;
    scene.style.setProperty('--wash-cleanliness', '0');
    washMessage.textContent = 'Pick Scrub and swipe the train!';
    layoutTrack();
    updateTrackControls();
  }

  function updateTrackControls() {
    const count = pieces.length;
    rideButton.disabled = undoButton.disabled = clearButton.disabled = count === 0;
    train.disabled = mode === 'wash' || (mode === 'build' && count === 0);
    train.setAttribute('aria-label', mode === 'wash' ? 'Train being washed' : activity !== 'idle' ? 'Stop the train' : 'Start the train');
    pieceButtons.forEach(button => { button.disabled = count === pieceLimit; });
    buildMessage.textContent = count
      ? `${count} of ${pieceLimit} pieces. ${count === pieceLimit ? 'Ready to ride!' : 'Add more or ride!'}`
      : 'Tap a piece to start your track!';
  }

  function stopScrub() {
    if (scrubGesture && scene.hasPointerCapture(scrubGesture.id)) {
      scene.releasePointerCapture(scrubGesture.id);
    }
    scrubGesture = undefined;
    scene.classList.remove('scrubbing');
  }

  function selectScrub(selected) {
    stopScrub();
    scrubButton.setAttribute('aria-pressed', String(selected));
    scene.classList.toggle('scrub-selected', selected);
  }

  function showWashBubbles() {
    if (washSteps === washStepLimit) {
      washSteps = 0;
      scene.style.setProperty('--wash-cleanliness', '0');
      scene.classList.remove('wash-clean');
    }
    const bubbles = Array.from({ length: 36 }, () => document.createElement('span'));
    washBubbles.replaceChildren(...bubbles);
    washMessage.textContent = 'Pick Scrub and swipe the train!';
  }

  function rinseTrain() {
    washBubbles.replaceChildren();
    scene.classList.add('wash-wet');
    washMessage.textContent = 'Drip, drop! The train is drying.';
    window.clearTimeout(dryTimer);
    dryTimer = window.setTimeout(() => {
      scene.classList.remove('wash-wet');
      if (!scene.classList.contains('scrub-selected')) {
        washMessage.textContent = washSteps === washStepLimit ? 'All clean! Tap Bubbles to wash again.' : 'Pick Scrub and swipe the train!';
      }
    }, 5000);
  }

  function scrubTrain(event) {
    if (scrubGesture?.id !== event.pointerId) return;
    const rect = train.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) {
      scrubGesture.previous = undefined;
      scene.classList.remove('scrubbing');
      return;
    }
    const sideways = portrait.matches;
    train.style.setProperty('--sponge-x', `${(sideways ? y : x) * 100}%`);
    train.style.setProperty('--sponge-y', `${(sideways ? 1 - x : y) * 100}%`);
    scene.classList.add('scrubbing');
    const previous = scrubGesture.previous;
    scrubGesture.previous = { x, y };
    if (!previous || washSteps === washStepLimit) return;

    scrubGesture.distance += Math.hypot(x - previous.x, y - previous.y);
    const steps = Math.floor(scrubGesture.distance / 0.22);
    if (!steps) return;
    scrubGesture.distance -= steps * 0.22;
    washSteps = Math.min(washStepLimit, washSteps + steps);
    scene.style.setProperty('--wash-cleanliness', String(washSteps / washStepLimit));
    scene.classList.toggle('wash-clean', washSteps === washStepLimit);
    washMessage.textContent = washSteps === washStepLimit
      ? 'All clean! Time to rinse.'
      : 'Keep swiping!';
    if (soundsOn) audio.play(washSteps === washStepLimit ? 'arrival' : 'tap', 'feedback');
  }

  function trackEdited() {
    stopRide();
    progress = 0;
    setDirection(1);
    layoutTrack();
    updateTrackControls();
  }

  document.querySelectorAll('[data-mode]').forEach(button => {
    button.addEventListener('click', () => openMode(button.dataset.mode));
  });
  const welcomeTrain = document.querySelector('#welcome-train');
  welcomeTrain.addEventListener('click', () => {
    cancelAnimationFrame(welcomeAnimationFrame);
    welcomeTrain.classList.remove('animating');
    welcomeAnimationFrame = requestAnimationFrame(() => welcomeTrain.classList.add('animating'));
    if (soundsOn) audio.play('whistle', 'whistle');
  });
  welcomeTrain.addEventListener('contextmenu', event => event.preventDefault());
  welcomeTrain.addEventListener('dragstart', event => event.preventDefault());
  document.querySelector('#back-button').addEventListener('click', () => {
    gameScreen.hidden = true;
    homeScreen.hidden = false;
    resetGame();
  });
  goButton.addEventListener('click', toggleRide);
  train.addEventListener('click', toggleRide);
  document.querySelector('#whistle-button').addEventListener('click', () => {
    if (soundsOn) audio.play('whistle', 'whistle');
    scene.classList.remove('whistling');
    void scene.offsetWidth;
    scene.classList.add('whistling');
  });
  animalButtons.forEach(button => {
    button.addEventListener('click', () => {
      if (activity !== 'match') return;
      if (button.value !== stationFriend.name) {
        gameMessage.textContent = `Look for the ${stationFriend.name.toLowerCase()}!`;
        return;
      }
      animalPicker.hidden = true;
      stationSign.textContent = 'ALL ABOARD!';
      stationGreeting.textContent = stationFriend.greeting;
      stationGreeting.hidden = false;
      gameMessage.textContent = `${stationFriend.name} says hello!`;
      setActivity('greeting');
      const round = { elapsed: 0, finished: !soundsOn };
      greeting = round;
      if (soundsOn) {
        audio.play(stationFriend.name.toLowerCase(), 'voice').then(() => { round.finished = true; });
      }
      resumeGame();
      goButton.focus();
    });
  });
  pieceButtons.forEach(button => {
    button.addEventListener('click', () => {
      if (pieces.length >= pieceLimit) return;
      pieces.push(button.dataset.piece);
      trackEdited();
      if (soundsOn) audio.play('tap', 'feedback');
    });
  });
  washToolButtons.forEach(button => {
    button.addEventListener('click', () => {
      const tool = button.dataset.washTool;
      selectScrub(tool === 'scrub');
      if (tool === 'bubbles') showWashBubbles();
      else if (tool === 'rinse') rinseTrain();
      else washMessage.textContent = washSteps === washStepLimit ? 'All clean! Time to rinse.' : 'Swipe the sponge over the train!';
      if (soundsOn) audio.play('tap', 'feedback');
    });
  });
  scene.addEventListener('pointerdown', event => {
    if (!scene.classList.contains('scrub-selected') || scrubGesture || event.button !== 0) return;
    scrubGesture = { id: event.pointerId, distance: 0 };
    scene.setPointerCapture(event.pointerId);
    scrubTrain(event);
  });
  scene.addEventListener('pointermove', scrubTrain);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    scene.addEventListener(type, event => {
      if (scrubGesture?.id === event.pointerId) stopScrub();
    });
  }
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
      if (activity === 'ride') recoverEngine();
      else audio.play('tap', 'feedback');
    } else {
      audio.stopAll();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !document.hasFocus()) {
      appFocused = false;
      pauseGame();
    } else {
      appFocused = true;
      resumeGame();
    }
  });
  window.addEventListener('blur', () => {
    appFocused = false;
    pauseGame();
  });
  window.addEventListener('pagehide', () => {
    appFocused = false;
    pauseGame();
  });
  window.addEventListener('pageshow', () => {
    appFocused = !document.hidden && document.hasFocus();
    if (appFocused) resumeGame();
  });
  window.addEventListener('focus', () => {
    appFocused = true;
    resumeGame();
  });
  document.addEventListener('click', recoverEngine, { capture: true });
  navigator.audioSession?.addEventListener('statechange', () => {
    if (navigator.audioSession.state === 'interrupted') pauseGame();
    else {
      appFocused = !document.hidden && document.hasFocus();
      if (appFocused) resumeGame();
    }
  });

  updateTrackControls();
})();
