// keyboard-mouse-input.js — keyboard + mouse state for LANTERNFALL.
// Held keys drive movement; pressed keys are edge-triggered actions the
// main loop drains each frame. Mouse position is reported in the game's
// 1280x720 logical space so flare aiming matches what is on screen.

export function createInput(canvas, viewW, viewH) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: viewW / 2, y: viewH / 2, down: false, clicked: false };

  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * viewW;
    mouse.y = ((event.clientY - rect.top) / rect.height) * viewH;
  };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!event.repeat) pressed.add(key);
    held.add(key);
  });
  window.addEventListener('keyup', (event) => held.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', toLogical);
  canvas.addEventListener('mousedown', (event) => { toLogical(event); mouse.down = true; mouse.clicked = true; });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  return {
    mouse,
    /** Movement intent from WASD / arrows plus sprint. */
    moveVector() {
      const x = (held.has('d') || held.has('arrowright') ? 1 : 0) - (held.has('a') || held.has('arrowleft') ? 1 : 0);
      const y = (held.has('s') || held.has('arrowdown') ? 1 : 0) - (held.has('w') || held.has('arrowup') ? 1 : 0);
      return { x, y, sprint: held.has('shift') };
    },
    /** True once per physical press; consumes the press. */
    consume(key) {
      if (!pressed.has(key)) return false;
      pressed.delete(key);
      return true;
    },
    /** Any of these keys pressed this frame? Consumes them all. */
    consumeAny(keys) {
      let hit = false;
      for (const k of keys) if (pressed.delete(k)) hit = true;
      return hit;
    },
    consumeClick() {
      const c = mouse.clicked;
      mouse.clicked = false;
      return c;
    },
    /** Drop stale presses (mode changes, screenshot staging). */
    flush() { pressed.clear(); mouse.clicked = false; },
  };
}
