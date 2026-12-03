// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. Screens: title, countdown,
// play, paused, finish.
//
// ?seed=N fixes the race. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP, TOTAL_LAPS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOOST, EVENT_FINISH, EVENT_LAP } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// ---- WebAudio synthesis only: engine hum, checkpoint chime, boost ----
let audio = null;
function ensureAudio() {
  if (audio) return audio;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 55;
    const gain = ctx.createGain(); gain.gain.value = 0.0;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    osc.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    osc.start();
    audio = { ctx, osc, gain };
  } catch { audio = null; }
  return audio;
}
function chime(freq) {
  const a = ensureAudio(); if (!a) return;
  try {
    const o = a.ctx.createOscillator(), g = a.ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, a.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, a.ctx.currentTime + 0.35);
    o.connect(g); g.connect(a.ctx.destination); o.start(); o.stop(a.ctx.currentTime + 0.4);
  } catch { /* sound is optional */ }
}
function engine(speed) {
  const a = audio; if (!a) return;
  try {
    a.osc.frequency.value = 55 + speed * 0.55;
    a.gain.gain.value = speed > 5 ? 0.035 : 0;
  } catch { /* ignore */ }
}

function readBest() {
  try { return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private window */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let countdown = 0;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }
  function startRace() {
    ensureAudio();
    world.reset();
    accumulator = 0;
    countdown = 3.2;
    screen = SCREEN_COUNTDOWN;
    announce('3, 2, 1, go. 3 laps.');
  }
  function endRace() {
    screen = SCREEN_OVER;
    engine(0);
    if (!best || world.state.finishTime < best) { best = world.state.finishTime; saveBest(best); }
    announce(`Finished. Position ${world.state.position} of 8. Time ${world.state.finishTime.toFixed(1)} seconds.`);
  }
  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startRace();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; engine(0); announce('Paused.'); }
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Racing.'); }
  }
  function step() {
    if (screen === SCREEN_TITLE) return; // cars wait on the grid
    if (screen === SCREEN_COUNTDOWN) {
      countdown -= STEP;
      if (countdown <= 0) { screen = SCREEN_PLAY; announce('Go!'); }
      return;
    }
    const events = world.step(STEP, input.direction(), input.throttle(), false);
    engine(world.state.cars[0].speed);
    if (events & EVENT_FINISH) endRace();
    else if (events & EVENT_LAP) chime(880);
    else if (events & EVENT_BOOST) chime(1320);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else accumulator = 0;
    renderer.draw(world.state, screen, best, countdown);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; engine(0); announce('Paused.'); }
  });
  // Test hook: live state for automated play-testing.
  window.__cinder = {
    get screen() { return screen; },
    get state() { return world.state; },
  };
  announce('Cinder Bay GP. Press Space or click to start. 3 laps, 8 cars.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
