// CHAINSTRIKE boot + game loop.
// ?shot=play|goal|codex|fulltime stages a frozen screenshot scene.
// ?selftest runs the simulation headless and reports invariants.
// Otherwise: a live 90-minute match (1 real second = 1 match minute).

import { createMatch, stepMatch, doPass, doShoot } from './world.js';
import { createInput } from './input.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';
import { blip, whistle } from './audio.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '20261207') >>> 0;

const state = createMatch(seed);
const input = createInput();
let lastGoalFlash = 0;

input.onKey = (code) => {
  if (code === 'KeyM') {
    state.mode = state.mode === 'codex' ? 'play' : 'codex';
    blip(660, 0.08, 'sine', 0.04);
  } else if (code === 'KeyR') {
    const fresh = createMatch((Date.now() % 100000) >>> 0);
    Object.assign(state, fresh);
    whistle(1);
  } else if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(code)) {
    state.tactic = Number(code.slice(-1)) - 1;
    state.message = `TACTIC: ${['TIKI-TAKA', 'COUNTER', 'HIGH PRESS', 'LONG BALL'][state.tactic]}`;
    state.messageT = 1.6;
    blip(520, 0.08, 'sine', 0.04);
  } else if (code === 'Enter' || code === 'Space') {
    if (state.mode === 'fulltime') {
      const fresh = createMatch((Date.now() % 100000) >>> 0);
      Object.assign(state, fresh);
    }
  }
};

canvas.addEventListener('pointerdown', (e) => {
  // Click = pass toward the click point (the nearest teammate in that
  // direction takes it); click near the goal while carrying = shoot.
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (canvas.width / rect.width);
  const y = (e.clientY - rect.top) * (canvas.height / rect.height);
  input.click = { x, y };
});

function handleClick(state, input, cam) {
  if (!input.click) return;
  const c = input.click;
  input.click = null;
  const me = state.players[state.controlled];
  if (state.ball.owner !== me) return;
  // Convert screen click to world coordinates through the camera.
  const world = cam(c.x, c.y);
  const dx = world.x - me.x;
  const dy = world.y - me.y;
  // Near the opposition goal: shoot. Otherwise: pass to the teammate
  // nearest the clicked spot.
  const goalX = 1050;
  if (Math.abs(world.x - goalX) < 220 && world.y > 200 && world.y < 480) {
    doShoot(state, me, false);
    blip(880, 0.12, 'square', 0.04);
    return;
  }
  let best = null; let bd = Infinity;
  for (const p of state.players) {
    if (p.team !== 0 || p === me) continue;
    const d = Math.hypot(p.x - world.x, p.y - world.y);
    if (d < bd) { bd = d; best = p; }
  }
  if (best) {
    doPass(state, me, best);
    blip(440, 0.06, 'sine', 0.03);
  }
}

const shot = params.get('shot');
if (shot) {
  if (!stageShot(state, shot)) {
    document.title = 'CHAINSTRIKE — unknown shot';
  }
}

let last = performance.now();
let shotReadyAt = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen && state.mode === 'play') {
    const before = state.score[0] + state.score[1];
    stepMatch(state, input, dt);
    if (state.score[0] + state.score[1] > before) blip(1046, 0.3, 'sine', 0.06);
    if (state.goalFlash > 0 && lastGoalFlash === 0) whistle(2);
    lastGoalFlash = state.goalFlash;
    if (state.over) whistle(3);
  }
  // Camera for click mapping: same follow-cam as the renderer.
  const SCALE = 1.75;
  const cam = (sx, sy) => {
    const viewW = 1280 / SCALE;
    const viewH = 720 / SCALE;
    const camX = Math.max(viewW / 2 - 90, Math.min(1050 + 90 - viewW / 2, state.ball.x));
    const camY = Math.max(viewH / 2 - 90, Math.min(680 + 90 - viewH / 2, state.ball.y));
    return { x: camX + (sx - 640) / SCALE, y: camY + (sy - 360) / SCALE };
  };
  handleClick(state, input, cam);
  drawGame(canvas, state, now);
  if (statusEl) {
    statusEl.textContent = `Falcons ${state.score[0]}, Sharks ${state.score[1]}, clock ${Math.floor(state.timeSec / 60)} minutes, chain x${state.chain}`;
  }
  if (shot && !shotReadyAt) shotReadyAt = now + 350;
  if (shot && now >= shotReadyAt) window.__shotReady = true;
  if (!shot) window.__shotReady = true;
  requestAnimationFrame(frame);
}

function resize() {
  canvas.width = 1280;
  canvas.height = 720;
}
resize();
window.addEventListener('resize', resize);

// Headless self-test: run the sim with scripted inputs, check invariants.
if (params.get('selftest') === '1') {
  const t = createMatch(42);
  const fake = { up: false, down: false, left: false, right: true, sprint: false, passPressed: false, shootPressed: false };
  const results = [];
  const check = (name, ok) => results.push({ name, ok: !!ok });
  check('match starts 0-0', t.score[0] === 0 && t.score[1] === 0);
  check('22 players', t.players.length === 22);
  check('ball owned at kickoff', !!t.ball.owner);
  for (let i = 0; i < 600; i++) {
    fake.passPressed = i === 120;
    fake.shootPressed = i === 300;
    stepMatch(t, fake, 1 / 60);
    if (t.over) break;
  }
  check('clock advances', t.timeSec > 0);
  check('ball stays in bounds', t.ball.x >= -60 && t.ball.x <= 1110 && t.ball.y >= -10 && t.ball.y <= 690);
  check('players stay in bounds', t.players.every((p) => p.x >= 0 && p.x <= 1050 && p.y >= 0 && p.y <= 680));
  check('chain never exceeds max', t.chain <= 5);
  check('stamina in range', t.players.every((p) => p.stamina >= 0 && p.stamina <= 100));
  // A full 90-minute run ends the match.
  const t2 = createMatch(7);
  for (let i = 0; i < 90 * 60 * 60 && !t2.over; i++) stepMatch(t2, fake, 1 / 60);
  check('match ends at 90 minutes', t2.over && t2.mode === 'fulltime');
  check('full-time clock reads 90:00', Math.floor(t2.timeSec / 60) === 90);
  window.__selftest = results;
  console.log('SELFTEST ' + JSON.stringify(results));
}

requestAnimationFrame(frame);
