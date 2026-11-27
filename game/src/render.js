// Skylark Courier — the renderer.
// A hand-rolled 3D projection over a 2D canvas: a chase camera follows the
// plane, the heightfield is drawn far-to-near as shaded quads, and the sky,
// clouds, rings, town and the aircraft are drawn on top. No library, no
// images, no network: every pixel comes from this file.
import { WORLD, RUNWAY, COLORS, GAME } from './config.js';
import { groundHeight, headingDegrees } from './world.js';

/** A camera that trails the plane and looks ahead of it. */
export function newCamera() {
  return { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0, heading: 0, pitch: 0, ready: false };
}

/** Move the chase camera toward its ideal spot behind the plane. */
export function updateCamera(cam, flight, dt) {
  const fx = Math.cos(flight.heading);
  const fz = -Math.sin(flight.heading);
  const tx = flight.x - fx * GAME.chaseDistance;
  const ty = flight.y + GAME.chaseHeight;
  const tz = flight.z - fz * GAME.chaseDistance;
  if (!cam.ready) {
    cam.x = tx; cam.y = ty; cam.z = tz; cam.ready = true;
  }
  const k = Math.min(1, dt * 5);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  cam.z += (tz - cam.z) * k;
  cam.lookX = flight.x + fx * 40;
  cam.lookY = flight.y + 2;
  cam.lookZ = flight.z + fz * 40;
  cam.heading = flight.heading;
  cam.pitch = flight.pitch;
}

/** Project a world point to screen space. Returns null behind the camera. */
function project(cam, x, y, z, w, h) {
  const dx = x - cam.x;
  const dy = y - cam.y;
  const dz = z - cam.z;
  // Camera basis: forward, right, up (level, from the camera heading).
  const fx = Math.cos(cam.heading);
  const fz = -Math.sin(cam.heading);
  const rx = -fz;
  const rz = fx;
  const camX = dx * rx + dz * rz;
  const camZ = dx * fx + dz * fz;
  const camY = dy - camZ * Math.tan(cam.pitch * 0.6);
  if (camZ < 2) return null;
  const focal = (GAME.focal * w) / 1280;
  return { x: w / 2 + (camX / camZ) * focal, y: h * 0.48 - (camY / camZ) * focal, z: camZ };
}

function shade(base, light) {
  const n = parseInt(base.slice(1), 16);
  const r = Math.min(255, Math.max(0, ((n >> 16) & 255) * light));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) * light));
  const b = Math.min(255, Math.max(0, (n & 255) * light));
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function terrainColor(x, z, y, seed) {
  const ground = groundHeight(x, z, seed);
  if (y <= WORLD.waterLevel + 0.5) return COLORS.water;
  if (y > WORLD.snowHeight) return COLORS.snow;
  if (y > WORLD.rockHeight) return COLORS.rock;
  if (y < WORLD.waterLevel + 4) return COLORS.sand;
  const t = Math.max(0, Math.min(1, (y - 10) / 140));
  return shade(t < 0.5 ? COLORS.grassLow : COLORS.grassHigh, 0.9 + t * 0.2);
}

