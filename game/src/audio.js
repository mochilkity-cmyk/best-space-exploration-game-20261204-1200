// audio.js — every sound the game makes, synthesized live.
// One job: WebAudio bleeps, hums and chimes. No audio files, no network.
// The context is created on the first user gesture, never before.

let ctx = null;
let muted = false;
let thrustNodes = null;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Call from the first keydown / pointerdown. Safe to call any time. */
export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

/** Toggle mute. Returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  if (muted) stopThrust();
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, seconds, type, gainValue, slideTo) {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + seconds);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + seconds + 0.02);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

/** A soft click for menus and keys. */
export function playClick() {
  tone(660, 0.07, 'square', 0.05);
}

/** The scan's answering ping. */
export function playScanPing() {
  tone(880, 0.12, 'sine', 0.09, 1320);
}

/** The discovery fanfare: a rising three-note chime. */
export function playDiscovery() {
  tone(523, 0.16, 'sine', 0.1);
  setTimeout(() => tone(659, 0.16, 'sine', 0.1), 110);
  setTimeout(() => tone(784, 0.3, 'sine', 0.12), 220);
}

/** A dull thud for taking a rock hit. */
export function playHit() {
  tone(140, 0.18, 'sawtooth', 0.12, 70);
}

/** A coin-like blip for earning credits. */
export function playCredit() {
  tone(1175, 0.09, 'sine', 0.07);
  setTimeout(() => tone(1568, 0.14, 'sine', 0.07), 80);
}

/** A low warning drone for a solar flare. */
export function playWarning() {
  tone(220, 0.5, 'sawtooth', 0.06, 180);
}

/** A short win arpeggio. */
export function playWin() {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.1), i * 130));
}

/** A descending lose phrase. */
export function playLose() {
  [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.09), i * 160));
}

/** A looping filtered-noise thrust hum while the engines burn. */
export function startThrust() {
  if (muted || thrustNodes) return;
  const c = ensureCtx();
  if (!c) return;
  try {
    const buffer = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.045, c.currentTime);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
    thrustNodes = { src, gain };
  } catch {
    thrustNodes = null;
  }
}

/** Silence the thrust hum. */
export function stopThrust() {
  if (!thrustNodes) return;
  try {
    thrustNodes.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    thrustNodes.src.stop(ctx.currentTime + 0.3);
  } catch {
    // Already stopped.
  }
  thrustNodes = null;
}
