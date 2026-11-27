// Skylark Courier — the screenshot scenes behind ?shot=start|play|end.
// Each scene plays the real rules forward from a fresh world for a fixed
// number of steps, steered by a simple autopilot (bank toward the next ring,
// pitch to its height, keep the throttle up, climb when the ground rises),
// so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { GAME } from './config.js';
import { groundHeight, nextRing } from './world.js';
import { stepFlight } from './physics.js';

const SAMPLE = 1 / 60;
/** The start scene takes off and climbs, so the title shows the valley ahead. */
const START_STEPS = 60 * 8;
const PLAY_STEPS = 60 * 16;
const END_STEPS = 60 * 42;

/** Steer toward the next ring, or hold level flight when the course is done. */
function autopilot(flight, world, reckless) {
  const ring = nextRing(world);
  const ground = groundHeight(flight.x, flight.z, world.seed);
  let throttleDelta = flight.throttle < 0.85 ? 1 : 0;
  let pitch = 0;
  let roll = 0;
  if (reckless) {
    // The end scene's pilot is hurried: low throttle, no terrain avoidance.
    throttleDelta = flight.throttle < 0.45 ? 1 : -1;
    pitch = -0.25;
    roll = 0.5;
    return { pitch, roll, throttleDelta, boost: false };
  }
  if (ring) {
    const dx = ring.x - flight.x;
    const dz = ring.z - flight.z;
    const wantHeading = Math.atan2(-dz, dx);
    let diff = wantHeading - flight.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    roll = Math.max(-0.7, Math.min(0.7, diff * 0.9));
    const dy = ring.y - flight.y;
    pitch = Math.max(-0.7, Math.min(0.7, dy / 120));
  }
  // Never fly into a hillside: climb when the ground ahead is close.
  const aheadX = flight.x + Math.cos(flight.heading) * 120;
  const aheadZ = flight.z - Math.sin(flight.heading) * 120;
  const aheadGround = groundHeight(aheadX, aheadZ, world.seed);
  if (flight.y < aheadGround + 60) pitch = Math.max(pitch, 0.6);
  void ground;
  return { pitch, roll, throttleDelta, boost: false };
}

/** Run the game forward `steps` frames with the autopilot at the stick. */
export function runScene(game, world, flight, steps, scene) {
  // The end scene's pilot flies well for a while, then gets hurried and
  // flies into a hillside, so the frame shows a real crash with a score.
  const recklessAfter = scene === 'end' ? Math.floor(steps * 0.45) : Infinity;
  for (let i = 0; i < steps; i += 1) {
    const ctl = autopilot(flight, world, i >= recklessAfter);
    const events = stepFlight(flight, ctl, SAMPLE, world);
    for (const e of events) {
      if (e.type === 'ring') game.score += 100 + Math.round(flight.speed / 5);
      if (e.type === 'crash') { game.screen = 'crashed'; return; }
      if (e.type === 'landed') game.screen = 'landed';
    }
    game.timeLeft -= SAMPLE;
  }
}

/** How many autopilot steps each scene runs. */
export function sceneSteps(scene) {
  if (scene === 'start') return START_STEPS;
  if (scene === 'end') return END_STEPS;
  return PLAY_STEPS;
}

/** The scene name from the page URL (?shot=start|play|end), or null. */
export function sceneFromUrl() {
  try {
    const q = new URLSearchParams(window.location.search);
    const shot = q.get('shot');
    if (shot === 'start' || shot === 'play' || shot === 'end') return shot;
  } catch {
    // No window (tests): no scene.
  }
  return null;
}

export { GAME };
