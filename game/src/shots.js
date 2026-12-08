// Staged screenshot states (?shot=play|goal|codex|fulltime). Each one sets the
// match to a fixed, deterministic scene — real renders of the game's own
// code — and freezes the simulation so the frame is stable. Live play
// (no ?shot) is never staged.

import { PITCH_W, PITCH_H } from './config.js';

function place(state, team, idx, x, y) {
  const p = state.players[team * 11 + idx];
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
  p.stamina = 55 + ((idx * 37) % 45);
  return p;
}

export function stageShot(state, name) {
  const S = state;
  if (name === 'play') {
    // 67', Falcons 2-1 up, chain x4, ball travelling between two Falcons
    // on the edge of the Sharks box — both teams, scoreboard and clock live.
    S.timeSec = 67 * 60 + 23;
    S.score = [2, 1];
    S.chain = 4; S.chainTeam = 0;
    S.stats.passes = [31, 24]; S.stats.shots = [7, 5]; S.stats.bestChain = 4;
    S.stats.tackles = [9, 11];
    S.scorers = [
      [{ team: 0, name: 'Mara Voss', minute: 12 }, { team: 0, name: 'Kit Ashford', minute: 54 }],
      [{ team: 1, name: 'Dex Harlow', minute: 38 }],
    ];
    place(S, 0, 0, 70, PITCH_H / 2); // Rook Halloway, GK
    place(S, 0, 1, 300, 150); place(S, 0, 2, 330, 290); place(S, 0, 3, 330, 400); place(S, 0, 4, 300, 540);
    place(S, 0, 5, 520, 340); place(S, 0, 6, 620, 210); place(S, 0, 7, 600, 470);
    const passer = place(S, 0, 8, 760, 250); // Juno Reyes, about to receive
    const shooter = place(S, 0, 9, 830, 340); // Kit Ashford #10, controlled
    place(S, 0, 10, 700, 480);
    place(S, 1, 0, 990, PITCH_H / 2);
    place(S, 1, 1, 850, 160); place(S, 1, 2, 880, 300); place(S, 1, 3, 880, 410); place(S, 1, 4, 850, 540);
    place(S, 1, 5, 700, 340); place(S, 1, 6, 640, 200); place(S, 1, 7, 660, 500);
    place(S, 1, 8, 780, 420); place(S, 1, 9, 620, 330); place(S, 1, 10, 740, 560);
    S.ball.owner = null;
    S.ball.x = 700; S.ball.y = 300; S.ball.vx = 260; S.ball.vy = 60; S.ball.z = 0; S.ball.vz = 0;
    S.ball.lastTouch = 0;
    S.passTarget = passer;
    S.controlled = 9;
    S.tactic = 0;
    S.message = 'CHAIN x4 — ONE MORE PASS AND THE SHOT IS 240%';
    S.messageT = 999;
    S.frozen = true;
    void shooter;
    return true;
  }
  if (name === 'goal') {
    // 78', the ball has just crossed the line: GOAL banner, crowd erupting,
    // Falcons 3-1 up, scorer named on the banner.
    S.timeSec = 78 * 60 + 41;
    S.score = [3, 1];
    S.chain = 0; S.chainTeam = 0;
    S.stats.passes = [38, 29]; S.stats.shots = [9, 6]; S.stats.bestChain = 5;
    S.stats.tackles = [11, 13];
    S.scorers = [
      [{ team: 0, name: 'Mara Voss', minute: 12 }, { team: 0, name: 'Kit Ashford', minute: 54 }, { team: 0, name: 'Juno Reyes', minute: 78 }],
      [{ team: 1, name: 'Dex Harlow', minute: 38 }],
    ];
    S.lastScorer = { team: 0, name: 'Juno Reyes', minute: 78 };
    S.goalFlash = 999;
    S.crowd = 1;
    S.message = 'GOAL! Juno Reyes 78\' — FIRST-TIME STRIKE x2, CHAIN x5';
    S.messageT = 999;
    place(S, 0, 0, 90, PITCH_H / 2);
    place(S, 0, 1, 320, 160); place(S, 0, 2, 350, 300); place(S, 0, 3, 350, 410); place(S, 0, 4, 320, 540);
    place(S, 0, 5, 540, 340); place(S, 0, 6, 640, 220); place(S, 0, 7, 620, 480);
    place(S, 0, 8, 900, 300); // Juno Reyes, arms up in the box
    place(S, 0, 9, 860, 380); place(S, 0, 10, 760, 460);
    place(S, 1, 0, PITCH_W - 30, 320); // Finn Tallow beaten, inside his goal
    place(S, 1, 1, 900, 180); place(S, 1, 2, 920, 330); place(S, 1, 3, 920, 430); place(S, 1, 4, 890, 560);
    place(S, 1, 5, 720, 340); place(S, 1, 6, 660, 210); place(S, 1, 7, 680, 510);
    place(S, 1, 8, 800, 430); place(S, 1, 9, 640, 350); place(S, 1, 10, 760, 580);
    S.ball.owner = null;
    S.ball.x = PITCH_W + 20; S.ball.y = 345; S.ball.vx = 0; S.ball.vy = 0; S.ball.z = 0;
    S.ball.lastTouch = 0;
    S.passTarget = null;
    S.controlled = 9;
    S.tactic = 2;
    S.frozen = true;
    return true;
  }
  if (name === 'codex') {
    S.timeSec = 23 * 60 + 10;
    S.score = [1, 0];
    S.chain = 2; S.chainTeam = 0;
    S.mode = 'codex';
    S.tactic = 0;
    S.frozen = true;
    return true;
  }
  if (name === 'fulltime') {
    // Full-time: Falcons win 3-2, a near-miss story for the Sharks, stats up.
    S.timeSec = 90 * 60;
    S.score = [3, 2];
    S.over = true;
    S.mode = 'fulltime';
    S.stats.passes = [47, 41]; S.stats.shots = [12, 10]; S.stats.bestChain = 5;
    S.stats.tackles = [14, 16];
    S.scorers = [
      [{ team: 0, name: 'Mara Voss', minute: 12 }, { team: 0, name: 'Kit Ashford', minute: 54 }, { team: 0, name: 'Juno Reyes', minute: 78 }],
      [{ team: 1, name: 'Dex Harlow', minute: 38 }, { team: 1, name: 'Mina Frost', minute: 89 }],
    ];
    S.lastScorer = { team: 1, name: 'Mina Frost', minute: 89 };
    S.frozen = true;
    return true;
  }
  return false;
}
