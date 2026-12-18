// Tide & Ember — synthesized sound.
//
// No audio files: every sound is a few oscillators shaped by an envelope,
// built with WebAudio on first user gesture. A soft two-note motif identifies
// each suit when its card is played, combat thuds are filtered noise, and the
// win/lose jingles are little four-note phrases. M toggles mute; the choice
// is kept in memory only, so the game stays fully offline and stateless.

let ctx = null;
let master = null;
let muted = false;

/** Create the AudioContext lazily (browsers require a user gesture). */
function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

/** Is sound currently muted? */
export function isMuted() {
  return muted;
}

/** Flip mute; returns the new state so the UI can relabel its button. */
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

/** One enveloped oscillator note. */
function tone(freq, { type = 'sine', dur = 0.18, gain = 0.25, delay = 0, slide = 0 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** A short burst of filtered noise — hits, splashes, shattering stone. */
function noiseBurst({ dur = 0.15, gain = 0.3, delay = 0, freq = 900 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const env = ac.createGain();
  env.gain.setValueAtTime(gain, t0);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(env).connect(master);
  src.start(t0);
}

/** Base pitch per suit — Ember bright, Tide low, Grove warm, Stone deep. */
const SUIT_PITCH = { ember: 660, tide: 330, grove: 440, stone: 196 };

/** A card leaves the hand: two-note suit motif plus a paper swish. */
export function playCardSound(suit) {
  const base = SUIT_PITCH[suit] ?? 440;
  tone(base, { type: 'triangle', dur: 0.16, gain: 0.22 });
  tone(base * 1.5, { type: 'triangle', dur: 0.22, gain: 0.18, delay: 0.07 });
  noiseBurst({ dur: 0.08, gain: 0.06, freq: 2400 });
}

/** A creature lunges: rising whoosh into a thud. */
export function attackSound() {
  tone(180, { type: 'sawtooth', dur: 0.16, gain: 0.1, slide: 260 });
  noiseBurst({ dur: 0.14, gain: 0.28, delay: 0.1, freq: 700 });
}

/** Something takes damage: short low knock, pitch falls with the blow. */
export function hurtSound(amount = 1) {
  tone(160 - Math.min(60, amount * 8), { type: 'square', dur: 0.14, gain: 0.14, slide: -60 });
  noiseBurst({ dur: 0.1, gain: 0.18, freq: 500 });
}

/** Healing: soft rising arpeggio, grove-warm. */
export function healSound() {
  [523, 659, 784].forEach((f, i) =>
    tone(f, { type: 'sine', dur: 0.28, gain: 0.16, delay: i * 0.09 }));
}

/** Drawing cards: quick paper flicks. */
export function drawSound(count = 1) {
  for (let i = 0; i < Math.min(3, count); i++) {
    noiseBurst({ dur: 0.06, gain: 0.08, delay: i * 0.07, freq: 3200 });
  }
}

/** A spell spark crackles. */
export function sparkSound() {
  tone(1200, { type: 'sawtooth', dur: 0.12, gain: 0.1, slide: -800 });
  noiseBurst({ dur: 0.12, gain: 0.2, freq: 3800 });
}

/** Turn passes: a low bell for the Keeper, a bright one for you. */
export function turnSound(yours) {
  tone(yours ? 587 : 294, { type: 'sine', dur: 0.35, gain: 0.18 });
  tone(yours ? 880 : 440, { type: 'sine', dur: 0.3, gain: 0.1, delay: 0.1 });
}

/** Victory jingle: four rising notes over a warm pad. */
export function victorySound() {
  [392, 523, 659, 784].forEach((f, i) =>
    tone(f, { type: 'triangle', dur: 0.45, gain: 0.22, delay: i * 0.14 }));
  tone(262, { type: 'sine', dur: 1.1, gain: 0.14, delay: 0.1 });
  tone(392, { type: 'sine', dur: 1.1, gain: 0.1, delay: 0.1 });
}

/** Defeat: the same phrase sinking into the deep. */
export function defeatSound() {
  [392, 330, 262, 196].forEach((f, i) =>
    tone(f, { type: 'triangle', dur: 0.5, gain: 0.2, delay: i * 0.17 }));
  noiseBurst({ dur: 0.8, gain: 0.08, freq: 300 });
}

/** UI click / select tick. */
export function clickSound() {
  tone(740, { type: 'sine', dur: 0.06, gain: 0.1 });
}

/** Illegal move: dull buzz, never punishing. */
export function deniedSound() {
  tone(140, { type: 'square', dur: 0.12, gain: 0.08 });
}

