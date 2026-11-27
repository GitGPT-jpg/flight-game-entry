// Skylark Courier — keyboard and mouse input.
// Arrow keys / WASD fly the plane, Shift and Ctrl work the throttle, the
// mouse steers like a stick when it moves, and Space is a short boost.
// Every key the game uses is listed here, so the title screen can show it.

/** Fresh input state. */
export function newInput() {
  return {
    keys: new Set(),
    /** Mouse position relative to the canvas centre, -1..1. */
    mouseX: 0,
    mouseY: 0,
    /** True while the mouse has moved recently (mouse steering active). */
    mouseActive: false,
    /** Callbacks the game wires up: pause, restart, mute, any key. */
    onPause: null,
    onRestart: null,
    onMute: null,
    onAnyKey: null,
  };
}

const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ']);

/** Attach listeners to the window and the canvas. Returns a detach function. */
export function attachInput(input, canvas) {
  let mouseTimer = 0;
  function onKeyDown(e) {
    if (PREVENT.has(e.key)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') input.onPause?.();
    if (e.key === 'r' || e.key === 'R') input.onRestart?.();
    if (e.key === 'm' || e.key === 'M') input.onMute?.();
    input.onAnyKey?.();
  }
  function onKeyUp(e) {
    input.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    input.mouseActive = true;
    clearTimeout(mouseTimer);
    mouseTimer = setTimeout(() => { input.mouseActive = false; }, 2500);
  }
  function onBlur() {
    input.keys.clear();
    input.mouseActive = false;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('mousemove', onMouseMove);
    clearTimeout(mouseTimer);
  };
}

function held(input, ...names) {
  return names.some((n) => input.keys.has(n));
}

/** Read the current control deflection from keys and mouse. */
export function readControls(input) {
  let pitch = 0;
  let roll = 0;
  if (held(input, 'ArrowUp', 'w')) pitch += 1;
  if (held(input, 'ArrowDown', 's')) pitch -= 1;
  if (held(input, 'ArrowLeft', 'a')) roll -= 1;
  if (held(input, 'ArrowRight', 'd')) roll += 1;
  // Mouse steering: the stick follows the pointer when no keys are held.
  if (input.mouseActive && pitch === 0 && roll === 0) {
    roll = Math.max(-1, Math.min(1, input.mouseX * 1.4));
    pitch = Math.max(-1, Math.min(1, -input.mouseY * 1.2));
  }
  let throttleDelta = 0;
  if (held(input, 'Shift')) throttleDelta += 1;
  if (held(input, 'Control', 'c')) throttleDelta -= 1;
  return {
    pitch,
    roll,
    throttleDelta,
    boost: held(input, ' '),
  };
}
