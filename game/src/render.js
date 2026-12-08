// CHAINSTRIKE renderer: a tight follow-cam on the ball (the frame is always
// full of play), the HUD with the chain rule, the codex and the full-time
// screen. Everything is drawn code — no images, no network.

import {
  PITCH_W, PITCH_H, GOAL_Y0, GOAL_Y1, GOAL_DEPTH, TEAMS, TACTICS, BADGES, SKILLS, HOOK,
} from './config.js';
import { clockText, halfText } from './world.js';

const W = 1280;
const H = 720;
const SCALE = 1.75; // follow-cam zoom: ~730 x 410 world units fill the frame

// Crowd dots in the stands, placed once. Excitement makes them jump.
const CROWD = [];
{
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 900; i++) {
    const side = i % 4;
    let x; let y;
    if (side === 0) { x = rnd() * PITCH_W; y = -58 - rnd() * 46; }
    else if (side === 1) { x = rnd() * PITCH_W; y = PITCH_H + 58 + rnd() * 46; }
    else if (side === 2) { x = -58 - rnd() * 46; y = rnd() * PITCH_H; }
    else { x = PITCH_W + 58 + rnd() * 46; y = rnd() * PITCH_H; }
    CROWD.push({ x, y, c: rnd(), ph: rnd() * 6.28 });
  }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, weight, align) {
  ctx.font = `${weight || 700} ${size}px "DejaVu Sans", Verdana, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function bar(ctx, x, y, w, h, frac, fill, bg) {
  ctx.fillStyle = bg || 'rgba(0,0,0,0.55)';
  rr(ctx, x, y, w, h, h / 2); ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    rr(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); ctx.fill();
  }
}

export function drawGame(canvas, state, now) {
  const ctx = canvas.getContext('2d');
  const ball = state.ball;
  const viewW = W / SCALE;
  const viewH = H / SCALE;
  const camX = Math.max(viewW / 2 - 90, Math.min(PITCH_W + 90 - viewW / 2, ball.x));
  const camY = Math.max(viewH / 2 - 90, Math.min(PITCH_H + 90 - viewH / 2, ball.y));
  const ox = W / 2 - camX * SCALE;
  const oy = H / 2 - camY * SCALE;
  ctx.save();
  ctx.clearRect(0, 0, W, H);

  // --- stands ---
  ctx.fillStyle = '#101c33';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = '#0d1830';
  ctx.fillRect(-140, -140, PITCH_W + 280, PITCH_H + 280);
  // crowd: dots that jump when the crowd reacts
  const jump = state.crowd;
  for (const d of CROWD) {
    const lift = jump > 0.02 ? Math.abs(Math.sin(now * 0.012 + d.ph)) * jump * 7 : 0;
    const cols = ['#ffd166', '#ef476f', '#06d6a0', '#f8f9fa', '#ff9f1c'];
    ctx.fillStyle = cols[Math.floor(d.c * cols.length)];
    ctx.globalAlpha = 0.55 + d.c * 0.45;
    ctx.fillRect(d.x - 2, d.y - 2 - lift, 4, 4);
  }
  ctx.globalAlpha = 1;

  // --- pitch: mowing stripes ---
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect((PITCH_W / 10) * i, 0, PITCH_W / 10, PITCH_H);
  }
  // --- markings ---
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, PITCH_W, PITCH_H);
  ctx.beginPath(); ctx.moveTo(PITCH_W / 2, 0); ctx.lineTo(PITCH_W / 2, PITCH_H); ctx.stroke();
  ctx.beginPath(); ctx.arc(PITCH_W / 2, PITCH_H / 2, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(PITCH_W / 2, PITCH_H / 2, 3, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  for (const gx of [0, PITCH_W]) {
    const s = gx === 0 ? 1 : -1;
    ctx.strokeRect(gx === 0 ? 0 : PITCH_W - 150, PITCH_H / 2 - 150, 150, 300);
    ctx.strokeRect(gx === 0 ? 0 : PITCH_W - 60, PITCH_H / 2 - 80, 60, 160);
    ctx.beginPath(); ctx.arc(gx, PITCH_H / 2, 8, -Math.PI / 2, Math.PI / 2, gx === 0); ctx.stroke();
    // goal frame + net
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx === 0 ? -GOAL_DEPTH : PITCH_W, GOAL_Y0, GOAL_DEPTH, GOAL_Y1 - GOAL_Y0);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.strokeRect(gx === 0 ? -GOAL_DEPTH : PITCH_W, GOAL_Y0, GOAL_DEPTH, GOAL_Y1 - GOAL_Y0);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
    for (let gy = GOAL_Y0 + 12; gy < GOAL_Y1; gy += 12) {
      ctx.beginPath();
      ctx.moveTo(gx === 0 ? -GOAL_DEPTH : PITCH_W, gy);
      ctx.lineTo(gx === 0 ? 0 : PITCH_W + GOAL_DEPTH, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  }
  // penalty spots
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(96, PITCH_H / 2, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(PITCH_W - 96, PITCH_H / 2, 3, 0, Math.PI * 2); ctx.fill();

  // --- pass lane hint: the ball's travel line while a pass is in flight ---
  if (state.passTarget && !ball.owner) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(state.passTarget.x, state.passTarget.y); ctx.stroke();
    ctx.setLineDash([]);
  }

  // --- players ---
  for (const p of state.players) {
    const team = TEAMS[p.team];
    const isMe = p === state.players[state.controlled] && p.team === 0;
    const hasBall = ball.owner === p;
    ctx.beginPath();
    ctx.arc(p.x, p.y, hasBall ? 15 : 13, 0, Math.PI * 2);
    ctx.fillStyle = team.color;
    ctx.fill();
    ctx.lineWidth = isMe ? 4 : 2;
    ctx.strokeStyle = isMe ? '#ffd166' : 'rgba(255,255,255,0.9)';
    ctx.stroke();
    // stamina ring under the controlled player
    if (isMe) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.stamina / 100));
      ctx.strokeStyle = p.stamina < 30 ? '#ff5a3c' : '#7CFC9A';
      ctx.lineWidth = 3; ctx.stroke();
    }
    text(ctx, String(p.number), p.x, p.y + 0.5, 13, '#ffffff', 800, 'center');
  }
  // Name tags in a second pass, so no player circle ever covers them.
  for (const p of state.players) {
    const hasBall = ball.owner === p;
    const isMe = p === state.players[state.controlled] && p.team === 0;
    if (hasBall || isMe) {
      const label = `${p.name} #${p.number} · ${p.skill}`;
      ctx.font = '700 11px "DejaVu Sans", Verdana, sans-serif';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      rr(ctx, p.x - tw / 2 - 6, p.y - 40, tw + 12, 18, 9); ctx.fill();
      text(ctx, label, p.x, p.y - 31, 11, '#ffffff', 700, 'center');
    }
  }

  // --- ball: shadow, trail, rising arc ---
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 200 && !ball.owner) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - ball.vx * 0.09, ball.y - ball.vy * 0.09);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, 9, 4, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - ball.z * 0.12, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = '#222'; ctx.stroke();
  ctx.beginPath(); ctx.arc(ball.x - 2, ball.y - ball.z * 0.12 - 2, 2.4, 0, Math.PI * 2);
  ctx.fillStyle = '#222'; ctx.fill();
  ctx.restore();

  // --- HUD top bar ---
  ctx.fillStyle = 'rgba(8,14,28,0.92)';
  ctx.fillRect(0, 0, W, 86);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(0, 86, W, 3);
  text(ctx, 'CHAINSTRIKE', 18, 30, 30, '#ffd166', 900);
  text(ctx, HOOK, 18, 58, 13, '#cfe3ff', 600);
  // scoreboard
  const sbX = 560;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  rr(ctx, sbX, 10, 300, 66, 10); ctx.fill();
  text(ctx, 'FAL', sbX + 16, 34, 22, '#e8442e', 900);
  text(ctx, `${state.score[0]} – ${state.score[1]}`, sbX + 150, 36, 30, '#ffffff', 900, 'center');
  text(ctx, 'SHK', sbX + 284, 34, 22, '#1f9db4', 900, 'right');
  text(ctx, `${clockText(state)}  ·  ${halfText(state)}`, sbX + 150, 62, 14, '#cfe3ff', 700, 'center');
  // chain + shot power
  const chainX = 890;
  text(ctx, 'CHAIN', chainX, 26, 13, '#9fb4d8', 700);
  text(ctx, `x${state.chain}`, chainX + 62, 30, 30, state.chain >= 3 ? '#ffd166' : '#ffffff', 900);
  text(ctx, 'SHOT POWER', chainX, 56, 13, '#9fb4d8', 700);
  const power = (1 + 0.35 * state.chain) / (1 + 0.35 * 5);
  bar(ctx, chainX + 96, 46, 120, 16, power, '#ff5a3c');
  text(ctx, `${Math.round(power * 100)}%`, chainX + 224, 56, 13, '#ffffff', 700);
  // tactic + stamina
  text(ctx, `TACTIC ${TACTICS[state.tactic].name}  [1-4]`, 1262, 26, 13, '#7CFC9A', 700, 'right');
  const me = state.players[state.controlled];
  text(ctx, `STAMINA ${me.name.split(' ')[0].toUpperCase()}`, 1262, 56, 13, '#9fb4d8', 700, 'right');
  bar(ctx, 1122, 64, 140, 10, me.stamina / 100, me.stamina < 30 ? '#ff5a3c' : '#7CFC9A');
  // message line under the bar
  if (state.messageT > 0 && state.message) {
    ctx.font = '800 22px "DejaVu Sans", Verdana, sans-serif';
    const tw = ctx.measureText(state.message).width;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    rr(ctx, W / 2 - tw / 2 - 16, 100, tw + 32, 40, 20); ctx.fill();
    text(ctx, state.message, W / 2, 121, 22, '#ffd166', 800, 'center');
  }
  // GOAL banner
  if (state.goalFlash > 0 && state.lastScorer) {
    ctx.fillStyle = 'rgba(232,68,46,0.92)';
    ctx.fillRect(0, 250, W, 110);
    text(ctx, 'GOAL!', W / 2, 292, 56, '#ffffff', 900, 'center');
    text(
      ctx,
      `${state.lastScorer.name}  ${state.lastScorer.minute}'  ·  FAL ${state.score[0]} – ${state.score[1]} SHK  ·  THE CROWD ERUPTS`,
      W / 2, 336, 20, '#ffe9b0', 700, 'center',
    );
  }
  // bottom hint bar
  ctx.fillStyle = 'rgba(8,14,28,0.85)';
  ctx.fillRect(0, H - 34, W, 34);
  text(
    ctx,
    'WASD / ARROWS move   ·   X / SPACE pass   ·   Z shoot (first-time x2)   ·   SHIFT sprint — stamina matters   ·   1-4 tactics   ·   M squad codex   ·   R restart',
    W / 2, H - 17, 14, '#cfe3ff', 600, 'center',
  );

  if (state.mode === 'codex') drawCodex(ctx, state);
  if (state.mode === 'fulltime') drawFullTime(ctx, state);
}

