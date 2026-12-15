const check = document.querySelector('#tip-check');
const question = document.querySelector('#tip-question');
const answer = document.querySelector('#tip-answer');
const status = document.querySelector('#tip-status');
const unlocked = document.querySelector('#tip-unlocked');
const tipLink = document.querySelector('#tip-link');
let expected;

function resetCheck() {
  const left = 21 + Math.floor(Math.random() * 28);
  const right = 16 + Math.floor(Math.random() * 23);
  expected = left + right;
  check.reset();
  question.textContent = `Grown-up check. What is ${left} plus ${right}?`;
  status.textContent = '';
  check.hidden = false;
  unlocked.hidden = true;
}

check.addEventListener('submit', event => {
  event.preventDefault();
  if (answer.value.trim() !== String(expected)) {
    status.textContent = 'Try again, or ask a grown-up for help.';
    answer.select();
    return;
  }

  check.hidden = true;
  unlocked.hidden = false;
  tipLink.focus();
});

tipLink.addEventListener('click', () => setTimeout(resetCheck, 0));
window.addEventListener('pageshow', event => {
  if (event.persisted) resetCheck();
});
resetCheck();
