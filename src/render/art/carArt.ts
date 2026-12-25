import type Phaser from 'phaser';
import { bake, circle, gradient, line, paint, poly, rounded, type Pen } from './bake';
import { INK } from './palette';

/** Body silhouette, wheel arches cut out. Shared by the fill, clip and outline. */
function body(p: Pen): void {
  p.beginPath();
  p.moveTo(-1.5, 0.2);
  p.quadraticCurveTo(-1.6, -0.12, -1.5, -0.32);
  p.quadraticCurveTo(-1.46, -0.42, -1.3, -0.43);
  p.lineTo(-0.78, -0.43);
  p.quadraticCurveTo(-0.68, -0.42, -0.62, -0.3);
  p.lineTo(0.28, -0.3);
  p.quadraticCurveTo(0.36, -0.44, 0.5, -0.45);
  p.quadraticCurveTo(1.1, -0.44, 1.42, -0.28);
  p.quadraticCurveTo(1.58, -0.18, 1.58, 0.06);
  p.lineTo(1.55, 0.24);
  p.lineTo(1.51, 0.24);
  p.arc(1.02, 0.38, 0.51, -0.28, Math.PI + 0.12, true);
  p.lineTo(-0.47, 0.32);
  p.arc(-0.98, 0.38, 0.51, -0.12, Math.PI + 0.36, true);
  p.closePath();
}

