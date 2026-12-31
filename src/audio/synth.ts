import type { Tuning } from '../config/tuning';

/**
 * Every sound in the game, worked out from sums. No recordings, and no browser code, so tests can check them.
 * Each function returns samples between -1 and 1 at RATE.
 */
export const RATE = 24000;

type Voice = Tuning['voice'];
type Wave = (t: number, i: number) => number;

/** The same "random" numbers every time, so a sound is always the same sound. */
function dice(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 31 - 1; };
}

function level(out: Float32Array, peak: number): Float32Array {
  let most = 1e-9;
  for (const v of out) most = Math.max(most, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i]! *= peak / most;
  return out;
}

/** A one-off sound. The ends are eased so that it never clicks. */
function shot(seconds: number, wave: Wave, peak = 0.9): Float32Array {
  const n = Math.round(seconds * RATE), out = new Float32Array(n), ease = RATE * 0.002, tail = Math.min(n / 3, RATE * 0.03);
  for (let i = 0; i < n; i++) out[i] = wave(i / RATE, i) * Math.min(1, i / ease, (n - 1 - i) / tail);
  return level(out, peak);
}

/** A sound that repeats without a seam: the end is blended into the beginning. Steady tones need a blendPower of 1. */
function loop(seconds: number, wave: Wave, peak = 0.8, blendPower = 0.5): Float32Array {
  const n = Math.round(seconds * RATE), blend = Math.round(n * 0.15), raw = new Float32Array(n + blend);
  for (let i = 0; i < raw.length; i++) raw[i] = wave(i / RATE, i);
  const out = raw.slice(0, n);
  for (let i = 0; i < blend; i++) { const k = i / blend; out[i] = raw[i]! * k ** blendPower + raw[n + i]! * (1 - k) ** blendPower; }
  return level(out, peak);
}

/** Noise with everything above `hz` softened away. */
function rumble(seed: number, hz: number): () => number {
  const roll = dice(seed), k = 1 - Math.exp((-2 * Math.PI * hz) / RATE);
  let a = 0, b = 0;
  return () => { a += (roll() - a) * k; b += (a - b) * k; return b; };
}

/** Noise around one pitch: scrapes, squeals and hisses. */
function band(seed: number, hz: number, width: number): () => number {
  const roll = dice(seed), r = Math.exp((-Math.PI * width) / RATE), c = 2 * r * Math.cos((2 * Math.PI * hz) / RATE);
  let a = 0, b = 0;
  return () => { const v = roll() * (1 - r) + c * a - r * r * b; b = a; a = v; return v; };
}

const TAU = 2 * Math.PI;
const fade = (t: number, seconds: number) => Math.exp(-t / seconds);
/** A struck note: a few overtones, the high ones dying first. */
const bell = (t: number, hz: number, ring: number, tones: ReadonlyArray<readonly [number, number]>): number =>
  t < 0 ? 0 : tones.reduce((sum, [k, v]) => sum + Math.sin(TAU * hz * k * t) * v * fade(t, ring / Math.sqrt(k)), 0);
const CHIME = [[1, 1], [2, 0.35], [3.01, 0.18]] as const;
const METAL = [[1, 1], [1.52, 0.8], [2.31, 0.7], [3.17, 0.5], [4.63, 0.35], [6.2, 0.2]] as const;

/** Firing strokes per second in the engine loop. Playing it faster is revving. */
export const ENGINE_HZ = 60;

/**
 * Some turns of an engine: one thump of exhaust per cylinder, no two quite alike.
 * That unevenness is what makes it an engine and not a buzz.
 */
