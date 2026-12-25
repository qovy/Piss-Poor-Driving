import type Phaser from 'phaser';
import { hash } from '../../terrain/noise';
import { bakePixels, circle, gradient, line, paint, poly, rounded, type Pen } from './bake';
import { INK } from './palette';
import { THEMES, type ThemeId } from './themes';

/** Metres from the wheel contact line to the top and bottom of the strip. */
export const GROUND_TOP = -0.5;
export const GROUND_BOTTOM = 5.9;
/** Far edge of the road surface, where roadside objects stand. */
export const ROAD_BACK = -0.34;
/** Bottom of the road slab's front face. */
export const ROAD_FACE_BOTTOM = 0.56;
const ROAD_FRONT = 0.2;

/** The near verge starts this far below the road. */
export const BANK_TOP = 2.75;
export const BANK_BOTTOM = 5.3;
const PIXELS = 2048;

/** One long strip of road and soil that repeats without a seam. */
export function bakeGround(scene: Phaser.Scene, length: number, id: ThemeId): void {
  const c = THEMES[id].ground;
  const d = PIXELS / length;
  bakePixels(scene, `${id}-ground`, PIXELS, Math.ceil((GROUND_BOTTOM - GROUND_TOP) * d), (p) => {
    p.scale(d, d);
    p.translate(0, -GROUND_TOP);
    const L = length;
    const rnd = (ch: number, i: number) => hash(77, ch, i) * 0.5 + 0.5;
    /** Draws something three times so it wraps at both ends. */
    const wrap = (x: number, fn: () => void) => { for (const o of [-L, 0, L]) { p.save(); p.translate(x + o, 0); fn(); p.restore(); } };
    /** A wavy line that meets itself at the ends. */
    const wave = (x: number, a: number, k: number, ph: number) => a * (Math.sin((x / L) * Math.PI * 2 * k + ph) + 0.5 * Math.sin((x / L) * Math.PI * 2 * (k * 2 + 1) + ph * 2));
    const band = (y: number, amp: number, k: number, fill: string | CanvasGradient) => {
      p.fillStyle = fill; p.beginPath(); p.moveTo(-1, GROUND_BOTTOM + 1);
      for (let x = -1; x <= L + 1; x += 0.15) p.lineTo(x, y + wave(x, amp, k, y * 3));
      p.lineTo(L + 1, GROUND_BOTTOM + 1); p.fill();
    };

    // Soil, darker with depth.
    p.fillStyle = c.soil[0]; p.fillRect(0, 0.3, L, 7);
    band(1.15, 0.1, 3, c.soil[1]);
    band(2.3, 0.16, 2, c.soil[2]);
    band(3.6, 0.2, 3, c.soil[3]);
    band(4.9, 0.12, 2, c.soil[4]);
    for (let i = 0; i < 46; i++) {
      const y = 0.75 + rnd(1, i) * 3.9, r = 0.05 + rnd(2, i) * 0.13;
      wrap(rnd(3, i) * L, () => {
        p.fillStyle = i % 3 ? '#00000026' : '#ffcf9a2e';
        p.beginPath(); p.ellipse(0, y, r * 1.5, r, rnd(4, i) * 3, 0, 7); p.fill();
      });
    }
    p.lineWidth = 0.045; p.strokeStyle = INK;
    BURIED.forEach((draw, i) => wrap(((i + 0.35 + rnd(5, i) * 0.4) / BURIED.length) * L, () => {
      p.translate(0, 1.35 + rnd(6, i) * 1.4); p.rotate((rnd(7, i) - 0.5) * 1.4); draw(p);
    }));

    // Dry grass hanging over the soil from under the slab.
    for (let i = 0; i < 130; i++) wrap(((i + rnd(8, i)) / 130) * L, () => {
      const h = 0.12 + rnd(9, i) * 0.22;
      p.fillStyle = c.tufts[i % 3]!;
      p.beginPath(); p.moveTo(-0.09, ROAD_FACE_BOTTOM - 0.06); p.quadraticCurveTo(0, ROAD_FACE_BOTTOM + h * 0.5, 0.02 + (rnd(10, i) - 0.5) * 0.16, ROAD_FACE_BOTTOM + h); p.quadraticCurveTo(0.08, ROAD_FACE_BOTTOM + h * 0.4, 0.1, ROAD_FACE_BOTTOM - 0.06); p.fill();
    });

    // Front face: broken chunks of old tarmac.
    p.fillStyle = gradient(p, ROAD_FRONT, ROAD_FACE_BOTTOM, ...c.face); p.fillRect(0, ROAD_FRONT, L, ROAD_FACE_BOTTOM - ROAD_FRONT);
    p.lineWidth = 0.028; p.strokeStyle = '#2f2638';
    for (let i = 0; i < 34; i++) wrap(((i + rnd(11, i) * 0.6) / 34) * L, () => line(p, 0, ROAD_FRONT, 0.05, 0.36, -0.03, ROAD_FACE_BOTTOM));
    p.fillStyle = '#ffffff14';
    for (let i = 0; i < 40; i++) wrap(rnd(12, i) * L, () => { rounded(p, 0, 0.27 + rnd(13, i) * 0.14, 0.18, 0.05, 0.02); p.fill(); });

    // The surface you drive on.
    p.fillStyle = gradient(p, ROAD_BACK, ROAD_FRONT, ...c.surface); p.fillRect(0, ROAD_BACK, L, ROAD_FRONT - ROAD_BACK);
    for (let i = 0; i < 9; i++) wrap(rnd(14, i) * L, () => {
      p.fillStyle = c.patches[i % 2]!;
      const w = 0.5 + rnd(15, i); poly(p, 0, -0.16, w, -0.2, w + 0.15, 0.08, 0.1, 0.12); p.fill();
    });
    // Faded centre line, painted by someone in a hurry.
    p.fillStyle = c.line;
    for (let i = 0; i < 12; i++) wrap((i / 12) * L + rnd(16, i) * 0.2, () => { const t = (rnd(17, i) - 0.5) * 0.07; poly(p, 0, -0.13 + t, 0.95, -0.13 - t, 0.93, -0.06 - t, -0.03, -0.055 + t); p.fill(); });
    p.strokeStyle = c.crack; p.lineWidth = 0.022;
    for (let i = 0; i < 16; i++) wrap(rnd(18, i) * L, () => line(p, 0, -0.3, 0.1, -0.14, 0.03, -0.02, 0.16, 0.16));

    // Lit edges and outlines.
    p.fillStyle = c.litFront; p.fillRect(0, ROAD_FRONT - 0.045, L, 0.055);
    p.fillStyle = INK; p.fillRect(0, ROAD_FACE_BOTTOM - 0.02, L, 0.045);
    p.fillStyle = c.litBack; p.fillRect(0, ROAD_BACK - 0.01, L, 0.05);
    p.fillStyle = INK; p.fillRect(0, ROAD_BACK - 0.055, L, 0.05);
  });

  // The near verge: a grassy bank between the player and the road.
  bakePixels(scene, `${id}-bank`, PIXELS, Math.ceil((BANK_BOTTOM - BANK_TOP) * d), (p) => {
    p.scale(d, d);
    const L = length, [light, mid, dark] = c.bank;
    const rnd = (ch: number, i: number) => hash(78, ch, i) * 0.5 + 0.5;
    const edge = (x: number) => 0.55 + 0.12 * Math.sin((x / L) * Math.PI * 6) + 0.07 * Math.sin((x / L) * Math.PI * 14);
    const blades = (row: number, count: number, drop: number, size: number, fill: string) => {
      p.fillStyle = fill;
      for (let i = 0; i < count; i++) for (const o of [-L, 0, L]) {
        const x = ((i + rnd(row, i)) / count) * L, y = edge(x) + drop + 0.1, h = size * (0.6 + rnd(row + 1, i) * 0.7), lean = (rnd(row + 2, i) - 0.5) * 0.3;
        p.beginPath(); p.moveTo(x + o - 0.07, y); p.quadraticCurveTo(x + o, y - h * 0.5, x + o + lean, y - h); p.quadraticCurveTo(x + o + 0.05, y - h * 0.4, x + o + 0.09, y); p.fill();
      }
    };
    const fill = (drop: number, colour: string | CanvasGradient) => {
      p.fillStyle = colour; p.beginPath(); p.moveTo(-1, 9); for (let x = -1; x <= L + 1; x += 0.15) p.lineTo(x, edge(x) + drop); p.lineTo(L + 1, 9); p.fill();
    };
    blades(1, 200, 0, 0.36, light); fill(0, light);
    blades(5, 170, 0.3, 0.34, mid); fill(0.3, gradient(p, 0.7, BANK_BOTTOM - BANK_TOP, mid, dark));
  });
  bakePixels(scene, `${id}-deep`, 8, 8, (p) => { p.fillStyle = c.bank[2]; p.fillRect(0, 0, 8, 8); });
}

