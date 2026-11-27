// Skylark Courier — the flight model.
// An arcade model with real trade-offs: throttle sets speed, the wing only
// flies above its stall speed, banking turns the plane, and climbing costs
// speed. Fuel burns with throttle, so a sortie is a set of decisions.
import { PLANE, RINGS, GAME, RUNWAY } from './config.js';
import { groundHeight, nextRing, overRunway } from './world.js';

/** Fresh flight state for a new sortie. */
export function newFlight(pose) {
  return {
    x: pose.x, y: pose.y, z: pose.z,
    heading: pose.heading, pitch: pose.pitch, roll: pose.roll,
    speed: pose.speed, throttle: pose.throttle, fuel: pose.fuel,
    verticalSpeed: 0, boost: 0, stalled: false,
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Step the flight model one frame.
 * `ctl` carries pitch (-1..1, positive pulls up), roll (-1..1, positive
 * banks right), throttleDelta (-1..1) and boost (true while held).
 * Returns events: 'ring' (with the ring), 'crash', 'landed', 'fuelEmpty'.
 */
export function stepFlight(f, ctl, dt, world) {
  const events = [];
  // Throttle and boost.
  f.throttle = clamp(f.throttle + ctl.throttleDelta * PLANE.throttleRate * dt, 0, 1);
  if (ctl.boost && f.fuel > 0) {
    f.boost = Math.min(1, f.boost + dt * 3);
  } else {
    f.boost = Math.max(0, f.boost - dt * 3);
  }
  // Speed chases the throttle setting; climbing bleeds it, diving gains it.
  const target = f.throttle * PLANE.maxSpeed + f.boost * PLANE.boostSpeed;
  const climbCost = Math.max(0, Math.sin(f.pitch)) * 22;
  f.speed += ((target - climbCost) - f.speed) * Math.min(1, dt * 0.7);
  if (f.speed < 0) f.speed = 0;
  // Attitude follows the controls, with a gentle return to level.
  f.roll = clamp(f.roll + ctl.roll * PLANE.rollRate * dt, -1.1, 1.1);
  f.pitch = clamp(f.pitch + ctl.pitch * PLANE.pitchRate * dt, -0.6, 0.6);
  if (Math.abs(ctl.roll) < 0.05) f.roll *= Math.max(0, 1 - dt * 0.9);
  if (Math.abs(ctl.pitch) < 0.05) f.pitch *= Math.max(0, 1 - dt * 0.7);
  // Banking turns the heading; the turn tightens with speed.
  f.heading += f.roll * PLANE.turnRate * clamp(f.speed / PLANE.cruiseSpeed, 0.3, 1.4) * dt;
  // Lift: the wing flies above stall speed, and sinks below it.
  f.stalled = f.speed < PLANE.stallSpeed && f.y > groundHeight(f.x, f.z, world.seed) + 4;
  const lift = f.stalled ? -PLANE.stallSink : f.speed * Math.sin(f.pitch);
  const oldY = f.y;
  f.y += lift * dt;
  f.verticalSpeed = (f.y - oldY) / Math.max(dt, 0.001);
  // Move forward along the heading and pitch.
  const forward = f.speed * Math.cos(f.pitch) * dt;
  f.x += Math.cos(f.heading) * forward;
  f.z += -Math.sin(f.heading) * forward;
  // Soft ceiling and the island's edge push the plane back.
  if (f.y > PLANE.ceiling) { f.y = PLANE.ceiling; f.pitch = Math.min(f.pitch, 0); }
  const edge = 2150;
  if (Math.abs(f.x) > edge || Math.abs(f.z) > edge) {
    f.heading += Math.PI * dt * 0.6;
  }
  // Fuel burns with throttle and boost.
  f.fuel -= (PLANE.fuelBurn * (0.25 + f.throttle) + PLANE.boostBurn * f.boost) * dt;
  if (f.fuel <= 0) {
    f.fuel = 0;
    f.throttle = 0;
    events.push({ type: 'fuelEmpty' });
  }
  // Ring crossing: the plane passed the ring's plane within its radius.
  const ring = nextRing(world);
  if (ring) {
    const dx = f.x - ring.x;
    const dy = f.y - ring.y;
    const dz = f.z - ring.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < ring.radius) {
      ring.passed = true;
      f.fuel = Math.min(100, f.fuel + RINGS.fuelBonus);
      events.push({ type: 'ring', ring });
    }
  }
  // Terrain collision.
  const ground = groundHeight(f.x, f.z, world.seed);
  if (f.y <= ground + 1.5) {
    f.y = ground + 1.5;
    // A gentle touchdown on the runway at low speed is a landing.
    if (overRunway(f.x, f.z) && f.speed < 34 && Math.abs(f.pitch) < 0.18 && Math.abs(f.roll) < 0.3) {
      events.push({ type: 'landed' });
    } else {
      events.push({ type: 'crash' });
    }
  }
  return events;
}

/** Score for a ring, with a small bonus for keeping speed up. */
export function ringPoints(flight) {
  return RINGS.points + Math.round(flight.speed / 5);
}
