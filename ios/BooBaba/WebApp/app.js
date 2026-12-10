import { animals, createAlbum } from './album.js?v=1.2.23';
import { createJigsaw } from './jigsaw-view.js?v=1.2.23';
import { createSound } from './sound.js?v=1.2.23';
import { drawInfiniteTrack } from './track.js?v=1.2.23';

const assetVersion = new URL(import.meta.url).search;

function animalPortrait(name) {
  return `./art/animals/${name.toLowerCase()}.webp${assetVersion}`;
}

function createAnimalPortrait(name) {
  const portrait = document.createElement('img');
  portrait.src = animalPortrait(name);
  portrait.alt = '';
  portrait.draggable = false;
  portrait.className = 'animal-portrait';
  return portrait;
}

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
  const welcomeTrain = document.querySelector('#welcome-train');
  const albumScreen = document.querySelector('#album-screen');
  const albumButton = document.querySelector('#album-button');
  const albumBack = document.querySelector('#album-back');
  const postcards = document.querySelector('#postcards');
  const albumEmpty = document.querySelector('#album-empty');
  const albumGreeting = document.querySelector('#album-greeting');
  const jigsawScreen = document.querySelector('#jigsaw-screen');
  const gameScreen = document.querySelector('#game-screen');
  const gameBack = document.querySelector('#back-button');
  const goControls = document.querySelector('#go-controls');
  const washControls = document.querySelector('#wash-controls');
  const train = document.querySelector('#train-button');
  const goButton = document.querySelector('#go-button');
  const goLabel = document.querySelector('#go-label');
  const gameTitle = document.querySelector('#game-title');
  const gameMessage = document.querySelector('#game-message');
  const washMessage = document.querySelector('#wash-message');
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
  const washToolButtons = [...document.querySelectorAll('[data-wash-tool]')];
  const scrubButton = document.querySelector('[data-wash-tool="scrub"]');
  const washBubbles = document.querySelector('#wash-bubbles');
  const washStepLimit = 6;
  const minWhistleInterval = 5000;
  const maxWhistleInterval = 15000;
  const minHouseGap = 2000;
  const maxHouseGap = 4000;
  const audio = createSound();
  const album = createAlbum();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = window.matchMedia('(orientation: portrait)');
  const showJigsawSelection = createJigsaw(jigsawScreen, {
    sideways: portrait,
    onComplete: album.awardCompletion,
    onHome: () => {
      jigsawScreen.hidden = true;
      homeScreen.hidden = false;
      homeScreen.querySelector('[data-mode="jigsaw"]').focus();
    },
  });
  let appFocused = document.hasFocus();
  let mode = 'go';
  let activity = 'idle';
  let soundsOn = true;
  let stationFriend = animals[0];
  let greeting;
  let rideFrame;
  let welcomeAnimationFrame;
  let washSteps = 0;
  let washRewarded = false;
  let scrubGesture;
  let dryTimer;
  let lastFrame;
  let worldDistance = 0;
  let stationDistance;
  let stationStopOffset = 0;
  let departingHouse;
  let whistleTimer;

  function positionTrain() {
    if (mode === 'go') {
      train.style.left = `${scene.clientWidth * 0.22}px`;
      train.style.top = `${scene.clientHeight - 50}px`;
      train.style.setProperty('--train-angle', '0rad');
      return;
    }
    if (mode === 'wash') {
      train.style.left = `${scene.clientWidth / 2}px`;
      train.style.top = `${scene.clientHeight * 0.72}px`;
      train.style.setProperty('--train-angle', '0rad');
      return;
    }
  }

  function positionStation() {
    if (mode !== 'go' || stationDistance === undefined) return;
    const trainX = scene.clientWidth * 0.22;
    station.style.left = `${trainX + stationStopOffset + stationDistance - worldDistance}px`;
    station.style.right = 'auto';
    if (departingHouse) {
      const { element, startX, startDistance } = departingHouse;
      const left = startX - (worldDistance - startDistance);
      if (left < -element.offsetWidth) removeDepartingHouse();
      else element.style.left = `${left}px`;
    }
  }

  function renderTrack(width, height) {
    if (!trackContext || mode === 'wash') return;
    trackContext.clearRect(0, 0, width, height);
    drawInfiniteTrack(trackContext, width, height, worldDistance);
  }

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function goSpeed() {
    return reducedMotion.matches ? 0.25 : 0.065;
  }

  function prepareNextHouse() {
    const width = scene.clientWidth;
    if (!width) return;
    stationStopOffset = train.offsetWidth / 2 + 8;
    const stopX = width * 0.22 + stationStopOffset;
    stationDistance = worldDistance + width * 0.4 + randomBetween(minHouseGap, maxHouseGap) * goSpeed();
    stationFriend = animals[Math.floor(Math.random() * animals.length)];
    stationAnimal.src = animalPortrait(stationFriend.name);
    stationSign.textContent = 'HELLO!';
    stationGreeting.hidden = true;
    positionStation();
  }

  function removeDepartingHouse() {
    departingHouse?.element.remove();
    departingHouse = undefined;
  }

  function keepDepartingHouse() {
    removeDepartingHouse();
    const element = station.cloneNode(true);
    element.removeAttribute('id');
    element.removeAttribute('aria-live');
    element.setAttribute('aria-hidden', 'true');
    element.querySelectorAll('[id]').forEach(child => child.removeAttribute('id'));
    scene.append(element);
    departingHouse = { element, startX: station.offsetLeft, startDistance: worldDistance };
  }

  function canScheduleWhistle() {
    return mode === 'go' && activity !== 'greeting' && !gameScreen.hidden && soundsOn && appFocused && !document.hidden;
  }

  function cancelWhistleTimer() {
    window.clearTimeout(whistleTimer);
    whistleTimer = undefined;
  }

  function scheduleWhistle() {
    if (whistleTimer !== undefined || !canScheduleWhistle()) return;
    const delay = randomBetween(minWhistleInterval, maxWhistleInterval);
    whistleTimer = window.setTimeout(() => {
      whistleTimer = undefined;
      if (canScheduleWhistle()) playWhistle();
    }, delay);
  }

  function playWhistle() {
    if (soundsOn) audio.play('whistle', 'whistle');
    scene.classList.remove('whistling');
    void scene.offsetWidth;
    scene.classList.add('whistling');
    cancelWhistleTimer();
    scheduleWhistle();
  }

  function layoutTrack() {
    const { clientWidth: width, clientHeight: height } = scene;
    if (gameScreen.hidden || !width || !height) return;
    const scale = window.devicePixelRatio || 1;
    trackCanvas.width = Math.round(width * scale);
    trackCanvas.height = Math.round(height * scale);
    if (trackContext && mode !== 'wash') {
      trackContext.setTransform(scale, 0, 0, scale, 0, 0);
      renderTrack(width, height);
    }
    positionTrain();
    if (mode === 'go') {
      if (stationDistance === undefined) prepareNextHouse();
      else positionStation();
    } else {
      station.style.removeProperty('left');
      station.style.removeProperty('right');
    }
  }
  new ResizeObserver(layoutTrack).observe(scene);

  function setActivity(nextActivity) {
    activity = nextActivity;
    train.classList.toggle('rolling', activity === 'ride');
    scene.classList.toggle('greeting', activity === 'greeting');
    const canStop = activity === 'ride';
    train.setAttribute('aria-label', mode === 'wash' ? 'Train being washed' : canStop ? 'Stop the train' : 'Train waiting for Go');
    train.disabled = mode === 'wash' || !canStop;
    goLabel.textContent = canStop ? 'Stop' : 'Go!';
    if (activity !== 'ride') audio.stop('engine');
  }

  function recoverEngine() {
    if (activity === 'ride' && soundsOn && !reducedMotion.matches && appFocused && !document.hidden) {
      audio.loopEngine();
    }
  }

  function resumeGame() {
    if (!appFocused || document.hidden) return;
    scene.classList.remove('motion-paused');
    scheduleWhistle();
    if (activity !== 'ride' && activity !== 'greeting') return;
    if (rideFrame === undefined) {
      lastFrame = performance.now();
      rideFrame = window.requestAnimationFrame(advanceGame);
    }
    recoverEngine();
  }

  function pauseGame() {
    scene.classList.add('motion-paused');
    window.cancelAnimationFrame(rideFrame);
    rideFrame = undefined;
    cancelWhistleTimer();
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
    if (mode === 'go') {
      worldDistance = Math.min(stationDistance, worldDistance + elapsed * goSpeed());
      positionStation();
      renderTrack(scene.clientWidth, scene.clientHeight);
      if (worldDistance >= stationDistance) {
        setActivity('match');
        showAnimalMatch();
        if (soundsOn) audio.play('arrival', 'feedback');
      }
    }
  }

  function showAnimalMatch() {
    const choices = [stationFriend];
    while (choices.length < animalButtons.length) {
      const choice = animals[Math.floor(Math.random() * animals.length)];
      if (!choices.includes(choice)) choices.push(choice);
    }
    for (let index = choices.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [choices[index], choices[swapIndex]] = [choices[swapIndex], choices[index]];
    }
    stationSign.textContent = stationFriend.name.toUpperCase();
    gameMessage.textContent = 'Find the matching animal!';
    animalButtons.forEach((button, index) => {
      const { name } = choices[index];
      button.replaceChildren(createAnimalPortrait(name));
      button.setAttribute('aria-label', name);
      button.value = name;
    });
    animalPicker.hidden = false;
  }

  function beginRide() {
    const leavingHouse = mode === 'go' && (activity === 'match' || activity === 'greeting');
    if (mode === 'go' && stationDistance === undefined) prepareNextHouse();
    if (mode === 'go' && stationDistance === undefined) return;
    greeting = undefined;
    animalPicker.hidden = true;
    if (!stationGreeting.hidden) {
      stationGreeting.hidden = true;
      audio.stop('voice');
    }
    if (leavingHouse) {
      keepDepartingHouse();
      prepareNextHouse();
    }
    setActivity('ride');
    gameMessage.textContent = mode === 'go' ? 'Chugga, chugga, choo-choo!' : gameMessage.textContent;
    resumeGame();
  }

  function toggleRide() {
    if (activity === 'ride') {
      stopRide();
    } else {
      if (soundsOn) audio.play('tap', 'feedback');
      beginRide();
    }
  }

  function stopRide() {
    setActivity('idle');
    window.cancelAnimationFrame(rideFrame);
    rideFrame = undefined;
    greeting = undefined;
    audio.stop('voice');
    animalPicker.hidden = true;
    gameMessage.textContent = mode === 'go' ? 'Press Go when you are ready!' : 'Tap the train!';
  }

  function openMode(selectedMode) {
    mode = selectedMode;
    resetWelcomeAnimation();
    homeScreen.hidden = true;
    if (mode === 'jigsaw') {
      gameScreen.hidden = true;
      jigsawScreen.hidden = false;
      showJigsawSelection();
      return;
    }
    gameScreen.hidden = false;
    const isWash = mode === 'wash';
    scene.classList.toggle('wash-mode', isWash);
    goControls.hidden = isWash;
    washControls.hidden = !isWash;
    gameTitle.textContent = isWash ? 'Train Wash!' : 'Tap to go!';
    resetGame();
    gameBack.focus();
  }

  function resetGame() {
    stopRide();
    audio.stopAll();
    cancelWhistleTimer();
    worldDistance = 0;
    stationDistance = undefined;
    stationStopOffset = 0;
    removeDepartingHouse();
    stationFriend = animals[0];
    stationAnimal.src = animalPortrait(stationFriend.name);
    stationSign.textContent = 'HELLO!';
    stationGreeting.hidden = true;
    station.style.removeProperty('left');
    station.style.removeProperty('right');
    scene.classList.remove('whistling');
    window.clearTimeout(dryTimer);
    washBubbles.replaceChildren();
    selectScrub(false);
    scene.classList.remove('wash-clean', 'wash-wet');
    washSteps = 0;
    washRewarded = false;
    scene.style.setProperty('--wash-cleanliness', '0');
    washMessage.textContent = 'Pick Scrub and swipe the train!';
    layoutTrack();
    scheduleWhistle();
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

  function showWashBubbles(focusFirst) {
    window.clearTimeout(dryTimer);
    scene.classList.remove('wash-wet');
    if (washRewarded) {
      washSteps = 0;
      washRewarded = false;
      scene.style.setProperty('--wash-cleanliness', '0');
      scene.classList.remove('wash-clean');
    }
    const bubbles = Array.from({ length: 36 }, (_, index) => {
      const bubble = document.createElement('button');
      bubble.type = 'button';
      bubble.setAttribute('aria-label', `Pop bubble ${index + 1}`);
      return bubble;
    });
    washBubbles.replaceChildren(...bubbles);
    if (focusFirst) bubbles[0].focus();
    washMessage.textContent = 'Pop the bubbles!';
  }

  function rinseTrain() {
    if (washSteps === washStepLimit && !washRewarded) {
      washRewarded = true;
      album.awardCompletion();
    }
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

  function resetWelcomeAnimation() {
    cancelAnimationFrame(welcomeAnimationFrame);
    welcomeTrain.classList.remove('animating');
  }

  document.querySelectorAll('[data-mode]').forEach(button => {
    button.addEventListener('click', () => openMode(button.dataset.mode));
  });
  albumButton.addEventListener('click', () => {
    audio.stopAll();
    resetWelcomeAnimation();
    const earned = album.postcards();
    postcards.replaceChildren(...earned.map(animal => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'postcard';
      button.setAttribute('aria-label', `Hear ${animal.name}'s greeting`);
      button.append(createAnimalPortrait(animal.name), animal.name);
      button.addEventListener('click', () => {
        albumGreeting.textContent = animal.greeting;
        if (soundsOn) audio.play(animal.name.toLowerCase(), 'voice');
      });
      return button;
    }));
    albumEmpty.hidden = earned.length > 0;
    albumGreeting.textContent = '';
    homeScreen.hidden = true;
    albumScreen.hidden = false;
    albumBack.focus();
  });
  albumBack.addEventListener('click', () => {
    audio.stop('voice');
    albumScreen.hidden = true;
    homeScreen.hidden = false;
    albumButton.focus();
  });
  welcomeTrain.addEventListener('click', () => {
    resetWelcomeAnimation();
    welcomeAnimationFrame = requestAnimationFrame(() => welcomeTrain.classList.add('animating'));
    if (soundsOn) audio.play('whistle', 'whistle');
  });
  welcomeTrain.addEventListener('contextmenu', event => event.preventDefault());
  welcomeTrain.addEventListener('dragstart', event => event.preventDefault());
  gameBack.addEventListener('click', () => {
    gameScreen.hidden = true;
    homeScreen.hidden = false;
    resetGame();
    homeScreen.querySelector(`[data-mode="${mode}"]`).focus();
  });
  goButton.addEventListener('click', toggleRide);
  train.addEventListener('click', () => {
    if (activity === 'ride') toggleRide();
  });
  document.querySelector('#whistle-button').addEventListener('click', () => {
    playWhistle();
  });
  animalButtons.forEach(button => {
    button.addEventListener('click', () => {
      if (activity !== 'match') return;
      if (button.value !== stationFriend.name) {
        gameMessage.textContent = `Look for the ${stationFriend.name.toLowerCase()}!`;
        return;
      }
      album.awardMatch(stationFriend.name, button.value);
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
  washToolButtons.forEach(button => {
    button.addEventListener('click', event => {
      const tool = button.dataset.washTool;
      selectScrub(tool === 'scrub');
      if (tool === 'bubbles') showWashBubbles(event.detail === 0);
      else if (tool === 'rinse') rinseTrain();
      else {
        washBubbles.replaceChildren();
        washMessage.textContent = washSteps === washStepLimit ? 'All clean! Time to rinse.' : 'Swipe the sponge over the train!';
      }
      if (soundsOn) audio.play('tap', 'feedback');
    });
  });
  washBubbles.addEventListener('click', event => {
    const bubble = event.target.closest('button');
    if (!bubble || bubble.disabled) return;
    const focused = document.activeElement === bubble;
    bubble.disabled = true;
    if (focused) {
      const next = washBubbles.querySelector('button:not(:disabled)');
      (next ?? washToolButtons[0]).focus();
    }
    if (soundsOn) audio.play('tap', 'feedback');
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
  soundToggle.addEventListener('click', () => {
    soundsOn = !soundsOn;
    soundToggle.setAttribute('aria-pressed', String(soundsOn));
    soundToggle.setAttribute('aria-label', soundsOn ? 'Turn sounds off' : 'Turn sounds on');
    soundIcon.textContent = soundsOn ? '🔊' : '🔇';
    if (soundsOn) {
      if (activity === 'ride') recoverEngine();
      else audio.play('tap', 'feedback');
      scheduleWhistle();
    } else {
      cancelWhistleTimer();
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

})();
