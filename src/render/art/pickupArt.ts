import type Phaser from 'phaser';
import { bake, gradient, rounded } from './bake';

export function bakePickups(scene: Phaser.Scene): void {
  bake(scene, 'fuel', 1.1, 1.2, (p) => {
    p.fillStyle = '#8f1f1a';
    rounded(p, -0.36, -0.36, 0.8, 0.9, 0.12); p.fill();
    p.fillStyle = gradient(p, -0.4, 0.5, '#ff6a50', '#dd3a2c', '#b82a22');
    rounded(p, -0.42, -0.38, 0.8, 0.9, 0.12); p.fill();
    p.strokeStyle = '#8f1f1a'; p.lineWidth = 0.09;
    p.beginPath(); p.moveTo(-0.24, -0.38); p.lineTo(-0.24, -0.5); p.lineTo(0.08, -0.5); p.lineTo(0.08, -0.38); p.stroke();
    p.fillStyle = '#ffd23f'; rounded(p, 0.14, -0.55, 0.2, 0.2, 0.05); p.fill();
    p.strokeStyle = '#ff9a82'; p.lineWidth = 0.05;
    p.beginPath(); p.moveTo(-0.3, -0.28); p.lineTo(0.24, -0.28); p.stroke();
    // A fuel drop.
    p.fillStyle = '#fff4dc';
    p.beginPath(); p.moveTo(-0.02, -0.18);
    p.bezierCurveTo(0.22, 0.1, 0.18, 0.32, -0.02, 0.32);
    p.bezierCurveTo(-0.22, 0.32, -0.26, 0.1, -0.02, -0.18); p.fill();
  });
  bake(scene, 'coin', 0.72, 0.72, (p) => {
    p.fillStyle = '#a86a0c'; p.beginPath(); p.arc(0.02, 0.03, 0.31, 0, 7); p.fill();
    p.fillStyle = gradient(p, -0.3, 0.3, '#ffe88a', '#ffc72e', '#eda315');
    p.beginPath(); p.arc(0, 0, 0.3, 0, 7); p.fill();
    p.strokeStyle = '#d18a10'; p.lineWidth = 0.035; p.beginPath(); p.arc(0, 0, 0.215, 0, 7); p.stroke();
    // A tiny bent spanner: the currency of bad drivers.
    p.strokeStyle = '#b9730c'; p.lineWidth = 0.075;
    p.beginPath(); p.moveTo(-0.08, 0.1); p.lineTo(0.06, -0.06); p.stroke();
    p.lineWidth = 0.05; p.beginPath(); p.arc(0.1, -0.1, 0.06, 0.2, 4.6); p.stroke();
    p.strokeStyle = '#fff6cf'; p.lineWidth = 0.04; p.beginPath(); p.arc(0, 0, 0.26, 3.5, 4.8); p.stroke();
  });
}
