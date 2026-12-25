import type Phaser from 'phaser';
import { PPM } from '../units';

/** Baked art is drawn at twice world scale so it stays sharp on phones. */
export const ART_SCALE = 2;
const DENSITY = PPM * ART_SCALE;

export type Pen = CanvasRenderingContext2D;

/**
 * Draws once into a cached texture. The pen works in metres with the origin
 * at the middle and Y pointing down.
 */
export function bake(scene: Phaser.Scene, key: string, width: number, height: number, draw: (pen: Pen) => void): string {
  if (scene.textures.exists(key)) return key;
  const w = Math.ceil(width * DENSITY), h = Math.ceil(height * DENSITY);
  const tex = scene.textures.createCanvas(key, w, h)!;
  const pen = tex.getContext();
  pen.translate(w / 2, h / 2);
  pen.scale(DENSITY, DENSITY);
  pen.lineJoin = pen.lineCap = 'round';
  draw(pen);
  tex.refresh();
  return key;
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
