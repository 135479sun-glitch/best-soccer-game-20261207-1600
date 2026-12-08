// CHAINSTRIKE match simulation: players, ball, passing, shooting, stamina,
// pressing, goals, kickoffs, the clock and the full-time whistle.
// One rule drives everything: a completed pass raises the chain (+1 shot
// power, max x5); losing the ball breaks it; a first-time shot doubles it.

import {
  PITCH_W, PITCH_H, GOAL_Y0, GOAL_Y1, GOAL_DEPTH, MATCH_SECONDS, CHAIN_MAX, TEAMS, TACTICS,
} from './config.js';
import { mulberry32 } from './random.js';

const WALK = 150;
const SPRINT = 225;
const BALL_FRICTION = 0.92; // per 60fps step, applied as pow(f, dt*60)
const PASS_SPEED = 520;
const SHOT_BASE = 560;

export function createMatch(seed) {
  const rng = mulberry32(seed);
  const state = {
    rng,
    timeSec: 0, // match seconds; 1 real second = 1 match minute
    half: 1,
    score: [0, 0],
    chain: 0,
    chainTeam: 0,
    tactic: 0, // index into TACTICS
    mode: 'play', // play | codex | fulltime | goal (banner overlay while playing)
    goalFlash: 0, // seconds left on the GOAL banner
    lastScorer: null,
    scorers: [[], []],
    kickoffTeam: 0,
    crowd: 0, // 0..1 excitement; the crowd reacts to the ball crossing the line
    stats: { passes: [0, 0], shots: [0, 0], bestChain: 0, tackles: [0, 0] },
    players: [],
    ball: { x: PITCH_W / 2, y: PITCH_H / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: -1 },
    controlled: 9, // index of the Falcon the human drives (Kit Ashford #10)
    passTarget: null,
    message: '',
    messageT: 0,
    tackleClock: 0,
    over: false,
  };
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < 11; i++) {
      const def = TEAMS[t].players[i];
      const x = t === 0 ? def.fx * PITCH_W : PITCH_W - def.fx * PITCH_W;
      state.players.push({
        team: t, idx: i, name: def.name, number: def.number, pos: def.pos,
        skill: def.skill, rating: def.rating,
        x, y: def.fy * PITCH_H, hx: x, hy: def.fy * PITCH_H,
        vx: 0, vy: 0, stamina: 100, sprinting: false, face: t === 0 ? 1 : -1,
      });
    }
  }
  resetKickoff(state, 0);
  return state;
}

