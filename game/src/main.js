// Skylark Courier — the game loop and screens.
// Title, flying, paused, crashed and landed. The loop runs on
// requestAnimationFrame, the world is seeded, and the best score lives in
// localStorage. Screenshots come from ?shot=start|play|end, which plays the
// real game forward with the autopilot and stops on a fixed frame.
import { GAME, RINGS } from './config.js';
import { buildWorld, startPose, nextRing } from './world.js';
import { newFlight, stepFlight, ringPoints } from './physics.js';
import { newInput, attachInput, readControls } from './input.js';
import { newCamera, updateCamera, renderScene } from './render.js';
import { drawHud, drawBanner } from './hud.js';
import { newAudio, ensureAudio, updateAudio, playRing, playLanding, playCrash, toggleMute } from './audio.js';
import { sceneFromUrl, sceneSteps, runScene } from './shots.js';

const SEED = 20261126;
const BEST_KEY = 'skylark-courier-best';

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Private mode: the score just does not persist.
  }
}

/** Fresh game state for one sortie. */
function newGame() {
  return {
    screen: 'title',
    score: 0,
    timeLeft: GAME.startTime,
    best: loadBest(),
    banner: null,
    bannerUntil: 0,
    crashedAt: 0,
    landedAt: 0,
    muted: false,
  };
}

function showBanner(game, text, sub, color) {
  game.banner = { text, sub, color };
  game.bannerUntil = performance.now() + 2200;
}