/** Things previous drivers left behind. */
const BURIED: ReadonlyArray<(p: Pen) => void> = [
  (p) => { // bone
    p.beginPath(); p.arc(-0.24, -0.06, 0.07, 0, 7); p.arc(-0.24, 0.06, 0.07, 0, 7); p.arc(0.24, -0.06, 0.07, 0, 7); p.arc(0.24, 0.06, 0.07, 0, 7); p.rect(-0.22, -0.05, 0.44, 0.1);
    p.stroke(); p.fillStyle = '#efe0c4'; p.fill();
  },
  (p) => { // boot
    p.beginPath(); p.moveTo(-0.16, -0.24); p.lineTo(0.06, -0.24); p.lineTo(0.07, 0.02); p.quadraticCurveTo(0.3, 0.02, 0.3, 0.18); p.lineTo(-0.17, 0.18); p.closePath(); paint(p, '#6f8f4a');
    p.fillStyle = INK; p.fillRect(-0.18, 0.15, 0.49, 0.06);
  },
  (p) => { // teapot
    p.beginPath(); p.arc(0.26, 0, 0.11, -1.4, 1.4); p.stroke(); poly(p, -0.18, 0.04, -0.4, -0.14, -0.33, -0.17, -0.14, -0.06); paint(p, '#5fb0c2');
    p.beginPath(); p.ellipse(0, 0, 0.24, 0.18, 0, 0, 7); paint(p, '#7cc7d2'); circle(p, 0, -0.21, 0.04); paint(p, '#ffd23f');
  },
  (p) => { // old steering wheel
    p.lineWidth = 0.13; circle(p, 0, 0, 0.22); p.stroke(); p.strokeStyle = '#cbbfd0'; p.lineWidth = 0.055; p.stroke(); line(p, -0.2, 0, 0.2, 0); line(p, 0, 0, 0, 0.2);
  },
  (p) => { // sardine tin
    rounded(p, -0.24, -0.12, 0.48, 0.24, 0.07); paint(p, '#d8d0da'); p.lineWidth = 0.03; rounded(p, -0.17, -0.06, 0.34, 0.12, 0.04); paint(p, '#e2a24a');
  },
  (p) => { // sock
    p.beginPath(); p.moveTo(-0.08, -0.25); p.lineTo(0.09, -0.25); p.lineTo(0.09, 0.04); p.quadraticCurveTo(0.28, 0.08, 0.25, 0.2); p.lineTo(-0.02, 0.2); p.quadraticCurveTo(-0.1, 0.14, -0.08, -0.25); p.closePath(); paint(p, '#f2ede0');
    p.fillStyle = '#d9503c'; p.fillRect(-0.06, -0.19, 0.13, 0.05); p.fillRect(-0.06, -0.1, 0.13, 0.05);
  },
];
