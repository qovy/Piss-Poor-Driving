import type Phaser from 'phaser';
import { bake, circle, gradient, line, paint, poly, rounded, type Pen } from './bake';
import { INK } from './palette';

export interface PropDef { key: string; w: number; h: number; draw(p: Pen): void }

/** Several overlapping circles with one shared outline, shaded and lit. */
function puff(p: Pen, dots: ReadonlyArray<readonly [number, number, number]>, dark: string, mid: string, light: string): void {
  p.beginPath(); for (const [x, y, r] of dots) { p.moveTo(x + r, y); p.arc(x, y, r, 0, 7); }
  p.lineWidth = 0.1; p.stroke(); p.fillStyle = dark; p.fill();
  p.save(); p.clip();
  p.fillStyle = mid; for (const [x, y, r] of dots) { circle(p, x + r * 0.12, y - r * 0.16, r * 0.92); p.fill(); }
  p.fillStyle = light; for (const [x, y, r] of dots) if (y < 0.2) { circle(p, x + r * 0.3, y - r * 0.42, r * 0.74); p.fill(); }
  p.fillStyle = mid; for (const [x, y, r] of dots) { circle(p, x - r * 0.12, y + r * 0.3, r * 0.6); p.fill(); }
  p.restore(); p.lineWidth = 0.05;
}

const tree = (key: string, dark: string, mid: string, light: string): PropDef => ({
  key, w: 3.4, h: 4.6, draw: (p) => {
    poly(p, -0.17, 2.3, -0.1, 0.4, -0.5, -0.2, -0.36, -0.3, 0, 0.1, 0.42, -0.4, 0.54, -0.28, 0.14, 0.45, 0.2, 2.3); paint(p, '#6f4640');
    p.fillStyle = '#8d5d4d'; poly(p, 0.02, 2.3, 0.05, 0.5, 0.12, 0.5, 0.16, 2.3); p.fill();
    puff(p, [[-0.85, -0.35, 0.62], [0.8, -0.4, 0.66], [-0.45, -1.15, 0.72], [0.5, -1.2, 0.76], [0, -0.55, 0.7], [0.05, -1.55, 0.6]], dark, mid, light);
  },
});

