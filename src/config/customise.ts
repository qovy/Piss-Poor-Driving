/**
 * Everything the player can change about the pedals and the look of a car.
 * Pure data and clean-up code: no browser or Phaser here, so tests can read it.
 * Looks only: nothing in this file changes how a car drives.
 */

/** How the on-screen pedals look. The pictures still come from each car. */
export interface PedalStyle {
  /** Multiplier on the usual height: 0.7 to 1.4. */
  size: number;
  /** 1 = at the edges (the stock place), lower = both pedals closer to the middle. */
  spacing: number;
  /** Slides both pedals along the bottom, -1 (left) to 1 (right). Edges stop them. */
  shift: number;
  /** 0.35 to 1. */
  opacity: number;
}

export const PEDAL_LIMITS = { size: [0.7, 1.4], spacing: [0.25, 1], shift: [-1, 1], opacity: [0.35, 1] } as const;
export const defaultPedals = (): PedalStyle => ({ size: 1, spacing: 1, shift: 0, opacity: 0.95 });

export const PAINTS = [
  { id: 'stock', name: 'Stock', color: '' },
  { id: 'cherry', name: 'Cherry', color: '#c62f2a' },
  { id: 'tangerine', name: 'Tangerine', color: '#d96a1c' },
  { id: 'sunflower', name: 'Sunflower', color: '#e2b52c' },
  { id: 'lime', name: 'Lime', color: '#7fb83a' },
  { id: 'forest', name: 'Forest', color: '#2e7a46' },
  { id: 'teal', name: 'Teal', color: '#1f8a88' },
  { id: 'ocean', name: 'Ocean', color: '#2b63b8' },
  { id: 'midnight', name: 'Midnight', color: '#22305c' },
  { id: 'grape', name: 'Grape', color: '#6a3ea1' },
  { id: 'bubblegum', name: 'Bubblegum', color: '#e06a9c' },
  { id: 'ivory', name: 'Ivory', color: '#ece7d6' },
  { id: 'shadow', name: 'Shadow', color: '#24262b' },
  { id: 'silver', name: 'Silver', color: '#a9b0b6' },
  { id: 'gold', name: 'Gold', color: '#c9a23c' },
] as const;
export type PaintId = (typeof PAINTS)[number]['id'];

export const FINISHES = [
  { id: 'gloss', name: 'Gloss' },
  { id: 'matte', name: 'Matte' },
  { id: 'metallic', name: 'Metallic' },
  { id: 'chrome', name: 'Chrome' },
] as const;
export type FinishId = (typeof FINISHES)[number]['id'];

export const DECALS = [
  { id: 'none', name: 'None' },
  { id: 'stripes', name: 'Stripes' },
  { id: 'flames', name: 'Flames' },
  { id: 'bolt', name: 'Lightning' },
  { id: 'star', name: 'Star' },
  { id: 'checker', name: 'Checker' },
  { id: 'target', name: 'Target' },
  { id: 'heart', name: 'Heart' },
  { id: 'crown', name: 'Crown' },
  { id: 'custom', name: 'Your drawing' },
] as const;
export type DecalId = (typeof DECALS)[number]['id'];

export const WHEELS = [
  { id: 'stock', name: 'Stock' },
  { id: 'steel', name: 'Steel' },
  { id: 'alloy', name: 'Alloy' },
  { id: 'dish', name: 'Deep dish' },
  { id: 'neon', name: 'Neon' },
] as const;
export type WheelId = (typeof WHEELS)[number]['id'];

export const TYRES = [
  { id: 'stock', name: 'Stock' },
  { id: 'chunky', name: 'Chunky' },
  { id: 'slick', name: 'Whitewall' },
  { id: 'snow', name: 'Snow' },
  { id: 'rally', name: 'Rally' },
] as const;
export type TyreId = (typeof TYRES)[number]['id'];

export const BUMPERS = [
  { id: 'stock', name: 'Stock' },
  { id: 'bull', name: 'Bull bar' },
  { id: 'chrome', name: 'Chrome bar' },
  { id: 'plough', name: 'Plough' },
] as const;
export type BumperId = (typeof BUMPERS)[number]['id'];

export const SPOILERS = [
  { id: 'stock', name: 'Stock' },
  { id: 'ducktail', name: 'Ducktail' },
  { id: 'wing', name: 'GT wing' },
  { id: 'big', name: 'Big wing' },
] as const;
export type SpoilerId = (typeof SPOILERS)[number]['id'];