export function engine(v: Voice): Float32Array {
  const strokes = v.cylinders * 6, gap = RATE / ENGINE_HZ, n = Math.round(strokes * gap), out = new Float32Array(n);
  const roll = dice(v.cylinders * 77 + 5), hiss = dice(9);
  const habit = Array.from({ length: v.cylinders }, () => [1 + roll() * v.lumpy, roll() * v.lumpy * 0.16] as const);
  const long = Math.round(gap * 5);
  for (let s = 0; s < strokes; s++) {
    const [loud, late] = habit[s % v.cylinders]!, from = Math.round((s + late) * gap) + n, power = loud * (1 + roll() * v.lumpy * 0.25);
    for (let i = 0; i < long; i++) {
      const t = i / RATE;
      const boom = Math.sin(TAU * v.boom * t) * fade(t, 0.014) + 0.8 * Math.sin(TAU * v.boom * 2.7 * t) * fade(t, 0.01);
      // Small speakers play no bass at all, so the higher rattle has to carry the engine there.
      const bark = (0.5 + v.bark) * (Math.sin(TAU * v.boom * 7.3 * t) * fade(t, 0.007) + 0.7 * Math.sin(TAU * v.boom * 12.6 * t) * fade(t, 0.005));
      out[(from + i) % n]! += power * Math.min(1, i / 10) * (boom + bark + v.hiss * hiss() * fade(t, 0.006));
    }
  }
  // Overdriving it a little, as a rusty exhaust would.
  let mean = 0;
  for (const x of out) mean += x / n;
  level(out, 2.2);
  for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i]! - mean);
  return level(out, 0.85);
}

/** One layer of an engine, and the strokes per second it was made at. */
export interface Layer { hz: number; load: 0 | 1; samples: Float32Array }
export const LAYER_SPEEDS = 4;

/** The strokes per second a layered engine is made at, spread evenly over what it can do. */
export function layerSpeeds(v: Voice): number[] {
  const low = v.idle * 1.2, high = v.top * 0.85;
  return Array.from({ length: LAYER_SPEEDS }, (_, i) => low * (high / low) ** (i / (LAYER_SPEEDS - 1)));
}

/**
 * An engine at one speed. Every stroke is a push of gas into the same pipes, and the pipes ring at their own
 * pitches whatever the engine does. That is what a sped-up recording gets wrong.
 */
export function engineLayer(v: Voice, hz: number, load: 0 | 1): Layer {
  const strokes = v.cylinders * Math.max(4, Math.round((0.9 * hz) / v.cylinders)), n = Math.round((strokes * RATE) / hz), gap = n / strokes;
  const roll = dice(v.cylinders * 31 + Math.round(hz)), habit = dice(v.cylinders * 77 + 5), gas = new Float32Array(n);
  const own = Array.from({ length: v.cylinders }, () => [1 + habit() * v.lumpy, habit() * v.lumpy * 0.1] as const);
  // A valve opens about as sharply at any speed.
  const width = Math.min(gap * 0.16, RATE * (load ? 0.0004 : 0.0008)), long = Math.ceil(gap * 1.8);
  for (let s = 0; s < strokes; s++) {
    // Two turbos, each fed by every other stroke, and no two pipes alike: that is the growl under the howl.
    const [loud, late] = own[s % v.cylinders]!, power = loud * (s % 2 ? 0.8 : 1.12) * (1 + roll() * 0.06), from = (s + late) * gap + n, first = Math.ceil(from);
    for (let i = 0; i < long; i++) {
      const x = (first + i - from) / width, push = x * Math.exp(1 - x);
      gas[(first + i) % n]! += power * push * (1 + v.hiss * (load ? 1.6 : 0.8) * roll());
    }
  }
  let mean = 0;
  for (const x of gas) mean += x / n;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = 0.3 * (gas[i]! - mean);
  // [pitch, sharpness, loudness] of each pipe. More gas wakes up the high ones.
  const pipes = [[v.boom, 1.6, 0.8], [v.boom * 2.2, 2, 0.9], [v.boom * 4.6, 2.4, 1.1 + 0.6 * load], [v.boom * 9.3, 2.6, (0.7 + 0.7 * load) * (0.6 + v.bark)], [v.boom * 18, 2.2, (0.35 + 0.8 * load) * (0.6 + v.bark)], [v.boom * 31, 2, (0.12 + 0.5 * load) * (0.6 + v.bark)]] as const;
  for (const [f, q, loud] of pipes) {
    const w = (TAU * f) / RATE, a = Math.sin(w) / (2 * q), k = a / (1 + a), c1 = (2 * Math.cos(w)) / (1 + a), c2 = (1 - a) / (1 + a);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    // The first lap only gets the pipe ringing, so that the end runs into the beginning.
    for (let i = -n; i < n; i++) {
      const x = gas[i < 0 ? i + n : i]! - mean, y = k * (x - x2) + c1 * y1 - c2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      if (i >= 0) out[i]! += 1.6 * loud * y;
    }
  }
  // Four-stroke firing rate = rpm * cylinders / 120. Keep whole revolutions
  // in each loop so the crank and exhaust harmonics wrap without clicks.
  const w16 = v.cylinders === 16, flatV8 = v.cylinders === 8 && v.gears === 9;
  if (w16 || flatV8) {
    for (let i = 0; i < n; i++) {
      const phase = TAU * strokes * i / n;
      const tone = w16
        ? 0.52 * Math.sin(phase / 4) + 0.32 * Math.sin(phase / 2) + 0.2 * Math.sin(phase / 8) + 0.12 * Math.sin(phase)
        : 0.34 * Math.sin(phase / 2) + 0.4 * Math.sin(phase) + (0.1 + load * 0.23) * Math.sin(2 * phase) + 0.12 * load * Math.sin(3 * phase);
      out[i] = out[i]! * (w16 ? 0.36 : 0.54) + tone;
    }
  }
  level(out, load ? 3.4 : 1.8);
  let power = 0;
  for (let i = 0; i < n; i++) { out[i] = Math.tanh(out[i]!); power += out[i]! ** 2 / n; }
  // All layers equally loud, or gliding between them would be heard.
  const even = 0.27 / Math.sqrt(power);
  for (let i = 0; i < n; i++) out[i] = Math.max(-0.95, Math.min(0.95, out[i]! * even));
  return { hz, load, samples: out };
}

