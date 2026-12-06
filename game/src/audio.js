// Lantern of the Last Tide — sound, synthesized, no audio files.
// One job: every sound the game makes, built from WebAudio oscillators
// and filtered noise at run time. The context is created lazily on the
// first user gesture (browsers require that) and every call is safe when
// audio is unavailable or muted.

let ctx = null;
let master = null;

function audioCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
  } catch {
    return null;
  }
  return ctx;
}

export function ensureAudio() {
  const ac = audioCtx();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}

export function setMuted(muted) {
  if (master) master.gain.value = muted ? 0 : 0.22;
}

function tone(freq, dur, type = 'sine', when = 0, vol = 1) {
  const ac = audioCtx();
  if (!ac || !master) return;
  try {
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.5 * vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    // Sound is garnish; a failed blip never breaks the game.
  }
}

function noiseBurst(dur, when = 0, vol = 0.5, lowpass = 1200) {
  const ac = audioCtx();
  if (!ac || !master) return;
  try {
    const t0 = ac.currentTime + when;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  } catch {
    // As above: silence is acceptable, a crash is not.
  }
}

export const sfx = {
  click() { tone(660, 0.07, 'triangle', 0, 0.6); },
  step() { noiseBurst(0.05, 0, 0.25, 500); },
  pickup() { tone(523, 0.12, 'sine'); tone(784, 0.16, 'sine', 0.08); },
  unlock() { tone(220, 0.1, 'square', 0, 0.5); tone(330, 0.14, 'square', 0.1, 0.5); noiseBurst(0.08, 0.05, 0.4, 900); },
  pour() { noiseBurst(0.5, 0, 0.35, 700); tone(392, 0.2, 'sine', 0.3, 0.4); },
  spark() { noiseBurst(0.12, 0, 0.7, 4000); tone(1800, 0.08, 'square', 0, 0.25); },
  light() {
    noiseBurst(0.7, 0, 0.5, 900);
    tone(262, 0.5, 'sine', 0.05);
    tone(330, 0.5, 'sine', 0.12);
    tone(392, 0.6, 'sine', 0.2);
    tone(523, 0.9, 'sine', 0.3);
  },
  win() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((n, i) => tone(n, 0.35, 'triangle', i * 0.13, 0.8));
  },
};
