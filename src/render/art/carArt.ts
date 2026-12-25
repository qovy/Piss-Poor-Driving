import type { CarId } from '../../config/tuning';
import { circle, gradient, line, paint, poly, rounded, type Pen } from './bake';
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

/** Receives each picture's name, size in metres and drawing. */
export type Sheet = (key: string, w: number, h: number, draw: (p: Pen) => void) => void;

export interface CarArt {
  /** Draws 'back' (behind the driver), 'body', 'rear' and 'front' (wheels). */
  draw(sheet: Sheet): void;
  wheelRadius: number;
  /** Where the driver's hands go, relative to the chassis middle, Y up. */
  hands: { x: number; y: number };
  shadow: number;
}

const banger = (sheet: Sheet): void => {
  // Far side and seat, drawn behind the driver.
  sheet('back', 3.6, 2.2, (p) => {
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

  sheet('body', 3.6, 2.2, (p) => {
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

  for (const front of [false, true]) sheet(front ? 'front' : 'rear', 1.04, 1.04, (p) => {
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
};

/** A plain tyre: chunky tread, sidewall shine, then whatever hub is passed in. */
function tyre(p: Pen, r: number, lugs: number, depth: number, hub: string, hubR: number): void {
  p.fillStyle = INK;
  for (let i = 0; i < lugs; i++) { p.save(); p.rotate((i * Math.PI * 2) / lugs); rounded(p, (-r * Math.PI) / lugs * 0.55, -r - 0.012, (r * Math.PI * 2) / lugs * 0.55, depth + 0.06, 0.02); p.fill(); p.restore(); }
  circle(p, 0, 0, r - depth); paint(p, '#4b4052');
  p.strokeStyle = '#6c5f74'; p.lineWidth = 0.035; p.beginPath(); p.arc(0, 0, (r - depth + hubR) / 2 + 0.03, 3.4, 5.2); p.stroke();
  p.strokeStyle = INK; p.lineWidth = 0.045; circle(p, 0, 0, hubR); paint(p, hub);
}

const trolley = (sheet: Sheet): void => {
  const side = (p: Pen) => poly(p, -1.08, -0.52, 1.14, -0.42, 0.82, 0.16, -0.86, 0.16);
  sheet('back', 3.2, 2.4, (p) => {
    side(p); p.fillStyle = '#4d5a6b'; p.fill();
    // Shopping that never got paid for.
    p.lineWidth = 0.04;
    p.save(); p.translate(0.62, -0.5); p.rotate(0.35); rounded(p, -0.07, -0.55, 0.15, 0.9, 0.07); paint(p, '#e0a45a'); line(p, -0.03, -0.38, 0.05, -0.3); line(p, -0.03, -0.18, 0.05, -0.1); p.restore();
    circle(p, 0.36, -0.28, 0.17); paint(p, '#5f9a4a'); rounded(p, 0.68, -0.4, 0.26, 0.34, 0.03); paint(p, '#d9503c');
  });
  sheet('body', 3.2, 2.4, (p) => {
    // Undertray and legs.
    p.lineWidth = 0.09; line(p, -0.86, 0.2, -0.74, 0.46); line(p, 0.82, 0.2, 0.76, 0.46);
    p.lineWidth = 0.05; rounded(p, -0.92, 0.12, 1.8, 0.12, 0.05); paint(p, gradient(p, 0.1, 0.24, '#e6edf2', '#8e9bab'));
    // Wire basket: see-through, so the driver's regret stays visible.
    p.save(); side(p); p.clip(); p.fillStyle = '#c8d5df38'; p.fillRect(-2, -1, 4, 2);
    p.strokeStyle = INK; p.lineWidth = 0.055; for (let x = -1.1; x < 1.3; x += 0.2) line(p, x, -0.6, x * 0.82, 0.2); for (const y of [-0.3, -0.07]) line(p, -1.2, y, 1.2, y + 0.02);
    p.strokeStyle = '#dbe5ec'; p.lineWidth = 0.028; for (let x = -1.1; x < 1.3; x += 0.2) line(p, x, -0.6, x * 0.82, 0.2); for (const y of [-0.3, -0.07]) line(p, -1.2, y, 1.2, y + 0.02);
    p.restore();
    p.strokeStyle = INK; p.lineWidth = 0.13; side(p); p.stroke(); p.strokeStyle = '#dbe5ec'; p.lineWidth = 0.055; side(p); p.stroke(); p.strokeStyle = INK;
    // Handle.
    p.lineWidth = 0.12; line(p, -1.06, -0.5, -1.32, -0.72); p.lineWidth = 0.05; p.save(); p.translate(-1.34, -0.74); p.rotate(-0.4); rounded(p, -0.13, -0.08, 0.28, 0.16, 0.07); paint(p, '#ff9b2f'); p.restore();
    // Propulsion: a leaf blower and two belts.
    p.save(); p.translate(-0.92, 0.02); p.rotate(-0.1);
    poly(p, -0.62, -0.13, -0.2, -0.09, -0.2, 0.09, -0.62, 0.13); paint(p, '#4b4052');
    rounded(p, -0.26, -0.19, 0.62, 0.36, 0.13); paint(p, gradient(p, -0.2, 0.2, '#ff8a6a', '#d9503c', '#a8362c')); p.lineWidth = 0.07; line(p, -0.06, -0.19, -0.06, 0.17); line(p, 0.2, -0.19, 0.2, 0.17); p.restore();
    p.lineWidth = 0.04; p.save(); p.translate(0.38, -0.12); p.rotate(0.03); rounded(p, -0.27, -0.12, 0.54, 0.24, 0.03); paint(p, '#ffd23f'); p.fillStyle = INK; p.font = '900 0.15px "Trebuchet MS", sans-serif'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText('AISLE 9', 0, 0.01); p.restore();
  });
  for (const key of ['rear', 'front']) sheet(key, 0.76, 0.76, (p) => { tyre(p, 0.3, 14, 0.03, '#ff9b2f', 0.16); p.lineWidth = 0.05; for (let i = 0; i < 3; i++) { const a = i * 1.047; line(p, Math.cos(a) * 0.14, Math.sin(a) * 0.14, -Math.cos(a) * 0.14, -Math.sin(a) * 0.14); } circle(p, 0, 0, 0.05); paint(p, '#fff4dc'); });
};

const bathtub = (sheet: Sheet): void => {
  sheet('back', 3.8, 3.2, (p) => {
    // Shower on a pole, still dripping.
    p.lineWidth = 0.13; p.beginPath(); p.moveTo(-1.12, 0); p.lineTo(-1.12, -1.2); p.quadraticCurveTo(-1.1, -1.42, -0.86, -1.42); p.stroke();
    p.strokeStyle = '#e8c65a'; p.lineWidth = 0.06; p.stroke(); p.strokeStyle = INK; p.lineWidth = 0.045;
    poly(p, -0.92, -1.46, -0.76, -1.46, -0.64, -1.26, -1.02, -1.26); paint(p, '#e8c65a');
    p.beginPath(); p.ellipse(-0.02, -0.33, 1.32, 0.13, 0, 0, 7); paint(p, '#a9d8df');
    p.fillStyle = '#fff'; p.lineWidth = 0.03;
    for (const [x, y, r] of [[-0.95, -0.42, 0.14], [-0.72, -0.45, 0.17], [0.28, -0.42, 0.15], [0.5, -0.47, 0.19], [0.78, -0.42, 0.15]] as const) { circle(p, x, y, r); paint(p, '#fff'); p.fillStyle = '#d7edf5'; circle(p, x + r * 0.25, y + r * 0.25, r * 0.45); p.fill(); }
  });
  sheet('body', 3.8, 3.2, (p) => {
    // Axle beams.
    p.lineWidth = 0.2; line(p, -1.05, 0.55, -0.6, 0.2); line(p, 1.05, 0.55, 0.6, 0.2); p.strokeStyle = '#d9503c'; p.lineWidth = 0.1; line(p, -1.05, 0.55, -0.6, 0.2); line(p, 1.05, 0.55, 0.6, 0.2); p.strokeStyle = INK; p.lineWidth = 0.05;
    const tub = () => { p.beginPath(); p.moveTo(-1.44, -0.3); p.quadraticCurveTo(-1.36, 0.36, -0.95, 0.36); p.lineTo(0.92, 0.36); p.quadraticCurveTo(1.3, 0.34, 1.34, -0.26); p.closePath(); };
    tub(); paint(p, gradient(p, -0.3, 0.36, '#ffffff', '#f1e9f4', '#bfb0cc'));
    p.save(); tub(); p.clip(); p.fillStyle = '#e88fa6'; p.fillRect(-2, 0.12, 4, 0.4); p.fillStyle = '#c96a86'; p.fillRect(-2, 0.26, 4, 0.2); p.fillStyle = '#ffffffb0'; p.beginPath(); p.ellipse(-0.95, -0.05, 0.08, 0.13, 0.3, 0, 7); p.fill(); p.restore(); tub(); p.stroke();
    // Rolled rim.
    rounded(p, -1.62, -0.42, 3.14, 0.17, 0.085); paint(p, gradient(p, -0.42, -0.25, '#fff', '#d9cfe2'));
    // Tap.
    p.lineWidth = 0.13; p.beginPath(); p.moveTo(1.22, -0.42); p.lineTo(1.22, -0.68); p.quadraticCurveTo(1.18, -0.82, 0.98, -0.78); p.lineTo(0.96, -0.66); p.stroke(); p.strokeStyle = '#e8c65a'; p.lineWidth = 0.055; p.stroke(); p.strokeStyle = INK; p.lineWidth = 0.04;
    circle(p, 1.36, -0.56, 0.075); paint(p, '#d9503c');
    // Escaping foam, and a plug on a chain.
    for (const [x, y, r] of [[-1.3, -0.45, 0.12], [-1.14, -0.5, 0.14], [0.72, -0.47, 0.12]] as const) { circle(p, x, y, r); paint(p, '#fff'); }
    p.lineWidth = 0.03; p.beginPath(); p.moveTo(0.2, -0.25); p.quadraticCurveTo(0.26, 0, 0.12, 0.08); p.stroke(); circle(p, 0.12, 0.12, 0.06); paint(p, '#4b4052');
  });
  for (const key of ['rear', 'front']) sheet(key, 1.5, 1.5, (p) => { tyre(p, 0.66, 14, 0.08, '#e8c65a', 0.27); p.fillStyle = '#a87327'; for (let i = 0; i < 5; i++) { const a = i * 1.2566; circle(p, Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0.05); p.fill(); } p.lineWidth = 0.04; circle(p, 0, 0, 0.07); paint(p, '#fff4dc'); });
};

const icecream = (sheet: Sheet): void => {
  sheet('back', 4, 4, (p) => {
    // The cone. Structural, legally speaking.
    poly(p, -1.2, -1.36, -0.74, -1.36, -0.9, -0.92, -1.04, -0.92); paint(p, '#e0a45a'); p.lineWidth = 0.02; line(p, -1.12, -1.3, -0.92, -0.95); line(p, -0.82, -1.3, -1.02, -0.95);
    p.lineWidth = 0.05; circle(p, -0.97, -1.52, 0.29); paint(p, '#ffb7c9'); circle(p, -0.95, -1.78, 0.2); paint(p, '#fff4dc'); circle(p, -0.93, -1.98, 0.07); paint(p, '#d9503c');
    p.save(); p.translate(-0.74, -1.72); p.rotate(0.45); rounded(p, -0.045, -0.28, 0.09, 0.42, 0.02); paint(p, '#7a4a2e'); p.restore();
  });
  sheet('body', 4, 4, (p) => {
    poly(p, -0.62, 0.2, 0.64, 0.2, 0.56, 0.42, -0.54, 0.42); paint(p, '#41374a');
    const van = () => { p.beginPath(); p.moveTo(-1.55, 0.26); p.lineTo(-1.55, -0.84); p.quadraticCurveTo(-1.55, -0.99, -1.4, -0.99); p.lineTo(0.8, -0.97); p.quadraticCurveTo(0.98, -0.94, 1.08, -0.74); p.lineTo(1.3, -0.3); p.quadraticCurveTo(1.6, -0.22, 1.65, 0); p.lineTo(1.66, 0.26); p.lineTo(1.54, 0.28); p.arc(1.04, 0.36, 0.5, -0.16, Math.PI + 0.16, true); p.lineTo(-0.52, 0.28); p.arc(-1.02, 0.36, 0.5, -0.16, Math.PI + 0.2, true); p.closePath(); };
    van(); paint(p, gradient(p, -1, 0.3, '#fffaf0', '#f8e7d8', '#e0c4c0'));
    p.save(); van(); p.clip(); p.fillStyle = '#f08ba5'; p.fillRect(-2, -0.12, 4, 0.6); p.fillStyle = '#cf6485'; p.fillRect(-2, 0.12, 4, 0.4); p.fillStyle = '#ffffff90'; p.fillRect(-2, -0.12, 4, 0.045); p.restore(); van(); p.stroke();
    // Windscreen and serving hatch.
    poly(p, 0.72, -0.8, 0.9, -0.78, 1.14, -0.3, 0.72, -0.3); paint(p, '#a9d8df'); p.fillStyle = '#ffffff80'; poly(p, 0.78, -0.34, 0.86, -0.74, 0.92, -0.7, 0.88, -0.34); p.fill();
    rounded(p, -1.32, -0.66, 1.32, 0.44, 0.05); paint(p, '#5b4a66');
    p.lineWidth = 0.03; for (const [x, c] of [[-1.1, '#ffb7c9'], [-0.8, '#b7e0a8'], [-0.5, '#fff4dc'], [-0.2, '#e0a45a']] as const) { poly(p, x - 0.07, -0.38, x + 0.07, -0.38, x, -0.22); paint(p, '#e0a45a'); circle(p, x, -0.43, 0.09); paint(p, c); }
    p.lineWidth = 0.045;
    // Striped awning.
    for (let i = 0; i < 6; i++) { p.beginPath(); p.moveTo(-1.38 + i * 0.24, -0.8); p.lineTo(-1.14 + i * 0.24, -0.8); p.lineTo(-1.14 + i * 0.24, -0.62); p.arc(-1.26 + i * 0.24, -0.62, 0.12, 0, Math.PI); p.closePath(); paint(p, i % 2 ? '#fff4dc' : '#1f8a8a'); }
    p.fillStyle = '#fff'; p.font = '900 0.2px "Trebuchet MS", sans-serif'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.lineWidth = 0.05; p.strokeText('MELTDOWN', 0, 0.04, 1); p.fillText('MELTDOWN', 0, 0.04, 1);
    // Roof hatch rim, lights, bumpers.
    p.lineWidth = 0.045; rounded(p, -0.42, -1.07, 0.78, 0.13, 0.05); paint(p, '#d9cfe2');
    circle(p, 1.5, -0.04, 0.1); paint(p, '#fff3c4'); rounded(p, -1.63, -0.14, 0.1, 0.2, 0.03); paint(p, '#e2402f');
    rounded(p, 1.48, 0.16, 0.28, 0.13, 0.05); paint(p, '#d9cfe2'); rounded(p, -1.72, 0.16, 0.26, 0.13, 0.05); paint(p, '#d9cfe2');
  });
  for (const key of ['rear', 'front']) sheet(key, 1.02, 1.02, (p) => { tyre(p, 0.42, 18, 0.03, '#fff4dc', 0.25); p.strokeStyle = '#f08ba5'; p.lineWidth = 0.06; p.beginPath(); for (let a = 0; a < 12; a += 0.2) p.lineTo(Math.cos(a) * a * 0.0165, Math.sin(a) * a * 0.0165); p.stroke(); });
};

export const CAR_ART: Record<CarId, CarArt> = {
  banger: { draw: banger, wheelRadius: 0.43, hands: { x: 0.19, y: 0.5 }, shadow: 1 },
  trolley: { draw: trolley, wheelRadius: 0.3, hands: { x: 0.28, y: 0.44 }, shadow: 0.75 },
  bathtub: { draw: bathtub, wheelRadius: 0.66, hands: { x: 0.2, y: 0.4 }, shadow: 1.12 },
  icecream: { draw: icecream, wheelRadius: 0.42, hands: { x: 0.31, y: 1.05 }, shadow: 1.05 },
};

const SKIN = '#f0b98d';
const SHIRT = ['#c94f43', '#a63a38'] as const;

export function drawDriver(sheet: Sheet): void {
  sheet('torso', 0.64, 0.8, (p) => {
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

  for (const panic of [false, true]) sheet(panic ? 'head-panic' : 'head', 0.8, 0.8, (p) => {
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
  sheet('helmet', 0.8, 0.8, (p) => {
    p.lineWidth = 0.045;
    p.beginPath(); p.arc(0, -0.06, 0.25, Math.PI, 0); p.lineTo(0.3, -0.05); p.lineTo(-0.25, -0.05); p.closePath();
    paint(p, gradient(p, -0.32, -0.04, '#fff7e6', '#f0dfc0'));
    p.save(); p.beginPath(); p.arc(0, -0.06, 0.225, Math.PI, 0); p.closePath(); p.clip();
    p.fillStyle = '#d9503c'; p.fillRect(-0.07, -0.4, 0.14, 0.35); p.fillStyle = '#ffffffb0'; p.beginPath(); p.arc(-0.13, -0.19, 0.045, 0, 7); p.fill(); p.restore();
    line(p, -0.25, -0.05, 0.31, -0.05);
  });

  const segment = (key: string, len: number, w: number, fill: string, extra?: (p: Pen, end: number) => void) => sheet(key, 0.5, len + 0.4, (p) => {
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

export function drawEffects(sheet: Sheet): void {
  sheet('shadow', 4, 0.8, (p) => {
    p.scale(1, 0.17);
    const g = p.createRadialGradient(0, 0, 0.3, 0, 0, 1.9);
    g.addColorStop(0, '#241a2ecc'); g.addColorStop(0.55, '#241a2e88'); g.addColorStop(1, '#241a2e00');
    p.fillStyle = g; p.fillRect(-2, -2.3, 4, 4.6);
  });
  sheet('puff', 0.6, 0.6, (p) => {
    const g = p.createRadialGradient(-0.05, -0.06, 0.02, 0, 0, 0.29);
    g.addColorStop(0, '#fff'); g.addColorStop(0.6, '#fffc'); g.addColorStop(1, '#fff0');
    p.fillStyle = g; circle(p, 0, 0, 0.29); p.fill();
  });
}
