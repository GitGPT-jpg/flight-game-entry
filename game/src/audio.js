// Skylark Courier — synthesized sound.
// No audio files: a WebAudio engine hum that follows the throttle, wind
// that follows speed, and short chimes for rings, landings and crashes.
// Everything starts on the first user gesture, as browsers require.

/** Fresh audio state; call ensure() on the first gesture. */
export function newAudio() {
  return {
    ctx: null, engine: null, engineGain: null, wind: null, windGain: null,
    muted: false, started: false,
  };
}

/** Create the context and the looping voices. Safe to call more than once. */
export function ensureAudio(audio) {
  if (audio.started || typeof window === 'undefined') return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    // Engine: two detuned saws through a low-pass filter.
    const engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 70;
    const engine2 = ctx.createOscillator();
    engine2.type = 'sawtooth';
    engine2.frequency.value = 71.5;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engine.connect(filter);
    engine2.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engine.start();
    engine2.start();
    // Wind: looped noise through a band-pass filter.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 500;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    wind.start();
    audio.ctx = ctx;
    audio.engine = engine;
    audio.engine2 = engine2;
    audio.engineGain = engineGain;
    audio.windGain = windGain;
    audio.started = true;
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

/** Update the looping voices from the flight state, once a frame. */
export function updateAudio(audio, flight) {
  if (!audio.started || !audio.ctx) return;
  const t = audio.ctx.currentTime;
  const rpm = 55 + flight.throttle * 75 + flight.boost * 30;
  audio.engine?.frequency.setTargetAtTime(rpm, t, 0.1);
  audio.engine2?.frequency.setTargetAtTime(rpm * 1.02, t, 0.1);
  const vol = audio.muted ? 0 : 0.05 + flight.throttle * 0.06;
  audio.engineGain?.gain.setTargetAtTime(vol, t, 0.1);
  const windVol = audio.muted ? 0 : Math.min(0.12, flight.speed / 700);
  audio.windGain?.gain.setTargetAtTime(windVol, t, 0.15);
}

/** A short two-note chime. */
function chime(audio, notes, gap = 0.09, type = 'sine', vol = 0.16) {
  if (!audio.started || !audio.ctx || audio.muted) return;
  notes.forEach((freq, i) => {
    const osc = audio.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0, audio.ctx.currentTime + i * gap);
    gain.gain.linearRampToValueAtTime(vol, audio.ctx.currentTime + i * gap + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + i * gap + 0.5);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(audio.ctx.currentTime + i * gap);
    osc.stop(audio.ctx.currentTime + i * gap + 0.55);
  });
}

export function playRing(audio) {
  chime(audio, [660, 990]);
}

export function playLanding(audio) {
  chime(audio, [523, 659, 784], 0.12);
}

export function playCrash(audio) {
  if (!audio.started || !audio.ctx || audio.muted) return;
  const osc = audio.ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(160, audio.ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(38, audio.ctx.currentTime + 0.5);
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0.3, audio.ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + 0.6);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start();
  osc.stop(audio.ctx.currentTime + 0.65);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
