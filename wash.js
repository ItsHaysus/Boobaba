import { boardPoint } from './jigsaw.js?v=1.2.25';

const spots = [
  { name: 'Cab', x: 24, y: 39 },
  { name: 'Boiler', x: 51, y: 49 },
  { name: 'Front of the boiler', x: 78, y: 49 },
  { name: 'Back wheel', x: 24, y: 84 },
  { name: 'Middle wheel', x: 49, y: 84 },
  { name: 'Front wheel', x: 74, y: 84 },
];

const steps = [
  { tool: 'soap', name: 'Soap', prompt: 'Cover the mud with soap.', surfaces: ['soapy', 'mud'] },
  { tool: 'scrub', name: 'Scrub', prompt: 'Scrub each spot twice.', surfaces: ['foam', 'scrubbed', 'soapy'] },
  { tool: 'rinse', name: 'Rinse', prompt: 'Rinse off the foam.', surfaces: ['wet', 'foam'] },
  { tool: 'dry', name: 'Dry', prompt: 'Wipe away the drops.', surfaces: ['polished', 'wet'] },
];

export function createWash() {
  let stepIndex = 0;
  let remaining = spots.map(() => 1);
  let done = 0;

  return {
    get step() { return steps[stepIndex]; },
    get done() { return done; },
    get next() { return done === spots.length ? steps[stepIndex + 1] : undefined; },
    get complete() { return done === spots.length && stepIndex === steps.length - 1; },
    remaining(index) { return remaining[index]; },
    apply(index) {
      if (!(remaining[index] > 0)) return false;
      if (--remaining[index] === 0) done++;
      return true;
    },
    select(tool) {
      if (done !== spots.length || steps[stepIndex + 1]?.tool !== tool) return false;
      stepIndex++;
      remaining = spots.map(() => steps[stepIndex].surfaces.length - 1);
      done = 0;
      return true;
    },
  };
}

export function createTrainWash(scene, controls, { sideways, onSound, onComplete }) {
  const work = scene.querySelector('#wash-work');
  const cursor = work.querySelector('.wash-cursor');
  const message = controls.querySelector('#wash-message');
  const count = controls.querySelector('#wash-count');
  const progress = controls.querySelector('#wash-progress');
  const picker = controls.querySelector('.wash-picker');
  const tools = [...picker.querySelectorAll('[data-wash-tool]')];
  const again = controls.querySelector('#wash-again');
  const targets = spots.map(({ x, y }, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'wash-spot';
    button.style.left = `${x}%`;
    button.style.top = `${y}%`;
    button.addEventListener('click', event => {
      if (event.detail === 0) apply(index);
    });
    work.append(button);
    return button;
  });
  let wash;
  let gesture;

  function render() {
    const { step, next, done, complete } = wash;
    work.dataset.tool = step.tool;
    const instruction = complete ? 'All clean! Ready to roll.'
      : next ? `Nice work! Pick ${next.name}.` : step.prompt;
    if (message.textContent !== instruction) message.textContent = instruction;
    progress.max = spots.length;
    progress.value = done;
    count.textContent = `${done} of ${spots.length}`;
    picker.hidden = complete;
    again.hidden = !complete;
    scene.classList.toggle('wash-clean', complete);

    for (const tool of tools) {
      const current = tool.dataset.washTool === step.tool;
      const ready = tool.dataset.washTool === next?.tool;
      tool.disabled = !ready && (!current || Boolean(next) || complete);
      tool.setAttribute('aria-pressed', String(current && !next && !complete));
      tool.toggleAttribute('data-ready', ready);
    }

    targets.forEach((target, index) => {
      const remaining = wash.remaining(index);
      target.disabled = remaining === 0;
      target.dataset.surface = step.surfaces[remaining];
      const label = `${step.name} ${spots[index].name.toLowerCase()}`;
      target.setAttribute('aria-label', step.tool === 'scrub' && remaining === 1 ? `${label} again` : label);
    });
  }

  function stopGesture() {
    const id = gesture?.id;
    gesture = undefined;
    cursor.hidden = true;
    if (id !== undefined && scene.hasPointerCapture(id)) scene.releasePointerCapture(id);
  }

  function reset() {
    stopGesture();
    wash = createWash();
    render();
  }

  function apply(index) {
    const focused = document.activeElement === targets[index];
    if (!wash.apply(index)) return;
    render();
    if (wash.next || wash.complete) stopGesture();
    if (focused && targets[index].disabled) {
      const nextTarget = targets.find(target => !target.disabled);
      const nextTool = tools.find(tool => tool.dataset.washTool === wash.next?.tool);
      (nextTool ?? (wash.complete ? again : nextTarget))?.focus({ preventScroll: true });
    }
    if (wash.complete) onComplete();
    onSound(wash.next || wash.complete ? 'arrival' : 'tap');
  }

  for (const tool of tools) {
    tool.addEventListener('click', event => {
      if (wash.select(tool.dataset.washTool)) {
        render();
        onSound('tap');
      }
      if (event.detail === 0) targets.find(target => !target.disabled)?.focus({ preventScroll: true });
    });
  }
  again.addEventListener('click', () => {
    reset();
    tools[0].focus({ preventScroll: true });
  });

  function move(event) {
    const stroke = gesture;
    if (stroke?.id !== event.pointerId) return;
    const { clientX, clientY } = event;
    const rect = work.getBoundingClientRect();
    const point = boardPoint(rect, clientX, clientY, sideways.matches);
    const bounds = targets.map(target => target.getBoundingClientRect());
    cursor.hidden = point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1;
    cursor.style.left = `${point.x * 100}%`;
    cursor.style.top = `${point.y * 100}%`;

    const dx = clientX - stroke.x;
    const dy = clientY - stroke.y;
    const length = Math.hypot(dx, dy);
    // Sample between events so a quick swipe still reaches the spots it crosses.
    const samples = Math.max(1, Math.ceil(length / 10));
    for (let i = 1; i <= samples && gesture === stroke; i++) {
      const x = stroke.x + dx * i / samples;
      const y = stroke.y + dy * i / samples;
      const index = bounds.findIndex(box => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom);
      if (index !== stroke.spot) {
        stroke.spot = index;
        stroke.distance = 0;
        if (index >= 0) apply(index);
      } else if (index >= 0 && wash.step.tool === 'scrub' && !targets[index].disabled) {
        stroke.distance += length / samples;
        if (stroke.distance >= bounds[index].width * .45) apply(index);
      }
    }
    stroke.x = clientX;
    stroke.y = clientY;
  }

  work.addEventListener('pointerdown', event => {
    if (gesture || event.button !== 0 || wash.next || wash.complete) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, spot: -1, distance: 0 };
    scene.setPointerCapture(event.pointerId);
    move(event);
  });
  scene.addEventListener('pointermove', move);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    scene.addEventListener(type, event => {
      if (gesture?.id === event.pointerId) stopGesture();
    });
  }

  reset();
  return { reset, stopGesture };
}
