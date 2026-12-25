import type Phaser from 'phaser';
import { hash } from '../../terrain/noise';
import { bakePixels, circle, gradient, poly, rounded, type Pen } from './bake';

export const LAYER_W = 2048;
/** Not a power of two: Phaser would then repeat it and leak the bottom row into the top. */
export const LAYER_H = 510;

/** One strip of scenery. Sizes are shares of the screen height. */
export interface Layer { scroll: number; bottom: number; height: number; below: string; drift?: number; draw(p: Pen): void }

export interface GroundColours {
  soil: readonly [string, string, string, string, string];
  surface: readonly [string, string, string];
  patches: readonly [string, string];
  crack: string; face: readonly [string, string]; line: string; litBack: string; litFront: string;
  tufts: readonly [string, string, string]; bank: readonly [string, string, string]; dust: number;
}

export interface Theme {
  sky: readonly string[];
  /** Drawn once over the sky in a 1024 x 512 picture. */
  heaven(p: Pen): void;
  layers: readonly Layer[];
  ground: GroundColours;
  props: readonly string[];
  foreground: readonly string[];
}

const W = LAYER_W, H = LAYER_H;
const rnd = (c: number, i: number) => hash(4242, c, i) * 0.5 + 0.5;

/** A hill line that repeats without a seam. Returns its height at x. */
const ridge = (y: number, amp: number, k: number, phase: number, sharp = false) => (x: number): number => {
  const a = (x / W) * Math.PI * 2;
  const s = (n: number, ph: number) => (sharp ? 1 - 2 * Math.abs(Math.asin(Math.sin(a * n / 2 + ph)) / (Math.PI / 2)) : Math.sin(a * n + ph));
  return y - amp * (s(k, phase) + 0.45 * s(k * 2 + (sharp ? 2 : 1), phase * 2.3) + 0.2 * s(k * 5 + (sharp ? 1 : 0), phase * 4));
};

function land(p: Pen, f: (x: number) => number, fill: string | CanvasGradient, rim?: string): void {
  p.beginPath(); p.moveTo(0, H);
  for (let x = 0; x <= W; x += 4) p.lineTo(x, f(x));
  p.lineTo(W, H); p.closePath(); p.fillStyle = fill; p.fill();
  if (!rim) return;
  p.strokeStyle = rim; p.lineWidth = 5; p.beginPath(); for (let x = -8; x <= W + 8; x += 4) p.lineTo(x, f(x) + 1); p.stroke();
}

/** Repeats a drawing across both edges so the strip has no seam. */
function wrap(p: Pen, x: number, fn: () => void): void {
  for (const o of [-W, 0, W]) { p.save(); p.translate(x + o, 0); fn(); p.restore(); }
}

function blob(p: Pen, dots: ReadonlyArray<readonly [number, number, number]>, dark: string, light: string): void {
  p.fillStyle = dark; for (const [x, y, r] of dots) { circle(p, x, y, r); p.fill(); }
  p.fillStyle = light; for (const [x, y, r] of dots) { circle(p, x + r * 0.16, y - r * 0.2, r * 0.74); p.fill(); }
}

function clouds(p: Pen, body: string, shade: string): void {
  for (let i = 0; i < 9; i++) wrap(p, (i / 9) * W + rnd(1, i) * 120, () => {
    const y = 60 + rnd(2, i) * 330, s = 0.5 + rnd(3, i) * 0.9;
    p.translate(0, y); p.scale(s, s);
    p.fillStyle = shade; rounded(p, -110, -8, 220, 30, 15); p.fill();
    p.fillStyle = body; rounded(p, -105, -14, 210, 28, 14); p.fill();
    for (const [x, yy, r] of [[-50, -18, 30], [0, -32, 42], [48, -16, 28]] as const) { circle(p, x, yy, r); p.fill(); }
  });
}

const glow = (p: Pen, x: number, y: number, r: number, inner: string, outer: string) => {
  const g = p.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner); g.addColorStop(1, outer); p.fillStyle = g; p.fillRect(0, 0, 1024, 512);
};

