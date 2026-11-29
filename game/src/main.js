// Tumbleworks boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between three
// screens: title, play and paused.
//
// ?seed=N fixes the random stream. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const state = world.state;

let screen = SCREEN_TITLE;
let audio = null;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function initAudio() {
  if (audio) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio = new AC();
  } catch {
    audio = null;
  }
}

/** A short filtered thump for hard impacts; throttled by the caller. */
function thump(speed) {
  if (!audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(Math.max(60, 220 - speed * 0.12), now);
  osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
  gain.gain.setValueAtTime(Math.min(0.22, speed / 2400), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(now);
  osc.stop(now + 0.11);
}

let lastThumpAt = 0;
function playImpacts(events) {
  if (!events || events.length === 0) return;
  const now = performance.now();
  if (now - lastThumpAt < 90) return;
  let loudest = 0;
  for (const e of events) if (e.speed > loudest) loudest = e.speed;
  if (loudest > 300) {
    lastThumpAt = now;
    thump(loudest);
  }
}

function onToolbarButton(name) {
  if (name === 'pause') {
    state.paused = !state.paused;
  } else if (name === 'flip') {
    state.gravitySign *= -1;
    world.showMessage(state.gravitySign < 0 ? 'Gravity flipped — up is down!' : 'Gravity back to normal');
  } else if (name === 'wind') {
    state.wind = state.wind === 0 ? 1 : state.wind === 1 ? -1 : 0;
    world.showMessage(state.wind === 0 ? 'Wind off' : state.wind > 0 ? 'Wind blowing right' : 'Wind blowing left');
  } else if (name === 'clear') {
    world.clearDynamic();
  }
}

function startGame() {
  screen = SCREEN_PLAY;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (shot) {
  runShot(shot);
} else {
  createInput(canvas, world, {
    screen: () => screen,
    startGame,
    onToolbarButton,
    onFirstGesture: initAudio,
  });
  state.bestTowerCm = readBest();
  let bestSaved = state.bestTowerCm;
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      const events = world.step(STEP);
      playImpacts(events);
      acc -= STEP;
      guard += 1;
    }
    if (guard >= 8) acc = 0;
    if (state.bestTowerCm > bestSaved) {
      bestSaved = state.bestTowerCm;
      saveBest(bestSaved);
    }
    renderer.draw(state, state.paused ? SCREEN_PAUSED : screen);
    status.textContent = `Tower ${state.towerCm} centimetres, best ${state.bestTowerCm}. ${state.bodies.length} objects.`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