export function bakeCar(scene: Phaser.Scene): void {
  // Far side and seat, drawn behind the driver.
  bake(scene, 'car-back', 3.6, 2.2, (p) => {
    poly(p, -0.75, -0.42, 0.42, -0.42, 0.42, 0.2, -0.75, 0.2); paint(p, '#3a2f45');
    rounded(p, -0.66, -0.74, 0.24, 0.8, 0.09); paint(p, gradient(p, -0.74, 0, '#a8623c', '#7d4330'));
    p.lineWidth = 0.03; line(p, -0.62, -0.5, -0.46, -0.5); line(p, -0.62, -0.3, -0.46, -0.3);
    // Windscreen, cracked since delivery.
    p.lineWidth = 0.05;
    poly(p, 0.42, -0.42, 0.14, -0.94, 0.2, -0.97, 0.56, -0.42); paint(p, '#bfe4e2');
    p.lineWidth = 0.018; line(p, 0.24, -0.86, 0.32, -0.74, 0.28, -0.66, 0.4, -0.56); line(p, 0.32, -0.74, 0.38, -0.72);
    // Steering column and wheel.
    p.lineWidth = 0.05; line(p, 0.38, -0.3, 0.2, -0.46);
    p.save(); p.translate(0.18, -0.48); p.rotate(-0.5); p.lineWidth = 0.055;
    p.beginPath(); p.ellipse(0, 0, 0.055, 0.17, 0, 0, 7); p.stroke(); p.restore();
  });

  bake(scene, 'car', 3.6, 2.2, (p) => {
    // Exhaust, tied on with hope.
    p.lineWidth = 0.05; rounded(p, -1.72, 0.2, 0.4, 0.11, 0.05); paint(p, '#8d8793');
    // Underside.
    poly(p, -0.6, 0.2, 0.62, 0.2, 0.52, 0.42, -0.5, 0.42); paint(p, '#41374a');

    body(p); p.fillStyle = gradient(p, -0.45, 0.35, '#4fc0b3', '#2a9d95', '#1c7a7c'); p.fill();
    p.save(); body(p); p.clip();
    // Lit top, shaded sill, rust that came as standard.
    p.fillStyle = '#8fe3d4'; p.beginPath(); p.moveTo(-1.6, -0.46); p.lineTo(-0.7, -0.46); p.lineTo(-0.62, -0.34); p.lineTo(-1.6, -0.35); p.fill();
    p.beginPath(); p.moveTo(0.3, -0.34); p.quadraticCurveTo(0.9, -0.45, 1.6, -0.16); p.lineTo(1.6, -0.6); p.lineTo(0.3, -0.6); p.fill();
    p.fillStyle = '#17666b'; p.fillRect(-1.7, 0.17, 3.4, 0.3);
    p.fillStyle = '#b5633a';
    for (const [x, y, r] of [[-1.44, 0.12, 0.13], [-1.34, 0.2, 0.1], [0.44, 0.24, 0.12], [1.5, 0.16, 0.08], [-0.5, 0.26, 0.09]] as const) { circle(p, x, y, r); p.fill(); }
    p.fillStyle = '#8f4a30';
    for (const [x, y, r] of [[-1.46, 0.16, 0.06], [0.46, 0.27, 0.06]] as const) { circle(p, x, y, r); p.fill(); }
    p.restore();
    body(p); p.stroke();

    // A door from some other car.
    p.beginPath(); p.moveTo(-0.4, -0.3); p.lineTo(0.27, -0.3); p.lineTo(0.31, 0.12); p.quadraticCurveTo(0.3, 0.27, 0.16, 0.28); p.lineTo(-0.36, 0.28); p.quadraticCurveTo(-0.44, 0, -0.4, -0.3); p.closePath();
    paint(p, gradient(p, -0.3, 0.3, '#ffb14e', '#f08a2c', '#cc6620'));
    p.fillStyle = '#ffd493'; rounded(p, -0.36, -0.265, 0.6, 0.05, 0.02); p.fill();
    p.lineWidth = 0.035; rounded(p, -0.32, -0.13, 0.17, 0.055, 0.025); paint(p, '#efe6da');
    // Dent.
    p.lineWidth = 0.03; p.strokeStyle = '#b05619'; p.beginPath(); p.arc(0.08, 0.06, 0.1, 0.4, 3.4); p.stroke(); p.strokeStyle = INK;
    // Packing tape on the rear panel.
    p.save(); p.translate(-0.95, -0.26); p.rotate(-0.25); p.lineWidth = 0.025;
    rounded(p, -0.24, -0.05, 0.48, 0.1, 0.01); paint(p, '#d9c9a5'); p.rotate(0.9); rounded(p, -0.18, -0.045, 0.36, 0.09, 0.01); paint(p, '#e6d8b8'); p.restore();

    // Lights and bumpers.
    p.lineWidth = 0.045;
    circle(p, 1.42, -0.1, 0.12); paint(p, '#fff3c4'); p.fillStyle = '#fff'; circle(p, 1.38, -0.14, 0.04); p.fill();
    rounded(p, -1.585, -0.2, 0.1, 0.2, 0.03); paint(p, '#e2402f');
    rounded(p, 1.42, 0.12, 0.24, 0.13, 0.05); paint(p, gradient(p, 0.1, 0.25, '#f0ebf2', '#968d9f'));
    p.save(); p.translate(-1.5, 0.12); p.rotate(-0.2); rounded(p, -0.14, -0.06, 0.24, 0.12, 0.05); paint(p, gradient(p, -0.06, 0.06, '#f0ebf2', '#968d9f')); p.restore();
    // Bonnet mascot: a rubber duck.
    p.lineWidth = 0.035;
    p.beginPath(); p.ellipse(1.06, -0.5, 0.13, 0.085, 0, 0, 7); paint(p, '#ffd23f');
    circle(p, 1.13, -0.62, 0.075); paint(p, '#ffd23f');
    poly(p, 1.19, -0.63, 1.28, -0.6, 1.19, -0.575); paint(p, '#ff8a2c');
    p.fillStyle = INK; circle(p, 1.15, -0.635, 0.014); p.fill();
  });

  for (const front of [false, true]) bake(scene, front ? 'wheel-front' : 'wheel-rear', 1.04, 1.04, (p) => {
    const R = 0.43;
    p.fillStyle = INK;
    for (let i = 0; i < 18; i++) { p.save(); p.rotate((i * Math.PI) / 9); rounded(p, -0.045, -R - 0.012, 0.09, 0.1, 0.02); p.fill(); p.restore(); }
    circle(p, 0, 0, R - 0.02); paint(p, '#4b4052');
    p.strokeStyle = '#6c5f74'; p.lineWidth = 0.035; p.beginPath(); p.arc(0, 0, R - 0.085, 3.4, 5.2); p.stroke();
    p.strokeStyle = INK; p.lineWidth = 0.045;
    circle(p, 0, 0, 0.25); paint(p, front ? '#efe6da' : '#d9503c');
    if (front) {
      p.fillStyle = '#6b5f73';
      for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; circle(p, Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0.04); p.fill(); }
    } else {
      p.lineWidth = 0.06; p.strokeStyle = '#efe6da';
      for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3 + 0.3; line(p, Math.cos(a) * 0.2, Math.sin(a) * 0.2, -Math.cos(a) * 0.2, -Math.sin(a) * 0.2); }
      p.strokeStyle = INK; p.lineWidth = 0.035;
    }
    circle(p, 0, 0, 0.075); paint(p, '#c9bfcc');
  });
}

const SKIN = '#f0b98d';
const SHIRT = ['#c94f43', '#a63a38'] as const;