const pine = (p: Pen, y: number, h: number, dark: string, light: string, snow?: string) => {
  p.fillStyle = dark; for (let i = 0; i < 3; i++) { const t = y - h + i * h * 0.26, w = h * (0.17 + i * 0.09); poly(p, 0, t, w, t + h * 0.46, -w, t + h * 0.46); p.fill(); }
  p.fillStyle = light; for (let i = 0; i < 3; i++) { const t = y - h + i * h * 0.26, w = h * (0.17 + i * 0.09); poly(p, 0, t, w, t + h * 0.46, w * 0.15, t + h * 0.4); p.fill(); }
  if (snow) { p.fillStyle = snow; for (let i = 0; i < 3; i++) { const t = y - h + i * h * 0.26, w = h * (0.17 + i * 0.09) * 0.55; poly(p, 0, t, w, t + h * 0.25, 0, t + h * 0.19, -w, t + h * 0.25); p.fill(); } }
};

const country: Theme = {
  sky: ['#4fa6bd', '#8fcbc8', '#f6dfae', '#ffc98a'],
  heaven: (p) => {
    glow(p, 720, 330, 330, '#fff3c8', '#fff3c800');
    p.fillStyle = '#fff8dc'; circle(p, 720, 330, 40); p.fill();
  },
  layers: [
    { scroll: 0.02, bottom: 0.5, height: 0.46, below: '', drift: 0.006, draw: (p) => clouds(p, '#fff6e2', '#f1cfae') },
    { scroll: 0.06, bottom: 0.72, height: 0.4, below: '#a9b9b4', draw: (p) => {
      land(p, ridge(210, 70, 3, 0.6, true), gradient(p, 100, 480, '#7e94a8', '#b9c3b6'));
      land(p, ridge(320, 46, 4, 2.1, true), gradient(p, 230, 500, '#8f9ea6', '#a9b9b4'));
    } },
    { scroll: 0.15, bottom: 0.75, height: 0.42, below: '#b98a45', draw: (p) => {
      const back = ridge(230, 38, 2, 1.2), front = ridge(330, 34, 3, 3.4);
      land(p, back, gradient(p, 180, 420, '#e0ae5e', '#c98f4a'), '#f3cd84');
      // Patchwork fields.
      p.save(); p.globalAlpha = 0.5;
      for (let i = 0; i < 11; i++) wrap(p, (i / 11) * W, () => { const x = (i / 11) * W, y = back(x) + 26; p.fillStyle = ['#a9a04a', '#d98142', '#efc46e'][i % 3]!; poly(p, 0, y, 110, y - 4, 150, y + 62, -24, y + 70); p.fill(); });
      p.restore();
      // A windmill that has given up.
      for (const x of [420, 1500]) wrap(p, x, () => { const y = back(x); p.fillStyle = '#f2e2c6'; poly(p, -17, y + 6, -10, y - 78, 10, y - 78, 17, y + 6); p.fill(); p.fillStyle = '#a5493a'; poly(p, -15, y - 76, 0, y - 97, 15, y - 76); p.fill(); p.strokeStyle = '#7a5148'; p.lineWidth = 6; for (const a of [0.4, 1.97, 3.54]) { p.beginPath(); p.moveTo(0, y - 80); p.lineTo(Math.cos(a) * 52, y - 80 + Math.sin(a) * 52); p.stroke(); } });
      land(p, front, gradient(p, 290, 512, '#c98a43', '#b98a45'), '#e2ac60');
      for (let i = 0; i < 60; i++) wrap(p, rnd(5, i) * W, () => { const x = rnd(5, i) * W, y = front(x) + 4, r = 9 + rnd(6, i) * 9; blob(p, [[0, y - r, r], [r, y - r * 0.7, r * 0.8]], '#a8622f', '#c67b38'); });
    } },
    { scroll: 0.32, bottom: 0.82, height: 0.44, below: '#7d6638', draw: (p) => {
      const g = ridge(330, 26, 2, 0.4);
      for (let i = 0; i < 34; i++) wrap(p, (i / 34) * W + rnd(7, i) * 40, () => {
        const x = (i / 34) * W + rnd(7, i) * 40, y = g(x) + 16, s = 0.7 + rnd(8, i) * 0.7;
        const c = [['#9c4426', '#cf6a34'], ['#a87327', '#dba03c'], ['#8a3432', '#b94f42']][i % 3]!;
        p.fillStyle = '#5f3f3c'; p.fillRect(-4 * s, y - 60 * s, 8 * s, 64 * s);
        blob(p, [[-20 * s, y - 70 * s, 26 * s], [20 * s, y - 72 * s, 28 * s], [0, y - 100 * s, 32 * s]], c[0]!, c[1]!);
      });
      // Barns, slightly folded.
      for (const x of [250, 1190, 1760]) wrap(p, x, () => { const y = g(x) + 10; p.fillStyle = '#9d3f35'; poly(p, -58, y, -52, y - 62, 52, y - 56, 56, y); p.fill(); p.fillStyle = '#5a4550'; poly(p, -66, y - 58, -30, y - 96, 34, y - 92, 64, y - 52); p.fill(); p.fillStyle = '#f0dfc0'; p.fillRect(-16, y - 38, 30, 38); p.fillStyle = '#9d3f35'; p.fillRect(-12, y - 34, 22, 34); });
      land(p, g, gradient(p, 300, 512, '#97793f', '#7d6638'), '#c4a052');
    } },
    { scroll: 0.55, bottom: 0.87, height: 0.4, below: '#5b5233', draw: (p) => {
      const g = ridge(330, 20, 3, 5);
      for (let i = 0; i < 44; i++) wrap(p, (i / 44) * W, () => { const x = (i / 44) * W, y = g(x) + 20, r = 26 + rnd(9, i) * 24; blob(p, [[0, y - r * 0.7, r], [r * 0.9, y - r * 0.4, r * 0.75], [-r * 0.8, y - r * 0.3, r * 0.7]], i % 4 ? '#5d5f30' : '#8a4b2a', i % 4 ? '#7b7d3c' : '#b0632f'); });
      land(p, g, '#5b5233');
    } },
  ],
  ground: {
    soil: ['#a4623f', '#8d4f3a', '#743f38', '#593037', '#3d2536'], surface: ['#8d8294', '#a094a4', '#b5a8b3'], patches: ['#7a6f82', '#c3b6bd'],
    crack: '#6b6074', face: ['#5d5064', '#41364a'], line: '#f2dfa6', litBack: '#ffe9c4', litFront: '#fff0d6',
    tufts: ['#d99a3a', '#b9762f', '#8c8a3c'], bank: ['#b98a3a', '#8a6a35', '#4c3a30'], dust: 0xe8c9a0,
  },
  props: ['tree-orange', 'bush', 'fence', 'tree-red', 'hay', 'pole', 'tree-gold', 'scarecrow', 'bush', 'fence', 'caravan', 'cone', 'sign-slow', 'sign-hill', 'sign-brakes', 'sign-help', 'sign-hope', 'sign-duck'],
  foreground: ['fg-grass', 'fg-rock', 'fg-grass', 'fg-mushrooms', 'fg-tyre', 'fg-grass'],
};