const sign = (key: string, lines: string[], face = '#ffd23f', ink = INK): PropDef => ({
  key, w: 2.3, h: 2.5, draw: (p) => {
    poly(p, -0.07, 1.25, -0.04, -0.6, 0.07, -0.6, 0.06, 1.25); paint(p, '#8a7f8f');
    p.save(); p.translate(0, -0.55); p.rotate(((key.length % 5) - 2) * 0.035);
    rounded(p, -1, -0.5, 2, 1, 0.12); paint(p, face);
    p.fillStyle = '#ffffff55'; rounded(p, -0.92, -0.43, 1.84, 0.12, 0.05); p.fill();
    p.fillStyle = ink; p.textAlign = 'center'; p.textBaseline = 'middle';
    const size = Math.min(0.4, 0.78 / lines.length);
    p.font = `900 ${size}px ui-rounded, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
    lines.forEach((t, i) => p.fillText(t, 0, (i - (lines.length - 1) / 2) * size * 1.02 + 0.02, 1.78));
    p.restore();
  },
});

/** Roadside scenery. Each is drawn standing on its bottom edge. */
export const PROPS: readonly PropDef[] = [
  tree('tree-orange', '#b9501f', '#e27a2b', '#ffab4a'),
  tree('tree-red', '#8f2d30', '#c1453a', '#e8745a'),
  tree('tree-gold', '#b07a1e', '#dea92f', '#ffd662'),
  { key: 'bush', w: 2.2, h: 1.3, draw: (p) => puff(p, [[-0.6, 0.25, 0.4], [0.6, 0.25, 0.42], [0, 0.02, 0.52], [0.25, 0.35, 0.4]], '#6d7a2f', '#93a03c', '#c0c65a') },
  { key: 'hay', w: 1.7, h: 1.4, draw: (p) => {
    circle(p, 0, 0.05, 0.62); paint(p, gradient(p, -0.6, 0.7, '#ffdc7a', '#e3ac3f', '#b97d2b'));
    p.strokeStyle = '#a86d22'; p.lineWidth = 0.04; for (const r of [0.45, 0.3, 0.15]) { p.beginPath(); p.arc(0.02, 0.05, r, r * 9, r * 9 + 5.2); p.stroke(); }
  } },
  { key: 'fence', w: 3.4, h: 1.2, draw: (p) => {
    for (const y of [-0.18, 0.18]) { p.save(); p.rotate(y > 0 ? -0.05 : 0.02); rounded(p, -1.6, y - 0.07, 3.2, 0.14, 0.03); paint(p, '#b98f78'); p.restore(); }
    for (const x of [-1.25, 0, 1.25]) { p.save(); p.translate(x, 0); p.rotate(x * 0.06); poly(p, -0.09, 0.7, -0.09, -0.45, 0, -0.54, 0.09, -0.45, 0.09, 0.7); paint(p, '#d0a78c'); p.restore(); }
  } },
  { key: 'scarecrow', w: 2.2, h: 2.7, draw: (p) => {
    p.lineWidth = 0.05; rounded(p, -0.05, -0.6, 0.1, 2, 0.02); paint(p, '#8a5d43'); rounded(p, -0.9, -0.35, 1.8, 0.09, 0.02); paint(p, '#8a5d43');
    poly(p, -0.62, -0.45, 0.62, -0.45, 0.6, -0.17, 0.3, -0.14, 0.36, 0.62, -0.34, 0.6, -0.3, -0.14, -0.6, -0.17); paint(p, '#5f86a3');
    p.fillStyle = '#ffd23f'; for (const x of [-0.7, 0.66]) for (let i = 0; i < 4; i++) { poly(p, x, -0.36, x + (x > 0 ? 0.25 : -0.25), -0.45 + i * 0.09, x, -0.28); p.fill(); }
    p.lineWidth = 0.035; rounded(p, 0.05, 0.1, 0.22, 0.2, 0.01); paint(p, '#e27a2b');
    p.lineWidth = 0.05; circle(p, 0, -0.7, 0.27); paint(p, '#ecd3a0');
    line(p, -0.13, -0.78, -0.05, -0.7); line(p, -0.05, -0.78, -0.13, -0.7); line(p, 0.06, -0.78, 0.14, -0.7); line(p, 0.14, -0.78, 0.06, -0.7);
    p.beginPath(); p.arc(0, -0.5, 0.1, 3.6, 5.8); p.stroke();
    poly(p, -0.4, -0.87, 0.4, -0.93, 0.36, -0.84, -0.38, -0.79); paint(p, '#7a4a2e'); poly(p, -0.22, -0.89, -0.12, -1.24, 0.16, -1.26, 0.22, -0.92); paint(p, '#7a4a2e');
  } },
  { key: 'caravan', w: 4.4, h: 2.7, draw: (p) => {
    for (const x of [-0.65]) { circle(p, x, 0.95, 0.32); paint(p, '#4b4052'); circle(p, x, 0.95, 0.13); paint(p, '#d9d0da'); }
    poly(p, 1.6, 0.85, 2.1, 1.0, 2.1, 1.08, 1.5, 1.02); paint(p, '#8a7f8f');
    p.beginPath(); p.moveTo(-1.85, 0.9); p.lineTo(-1.95, -0.4); p.quadraticCurveTo(-1.85, -1.1, -1.1, -1.15); p.lineTo(1.0, -1.1); p.quadraticCurveTo(1.6, -0.95, 1.75, 0.9); p.lineTo(-0.28, 0.9); p.arc(-0.65, 0.95, 0.4, -0.1, Math.PI + 0.1, true); p.closePath();
    paint(p, gradient(p, -1.1, 0.9, '#fff7e6', '#f0dfc0', '#d8bf9d'));
    p.save(); p.clip(); p.fillStyle = '#e58a5a'; p.fillRect(-2, 0.1, 4, 0.3); p.fillStyle = '#b5633a66'; circle(p, 1.5, 0.8, 0.3); p.fill(); circle(p, -1.8, 0.85, 0.25); p.fill(); p.restore();
    rounded(p, -1.45, -0.7, 1.0, 0.6, 0.09); paint(p, '#7fb5b8'); p.fillStyle = '#ffffff70'; poly(p, -1.35, -0.15, -1.1, -0.65, -0.9, -0.65, -1.15, -0.15); p.fill();
    p.fillStyle = '#d9503c'; poly(p, -1.42, -0.67, -1.1, -0.67, -1.42, -0.3); p.fill();
    rounded(p, 0.25, -0.75, 0.7, 1.6, 0.06); paint(p, '#cfe0d6'); circle(p, 0.84, 0.1, 0.045); paint(p, '#ffd23f');
    // For the leaks.
    poly(p, -1.0, -1.2, -0.45, -1.24, -0.42, -1.12, -0.98, -1.1); paint(p, '#8a7f8f');
  } },
  { key: 'cone', w: 0.9, h: 1, draw: (p) => { rounded(p, -0.36, 0.3, 0.72, 0.13, 0.04); paint(p, '#d9601f'); poly(p, -0.24, 0.3, -0.05, -0.38, 0.05, -0.38, 0.24, 0.3); paint(p, '#ff8a2c'); p.fillStyle = '#fff4dc'; poly(p, -0.16, 0.08, -0.1, -0.12, 0.1, -0.12, 0.16, 0.08); p.fill(); } },
  { key: 'pole', w: 2.4, h: 6, draw: (p) => { poly(p, -0.09, 3, -0.06, -2.7, 0.07, -2.7, 0.1, 3); paint(p, '#7d5a52'); p.save(); p.rotate(0.06); rounded(p, -0.95, -2.4, 1.9, 0.13, 0.03); paint(p, '#8d685c'); rounded(p, -0.7, -1.95, 1.4, 0.12, 0.03); paint(p, '#8d685c'); for (const x of [-0.8, 0.8]) { rounded(p, x - 0.06, -2.57, 0.12, 0.18, 0.04); paint(p, '#7fb5b8'); } p.restore(); } },
  sign('sign-slow', ['TOO LATE', 'TO SLOW DOWN']),
  sign('sign-hill', ['HILL', '(ANOTHER ONE)'], '#fff4dc'),
  sign('sign-brakes', ['BRAKES?', 'NEVER MET THEM'], '#e8745a', '#fff4dc'),
  sign('sign-help', ['HELP: 90 KM', 'BACK THERE'], '#5fb0a2'),
  sign('sign-hope', ['NOW LEAVING', 'DIGNITY'], '#5f86a3', '#fff4dc'),
  sign('sign-duck', ['DUCK XING'], '#ffd23f'),
  // Snow.
  sign('sign-ice', ['SLIPPERY', 'WHEN EXISTING'], '#fff'),
  sign('sign-cold', ['MOUNT NOPE', 'TOLD YOU'], '#d9503c', '#fff4dc'),
  sign('sign-grit', ['GRIT AHEAD', '(EMOTIONAL)'], '#ffd23f'),
  { key: 'pine', w: 2.6, h: 4.6, draw: (p) => {
    poly(p, -0.14, 2.3, -0.1, 1, 0.1, 1, 0.14, 2.3); paint(p, '#6f4640');
    for (let i = 2; i >= 0; i--) {
      const t = -2.2 + i * 1.02, w = 0.72 + i * 0.24;
      poly(p, 0, t, w, t + 1.6, w * 0.4, t + 1.45, 0, t + 1.62, -w * 0.4, t + 1.45, -w, t + 1.6); paint(p, '#2f5f73');
      p.fillStyle = '#4a8494'; poly(p, 0.03, t + 0.15, w * 0.84, t + 1.48, w * 0.3, t + 1.32); p.fill();
      p.fillStyle = '#f7faff'; poly(p, 0, t + 0.04, w * 0.5, t + 0.8, w * 0.2, t + 0.68, 0, t + 0.86, -w * 0.22, t + 0.68, -w * 0.5, t + 0.82); p.fill();
    }
  } },
  { key: 'snowman', w: 1.9, h: 2.4, draw: (p) => {
    p.strokeStyle = '#7a4a2e'; line(p, -0.4, -0.1, -0.85, -0.4); line(p, 0.4, -0.1, 0.8, 0.15); p.strokeStyle = INK;
    circle(p, 0, 0.65, 0.55); paint(p, gradient(p, 0, 1.2, '#fff', '#c3d2ee')); circle(p, 0.04, -0.12, 0.4); paint(p, gradient(p, -0.5, 0.3, '#fff', '#cfdcf4')); circle(p, 0.12, -0.7, 0.3); paint(p, '#fff');
    poly(p, 0.18, -0.7, 0.6, -0.52, 0.17, -0.6); paint(p, '#ff8a2c'); p.fillStyle = INK; circle(p, 0.08, -0.8, 0.035); p.fill(); circle(p, 0.24, -0.8, 0.035); p.fill();
    p.lineWidth = 0.035; p.beginPath(); p.arc(0.13, -0.44, 0.09, 3.9, 5.6); p.stroke(); poly(p, -0.13, -0.92, 0.28, -1.02, 0.22, -1.15, -0.13, -1.1); paint(p, '#d9503c');
  } },
  { key: 'igloo', w: 3, h: 1.7, draw: (p) => { p.beginPath(); p.arc(-0.2, 0.75, 1.1, Math.PI, 0); p.closePath(); paint(p, gradient(p, -0.4, 0.8, '#fff', '#b9cdec')); p.lineWidth = 0.03; p.strokeStyle = '#8fb0d8'; for (const y of [0.4, 0.05]) line(p, -1.2 + (0.6 - y) * 0.35, y, 0.8 - (0.6 - y) * 0.35, y); p.strokeStyle = INK; p.lineWidth = 0.05; rounded(p, 0.6, 0.1, 0.75, 0.68, 0.3); paint(p, '#dfeafb'); rounded(p, 0.8, 0.3, 0.42, 0.48, 0.2); paint(p, '#41507c'); } },
  { key: 'ski-lift', w: 2.6, h: 6, draw: (p) => { poly(p, -0.12, 3, -0.07, -2.6, 0.07, -2.6, 0.12, 3); paint(p, '#8291b8'); rounded(p, -1, -2.72, 2, 0.16, 0.05); paint(p, '#d9503c'); for (const x of [-0.85, 0.85]) { line(p, x, -2.55, x, -1.7); rounded(p, x - 0.25, -1.7, 0.5, 0.12, 0.03); paint(p, '#ffb14e'); } } },
  // Moon.
  sign('sign-gravity', ['GRAVITY', 'OUT OF ORDER'], '#ffb454'),
  sign('sign-air', ['NO AIR', 'NO REFUNDS'], '#d6cbe6'),
  sign('sign-help-moon', ['PETROL', '384,400 KM'], '#5fb0a2'),
  { key: 'crater-rock', w: 2.4, h: 1.7, draw: (p) => { p.beginPath(); p.moveTo(-1.05, 0.85); p.lineTo(-0.85, 0); p.lineTo(-0.3, -0.62); p.lineTo(0.35, -0.5); p.lineTo(0.9, 0.1); p.lineTo(1.05, 0.85); p.closePath(); paint(p, '#76679a'); p.fillStyle = '#a091c0'; poly(p, -0.78, 0, -0.28, -0.55, 0.32, -0.44, 0.1, 0.05); p.fill(); p.fillStyle = '#5d4f80'; p.beginPath(); p.ellipse(0.45, 0.3, 0.17, 0.12, 0, 0, 7); p.fill(); } },
  { key: 'moon-flag', w: 1.8, h: 2.8, draw: (p) => { rounded(p, -0.7, -1.3, 0.08, 2.7, 0.03); paint(p, '#efe6f5'); poly(p, -0.62, -1.25, 0.75, -1.2, 0.72, -0.45, -0.62, -0.5); paint(p, '#ffb454'); p.fillStyle = INK; p.textAlign = 'center'; p.textBaseline = 'middle'; p.font = '900 0.27px "Trebuchet MS", sans-serif'; p.fillText('WE GOT', 0.06, -1); p.fillText('LOST', 0.06, -0.7); } },
  { key: 'rover', w: 2.6, h: 1.8, draw: (p) => { poly(p, -0.9, 0.1, -0.75, -0.2, 0.8, -0.2, 0.95, 0.1); paint(p, '#e8dff0'); p.save(); p.translate(-0.3, -0.45); p.rotate(-0.25); rounded(p, -0.7, -0.05, 1.3, 0.1, 0.02); paint(p, '#4f7fc0'); p.restore(); line(p, 0.6, -0.2, 0.65, -0.65); rounded(p, 0.5, -0.8, 0.35, 0.18, 0.04); paint(p, '#ffb454'); for (const x of [-0.75, 0, 0.75]) { circle(p, x, 0.55, 0.3); paint(p, '#4b4052'); circle(p, x, 0.55, 0.12); paint(p, '#c0b3d6'); line(p, x, 0.3, x * 0.8, 0.1); } } },
  { key: 'lander', w: 3, h: 3, draw: (p) => { for (const s of [-1, 1]) { line(p, s * 0.5, 0.4, s * 1.2, 1.35); line(p, s * 0.6, 0.1, s * 1.1, 1.2); rounded(p, s * 1.2 - 0.22, 1.32, 0.44, 0.1, 0.03); paint(p, '#a597c2'); } poly(p, -0.75, -0.15, 0.75, -0.15, 0.9, 0.25, 0.7, 0.65, -0.7, 0.65, -0.9, 0.25); paint(p, gradient(p, -0.2, 0.7, '#ffcf6b', '#d98a35')); poly(p, -0.6, -0.15, -0.72, -0.75, -0.3, -1.2, 0.35, -1.2, 0.7, -0.7, 0.6, -0.15); paint(p, '#e8dff0'); circle(p, 0.05, -0.68, 0.22); paint(p, '#7fc7d8'); line(p, 0.3, -1.2, 0.45, -1.4); } },
];

/** Low plants and litter for the near verge. Always drawn below the road. */
export const FOREGROUND: readonly PropDef[] = [
  { key: 'fg-grass', w: 1.5, h: 0.8, draw: (p) => { for (let i = 0; i < 9; i++) { const x = -0.6 + i * 0.15, h = 0.35 + ((i * 7) % 5) * 0.08; p.beginPath(); p.moveTo(x - 0.06, 0.42); p.quadraticCurveTo(x, 0.42 - h * 0.6, x + (i % 2 ? 0.14 : -0.12), 0.42 - h); p.quadraticCurveTo(x + 0.06, 0.42 - h * 0.5, x + 0.07, 0.42); p.fillStyle = i % 2 ? '#7a4a2c' : '#99602f'; p.fill(); } } },
  { key: 'fg-rock', w: 1.4, h: 0.8, draw: (p) => { p.beginPath(); p.moveTo(-0.62, 0.42); p.lineTo(-0.5, 0); p.lineTo(-0.1, -0.3); p.lineTo(0.35, -0.2); p.lineTo(0.62, 0.42); p.closePath(); paint(p, '#6a5a74'); p.fillStyle = '#8d7c96'; poly(p, -0.46, 0.02, -0.1, -0.26, 0.3, -0.17, 0.05, 0); p.fill(); } },
  { key: 'fg-mushrooms', w: 1.1, h: 0.8, draw: (p) => { for (const [x, s] of [[-0.25, 1], [0.2, 0.7]] as const) { p.save(); p.translate(x, 0.4); p.scale(s, s); rounded(p, -0.07, -0.38, 0.14, 0.4, 0.05); paint(p, '#f2e3c8'); p.beginPath(); p.arc(0, -0.34, 0.26, Math.PI, 0); p.closePath(); paint(p, '#c1453a'); p.fillStyle = '#fff4dc'; circle(p, -0.1, -0.44, 0.045); p.fill(); circle(p, 0.09, -0.48, 0.035); p.fill(); p.restore(); } } },
  { key: 'fg-drift', w: 2.2, h: 0.8, draw: (p) => { p.beginPath(); p.moveTo(-1.05, 0.42); p.quadraticCurveTo(-0.6, -0.3, 0, -0.1); p.quadraticCurveTo(0.6, -0.36, 1.05, 0.42); p.closePath(); paint(p, gradient(p, -0.3, 0.4, '#fff', '#b9cbea')); } },
  { key: 'fg-ski', w: 0.8, h: 1.5, draw: (p) => { for (const [x, a, c] of [[-0.1, -0.15, '#d9503c'], [0.12, 0.2, '#ffb14e']] as const) { p.save(); p.translate(x, 0.1); p.rotate(a); rounded(p, -0.06, -0.75, 0.12, 1.5, 0.06); paint(p, c); p.restore(); } } },
  { key: 'fg-tyre', w: 1.3, h: 0.7, draw: (p) => { p.beginPath(); p.ellipse(0, 0.12, 0.55, 0.22, 0, 0, 7); paint(p, '#4b4052'); p.beginPath(); p.ellipse(0, 0.06, 0.28, 0.09, 0, 0, 7); paint(p, '#2b2233'); } },
];

export function bakeProps(scene: Phaser.Scene): void {
  for (const d of [...PROPS, ...FOREGROUND]) bake(scene, d.key, d.w, d.h, (p) => d.draw(p));
  bake(scene, 'milestone', 0.9, 0.9, (p) => { p.beginPath(); p.moveTo(-0.36, 0.45); p.lineTo(-0.36, -0.12); p.arc(0, -0.08, 0.36, Math.PI, 0); p.lineTo(0.36, 0.45); p.closePath(); paint(p, gradient(p, -0.45, 0.45, '#fff7e6', '#d9c9b4')); });
  bake(scene, 'flag', 1.6, 2.6, (p) => { rounded(p, -0.6, -1.2, 0.09, 2.5, 0.03); paint(p, '#efe6da'); p.beginPath(); p.moveTo(-0.5, -1.12); p.quadraticCurveTo(0, -1.3, 0.72, -1.05); p.lineTo(0.5, -0.75); p.lineTo(0.7, -0.4); p.quadraticCurveTo(0, -0.65, -0.5, -0.42); p.closePath(); paint(p, '#d9503c'); p.fillStyle = '#fff4dc'; p.font = '900 0.34px "Trebuchet MS", sans-serif'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText('BEST', 0.05, -0.83); });
}