export function bakeDriver(scene: Phaser.Scene): void {
  bake(scene, 'torso', 0.64, 0.8, (p) => {
    p.beginPath(); p.moveTo(-0.15, -0.27); p.quadraticCurveTo(0, -0.33, 0.13, -0.26);
    p.quadraticCurveTo(0.27, 0.06, 0.17, 0.27); p.quadraticCurveTo(0, 0.32, -0.17, 0.27); p.quadraticCurveTo(-0.24, 0, -0.15, -0.27); p.closePath();
    p.save(); p.clip();
    p.fillStyle = SHIRT[0]; p.fillRect(-1, -1, 2, 2);
    p.globalAlpha = 0.55; p.fillStyle = SHIRT[1];
    for (let i = -3; i < 4; i++) { p.fillRect(i * 0.1 - 0.02, -1, 0.04, 2); p.fillRect(-1, i * 0.1 - 0.02, 2, 0.04); }
    p.globalAlpha = 0.25; p.fillStyle = INK; p.fillRect(-0.3, -0.4, 0.17, 1);
    p.restore(); p.stroke();
    // Braces.
    p.strokeStyle = '#e9d9a8'; p.lineWidth = 0.045; line(p, 0.03, -0.27, 0.08, 0.25);
  });

  for (const panic of [false, true]) bake(scene, panic ? 'head-panic' : 'head', 0.8, 0.8, (p) => {
    p.lineWidth = 0.045;
    rounded(p, -0.09, 0.12, 0.16, 0.2, 0.05); paint(p, '#d99a70');
    circle(p, 0, 0, 0.235); paint(p, SKIN);
    p.fillStyle = '#e29f78'; p.beginPath(); p.arc(0, 0, 0.21, 1.2, 3.4); p.quadraticCurveTo(-0.08, 0.06, 0.07, 0.2); p.fill();
    // Ear and one brave tuft of hair, visible once the helmet leaves.
    p.lineWidth = 0.035; circle(p, -0.1, 0.03, 0.055); paint(p, SKIN);
    p.strokeStyle = '#7a4a2e'; line(p, -0.04, -0.23, -0.1, -0.33); line(p, 0, -0.24, 0.02, -0.34); p.strokeStyle = INK;
    // Eyes.
    p.lineWidth = 0.028;
    const e = panic ? 0.07 : 0.05;
    circle(p, 0.09, -0.04, e); paint(p, '#fff'); circle(p, 0.19, -0.04, e * 0.9); paint(p, '#fff');
    p.fillStyle = INK; circle(p, 0.11, -0.035, 0.02); p.fill(); circle(p, 0.205, -0.035, 0.02); p.fill();
    if (!panic) { p.fillStyle = SKIN; p.fillRect(0.03, -0.1, 0.21, 0.045); p.lineWidth = 0.025; line(p, 0.04, -0.055, 0.24, -0.055); }
    // Nose, then a moustache with more confidence than its owner.
    p.lineWidth = 0.032; p.beginPath(); p.ellipse(0.24, 0.045, 0.075, 0.058, 0, 0, 7); paint(p, '#e58f6d');
    if (panic) { p.beginPath(); p.ellipse(0.13, 0.165, 0.06, 0.055, 0, 0, 7); paint(p, '#7c2430'); }
    p.beginPath(); p.moveTo(0.02, 0.13); p.quadraticCurveTo(0.12, 0.05, 0.25, 0.12); p.quadraticCurveTo(0.15, 0.15, 0.02, 0.13); p.closePath(); paint(p, '#7a4a2e');
  });

  // The helmet is a size too small, and a saucepan at heart.
  bake(scene, 'helmet', 0.8, 0.8, (p) => {
    p.lineWidth = 0.045;
    p.beginPath(); p.arc(0, -0.06, 0.25, Math.PI, 0); p.lineTo(0.3, -0.05); p.lineTo(-0.25, -0.05); p.closePath();
    paint(p, gradient(p, -0.32, -0.04, '#fff7e6', '#f0dfc0'));
    p.save(); p.beginPath(); p.arc(0, -0.06, 0.225, Math.PI, 0); p.closePath(); p.clip();
    p.fillStyle = '#d9503c'; p.fillRect(-0.07, -0.4, 0.14, 0.35); p.fillStyle = '#ffffffb0'; p.beginPath(); p.arc(-0.13, -0.19, 0.045, 0, 7); p.fill(); p.restore();
    line(p, -0.25, -0.05, 0.31, -0.05);
  });

  const segment = (key: string, len: number, w: number, fill: string, extra?: (p: Pen, end: number) => void) => bake(scene, key, 0.5, len + 0.4, (p) => {
    const h = len + w * 0.7;
    p.lineWidth = 0.042;
    rounded(p, -w / 2, -h / 2, w, h, w / 2); paint(p, fill);
    extra?.(p, h / 2);
  });
  segment('upperArm', 0.27, 0.15, SHIRT[0]);
  segment('foreArm', 0.27, 0.13, SHIRT[1], (p, end) => { circle(p, 0, end - 0.02, 0.075); paint(p, SKIN); });
  segment('thigh', 0.33, 0.17, '#5b6fa3');
  segment('shin', 0.33, 0.15, '#4c5d8c', (p, end) => { rounded(p, -0.08, end - 0.08, 0.27, 0.13, 0.05); paint(p, '#6b4632'); });
}

export function bakeEffects(scene: Phaser.Scene): void {
  bake(scene, 'shadow', 4, 0.8, (p) => {
    p.scale(1, 0.17);
    const g = p.createRadialGradient(0, 0, 0.3, 0, 0, 1.9);
    g.addColorStop(0, '#241a2ecc'); g.addColorStop(0.55, '#241a2e88'); g.addColorStop(1, '#241a2e00');
    p.fillStyle = g; p.fillRect(-2, -2.3, 4, 4.6);
  });
  bake(scene, 'puff', 0.6, 0.6, (p) => {
    const g = p.createRadialGradient(-0.05, -0.06, 0.02, 0, 0, 0.29);
    g.addColorStop(0, '#fff'); g.addColorStop(0.6, '#fffc'); g.addColorStop(1, '#fff0');
    p.fillStyle = g; circle(p, 0, 0, 0.29); p.fill();
  });
}