function drawCodex(ctx, state) {
  ctx.fillStyle = 'rgba(6,10,22,0.97)';
  ctx.fillRect(40, 100, W - 80, H - 150);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  ctx.strokeRect(40, 100, W - 80, H - 150);
  text(ctx, 'SQUAD CODEX — 22 PLAYERS · 4 TACTICS · 12 SKILLS', 70, 138, 24, '#ffd166', 900);
  // badges row
  let bx = 70;
  for (const b of BADGES) {
    ctx.font = '800 13px "DejaVu Sans", Verdana, sans-serif';
    const tw = ctx.measureText(b).width;
    ctx.fillStyle = '#1d3a5f';
    rr(ctx, bx, 158, tw + 18, 26, 13); ctx.fill();
    text(ctx, b, bx + 9, 172, 13, '#ffffff', 800);
    bx += tw + 30;
  }
  // two squad columns
  for (let t = 0; t < 2; t++) {
    const x0 = 70 + t * 600;
    text(ctx, `${TEAMS[t].name.toUpperCase()} (${TEAMS[t].short})`, x0, 214, 18, TEAMS[t].color, 900);
    TEAMS[t].players.forEach((p, i) => {
      const y = 240 + i * 26;
      text(ctx, `#${p.number}`, x0, y, 14, '#9fb4d8', 800);
      text(ctx, p.name, x0 + 44, y, 15, '#ffffff', 700);
      text(ctx, p.pos, x0 + 220, y, 14, '#ffd166', 800);
      text(ctx, p.skill, x0 + 268, y, 14, '#cfe3ff', 600);
      text(ctx, String(p.rating), x0 + 420, y, 14, '#7CFC9A', 800, 'right');
    });
  }
  // tactics: two lines, each naming the tactic and what it changes
  text(ctx, 'TACTICS — press 1-4 to change how your team shapes a move:', 70, 544, 16, '#ffffff', 800);
  TACTICS.forEach((tc, i) => {
    const y = 568 + i * 22;
    const active = state.tactic === i;
    text(ctx, `${tc.key}  ${tc.name}`, 70, y, 15, active ? '#ffd166' : '#cfe3ff', 800);
    text(ctx, tc.line, 260, y, 14, active ? '#ffffff' : '#9fb4d8', 600);
  });
  text(ctx, 'Press M to close the codex and get back to the match.', 70, 656, 14, '#9fb4d8', 600);
}