/** Colours the drawing pad offers. Anything else in a save is dropped. */
export const DRAW_COLORS = ['#f4f1e8', '#17181a', '#c62f2a', '#e2b52c', '#2b63b8', '#2e7a46', '#e06a9c'] as const;

/** One brush stroke. Points are pairs of x and y in 0..1 across the decal; width is a share of its width. */
export interface Stroke { color: string; width: number; pts: number[] }
export interface Drawing { strokes: Stroke[] }

export interface CarStyle {
  paint: PaintId;
  finish: FinishId;
  decal: DecalId;
  drawing: Drawing | null;
  wheel: WheelId;
  tyre: TyreId;
  bumper: BumperId;
  spoiler: SpoilerId;
}

export const defaultStyle = (): CarStyle => ({
  paint: 'stock', finish: 'gloss', decal: 'none', drawing: null, wheel: 'stock', tyre: 'stock', bumper: 'stock', spoiler: 'stock',
});

const MAX_STROKES = 60, MAX_POINTS = 400, MAX_WIDTH = 0.08, MIN_WIDTH = 0.008;
const record = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? v as Record<string, unknown> : {});
const num = (v: unknown, lo: number, hi: number, fallback: number): number => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.round(Math.min(hi, Math.max(lo, n)) * 1000) / 1000;
};
const oneOf = <T extends string>(v: unknown, list: readonly { id: T }[], fallback: T): T => list.find((o) => o.id === v)?.id ?? fallback;

/** Keeps only strokes and points that make sense, and caps how much a save may carry. */
export function readDrawing(raw: unknown): Drawing | null {
  const r = record(raw), list = r.strokes;
  if (!Array.isArray(list)) return null;
  const strokes: Stroke[] = [];
  for (const item of list.slice(0, MAX_STROKES)) {
    const s = record(item), color = DRAW_COLORS.find((c) => c === s.color);
    if (!color || !Array.isArray(s.pts)) continue;
    const pts: number[] = [];
    for (let i = 0; i + 1 < s.pts.length && pts.length < MAX_POINTS * 2; i += 2) {
      const x = s.pts[i], y = s.pts[i + 1];
      if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) break;
      pts.push(num(x, 0, 1, 0), num(y, 0, 1, 0));
    }
    if (pts.length >= 2) strokes.push({ color, width: num(s.width, MIN_WIDTH, MAX_WIDTH, 0.03), pts });
  }
  return strokes.length ? { strokes } : null;
}

export function readStyle(raw: unknown): CarStyle {
  const r = record(raw), d = defaultStyle();
  return {
    paint: oneOf(r.paint, PAINTS, d.paint),
    finish: oneOf(r.finish, FINISHES, d.finish),
    decal: oneOf(r.decal, DECALS, d.decal),
    drawing: readDrawing(r.drawing),
    wheel: oneOf(r.wheel, WHEELS, d.wheel),
    tyre: oneOf(r.tyre, TYRES, d.tyre),
    bumper: oneOf(r.bumper, BUMPERS, d.bumper),
    spoiler: oneOf(r.spoiler, SPOILERS, d.spoiler),
  };
}

export function readPedals(raw: unknown): PedalStyle {
  const r = record(raw), d = defaultPedals();
  return {
    size: num(r.size, PEDAL_LIMITS.size[0], PEDAL_LIMITS.size[1], d.size),
    spacing: num(r.spacing, PEDAL_LIMITS.spacing[0], PEDAL_LIMITS.spacing[1], d.spacing),
    shift: num(r.shift, PEDAL_LIMITS.shift[0], PEDAL_LIMITS.shift[1], d.shift),
    opacity: num(r.opacity, PEDAL_LIMITS.opacity[0], PEDAL_LIMITS.opacity[1], d.opacity),
  };
}

/** A change that shows on screen, without comparing the drawing twice. */
export function styleKey(s: CarStyle): string {
  return [s.paint, s.finish, s.decal, s.wheel, s.tyre, s.bumper, s.spoiler, s.drawing ? JSON.stringify(s.drawing) : ''].join('|');
}

/** The colour a paint sets, or null for the car's own picture. */
export function paintColor(id: PaintId): string | null {
  return PAINTS.find((p) => p.id === id)?.color || null;
}

/** Short spoken text for a pedal slider, used by the garage. */
export function pedalWords(p: PedalStyle): string {
  return `Size ${Math.round(p.size * 100)} percent, spacing ${Math.round(p.spacing * 100)} percent, position ${Math.round(p.shift * 100)}, opacity ${Math.round(p.opacity * 100)} percent`;
}
