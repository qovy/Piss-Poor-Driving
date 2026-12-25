import { drawParkedCar } from './previews';
import { circle, gradient } from './bake';
import { INK } from './palette';

/** The app icon: the car leaving a hill, nose up, as nature did not intend. */
export function drawIcon(size: number, zoom: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const p = c.getContext('2d')!;
  p.lineJoin = p.lineCap = 'round';
  p.scale(size / 100, size / 100);
  p.fillStyle = gradient(p, 0, 85, '#4fa6bd', '#8fcbc8', '#ffd58f'); p.fillRect(0, 0, 100, 100);
  p.fillStyle = '#fff3c8'; circle(p, 78, 24, 11); p.fill();
  const hill = (y: number, colour: string) => { p.fillStyle = colour; p.beginPath(); p.moveTo(-1, 101); p.lineTo(-1, y + 14); p.quadraticCurveTo(38, y + 6, 58, y - 4); p.quadraticCurveTo(76, y - 10, 101, y + 12); p.lineTo(101, 101); p.fill(); };
  hill(76, INK); hill(78, '#fff0d6'); hill(80, '#a094a4'); hill(87, INK); hill(89, '#a4623f');
  p.translate(49, 51); p.rotate(-0.3); p.scale(25 * zoom, 25 * zoom);
  drawParkedCar(p, 'banger');
  return c;
}