/** Notes of the ice cream van, in half steps from C and beats. Our own tune. */
const JINGLE = [[7, 1], [4, 1], [9, 1], [7, 1], [12, 1.5], [11, 0.5], [9, 1], [5, 1], [7, 1], [2, 1], [4, 2]] as const;
const note = (steps: number, base = 523.25) => base * 2 ** (steps / 12);
const tune = (notes: ReadonlyArray<readonly [number, number]>, beat: number) => { let at = 0; return notes.map(([n, b]) => { const from = at; at += b * beat; return [n, from] as const; }); };

/** How each one-off and loop is made. Worked out the first time it is needed. */
export const SOUNDS = {
  coin: () => shot(0.4, (t) => bell(t, 988, 0.05, CHIME) + bell(t - 0.06, 1319, 0.14, CHIME)),
  fuel: () => { const n = rumble(3, 900); return shot(0.75, (t) => {
    const g = t % 0.13, on = t < 0.4 ? 1 : 0; // Three glugs, then a chime.
    return on * Math.sin(TAU * (190 * g + 900 * g * g)) * fade(g, 0.05) + on * n() * 2 * fade(g, 0.03) + 0.7 * bell(t - 0.38, 660, 0.14, CHIME) + 0.7 * bell(t - 0.46, 880, 0.14, CHIME);
  }); },
  stunt: () => shot(0.7, (t) => [0, 4, 7, 12].reduce((s, n, i) => s + bell(t - i * 0.07, note(n), 0.16, CHIME), 0)),
  record: () => shot(1.5, (t) => ([[0, 0], [0, 0.14], [0, 0.28], [5, 0.42], [4, 0.7], [9, 0.84]] as const).reduce((s, [n, at], i) => {
    const u = t - at; if (u < 0) return s;
    let brass = 0; for (let k = 1; k < 7; k++) brass += Math.sin(TAU * note(n, 349) * k * u) / k;
    return s + brass * Math.min(1, u / 0.02) * fade(u, i === 5 ? 0.3 : 0.09);
  }, 0)),
  thud: () => { const n = rumble(5, 1100); return shot(0.32, (t) => Math.sin(TAU * (95 * t - 70 * t * t)) * fade(t, 0.07) + n() * 5 * fade(t, 0.035) + 0.6 * Math.sin(TAU * 430 * t) * fade(t, 0.025)); },
  crunch: () => { const n = band(6, 1500, 1400), low = rumble(7, 500), r = dice(8); let grain = 1;
    return shot(0.45, (t, i) => { if (i % 260 === 0) grain = 0.25 + Math.abs(r()); return Math.tanh(2 * (grain * n() * 6 * fade(t, 0.1) + low() * 4 * fade(t, 0.06))) + 0.25 * bell(t, 310, 0.1, METAL); }); },
  clang: () => shot(0.8, (t) => bell(t, 420, 0.16, METAL) + 0.6 * bell(t - 0.17, 455, 0.12, METAL) + 0.35 * bell(t - 0.29, 440, 0.12, METAL)),
  smash: () => { const n = band(11, 900, 1500), low = rumble(12, 260), glass = dice(13); let grain = 1;
    const bits = Array.from({ length: 16 }, () => [0.12 + Math.abs(glass()) * 0.8, 1800 + Math.abs(glass()) * 3200] as const);
    return shot(1.5, (t, i) => { if (i % 420 === 0) grain = 0.2 + Math.abs(glass());
      return Math.tanh(2.5 * (low() * 9 * fade(t, 0.16) + grain * n() * 9 * fade(t, 0.26))) + 0.35 * bell(t - 0.05, 260, 0.2, METAL) + bits.reduce((s, [at, hz]) => s + (t > at && t < at + 0.25 ? 0.09 * Math.sin(TAU * hz * (t - at)) * fade(t - at, 0.04) : 0), 0); }); },
  /** The driver leaving. */
  whistle: () => { let turn = 0; return shot(1.3, (t) => {
    const hz = t < 0.35 ? 700 + 1500 * (t / 0.35) : 2200 * (0.16 ** ((t - 0.35) / 0.95));
    turn += (hz * (1 + 0.012 * Math.sin(TAU * 7 * t))) / RATE;
    return (Math.sin(TAU * turn) + 0.12 * Math.sin(2 * TAU * turn)) * Math.min(1, (1.3 - t) / 0.4);
  }, 0.8); },
  /** Out of fuel. A sad horn. */
  womp: () => { let turn = 0; const steps = [3, 2, 1, 0]; return shot(2.1, (t) => {
    const i = Math.min(3, Math.floor(t / 0.36)), u = t - i * 0.36, wah = i === 3 ? Math.sin(TAU * 5.5 * u) : 0;
    turn += (note(steps[i]!, 185) * (1 + 0.02 * wah - (i === 3 ? 0.03 * u : 0))) / RATE;
    let s = 0; for (let k = 1; k < 8; k++) s += Math.sin(TAU * turn * k) / k ** (1.3 - 0.3 * wah);
    return s * Math.min(1, u / 0.03) * (i === 3 ? Math.min(1, (2.1 - t) / 0.5) : Math.min(1, (0.36 - u) / 0.05));
  }, 0.7); },
  sputter: () => { const n = rumble(15, 700); const at = [0, 0.13, 0.31, 0.56, 0.72]; return shot(1, (t) => at.reduce((s, a, i) => (t < a ? s : s + (Math.sin(TAU * 74 * (t - a)) + n() * 3) * fade(t - a, 0.04) * (1 - i * 0.14)), 0)); },
  low: () => shot(0.14, (t) => Math.sin(TAU * 880 * t) + 0.3 * Math.sin(TAU * 1760 * t), 0.5),
  /** The gas let go: a sneeze of air that ends in a flutter. */
  turbo: () => { const n = band(17, 2900, 2200), low = band(18, 1300, 700); return shot(0.55, (t) => Math.tanh(7 * (n() + 0.8 * low())) * fade(t, 0.15) * (1 - Math.min(0.85, t * 6) * (0.5 + 0.5 * Math.sin(TAU * (30 - 14 * t) * t))), 0.8); },
  /** Fuel going off in the exhaust. */
  bang: () => { const n = band(35, 1150, 1300), low = rumble(36, 380); return shot(0.24, (t) => Math.tanh(3 * (n() * 5 * fade(t, 0.022) + low() * 8 * fade(t, 0.035) + 0.8 * Math.sin(TAU * (190 * t - 260 * t * t)) * fade(t, 0.04)))); },
  /** A quick upshift: a crack and a short brap. */
  shift: () => { const n = band(37, 800, 900), low = rumble(38, 500); return shot(0.26, (t) => Math.tanh(2.5 * (n() * 5 + low() * 7) * fade(t, 0.055) * (0.45 + 0.55 * Math.sin(TAU * 62 * t) ** 2))); },
  jingle: () => { const beat = 0.21, notes = tune(JINGLE, beat); return shot(3.4, (t) => notes.reduce((s, [n, at]) => (t < at || t > at + 0.8 ? s : s + bell(t - at, note(n, 1046.5), 0.17, [[1, 1], [2.76, 0.3], [5.4, 0.1]])), 0), 0.6); },
  click: () => { const n = band(19, 1700, 1500); return shot(0.05, (t) => n() * 4 * fade(t, 0.006) + Math.sin(TAU * 340 * t) * fade(t, 0.01), 0.6); },
  /** Nitro kicked in: a rising whoosh with a hard edge of flame. */
  nitro: () => { const n = band(41, 1500, 1300), low = rumble(42, 240); let turn = 0; return shot(0.95, (t) => {
    const hz = 150 + 950 * Math.min(1, t / 0.28) + 90 * Math.sin(TAU * 11 * t);
    turn += hz / RATE;
    const env = Math.min(1, t / 0.05) * fade(Math.max(0, t - 0.16), 0.26);
    return Math.tanh(1.8 * ((Math.sin(TAU * turn) * 0.5 + 0.45 * Math.sin(TAU * turn * 2.01)) * 0.7 + Math.tanh(4 * (n() + 0.8 * low())) * 0.7)) * env;
  }, 0.82); },
  /** Off a trampoline, a jellyfish or a pudding. */
  boing: () => { let turn = 0; return shot(0.6, (t) => { turn += (170 + 260 * Math.min(1, t / 0.12) + 60 * Math.sin(TAU * 17 * t) * fade(t, 0.3)) / RATE; return (Math.sin(TAU * turn) + 0.6 * Math.sin(2 * TAU * turn) + 0.35 * Math.sin(3 * TAU * turn)) * Math.min(1, t / 0.008) * fade(t, 0.17); }, 0.7); },
  buy: () => shot(0.75, (t) => bell(t, 520, 0.03, METAL) + bell(t - 0.09, 1568, 0.2, CHIME) + 0.8 * bell(t - 0.13, 2093, 0.22, CHIME)),
  spool: () => { const n = band(39, 2400, 260); return loop(1, (t) => 0.55 * Math.sin(TAU * 2400 * t) + 0.12 * Math.sin(TAU * 4800 * t) + 2.2 * n(), 0.6, 1); },
  job: () => shot(1, (t) => ([[0, 0], [4, 0.09], [7, 0.18], [12, 0.27], [16, 0.36]] as const).reduce((s, [n, at]) => s + bell(t - at, note(n, 659.26), 0.2, CHIME), 0)),
  /** Space giving way: a groan and a whistle that climb until something has to break. */
  rift: () => { const n = band(51, 700, 900), low = rumble(52, 300); let a = 0, b = 0; return shot(3.9, (t) => {
    const k = t / 3.9; a += (70 + 210 * k ** 2.4) / RATE; b += (240 + 2300 * k ** 3.2) * (1 + 0.02 * Math.sin(TAU * 6 * t)) / RATE;
    const growl = Math.tanh(3 * (Math.sin(TAU * a) + 0.7 * Math.sin(TAU * a * 2.02) + 0.5 * Math.sin(TAU * a * 5.03)));
    return (0.5 * growl + 0.28 * k * Math.sin(TAU * b) + (0.5 + 2 * k) * n() + 3 * low()) * (0.12 + 0.88 * k ** 1.3) * (0.8 + 0.2 * Math.sin(TAU * (3 + 9 * k * k) * t));
  }, 0.75); },
  /** Lightning close enough to smell. */
  zap: () => { const n = band(53, 2600, 3000), low = rumble(54, 420), g = dice(55); let k = 1; return shot(0.6, (t, i) => {
    if (i % 90 === 0) k = g() > 0.1 ? 1 : 0.12;
    return Math.tanh(4 * (k * n() * 3 * fade(t, 0.09) + low() * 7 * fade(t, 0.16))) + 0.2 * k * Math.sign(Math.sin(TAU * 118 * t)) * fade(t, 0.1);
  }, 0.7); },
  /** The bang, and the big chord that comes out of it. */
  nova: () => { const n = band(56, 1200, 1800), low = rumble(57, 240); let a = 0; return shot(3, (t) => {
    a += (150 * fade(t, 0.35) + 42) / RATE;
    const boom = Math.tanh(3 * (Math.sin(TAU * a) * fade(t, 0.5) + low() * 9 * fade(t, 0.5) + n() * 4 * fade(t, 0.16)));
    const glory = [0, 7, 12, 16, 19, 24].reduce((s, m, i) => { const u = t - 0.12 - i * 0.035, hz = note(m, 220); return u < 0 ? s : s + (Math.sin(TAU * hz * u) + 0.5 * Math.sin(TAU * hz * 2.004 * u) + 0.3 * Math.sin(TAU * hz * 3 * u)) * Math.min(1, u / 0.05) * fade(u, 0.75); }, 0);
    return boom + 0.24 * glory;
  }, 0.9); },
  /** Two tones, taking turns. */
  siren: () => { let turn = 0; return loop(1.2, (t) => {
    turn += (t % 1.2 < 0.6 ? 740 : 555) / RATE;
    return 0.7 * Math.sin(TAU * turn) + 0.32 * Math.sin(3 * TAU * turn) + 0.14 * Math.sin(5 * TAU * turn);
  }, 0.6); },
  /** Caught: two whoops and the click of handcuffs. */
  busted: () => { let turn = 0; return shot(1.5, (t) => {
    const u = t < 0.36 ? t : t - 0.4, on = u >= 0 && u < 0.34 && t < 0.76 ? Math.min(1, u / 0.03, (0.34 - u) / 0.05) : 0;
    turn += (520 + 1500 * Math.max(0, u)) / RATE;
    return on * (Math.sin(TAU * turn) + 0.4 * Math.sin(2 * TAU * turn)) + 0.8 * bell(t - 0.9, 1900, 0.05, METAL) + 0.9 * bell(t - 1.06, 1650, 0.09, METAL);
  }, 0.75); },
  wind: () => { const n = band(21, 420, 500), m = band(22, 900, 700); return loop(3, (t) => n() * (1 + 0.35 * Math.sin((TAU * t) / 1.5)) + 0.4 * m()); },
  roll: () => { const n = rumble(23, 170), g = dice(24); let stone = 0; return loop(1.5, () => { const r = g(); if (r > 0.997) stone = r; stone *= 0.93; return n() + 0.05 * stone * g(); }); },
  skid: () => { const a = band(25, 1050, 60), b = band(26, 1390, 90), c = band(27, 2300, 900); return loop(1.2, (t) => (a() + 0.7 * b()) * (1 + 0.3 * Math.sin((TAU * t) / 0.05)) + 0.8 * c()); },
  gravel: () => { const a = band(28, 1500, 1800), g = dice(29); let k = 1; return loop(1.2, (_, i) => { if (i % 110 === 0) k = Math.abs(g()); return a() * (0.3 + k); }); },
  scrape: () => { const a = band(30, 2100, 500), b = band(31, 3300, 700), g = rumble(32, 45); return loop(1.2, () => (a() + 0.6 * b()) * (0.3 + 9 * Math.abs(g()))); },
  fire: () => { const n = rumble(33, 260), g = dice(34); let pop = 0; return loop(2, () => { if (g() > 0.9985) pop = 1; pop *= 0.985; return n() * 1.4 + pop * g() * 0.3; }); },
} satisfies Record<string, () => Float32Array>;

export type SoundName = keyof typeof SOUNDS;
