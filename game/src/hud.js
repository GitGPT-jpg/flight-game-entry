// Skylark Courier — the HUD and instruments.
// Everything the pilot needs, drawn on the canvas so it is in every
// screenshot: airspeed and altitude, a compass tape, an artificial horizon,
// fuel, the clock, the score and the next ring. Lit, not sketched.
import { COLORS, RINGS } from './config.js';
import { headingDegrees, nextRing } from './world.js';

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(8,18,30,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180,220,245,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 11, color = COLORS.hudDim) {
  ctx.fillStyle = color;
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function bigValue(ctx, text, x, y, size = 30, color = COLORS.hud) {
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

/** Compass tape across the top, with the heading in degrees. */
function drawCompass(ctx, flight, w) {
  const deg = headingDegrees(flight.heading);
  const cx = w / 2;
  const y = 26;
  ctx.fillStyle = 'rgba(8,18,30,0.55)';
  ctx.beginPath();
  ctx.roundRect(cx - 170, 8, 340, 40, 10);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 170, 8, 340, 40);
  ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const hd = ((Math.round(deg) + d) % 360 + 360) % 360;
    const x = cx + d * 2.6;
    const major = hd % 30 === 0;
    ctx.strokeStyle = major ? COLORS.hud : 'rgba(160,200,225,0.6)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x, y + (major ? 2 : 6));
    ctx.stroke();
    if (major) {
      const name = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[hd] ?? String(hd);
      ctx.fillStyle = COLORS.hud;
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(name, x, y + 20);
    }
  }
  ctx.restore();
  // Centre caret and the numeric heading.
  ctx.fillStyle = COLORS.ringNext;
  ctx.beginPath();
  ctx.moveTo(cx - 6, 8);
  ctx.lineTo(cx + 6, 8);
  ctx.lineTo(cx, 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.hud;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(deg)}°`, cx, 62);
}

/** Artificial horizon: a round gauge that banks and pitches with the plane. */
function drawHorizon(ctx, flight, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(-flight.roll);
  const pitchPx = flight.pitch * r * 1.4;
  ctx.fillStyle = '#3f8fd2';
  ctx.fillRect(-r, -r + pitchPx, r * 2, r - pitchPx);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(-r, pitchPx, r * 2, r - pitchPx + 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, pitchPx);
  ctx.lineTo(r, pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(220,240,255,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed wings marker.
  ctx.fillStyle = COLORS.ringNext;
  ctx.beginPath();
  ctx.moveTo(x - 4, y);
  ctx.lineTo(x + 4, y);
  ctx.lineTo(x, y + 5);
  ctx.closePath();
  ctx.fill();
}

/** The full HUD for one frame. */
export function drawHud(ctx, flight, world, game, w, h) {
  const knots = Math.round(flight.speed * 1.944);
  const feet = Math.round(flight.y * 3.281);
  const vs = Math.round(flight.verticalSpeed * 3.281);
  drawCompass(ctx, flight, w);
  // Airspeed, top left.
  panel(ctx, 16, 16, 168, 74);
  label(ctx, 'AIRSPEED', 28, 36);
  bigValue(ctx, `${knots}`, 28, 68, 30, flight.stalled ? COLORS.hudBad : COLORS.hud);
  label(ctx, 'KT', 96, 68, 13);
  // Throttle bar under the airspeed.
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(28, 76, 144, 6);
  ctx.fillStyle = flight.boost > 0 ? COLORS.ringNext : '#7be495';
  ctx.fillRect(28, 76, 144 * flight.throttle, 6);
  // Altitude, top right.
  panel(ctx, w - 184, 16, 168, 74);
  label(ctx, 'ALTITUDE', w - 172, 36);
  bigValue(ctx, `${feet}`, w - 172, 68, 30);
  label(ctx, 'FT', w - 92, 68, 13);
  label(ctx, `${vs >= 0 ? '+' : ''}${vs} FT/MIN`, w - 172, 86, 11, vs >= 0 ? COLORS.hudDim : COLORS.hudWarn);
  // Fuel, bottom left.
  panel(ctx, 16, h - 78, 190, 62);
  label(ctx, 'FUEL', 28, h - 56);
  const fuelColor = flight.fuel > 30 ? '#7be495' : flight.fuel > 15 ? COLORS.hudWarn : COLORS.hudBad;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(28, h - 46, 166, 10);
  ctx.fillStyle = fuelColor;
  ctx.fillRect(28, h - 46, 166 * (flight.fuel / 100), 10);
  label(ctx, `${Math.round(flight.fuel)}%`, 28, h - 22, 12, fuelColor);
  // Score, rings and clock, bottom right.
  panel(ctx, w - 206, h - 78, 190, 62);
  label(ctx, 'SCORE', w - 194, h - 56);
  bigValue(ctx, `${game.score}`, w - 194, h - 28, 22);
  const passed = world.rings.filter((r) => r.passed).length;
  label(ctx, `RINGS ${passed}/${RINGS.count}`, w - 120, h - 56, 12);
  const clockColor = game.timeLeft < 30 ? COLORS.hudBad : COLORS.hud;
  label(ctx, `${Math.max(0, Math.ceil(game.timeLeft))}s`, w - 120, h - 28, 14, clockColor);
  // Artificial horizon, bottom centre.
  drawHorizon(ctx, flight, w / 2, h - 52, 34);
  // Flight path marker at the centre.
  ctx.strokeStyle = 'rgba(234,246,255,0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.48, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 14, h * 0.48);
  ctx.lineTo(w / 2 - 6, h * 0.48);
  ctx.moveTo(w / 2 + 6, h * 0.48);
  ctx.lineTo(w / 2 + 14, h * 0.48);
  ctx.moveTo(w / 2, h * 0.48 - 14);
  ctx.lineTo(w / 2, h * 0.48 - 6);
  ctx.stroke();
  // Next ring: distance and an edge arrow when it is off screen.
  const ring = nextRing(world);
  if (ring) {
    const dist = Math.round(Math.hypot(ring.x - flight.x, ring.y - flight.y, ring.z - flight.z));
    label(ctx, `NEXT RING  ${dist}m`, w / 2 - 52, 78, 13, COLORS.ringNext);
  }
  // Warnings.
  if (flight.stalled) {
    ctx.fillStyle = COLORS.hudBad;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STALL — PUSH THE NOSE DOWN', w / 2, h * 0.32);
  } else if (flight.fuel < 15) {
    ctx.fillStyle = COLORS.hudWarn;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — FLY A RING', w / 2, h * 0.32);
  }
}

/** Centre-screen message lines (score pops, landings, crashes). */
export function drawBanner(ctx, lines, w, h, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  lines.forEach((line, i) => {
    ctx.fillStyle = line.color ?? COLORS.hud;
    ctx.font = `700 ${line.size ?? 34}px system-ui, sans-serif`;
    ctx.fillText(line.text, w / 2, h * 0.38 + i * (line.size ?? 34) * 1.3);
  });
  ctx.restore();
}
