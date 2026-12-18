// Tiny synthesized harbour sounds: no audio files, no network. Every sound
// is a few oscillators shaped like a bell, a splash or a thump.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  draw: () => tone(620, 0.09, "triangle", 0.06, 880),
  play: () => { tone(330, 0.12, "triangle", 0.1); tone(495, 0.14, "triangle", 0.08, null, 0.05); },
  attack: () => tone(180, 0.16, "sawtooth", 0.08, 70),
  hurt: () => tone(140, 0.2, "square", 0.07, 60),
  heal: () => { tone(523, 0.16, "sine", 0.09); tone(784, 0.22, "sine", 0.09, null, 0.09); },
  spell: () => tone(880, 0.28, "sine", 0.09, 1320),
  tide: () => tone(220, 0.5, "sine", 0.07, 330),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, "triangle", 0.11, null, i * 0.13)),
  loss: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, "triangle", 0.1, null, i * 0.16)),
  click: () => tone(740, 0.05, "triangle", 0.05),
};
