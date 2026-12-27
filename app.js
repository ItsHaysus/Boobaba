import { animals, createAlbum } from './album.js?v=1.3.7';
import { createJigsaw } from './jigsaw-view.js?v=1.3.7';
import { createSound } from './sound.js?v=1.3.7';
import { drawInfiniteTrack } from './track.js?v=1.3.7';
import { createTrainWash } from './wash.js?v=1.3.7';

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
  const root = document.documentElement;
  if (!root.classList.contains('installed')) return;
  if (!window.__BOOBABA_NATIVE__) {
    root.classList.add('web-app');
    const swipeEdge = 20;
    root.style.setProperty('--swipe-edge', `${swipeEdge}px`);
    // Safari can turn a touch at either viewport edge into history navigation.
    document.addEventListener('touchstart', event => {
      if (!event.cancelable || event.touches.length !== 1) return;
      const { clientX } = event.touches[0];
      if (clientX < swipeEdge || clientX > window.innerWidth - swipeEdge) event.preventDefault();
    }, { capture: true, passive: false });
  }

  const app = document.querySelector('.app');
  const minimumWidth = 640;
  const minimumHeight = 360;
  new ResizeObserver(([{ contentRect: { width, height } }]) => {
    if (!width || !height) return;
    const scale = Math.min(1, width / minimumWidth, height / minimumHeight);
    app.style.setProperty('--app-width', `${Math.max(minimumWidth, Math.min(width, 1200))}px`);
    app.style.setProperty('--app-height', `${Math.max(minimumHeight, Math.min(height, 720))}px`);
    app.style.setProperty('--app-scale', scale);
    app.style.setProperty('--game-width', `${width / scale}px`);
    app.style.setProperty('--game-height', `${height / scale}px`);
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
  const minWhistleInterval = 5000;
  const maxWhistleInterval = 15000;
  const minHouseGap = 2000;
  const maxHouseGap = 4000;
  const audio = createSound();
  const audioSession = navigator.audioSession;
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
  let audioInterrupted = audioSession?.state === 'interrupted';
  let mode = 'go';
  let activity = 'idle';
  let soundsOn = true;
  const wash = createTrainWash(scene, washControls, {
    sideways: portrait,
    onSound: clip => { if (soundsOn) audio.play(clip, 'feedback'); },
    onComplete: album.awardCompletion,
  });
  let stationFriend = animals[0];
  let greeting;
  let rideFrame;
  let welcomeAnimationFrame;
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
    train.style.removeProperty('left');
    train.style.removeProperty('top');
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

  function appIsActive() {
    return appFocused && !document.hidden && !audioInterrupted;
  }

  function canScheduleWhistle() {
    return mode === 'go' && activity !== 'greeting' && !gameScreen.hidden && soundsOn && appIsActive();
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
      stationStopOffset = train.offsetWidth / 2 + 8;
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
    if (activity === 'ride' && soundsOn && !reducedMotion.matches && appIsActive()) {
      audio.loopEngine();
    }
  }

  function resumeGame() {
    if (!appIsActive()) return;
    scene.classList.remove('motion-paused');
    scheduleWhistle();
    if (activity !== 'ride' && activity !== 'greeting') return;
    if (rideFrame === undefined) {
      lastFrame = performance.now();
      rideFrame = window.requestAnimationFrame(advanceGame);
    }
    recoverEngine();
  }

  function pauseGame(stopAudio = true) {
    scene.classList.add('motion-paused');
    wash.stopGesture();
    window.cancelAnimationFrame(rideFrame);
    rideFrame = undefined;
    cancelWhistleTimer();
    if (stopAudio) audio.pause();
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
    gameMessage.textContent = 'All aboard!';
    if (soundsOn && appIsActive()) audio.play('all-aboard', 'voice');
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
    wash.reset();
    layoutTrack();
    scheduleWhistle();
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
    appFocused = !document.hidden;
    if (appFocused) resumeGame();
    else pauseGame();
  });
  window.addEventListener('blur', () => {
    appFocused = false;
    // A transient focus change can happen while the page is still visible.
    // Let active playback continue; visibility and audio interruptions still stop it.
    pauseGame(false);
  });
  window.addEventListener('pagehide', () => {
    appFocused = false;
    pauseGame();
  });
  window.addEventListener('pageshow', () => {
    appFocused = !document.hidden;
    resumeGame();
  });
  window.addEventListener('focus', () => {
    appFocused = true;
    resumeGame();
  });
  document.addEventListener('click', () => {
    if (!appFocused && !document.hidden) {
      appFocused = true;
      resumeGame();
    } else {
      recoverEngine();
    }
  }, { capture: true });
  audioSession?.addEventListener('statechange', () => {
    const interrupted = audioSession.state === 'interrupted';
    if (interrupted === audioInterrupted) return;
    audioInterrupted = interrupted;
    if (interrupted) pauseGame();
    else resumeGame();
  });

})();