const snow: Theme = {
  sky: ['#4a5fa5', '#8296cf', '#d9c9e6', '#ffd9cf'],
  heaven: (p) => { glow(p, 300, 380, 300, '#fff1e6', '#fff1e600'); p.fillStyle = '#fffaf2'; circle(p, 300, 380, 30); p.fill(); },
  layers: [
    { scroll: 0.02, bottom: 0.48, height: 0.42, below: '', drift: 0.01, draw: (p) => clouds(p, '#f4effb', '#b9b6dc') },
    { scroll: 0.06, bottom: 0.73, height: 0.56, below: '#b8c4e2', draw: (p) => {
      const f = ridge(230, 105, 3, 1.9, true);
      land(p, f, gradient(p, 60, 460, '#6f7fb8', '#b8c4e2'));
      // Snow caps follow the peaks.
      p.save(); p.beginPath(); p.moveTo(0, 0); for (let x = 0; x <= W; x += 8) p.lineTo(x, 205 + 16 * Math.sin(x * (Math.PI * 2 / W) * 44) + 9 * Math.sin(x * (Math.PI * 2 / W) * 71)); p.lineTo(W, 0); p.clip(); land(p, f, '#f7f8ff'); p.restore();
    } },
    { scroll: 0.15, bottom: 0.76, height: 0.42, below: '#c5d3ee', draw: (p) => {
      const g = ridge(270, 42, 2, 0.5); land(p, g, gradient(p, 200, 500, '#e6ecfb', '#c5d3ee'), '#ffffff');
      for (let i = 0; i < 70; i++) wrap(p, rnd(11, i) * W, () => pine(p, g(rnd(11, i) * W) + 8, 34 + rnd(12, i) * 26, '#5b71a4', '#7389ba'));
    } },
    { scroll: 0.32, bottom: 0.82, height: 0.46, below: '#a3b6dd', draw: (p) => {
      const g = ridge(340, 28, 2, 2.6);
      for (let i = 0; i < 42; i++) wrap(p, (i / 42) * W + rnd(13, i) * 30, () => pine(p, g((i / 42) * W) + 18, 90 + rnd(14, i) * 80, '#2f4f73', '#456b8f', '#eef3ff'));
      // Ski huts with a light left on.
      for (const x of [330, 1330]) wrap(p, x, () => { const y = g(x) + 12; p.fillStyle = '#7a4a45'; p.fillRect(-46, y - 48, 92, 50); p.fillStyle = '#f7f8ff'; poly(p, -66, y - 42, 0, y - 98, 66, y - 42); p.fill(); p.fillStyle = '#ffd36b'; p.fillRect(-28, y - 34, 20, 18); p.fillRect(8, y - 34, 20, 18); });
      land(p, g, gradient(p, 310, 512, '#cbd8f3', '#a3b6dd'), '#ffffff');
    } },
    { scroll: 0.55, bottom: 0.88, height: 0.4, below: '#7f97c6', draw: (p) => {
      const g = ridge(330, 24, 3, 1); for (let i = 0; i < 26; i++) wrap(p, (i / 26) * W, () => blob(p, [[0, g((i / 26) * W) + 6, 44], [44, g((i / 26) * W) + 16, 32]], '#8fa6d2', '#bccbea'));
      land(p, g, gradient(p, 320, 512, '#a9bce2', '#7f97c6'));
    } },
  ],
  ground: {
    soil: ['#8197c4', '#6c80b2', '#586a9c', '#465583', '#343f68'], surface: ['#c3d5ef', '#dbe8fb', '#eef5ff'], patches: ['#aecbea', '#ffffff'],
    crack: '#8fb0d8', face: ['#8fa8d4', '#6378ab'], line: '#ffffff', litBack: '#ffffff', litFront: '#ffffff',
    tufts: ['#eef5ff', '#cfdff5', '#b4c8e8'], bank: ['#f4f8ff', '#b6c8ea', '#5a6ea2'], dust: 0xffffff,
  },
  props: ['pine', 'pine', 'snowman', 'fence', 'pine', 'ski-lift', 'igloo', 'pine', 'cone', 'sign-ice', 'sign-cold', 'sign-grit', 'sign-hill', 'sign-duck'],
  foreground: ['fg-drift', 'fg-rock', 'fg-drift', 'fg-ski'],
};

