// Keyboard + mouse input for CHAINSTRIKE.
// WASD / arrows: move. X or Space: pass (click also passes toward the click).
// Z or C: shoot. Shift: sprint (drains stamina). 1-4: tactics. M: codex. R: restart.

export function createInput() {
  const input = {
    up: false, down: false, left: false, right: false, sprint: false,
    passPressed: false, shootPressed: false,
    click: null, // {x, y} in canvas pixels, consumed by main
    onKey: null, // (code) => void, set by main for tactic/codex/restart keys
  };
  const keys = {};
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys[e.code] = true;
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = true;
    if (e.code === 'KeyX' || e.code === 'Space') input.passPressed = true;
    if (e.code === 'KeyZ' || e.code === 'KeyC') input.shootPressed = true;
    if (input.onKey) input.onKey(e.code);
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    const dir = KEYMAP[e.code];
    if (dir) {
      // Recompute from the keys still held, so releasing one of two keys works.
      input.up = !!(keys.ArrowUp || keys.KeyW);
      input.down = !!(keys.ArrowDown || keys.KeyS);
      input.left = !!(keys.ArrowLeft || keys.KeyA);
      input.right = !!(keys.ArrowRight || keys.KeyD);
      input.sprint = !!(keys.ShiftLeft || keys.ShiftRight);
    }
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.sprint = false;
  });
  return input;
}
