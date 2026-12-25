import type Phaser from 'phaser';
import { PPM } from '../units';
import { INK, LINE } from './palette';

/** Baked art is drawn at twice world scale so it stays sharp on phones. */
export const ART_SCALE = 2;
const DENSITY = PPM * ART_SCALE;

export type Pen = CanvasRenderingContext2D;

/** Draws once into a cached texture, in pixels from the top left. */
export function bakePixels(scene: Phaser.Scene, key: string, w: number, h: number, draw: (pen: Pen) => void): string {
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, w, h)!;
  const pen = tex.getContext();
  pen.lineJoin = pen.lineCap = 'round';
  draw(pen);
  tex.refresh();
  return key;
}

/** As above, but the pen works in metres from the middle, with Y pointing down. */
export function bake(scene: Phaser.Scene, key: string, width: number, height: number, draw: (pen: Pen) => void): string {
  const w = Math.ceil(width * DENSITY), h = Math.ceil(height * DENSITY);
  return bakePixels(scene, key, w, h, (pen) => {
    pen.translate(w / 2, h / 2);
    pen.scale(DENSITY, DENSITY);
    pen.strokeStyle = INK;
    pen.lineWidth = LINE;
    draw(pen);
  });
}

export function gradient(pen: Pen, y0: number, y1: number, ...stops: string[]): CanvasGradient {
  const g = pen.createLinearGradient(0, y0, 0, y1);
  stops.forEach((c, i) => g.addColorStop(i / Math.max(1, stops.length - 1), c));
  return g;
}

export function rounded(pen: Pen, x: number, y: number, w: number, h: number, r: number): void {
  pen.beginPath();
  pen.roundRect(x, y, w, h, r);
}

export function circle(pen: Pen, x: number, y: number, r: number): void {
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
}

export function poly(pen: Pen, ...xy: number[]): void {
  pen.beginPath();
  for (let i = 0; i < xy.length; i += 2) pen.lineTo(xy[i]!, xy[i + 1]!);
  pen.closePath();
}

export function line(pen: Pen, ...xy: number[]): void {
  pen.beginPath();
  for (let i = 0; i < xy.length; i += 2) pen.lineTo(xy[i]!, xy[i + 1]!);
  pen.stroke();
}

/** Fill, then outline. */
export function paint(pen: Pen, fill: string | CanvasGradient): void {
  pen.fillStyle = fill;
  pen.fill();
  pen.stroke();
}