export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const status = document.getElementById('status');
  const world = buildWorld(SEED);
  const flight = newFlight(startPose());
  const game = newGame();
  const cam = newCamera();
  const input = newInput();
  const audio = newAudio();
  let last = performance.now();
  let shotScene = null;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function startFlying() {
    ensureAudio(audio);
    if (game.screen === 'title' || game.screen === 'crashed' || game.screen === 'landed') {
      const fresh = newGame();
      fresh.best = game.best;
      Object.assign(game, fresh);
      const pose = startPose();
      Object.assign(flight, newFlight(pose));
      for (const ring of world.rings) ring.passed = false;
      cam.ready = false;
      game.screen = 'playing';
      status.textContent = 'Flying. Fly through the rings.';
    }
  }

  input.onPause = () => {
    if (game.screen === 'playing') {
      game.screen = 'paused';
    } else if (game.screen === 'paused') {
      game.screen = 'playing';
    }
  };
  input.onRestart = () => {
    if (game.screen !== 'title') startFlying();
  };
  input.onMute = () => {
    game.muted = toggleMute(audio);
  };
  input.onAnyKey = () => {
    if (game.screen === 'title') startFlying();
  };
  canvas.addEventListener('pointerdown', () => {
    if (game.screen === 'title') startFlying();
  });
  attachInput(input, canvas);

  // Screenshot scenes: play forward with the autopilot, then hold the frame.
  shotScene = sceneFromUrl();
  if (shotScene) {
    game.screen = 'playing';
    const steps = sceneSteps(shotScene);
    runScene(game, world, flight, steps, shotScene);
    if (shotScene === 'start') {
      // The start scene is the plane climbing out after takeoff, the valley
      // ahead and the runway behind: the title screen sits over that view.
      game.screen = 'title';
    }
    if (game.screen === 'playing') game.screen = 'playing';
    updateCamera(cam, flight, 1 / 60);
    document.title = `Skylark Courier — shot ${shotScene}`;
  }

  function handleEvents(events) {
    for (const e of events) {
      if (e.type === 'ring') {
        const pts = ringPoints(flight);
        game.score += pts;
        game.timeLeft += RINGS.timeBonus;
        showBanner(game, `RING ${world.rings.filter((r) => r.passed).length}/${RINGS.count}  +${pts}`, `+${RINGS.timeBonus}s  +${RINGS.fuelBonus}% fuel`, '#ffd23f');
        playRing(audio);
        if (!nextRing(world)) {
          showBanner(game, 'COURSE COMPLETE!', `Score ${game.score} — keep flying or land`, '#7be495');
        }
      }
      if (e.type === 'landed') {
        game.score += GAME.landingPoints;
        flight.fuel = Math.min(100, flight.fuel + GAME.landingFuel);
        game.screen = 'landed';
        game.landedAt = performance.now();
        playLanding(audio);
        if (game.score > game.best) {
          game.best = game.score;
          saveBest(game.best);
        }
      }
      if (e.type === 'crash') {
        game.screen = 'crashed';
        game.crashedAt = performance.now();
        playCrash(audio);
        status.textContent = `Crashed. Score ${game.score}. Press R to fly again.`;
        if (game.score > game.best) {
          game.best = game.score;
          saveBest(game.best);
        }
      }
    }
  }

  function drawTitle(w, h) {
    ctx.fillStyle = 'rgba(6,14,24,0.45)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 64px system-ui, sans-serif';
    ctx.fillText('SKYLARK COURIER', w / 2, h * 0.3);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText('A valley airmail run — fly the rings, mind the fuel, land her home', w / 2, h * 0.3 + 40);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '500 18px system-ui, sans-serif';
    const lines = [
      '↑ ↓ pitch      ← → bank & turn      SHIFT throttle up      CTRL throttle down',
      'MOUSE steer like a stick      SPACE boost      P pause      R restart      M mute',
      '',
      'Fly through all 10 rings before the clock runs out. Rings add time and fuel.',
      'Land on the runway for a bonus. Mind the hills — and the stall speed.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.52 + i * 30));
    ctx.fillStyle = '#ffd23f';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText(game.best > 0 ? `BEST ${game.best}  —  CLICK OR PRESS ANY KEY TO FLY` : 'CLICK OR PRESS ANY KEY TO FLY', w / 2, h * 0.78);
  }

  function drawPaused(w, h) {
    ctx.fillStyle = 'rgba(6,14,24,0.55)';
    ctx.fillRect(0, 0, w, h);
    drawBanner(ctx, [{ text: 'PAUSED', size: 44 }, { text: 'P to resume · R to restart', size: 18, color: '#9fc4dd' }], w, h);
  }

  function drawCrashed(w, h) {
    ctx.fillStyle = 'rgba(20,6,6,0.45)';
    ctx.fillRect(0, 0, w, h);
    drawBanner(ctx, [
      { text: 'CRASHED', size: 52, color: '#ff5a4e' },
      { text: `Score ${game.score}  ·  Best ${game.best}`, size: 22 },
      { text: 'Press R to fly again', size: 18, color: '#9fc4dd' },
    ], w, h);
  }

  function drawLanded(w, h) {
    ctx.fillStyle = 'rgba(6,20,10,0.4)';
    ctx.fillRect(0, 0, w, h);
    drawBanner(ctx, [
      { text: 'LANDED', size: 52, color: '#7be495' },
      { text: `+${GAME.landingPoints} points  ·  +${GAME.landingFuel}% fuel`, size: 22 },
      { text: `Score ${game.score}  ·  Best ${game.best}`, size: 20 },
      { text: 'Press R to take off again', size: 18, color: '#9fc4dd' },
    ], w, h);
  }

  function frame(now) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const time = now / 1000;
    if (game.screen === 'playing' && !shotScene) {
      const ctl = readControls(input);
      const events = stepFlight(flight, ctl, dt, world);
      handleEvents(events);
      game.timeLeft -= dt;
      if (game.timeLeft <= 0 && game.screen === 'playing') {
        game.timeLeft = 0;
        game.screen = 'crashed';
        game.crashedAt = now;
        playCrash(audio);
        status.textContent = `Out of time. Score ${game.score}. Press R to fly again.`;
        if (game.score > game.best) {
          game.best = game.score;
          saveBest(game.best);
        }
      }
      updateCamera(cam, flight, dt);
      updateAudio(audio, flight);
    }
    if (shotScene) updateCamera(cam, flight, dt);
    renderScene(ctx, cam, flight, world, w, h, time);
    if (game.screen === 'playing' || game.screen === 'paused') {
      drawHud(ctx, flight, world, game, w, h);
    }
    if (game.banner && now < game.bannerUntil && game.screen === 'playing') {
      const alpha = Math.min(1, (game.bannerUntil - now) / 600);
      drawBanner(ctx, [
        { text: game.banner.text, size: 36, color: game.banner.color },
        { text: game.banner.sub, size: 18, color: '#eaf6ff' },
      ], w, h, alpha);
    }
    if (game.screen === 'title') drawTitle(w, h);
    if (game.screen === 'paused') drawPaused(w, h);
    if (game.screen === 'crashed') drawCrashed(w, h);
    if (game.screen === 'landed') drawLanded(w, h);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