function drawSky(ctx, w, h, cam, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(0.55, COLORS.skyMid);
  grad.addColorStop(1, COLORS.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Sun, placed by the clock so the light feels fixed in the world.
  const sunX = w * 0.78;
  const sunY = h * 0.16;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 120);
  glow.addColorStop(0, 'rgba(255,243,196,0.95)');
  glow.addColorStop(0.25, 'rgba(255,243,196,0.35)');
  glow.addColorStop(1, 'rgba(255,243,196,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 120, sunY - 120, 240, 240);
  ctx.fillStyle = COLORS.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
  ctx.fill();
  void time;
}

function drawClouds(ctx, cam, world, w, h) {
  const list = [];
  for (const c of world.clouds) {
    const p = project(cam, c.x, c.y, c.z, w, h);
    if (!p || p.z > WORLD.viewDistance) continue;
    list.push({ c, p });
  }
  list.sort((a, b) => b.p.z - a.p.z);
  for (const { c, p } of list) {
    const s = (c.scale / p.z) * (GAME.focal * w / 1280);
    if (s < 4) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, s, s * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x - s * 0.55, p.y + s * 0.08, s * 0.6, s * 0.3, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + s * 0.55, p.y + s * 0.06, s * 0.65, s * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTerrain(ctx, cam, world, w, h) {
  const cell = WORLD.cell;
  const seed = world.seed;
  // Only the cells roughly in front of the camera.
  const fx = Math.cos(cam.heading);
  const fz = -Math.sin(cam.heading);
  const quads = [];
  const cx = Math.floor(cam.x / cell);
  const cz = Math.floor(cam.z / cell);
  const range = Math.ceil(WORLD.viewDistance / cell);
  for (let gx = cx - range; gx <= cx + range; gx += 1) {
    for (let gz = cz - range; gz <= cz + range; gz += 1) {
      const x0 = gx * cell;
      const z0 = gz * cell;
      const mx = x0 + cell / 2 - cam.x;
      const mz = z0 + cell / 2 - cam.z;
      const forward = mx * fx + mz * fz;
      if (forward < -60 || forward > WORLD.viewDistance) continue;
      const side = Math.abs(mx * -fz + mz * fx);
      if (side > forward * 1.1 + 220) continue;
      const y00 = groundHeight(x0, z0, seed);
      const y10 = groundHeight(x0 + cell, z0, seed);
      const y01 = groundHeight(x0, z0 + cell, seed);
      const y11 = groundHeight(x0 + cell, z0 + cell, seed);
      const depth = forward + (y00 + y10 + y01 + y11) / 4;
      quads.push({ x0, z0, y00, y10, y01, y11, depth });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    const p00 = project(cam, q.x0, q.y00, q.z0, w, h);
    const p10 = project(cam, q.x0 + cell, q.y10, q.z0, w, h);
    const p01 = project(cam, q.x0, q.y01, q.z0 + cell, w, h);
    const p11 = project(cam, q.x0 + cell, q.y11, q.z0 + cell, w, h);
    if (!p00 || !p10 || !p01 || !p11) continue;
    const slope = Math.abs(q.y10 - q.y00) + Math.abs(q.y01 - q.y00);
    const light = 1 - Math.min(0.35, slope / 160);
    const midY = (q.y00 + q.y10 + q.y01 + q.y11) / 4;
    const fill = terrainColor(q.x0 + cell / 2, q.z0 + cell / 2, midY, seed);
    ctx.fillStyle = fill;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(p00.x, p00.y);
    ctx.lineTo(p10.x, p10.y);
    ctx.lineTo(p11.x, p11.y);
    ctx.lineTo(p01.x, p01.y);
    ctx.closePath();
    ctx.fill();
    // Stroke with the same colour so neighbouring quads leave no seam.
    ctx.strokeStyle = fill;
    ctx.lineWidth = 1;
    ctx.stroke();
    void light;
  }
}

function drawRunway(ctx, cam, w, h) {
  const half = RUNWAY.length / 2;
  const hw = RUNWAY.width / 2;
  const c = Math.cos(RUNWAY.heading);
  const s = Math.sin(RUNWAY.heading);
  const corner = (along, across) => {
    const x = RUNWAY.x + (c * along - s * across);
    const z = RUNWAY.z + (-s * along - c * across) * -1;
    return project(cam, x, RUNWAY.height + 0.4, z, w, h);
  };
  const a = corner(-half, -hw);
  const b = corner(half, -hw);
  const d = corner(half, hw);
  const e = corner(-half, hw);
  if (!a || !b || !d || !e) return;
  ctx.fillStyle = COLORS.runway;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(d.x, d.y);
  ctx.lineTo(e.x, e.y);
  ctx.closePath();
  ctx.fill();
  // Centreline dashes.
  ctx.fillStyle = COLORS.runwayMark;
  for (let i = -half + 20; i < half - 10; i += 40) {
    const p1 = corner(i, -2);
    const p2 = corner(i + 18, 2);
    if (!p1 || !p2) continue;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p2.x + 2, p2.y + 2);
    ctx.lineTo(p1.x + 2, p1.y + 2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHouses(ctx, cam, world, w, h) {
  for (const house of world.houses) {
    const base = project(cam, house.x, house.y, house.z, w, h);
    if (!base || base.z > WORLD.viewDistance) continue;
    const top = project(cam, house.x, house.y + house.h, house.z, w, h);
    if (!top) continue;
    const s = Math.max(2, (house.w / base.z) * (GAME.focal * w / 1280));
    ctx.fillStyle = '#d8cdb8';
    ctx.fillRect(base.x - s / 2, top.y, s, base.y - top.y);
    ctx.fillStyle = house.roof;
    ctx.beginPath();
    ctx.moveTo(base.x - s / 2 - 2, top.y);
    ctx.lineTo(base.x, top.y - s * 0.35);
    ctx.lineTo(base.x + s / 2 + 2, top.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTrees(ctx, cam, world, w, h) {
  for (const tree of world.trees) {
    const base = project(cam, tree.x, tree.y, tree.z, w, h);
    if (!base || base.z > WORLD.viewDistance) continue;
    const s = (tree.s / base.z) * (GAME.focal * w / 1280);
    if (s < 2) continue;
    const top = project(cam, tree.x, tree.y + tree.s * 1.6, tree.z, w, h);
    if (!top) continue;
    ctx.fillStyle = '#3f7a34';
    ctx.beginPath();
    ctx.moveTo(base.x, top.y);
    ctx.lineTo(base.x - s * 0.55, base.y);
    ctx.lineTo(base.x + s * 0.55, base.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRings(ctx, cam, world, w, h, flight) {
  const sorted = [...world.rings].sort((a, b) => {
    const da = (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2;
    const db = (b.x - cam.x) ** 2 + (b.z - cam.z) ** 2;
    return db - da;
  });
  let next = null;
  for (const ring of world.rings) if (!ring.passed) { next = ring; break; }
  for (const ring of sorted) {
    const p = project(cam, ring.x, ring.y, ring.z, w, h);
    if (!p || p.z > WORLD.viewDistance) continue;
    const r = (ring.radius / p.z) * (GAME.focal * w / 1280);
    if (r < 2) continue;
    const isNext = ring === next;
    ctx.save();
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.strokeStyle = ring.passed ? COLORS.ringDone : isNext ? COLORS.ringNext : COLORS.ringFar;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = isNext ? 18 : 6;
    ctx.globalAlpha = ring.passed ? 0.45 : 0.95;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (isNext) {
      // A light column so the next ring reads from far away.
      const top = project(cam, ring.x, ring.y + 90, ring.z, w, h);
      if (top) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,210,63,0.5)';
        ctx.lineWidth = Math.max(1, r * 0.05);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(top.x, top.y);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  void flight;
}

/** The aircraft, drawn from the chase view and banked with the roll. */
function drawPlane(ctx, flight, w, h, time) {
  const cx = w / 2;
  const cy = h * 0.52;
  const scale = w / 1280;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-flight.roll * 0.7);
  ctx.scale(scale, scale);
  // Prop blur disc.
  const prop = 26 + Math.sin(time * 40) * 2;
  ctx.fillStyle = 'rgba(200,215,230,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -58, prop, prop * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.moveTo(-6, 34);
  ctx.lineTo(-34, 52);
  ctx.lineTo(-30, 60);
  ctx.lineTo(-4, 48);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6, 34);
  ctx.lineTo(34, 52);
  ctx.lineTo(30, 60);
  ctx.lineTo(4, 48);
  ctx.closePath();
  ctx.fill();
  // Wings.
  ctx.fillStyle = '#e8b23a';
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(-112, 22);
  ctx.lineTo(-106, 42);
  ctx.lineTo(-6, 16);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, -8);
  ctx.lineTo(112, 22);
  ctx.lineTo(106, 42);
  ctx.lineTo(6, 16);
  ctx.closePath();
  ctx.fill();
  // Fuselage.
  const body = ctx.createLinearGradient(-14, 0, 14, 0);
  body.addColorStop(0, '#f4f6f8');
  body.addColorStop(0.5, '#ffffff');
  body.addColorStop(1, '#c9d4de');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -72);
  ctx.quadraticCurveTo(13, -30, 11, 18);
  ctx.quadraticCurveTo(10, 52, 0, 62);
  ctx.quadraticCurveTo(-10, 52, -11, 18);
  ctx.quadraticCurveTo(-13, -30, 0, -72);
  ctx.fill();
  // Canopy.
  ctx.fillStyle = '#7ec8e8';
  ctx.beginPath();
  ctx.ellipse(0, -34, 8, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.ellipse(-3, -40, 3, 7, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Spinner.
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.arc(0, -58, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The plane's shadow on the ground below it. */
function drawShadow(ctx, cam, flight, world, w, h) {
  const ground = groundHeight(flight.x, flight.z, world.seed);
  const p = project(cam, flight.x, ground + 1, flight.z, w, h);
  if (!p || p.z > WORLD.viewDistance) return;
  const s = (10 / Math.max(20, p.z)) * (GAME.focal * w / 1280) * Math.max(0.3, 1 - (flight.y - ground) / 400);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, s * 2.2, s * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Draw the whole 3D scene for one frame. */
export function renderScene(ctx, cam, flight, world, w, h, time) {
  drawSky(ctx, w, h, cam, time);
  drawClouds(ctx, cam, world, w, h);
  drawTerrain(ctx, cam, world, w, h);
  drawRunway(ctx, cam, w, h);
  drawHouses(ctx, cam, world, w, h);
  drawTrees(ctx, cam, world, w, h);
  drawRings(ctx, cam, world, w, h, flight);
  drawShadow(ctx, cam, flight, world, w, h);
  drawPlane(ctx, flight, w, h, time);
}

export { headingDegrees };