export function clockText(state) {
  const total = Math.min(state.timeSec, 90 * 60);
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function halfText(state) {
  return state.timeSec < 45 * 60 ? '1ST HALF' : '2ND HALF';
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

export function resetKickoff(state, team) {
  state.kickoffTeam = team;
  state.pendingKickoff = 0;
  for (const p of state.players) {
    const def = TEAMS[p.team].players[p.idx];
    p.x = p.team === 0 ? def.fx * PITCH_W : PITCH_W - def.fx * PITCH_W;
    p.y = def.fy * PITCH_H;
    p.vx = 0; p.vy = 0;
    if (p.idx === 9) { p.x = PITCH_W / 2 + (p.team === team ? -14 : 14); p.y = PITCH_H / 2; }
    if (p.idx === 10) { p.x = PITCH_W / 2 + (p.team === team ? 14 : -14); p.y = PITCH_H / 2 + 26; }
  }
  state.ball.x = PITCH_W / 2; state.ball.y = PITCH_H / 2;
  state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0; state.ball.vz = 0;
  state.ball.owner = state.players[team * 11 + 9];
  state.ball.lastTouch = team;
  state.chain = 0; state.chainTeam = team;
  state.controlled = team === 0 ? 9 : 9;
}

export function goalDirection(team) { return team === 0 ? 1 : -1; }

export function nearestTeammate(state, from, exclude) {
  let best = null; let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== from.team || p === exclude) continue;
    const d = dist(p, from) + (p.x * goalDirection(from.team) < from.x * goalDirection(from.team) ? 0 : 40);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Pass toward a chosen teammate (or the best forward option). The ball
// travels — it is not teleported — so a pass can be cut out.
export function doPass(state, from, target) {
  if (!target) target = nearestTeammate(state, from, from);
  if (!target) return false;
  const dx = target.x - state.ball.x; const dy = target.y - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const lead = 0.35; // lead the runner
  const tx = target.x + target.vx * lead; const ty = target.y + target.vy * lead;
  const td = Math.hypot(tx - state.ball.x, ty - state.ball.y) || 1;
  state.ball.vx = (tx - state.ball.x) / td * PASS_SPEED;
  state.ball.vy = (ty - state.ball.y) / td * PASS_SPEED;
  state.ball.owner = null;
  state.passTarget = target;
  state.stats.passes[from.team]++;
  return true;
}

// Shoot at goal. Power = base x (1 + 0.35 x chain) x (2 if first-time).
export function doShoot(state, from, firstTime) {
  const gx = from.team === 0 ? PITCH_W + GOAL_DEPTH : -GOAL_DEPTH;
  const gy = (GOAL_Y0 + GOAL_Y1) / 2 + (state.rng() - 0.5) * 70;
  const dx = gx - state.ball.x; const dy = gy - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  let power = SHOT_BASE * (1 + 0.35 * (state.chainTeam === from.team ? state.chain : 0));
  if (firstTime) power *= 2;
  state.ball.vx = dx / d * power;
  state.ball.vy = dy / d * power;
  state.ball.vz = 260 + state.rng() * 120; // the shot rises
  state.ball.owner = null;
  state.passTarget = null;
  state.stats.shots[from.team]++;
  state.message = firstTime ? 'FIRST-TIME STRIKE x2!' : 'SHOT!';
  state.messageT = 1.2;
}

function stealBall(state, thief) {
  state.ball.owner = thief;
  state.ball.lastTouch = thief.team;
  state.stats.tackles[thief.team]++;
  if (thief.team !== state.chainTeam) { state.chain = 0; state.chainTeam = thief.team; }
}

function onGoal(state, team) {
  state.score[team]++;
  const scorer = state.ball.lastTouch === team ? state.players[team * 11 + 9] : null;
  const name = state.ball.owner ? state.ball.owner.name : (scorer ? scorer.name : TEAMS[team].players[9].name);
  state.lastScorer = { team, name, minute: Math.floor(state.timeSec / 60) + 1 };
  state.scorers[team].push(state.lastScorer);
  state.goalFlash = 3.2;
  state.crowd = 1;
  state.message = `GOAL! ${name} ${state.lastScorer.minute}'`;
  state.messageT = 3.2;
  state.chain = 0;
  state.pendingKickoff = 2.6; // seconds of celebration, then kickoff
}

function aiThink(state, p, dt) {
  const ball = state.ball;
  const dir = goalDirection(p.team);
  const myGoalX = p.team === 0 ? 0 : PITCH_W;
  const oppGoalX = p.team === 0 ? PITCH_W : 0;
  const tactic = TACTICS[state.tactic];
  let tx = p.hx; let ty = p.hy; let speed = WALK;

  // Shape the move: formation spot drifts toward the ball.
  const pull = p.pos === 'GK' ? 0.08 : (tactic.name === 'HIGH PRESS' ? 0.55 : 0.38);
  tx = p.hx + (ball.x - p.hx) * pull;
  ty = p.hy + (ball.y - p.hy) * pull * 0.8;
  if (tactic.name === 'COUNTER' && ball.owner && ball.owner.team !== p.team) {
    tx = p.hx - dir * 60; // sit deep
  }
  if (tactic.name === 'LONG BALL' && ball.owner && ball.owner.team === p.team) {
    ty = p.hy; tx = p.hx + dir * 90; // push the strikers up
  }

  const carrier = ball.owner;
  if (carrier === p) {
    // I have the ball: dribble at goal, pass when pressed, shoot when close.
    const goalDist = Math.hypot(oppGoalX - p.x, (GOAL_Y0 + GOAL_Y1) / 2 - p.y);
    const nearestFoe = closestFoe(state, p);
    if (goalDist < 260 && state.rng() < dt * 2.2) { doShoot(state, p, false); return { x: 0, y: 0, sprint: false }; }
    if (nearestFoe && dist(nearestFoe, p) < 46 && state.rng() < dt * 3) {
      doPass(state, p, nearestTeammate(state, p, p)); return { x: 0, y: 0, sprint: false };
    }
    tx = oppGoalX; ty = (GOAL_Y0 + GOAL_Y1) / 2 + (p.y - (GOAL_Y0 + GOAL_Y1) / 2) * 0.4;
    speed = SPRINT * 0.82;
    return moveToward(p, tx, ty, speed, dt);
  }
  if (carrier && carrier.team !== p.team) {
    // Pressing: the two nearest outfielders hunt the carrier.
    const foes = state.players.filter((q) => q.team === p.team && q.pos !== 'GK')
      .sort((a, b) => dist(a, carrier) - dist(b, carrier));
    if (foes[0] === p || foes[1] === p) {
      return moveToward(p, carrier.x, carrier.y, SPRINT, dt, true);
    }
    // Everyone else: goal-side.
    tx = p.hx + (ball.x - p.hx) * 0.25;
    ty = p.hy;
    return moveToward(p, tx, ty, WALK, dt);
  }
  if (!carrier) {
    // Loose ball: nearest player on each team chases it.
    const mine = state.players.filter((q) => q.team === p.team)
      .sort((a, b) => dist(a, ball) - dist(b, ball))[0];
    if (mine === p) return moveToward(p, ball.x, ball.y, SPRINT, dt, true);
  }
  // Support run: get open for the pass.
  return moveToward(p, tx, ty, speed, dt);
}

function closestFoe(state, p) {
  let best = null; let bd = Infinity;
  for (const q of state.players) {
    if (q.team === p.team) continue;
    const d = dist(q, p);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}

function moveToward(p, tx, ty, speed, dt, sprint) {
  const dx = tx - p.x; const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { x: 0, y: 0, sprint: false };
  return { x: dx / d * speed, y: dy / d * speed, sprint: !!sprint };
}

export function stepMatch(state, input, dt) {
  if (state.over || state.mode !== 'play') return;
  if (state.pendingKickoff) {
    state.pendingKickoff -= dt;
    state.goalFlash = Math.max(0, state.goalFlash - dt);
    state.crowd = Math.max(0.35, state.crowd - dt * 0.12);
    if (state.pendingKickoff <= 0) resetKickoff(state, 1 - state.lastScorer.team);
    return;
  }
  state.timeSec += dt * 60; // 1 real second = 1 match minute
  if (state.timeSec >= 90 * 60) {
    state.timeSec = 90 * 60;
    state.over = true;
    state.mode = 'fulltime';
    return;
  }
  if (state.timeSec >= 45 * 60 && state.half === 1) {
    state.half = 2;
    state.message = 'SECOND HALF — Falcons switch ends';
    state.messageT = 2.5;
  }
  state.goalFlash = Math.max(0, state.goalFlash - dt);
  state.messageT = Math.max(0, state.messageT - dt);
  state.crowd = Math.max(0, state.crowd - dt * 0.05);
  state.tackleClock = Math.max(0, state.tackleClock - dt);

  const ball = state.ball;
  // --- human control: drive the nearest Falcon to the ball when we have it,
  // otherwise the chosen Falcon. Sprint drains stamina; stamina shapes pace.
  const controlled = state.players[state.controlled];
  if (controlled.team === 0 && ball.owner && ball.owner.team === 0) {
    const near = state.players.filter((q) => q.team === 0 && q.pos !== 'GK')
      .sort((a, b) => dist(a, ball) - dist(b, ball))[0];
    if (near && dist(near, ball) < dist(controlled, ball) - 30) state.controlled = near.idx;
  }
  const me = state.players[state.controlled];

  for (const p of state.players) {
    let mv;
    if (p === me && input) {
      const ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      const mag = Math.hypot(ix, iy) || 1;
      const wantSprint = !!input.sprint && p.stamina > 5;
      const sp = (wantSprint ? SPRINT : WALK) * (0.6 + 0.4 * p.stamina / 100);
      mv = { x: ix / mag * sp, y: iy / mag * sp, sprint: wantSprint && (ix || iy) };
      if (ix || iy) p.face = ix !== 0 ? Math.sign(ix) : p.face;
      if (input.passPressed && ball.owner === p) { doPass(state, p, null); input.passPressed = false; }
      if (input.shootPressed && ball.owner === p) {
        doShoot(state, p, state.chainTeam === 0 && state.chain > 0 && state.firstTouchWindow > 0);
        input.shootPressed = false;
      }
    } else if (p.team === 0 && p === me) {
      mv = { x: 0, y: 0, sprint: false };
    } else {
      mv = aiThink(state, p, dt);
    }
    // Stamina: sprinting drains, jogging restores. Tired legs are slower.
    if (mv.sprint) p.stamina = Math.max(0, p.stamina - 22 * dt);
    else p.stamina = Math.min(100, p.stamina + 7 * dt);
    p.sprinting = mv.sprint;
    p.vx = mv.x; p.vy = mv.y;
    p.x = clamp(p.x + mv.x * dt, 12, PITCH_W - 12);
    p.y = clamp(p.y + mv.y * dt, 12, PITCH_H - 12);
  }
  state.firstTouchWindow = Math.max(0, (state.firstTouchWindow || 0) - dt);

  // --- ball ---
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.face * 16;
    ball.y = o.y + 10;
    ball.z = 0;
    // Tackle: a pressing foe glued to the carrier wins it after a short duel.
    const foe = closestFoe(state, o);
    if (foe && dist(foe, o) < 15 && state.tackleClock <= 0) {
      state.tackleClock = 0.9;
      if (state.rng() < 0.55) stealBall(state, foe);
    }
  } else {
    const f = Math.pow(BALL_FRICTION, dt * 60);
    ball.vx *= f; ball.vy *= f;
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    if (ball.z > 0 || ball.vz > 0) {
      ball.vz -= 900 * dt;
      ball.z = Math.max(0, ball.z + ball.vz * dt);
      if (ball.z === 0) ball.vz = 0;
    }
    // A pass that arrives: chain +1, first-time window opens.
    if (state.passTarget) {
      const t = state.passTarget;
      if (dist(t, ball) < 26 && Math.hypot(ball.vx, ball.vy) < 560) {
        ball.owner = t; ball.lastTouch = t.team;
        state.passTarget = null;
        if (t.team === state.chainTeam) {
          state.chain = Math.min(CHAIN_MAX, state.chain + 1);
          state.stats.bestChain = Math.max(state.stats.bestChain, state.chain);
        } else { state.chain = 1; state.chainTeam = t.team; }
        state.firstTouchWindow = 0.9;
        if (t.team === 0) {
          const near = state.players.filter((q) => q.team === 0).sort((a, b) => dist(a, ball) - dist(b, ball))[0];
          state.controlled = near.idx;
        }
      }
    }
    // Interception: a foe close to a travelling ball cuts it out.
    if (!ball.owner && Math.hypot(ball.vx, ball.vy) > 60) {
      for (const p of state.players) {
        if (p.team === state.chainTeam) continue;
        if (dist(p, ball) < 16) { stealBall(state, p); state.passTarget = null; break; }
      }
    }
    // Loose ball pickup.
    if (!ball.owner && Math.hypot(ball.vx, ball.vy) < 120) {
      for (const p of state.players) {
        if (dist(p, ball) < 18) { ball.owner = p; ball.lastTouch = p.team; state.passTarget = null; break; }
      }
    }
    // Walls: bounce off the touchlines, but the goal mouths are open.
    if (ball.y < 10 || ball.y > PITCH_H - 10) {
      ball.y = clamp(ball.y, 10, PITCH_H - 10);
      ball.vy = -ball.vy * 0.6;
    }
    if (ball.x < -GOAL_DEPTH || ball.x > PITCH_W + GOAL_DEPTH) {
      ball.x = clamp(ball.x, -GOAL_DEPTH, PITCH_W + GOAL_DEPTH);
      ball.vx = -ball.vx * 0.5;
    }
    // Goal! The ball crossed the line inside the mouth.
    if (ball.x <= 4 && ball.y > GOAL_Y0 && ball.y < GOAL_Y1 && ball.z < 26) {
      if (state.ball.lastTouch === 1 || ball.vx < 0) onGoal(state, 1);
    } else if (ball.x >= PITCH_W - 4 && ball.y > GOAL_Y0 && ball.y < GOAL_Y1 && ball.z < 26) {
      if (state.ball.lastTouch === 0 || ball.vx > 0) onGoal(state, 0);
    }
    // Behind the goal (outside the mouth): throw-in, ball back to the keeper.
    if (!state.pendingKickoff && (ball.x <= 2 || ball.x >= PITCH_W - 2) && !(ball.y > GOAL_Y0 && ball.y < GOAL_Y1)) {
      const team = ball.x <= 2 ? 0 : 1;
      ball.x = team === 0 ? 60 : PITCH_W - 60; ball.y = PITCH_H / 2;
      ball.vx = 0; ball.vy = 0;
      ball.owner = state.players[team * 11];
      ball.lastTouch = team;
    }
  }
}
