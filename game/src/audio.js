// audio.js — the garden's sounds, synthesised, no audio files.
// One job: tiny WebAudio blips for plant, water, harvest and coins, with a
// mute switch. Nothing is fetched; the AudioContext starts on the first
// user gesture, as browsers require.

let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function blip(freq, dur, type, gain, when = 0) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function soundPlant() {
  blip(320, 0.12, 'triangle', 0.12);
  blip(480, 0.1, 'triangle', 0.08, 0.06);
}

export function soundWater() {
  blip(900, 0.09, 'sine', 0.06);
  blip(700, 0.09, 'sine', 0.06, 0.07);
  blip(520, 0.12, 'sine', 0.06, 0.14);
}

export function soundHarvest() {
  blip(523, 0.1, 'triangle', 0.12);
  blip(659, 0.1, 'triangle', 0.12, 0.08);
  blip(784, 0.16, 'triangle', 0.12, 0.16);
}

export function soundCoin() {
  blip(988, 0.08, 'square', 0.05);
  blip(1319, 0.14, 'square', 0.05, 0.07);
}

export function soundError() {
  blip(160, 0.14, 'sawtooth', 0.06);
}

export function soundDay() {
  blip(392, 0.12, 'triangle', 0.1);
  blip(523, 0.12, 'triangle', 0.1, 0.1);
  blip(659, 0.2, 'triangle', 0.1, 0.2);
}