const moon: Theme = {
  sky: ['#120f2b', '#1f1a45', '#3a2a64', '#6b3f7f'],
  heaven: (p) => {
    for (let i = 0; i < 190; i++) { p.globalAlpha = 0.35 + rnd(21, i) * 0.65; p.fillStyle = i % 5 ? '#fff' : '#ffd9a0'; circle(p, rnd(22, i) * 1024, rnd(23, i) * 470, 0.7 + rnd(24, i) * 1.5); p.fill(); }
    p.globalAlpha = 1; glow(p, 740, 150, 150, '#7fd6e855', '#7fd6e800');
    // Home, looking disappointed.
    circle(p, 740, 150, 62); p.save(); p.clip(); p.fillStyle = '#3f9fc0'; p.fillRect(600, 0, 300, 300); p.fillStyle = '#7fc26a';
    for (const [x, y, r] of [[710, 120, 26], [738, 108, 18], [770, 176, 25], [722, 190, 15]] as const) { circle(p, x, y, r); p.fill(); }
    p.fillStyle = '#ffffffc0'; rounded(p, 700, 146, 60, 9, 4); p.fill(); rounded(p, 748, 128, 46, 8, 4); p.fill(); p.fillStyle = '#120f2b66'; circle(p, 700, 176, 74); p.fill(); p.restore();
  },
  layers: [
    { scroll: 0.03, bottom: 0.66, height: 0.34, below: '#4a3a72', draw: (p) => land(p, ridge(260, 95, 4, 0.7, true), gradient(p, 120, 480, '#5d4a88', '#4a3a72')) },
    { scroll: 0.08, bottom: 0.72, height: 0.38, below: '#5b4a80', draw: (p) => land(p, ridge(280, 70, 3, 2.2), gradient(p, 180, 500, '#76639c', '#5b4a80'), '#9582b8') },
    { scroll: 0.16, bottom: 0.77, height: 0.42, below: '#6a5a8c', draw: (p) => {
      const g = ridge(270, 34, 2, 4); land(p, g, gradient(p, 220, 500, '#9080ae', '#6a5a8c'), '#b6a6cf');
      for (let i = 0; i < 24; i++) wrap(p, rnd(25, i) * W, () => { const y = g(rnd(25, i) * W) + 34 + rnd(26, i) * 100, r = 18 + rnd(27, i) * 34; p.fillStyle = '#5a4b7b'; p.beginPath(); p.ellipse(0, y, r, r * 0.3, 0, 0, 7); p.fill(); p.strokeStyle = '#ab9bc6'; p.lineWidth = 4; p.beginPath(); p.ellipse(0, y + 2, r, r * 0.3, 0, 0.2, 2.9); p.stroke(); });
    } },
    { scroll: 0.32, bottom: 0.83, height: 0.44, below: '#574a74', draw: (p) => {
      const g = ridge(340, 26, 2, 1.1);
      // A moon base that failed its inspection.
      for (const x of [380, 1420]) wrap(p, x, () => { const y = g(x) + 14; p.fillStyle = '#c9c0dc'; p.beginPath(); p.arc(0, y, 78, Math.PI, 0); p.fill(); p.fillStyle = '#a597c2'; p.beginPath(); p.arc(0, y, 78, Math.PI, 4.2); p.lineTo(0, y); p.fill(); p.fillRect(74, y - 34, 70, 34); p.fillStyle = '#ffd36b'; for (const o of [-36, 0, 36]) { circle(p, o, y - 28, 9); p.fill(); } p.strokeStyle = '#c9c0dc'; p.lineWidth = 6; p.beginPath(); p.moveTo(120, y - 30); p.lineTo(128, y - 92); p.stroke(); p.beginPath(); p.arc(140, y - 104, 22, 0.6, 3.5); p.stroke(); });
      for (let i = 0; i < 26; i++) wrap(p, rnd(28, i) * W, () => { const y = g(rnd(28, i) * W) + 10, r = 14 + rnd(29, i) * 28; p.fillStyle = '#62547f'; poly(p, -r, y, -r * 0.6, y - r, r * 0.3, y - r * 1.2, r, y); p.fill(); p.fillStyle = '#8b7bab'; poly(p, -r * 0.5, y - r * 0.9, r * 0.3, y - r * 1.15, r * 0.1, y - r * 0.4); p.fill(); });
      land(p, g, gradient(p, 310, 512, '#7c6c9c', '#574a74'), '#a797c2');
    } },
    { scroll: 0.55, bottom: 0.88, height: 0.38, below: '#3f355a', draw: (p) => land(p, ridge(320, 34, 3, 3), gradient(p, 290, 512, '#574a74', '#3f355a'), '#77689a') },
  ],
  ground: {
    soil: ['#8f7fae', '#7a6b9b', '#655784', '#50446d', '#352c4c'], surface: ['#a99bc4', '#c0b3d6', '#d6cbe6'], patches: ['#9486b2', '#e6ddf2'],
    crack: '#8475a3', face: ['#75669a', '#51456f'], line: '#ffb454', litBack: '#f6efff', litFront: '#ffffff',
    tufts: ['#c0b3d6', '#9d8ebb', '#7f70a0'], bank: ['#a99bc4', '#7a6b9b', '#352c4c'], dust: 0xd6cbe6,
  },
  props: ['crater-rock', 'rover', 'crater-rock', 'moon-flag', 'lander', 'crater-rock', 'cone', 'sign-gravity', 'sign-air', 'sign-help-moon', 'sign-duck'],
  foreground: ['fg-rock', 'fg-rock', 'fg-tyre', 'fg-rock'],
};

export const THEMES = { country, snow, moon } as const;
export type ThemeId = keyof typeof THEMES;

export function bakeBackdrop(scene: Phaser.Scene, id: ThemeId): void {
  const t = THEMES[id];
  bakePixels(scene, `${id}-sky`, 1024, 512, (p) => {
    p.fillStyle = gradient(p, 0, 400, ...t.sky); p.fillRect(0, 0, 1024, 512);
    t.heaven(p);
  });
  t.layers.forEach((l, i) => bakePixels(scene, `${id}-layer-${i}`, W, H, (p) => l.draw(p)));
}
