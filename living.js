'use strict';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const card = $('#nfcCard');
const stage = $('#nfcStage');
let angle = 0;
let gesture = null;
let blockClick = false;
let pointerFrame = 0;

function rotateCard(degrees) {
  angle += degrees;
  const back = ((angle % 360) + 360) % 360 === 180;
  card.setAttribute('aria-pressed', String(back));
  card.classList.toggle('show-back', back);
  card.style.setProperty('--flip', angle + 'deg');
  clearTilt();
}

function clearTilt() {
  cancelAnimationFrame(pointerFrame);
  card.style.removeProperty('--rx');
  card.style.removeProperty('--ry');
}

card.addEventListener('click', event => {
  if (event.detail && blockClick) {
    blockClick = false;
    return;
  }
  rotateCard(180);
});
$('#flipCard').addEventListener('click', () => rotateCard(180));
$('#spinCard').addEventListener('click', () => rotateCard(360));
card.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  blockClick = false;
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
  if (event.pointerType !== 'mouse') card.setPointerCapture(event.pointerId);
});
card.addEventListener('pointermove', event => {
  if (!event.isPrimary || reduceMotion.matches || (!gesture && event.pointerType !== 'mouse')) return;
  cancelAnimationFrame(pointerFrame);
  pointerFrame = requestAnimationFrame(() => {
    const bounds = stage.getBoundingClientRect();
    const horizontal = (event.clientX - bounds.left) / bounds.width - .5;
    const vertical = .5 - (event.clientY - bounds.top) / bounds.height;
    const clamp = (value, limit) => Math.min(limit, Math.max(-limit, value));
    card.style.setProperty('--rx', clamp(vertical * 24, 12) + 'deg');
    card.style.setProperty('--ry', clamp(horizontal * 36, 18) + 'deg');
  });
});
card.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.25) {
    blockClick = true;
    const turn = Math.abs(dx) > stage.clientWidth * .53 ? 360 : 180;
    rotateCard(Math.sign(dx) * turn);
  }
  gesture = null;
  clearTilt();
});
for (const event of ['pointercancel', 'pointerleave']) card.addEventListener(event, () => {
  gesture = null;
  clearTilt();
});

const overlay = $('#meshTransition');
let transitionTimers = [];
function resetTransition() {
  for (const timer of transitionTimers) clearTimeout(timer);
  transitionTimers = [];
  overlay.classList.remove('closed', 'visible');
  overlay.hidden = true;
}
function transition(action) {
  resetTransition();
  if (reduceMotion.matches || document.hidden) {
    action();
    return;
  }
  const frame = $('.transition-frame');
  if (!frame.getAttribute('src')) frame.src = 'assets/motion/cadre-aluminium.webp';
  overlay.hidden = false;
  // Commit the initial frame before starting the two CSS transitions.
  overlay.getBoundingClientRect();
  overlay.classList.add('visible', 'closed');
  transitionTimers = [
    setTimeout(() => { action(); overlay.classList.remove('closed'); }, 295),
    setTimeout(() => overlay.classList.remove('visible'), 580),
    setTimeout(resetTransition, 745)
  ];
}
for (const control of all('[data-lang]')) control.addEventListener('click', () => {
  if (lang !== control.dataset.lang || transitionTimers.length) transition(() => setLang(control.dataset.lang));
});
let requestedTheme = document.documentElement.dataset.theme;
$('#theme').addEventListener('click', () => {
  requestedTheme = requestedTheme === 'dark' ? 'light' : 'dark';
  transition(() => setTheme(requestedTheme));
});

const signalItems = all('main>.save, .actions .action, #dock>a, #dock>[data-save], .final-cta, .play-orb, #share');
const colors = { call: '#e8edf2', whatsapp: '#25d366', map: '#70c6ff', reviewshort: '#fbbc05', reviewcta: '#fbbc05' };
for (const control of signalItems) {
  const key = control.querySelector('[data-t]')?.dataset.t;
  control.style.setProperty('--signal-color', colors[key] || (control.id === 'share' ? '#eee' : '#ff3038'));
  control.classList.add('signal-target');
  const light = node('i', 'cp-light');
  light.setAttribute('aria-hidden', 'true');
  control.append(light);
  control.addEventListener('click', () => {
    control.classList.remove('cp-on');
    control.dataset.quiet = String(Date.now() + 7000);
  });
}
const visibleSignals = new Set();
let phase = 0;
let activeSignal;
let signalTimer;
function signalTick() {
  activeSignal?.classList.remove('cp-on');
  if (document.hidden || reduceMotion.matches || dlg.open) return;
  const visible = signalItems.filter(control => visibleSignals.has(control) && Number(control.dataset.quiet || 0) < Date.now());
  if (!visible.length) return;
  const final = $('#review .final-cta');
  activeSignal = phase % 3 === 0 && visible.includes(final) ? final : visible[phase % visible.length];
  phase++;
  activeSignal.classList.add('cp-on');
}
function updateMotion() {
  document.body.classList.toggle('motion-paused', document.hidden || dlg.open);
  clearInterval(signalTimer);
  signalTick();
  if (!document.hidden && !reduceMotion.matches && !dlg.open) signalTimer = setInterval(signalTick, 3000);
}
const observation = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.target.classList.contains('signal-target')) {
      if (entry.intersectionRatio >= .88) visibleSignals.add(entry.target);
      else {
        visibleSignals.delete(entry.target);
        entry.target.classList.remove('cp-on');
      }
    } else entry.target.classList.toggle('offscreen', !entry.isIntersecting);
  }
  if (!activeSignal?.classList.contains('cp-on')) signalTick();
}, { threshold: [0, .88] });
for (const element of [...signalItems, $('.brand-stage'), $('.feature'), $('.nfc-section')]) observation.observe(element);
new MutationObserver(updateMotion).observe(dlg, { attributes: true, attributeFilter: ['open'] });
document.addEventListener('visibilitychange', updateMotion);
reduceMotion.addEventListener('change', updateMotion);
updateMotion();

const loadCard = new IntersectionObserver(([entry]) => {
  if (entry.intersectionRatio < .12) return;
  for (const face of card.querySelectorAll("img[data-src]")) face.src = face.dataset.src;
  loadCard.disconnect();
}, { threshold: .12 });
loadCard.observe(card);
