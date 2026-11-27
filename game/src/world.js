// Skylark Courier — the island, the runway, the rings and the clouds.
// The world is a heightfield over a square island with a river valley, a
// lake, a flat airfield and a small town. Everything is derived from one
// seed, so the same seed builds the same course every time.
import { WORLD, RUNWAY, RINGS } from './config.js';
import { fbm2, makeRng, noise2 } from './random.js';

/** The river winds north to south through this x offset curve. */
function riverX(z) {
  return 260 * Math.sin(z / 700) + 120 * Math.sin(z / 260 + 1.3);
}

/** Distance from a point to the river centre line. */
function riverDistance(x, z) {
  return Math.abs(x - riverX(z));
}

/** Height of the bare terrain (before the airfield pad) at x, z. */
export function terrainHeight(x, z, seed) {
  const edge = Math.max(Math.abs(x), Math.abs(z)) / WORLD.size;
  // The island rises into mountains toward its edges.
  const rim = Math.pow(Math.max(0, edge - 0.55) / 0.45, 2) * WORLD.maxHeight * 0.9;
  let h = 34 + fbm2(x, z, seed) * 55 + rim;
  // Carve the river valley.
  const d = riverDistance(x, z);
  const valley = Math.max(0, 1 - d / 260);
  h = h * (1 - valley * 0.85) + WORLD.waterLevel * valley * 0.85;
  // A lake where the river bends south.
  const lakeDx = x - riverX(1200);
  const lakeDz = z - 1200;
  const lake = Math.max(0, 1 - Math.sqrt(lakeDx * lakeDx + lakeDz * lakeDz) / 420);
  h = h * (1 - lake) + WORLD.waterLevel * lake;
  return Math.max(WORLD.waterLevel - 2, h);
}

/** True ground height, with the flat airfield pad around the runway. */
export function groundHeight(x, z, seed) {
  const dx = x - RUNWAY.x;
  const dz = z - RUNWAY.z;
  const along = Math.abs(dx);
  const across = Math.abs(dz);
  const onPad = along < RUNWAY.length / 2 + 60 && across < RUNWAY.width / 2 + 70;
  if (onPad) {
    const blend = Math.max(0, Math.min(1, (RUNWAY.length / 2 + 60 - along) / 60));
    const t = terrainHeight(x, z, seed);
    return t * (1 - blend) + RUNWAY.height * blend;
  }
  return terrainHeight(x, z, seed);
}

/** Build the whole world from a seed. */
export function buildWorld(seed) {
  const rng = makeRng(seed);
  const rings = [];
  // A course that snakes across the island: start over the runway, climb
  // over the hills, cross the river, loop the lake, and come home.
  const waypoints = [
    [-700, 70, 300], [-350, 95, 120], [0, 120, -80], [260, 90, -320],
    [520, 130, -650], [760, 150, -950], [900, 120, -500], [700, 90, -100],
    [420, 110, 250], [120, 80, 620], [-300, 70, 780], [-750, 60, 520],
  ];
  for (let i = 0; i < RINGS.count && i < waypoints.length; i += 1) {
    const [x, y, z] = waypoints[i];
    rings.push({ x, y: Math.max(y, groundHeight(x, z, seed) + 45), z, radius: RINGS.radius, passed: false });
  }
  // Clouds drift slowly; each is a cluster of puffs.
  const clouds = [];
  for (let i = 0; i < 34; i += 1) {
    clouds.push({
      x: (rng() * 2 - 1) * WORLD.size * 0.95,
      y: 150 + rng() * 260,
      z: (rng() * 2 - 1) * WORLD.size * 0.95,
      scale: 50 + rng() * 70,
      drift: 1.5 + rng() * 3,
    });
  }
  // The town: a grid of small houses beside the airfield.
  const houses = [];
  for (let gx = 0; gx < 6; gx += 1) {
    for (let gz = 0; gz < 4; gz += 1) {
      if (rng() < 0.25) continue;
      const x = -1150 + gx * 42 + (rng() * 2 - 1) * 8;
      const z = 620 + gz * 46 + (rng() * 2 - 1) * 8;
      houses.push({
        x, z, y: groundHeight(x, z, seed),
        w: 16 + rng() * 14, d: 14 + rng() * 12, h: 9 + rng() * 14,
        roof: rng() < 0.5 ? '#b5502f' : '#3f5a78',
      });
    }
  }
  // Trees: clumps on the grass, kept off the runway and the river.
  const trees = [];
  for (let i = 0; i < 420; i += 1) {
    const x = (rng() * 2 - 1) * WORLD.size * 0.92;
    const z = (rng() * 2 - 1) * WORLD.size * 0.92;
    const g = groundHeight(x, z, seed);
    if (g > 130 || g < WORLD.waterLevel + 1) continue;
    if (riverDistance(x, z) < 40) continue;
    if (Math.abs(x - RUNWAY.x) < RUNWAY.length / 2 + 80 && Math.abs(z - RUNWAY.z) < RUNWAY.width / 2 + 90) continue;
    trees.push({ x, z, y: g, s: 7 + rng() * 9 });
  }
  return { seed, rings, clouds, houses, trees };
}

/** Where the plane starts: on the runway, facing east, throttle idle. */
export function startPose() {
  return {
    x: RUNWAY.x - RUNWAY.length / 2 + 40,
    y: RUNWAY.height + 2,
    z: RUNWAY.z,
    heading: RUNWAY.heading,
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: 100,
  };
}

/** The next ring the pilot must fly through, or null when the course is done. */
export function nextRing(world) {
  for (const ring of world.rings) if (!ring.passed) return ring;
  return null;
}

/** True when the plane is over the runway strip, low and slow. */
export function overRunway(x, z) {
  return Math.abs(x - RUNWAY.x) < RUNWAY.length / 2 && Math.abs(z - RUNWAY.z) < RUNWAY.width / 2;
}

/** Compass heading in degrees, 0 = north, 90 = east. */
export function headingDegrees(heading) {
  const deg = ((Math.PI / 2 - heading) * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}