function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(6,10,22,0.97)';
  ctx.fillRect(180, 110, W - 360, H - 220);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  ctx.strokeRect(180, 110, W - 360, H - 220);
  text(ctx, 'FULL-TIME', W / 2, 160, 34, '#ffd166', 900, 'center');
  const winner = state.score[0] > state.score[1] ? 0 : state.score[0] < state.score[1] ? 1 : -1;
  const headline = winner === 0
    ? 'FALCONS WIN IT — THE CHAIN HELD'
    : winner === 1 ? 'SHARKS STEAL IT AT THE DEATH' : 'DEAD LEVEL AFTER 90 MINUTES';
  text(ctx, headline, W / 2, 200, 20, '#ffffff', 800, 'center');
  text(ctx, `FAL ${state.score[0]} – ${state.score[1]} SHK`, W / 2, 258, 44, '#ffffff', 900, 'center');
  // scorers
  let y = 312;
  text(ctx, 'GOALS', W / 2, y, 15, '#9fb4d8', 800, 'center');
  y += 26;
  for (let t = 0; t < 2; t++) {
    for (const s of state.scorers[t]) {
      text(ctx, `${s.name}  ${s.minute}'  (${TEAMS[t].short})`, W / 2, y, 16, '#ffffff', 700, 'center');
      y += 24;
    }
  }
  if (state.scorers[0].length + state.scorers[1].length === 0) {
    text(ctx, 'No goals — a goalless draw, settled by the chain that never came.', W / 2, y, 15, '#cfe3ff', 600, 'center');
    y += 24;
  }
  y += 14;
  text(
    ctx,
    `PASSES  FAL ${state.stats.passes[0]} – ${state.stats.passes[1]} SHK   ·   SHOTS  FAL ${state.stats.shots[0]} – ${state.stats.shots[1]} SHK   ·   BEST CHAIN x${state.stats.bestChain}   ·   TACKLES  FAL ${state.stats.tackles[0]} – ${state.stats.tackles[1]} SHK`,
    W / 2, y, 15, '#cfe3ff', 700, 'center',
  );
  y += 34;
  const motm = state.scorers[0].length
    ? state.scorers[0][state.scorers[0].length - 1].name
    : 'Kit Ashford';
  text(ctx, `PLAYER OF THE MATCH: ${motm}  ·  Press R to play again`, W / 2, y, 16, '#ffd166', 800, 'center');
}
