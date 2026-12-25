import type { Tuning } from '../config/tuning';
import { noise } from './noise';

export interface Point { x: number; y: number }

const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Builds the road by adding up a smooth, limited slope. The slope can never
 * exceed the cap for that distance, so no seed can create an impossible wall.
 * The same seed and settings always give the same road.
 */
export class TerrainGenerator {
  private readonly cfg: Tuning['terrain'];
  private readonly heights: number[] = [];
  /** Sample index that heights[0] stands for. */
  private readonly first: number;

  constructor(readonly seed: number, cfg: Tuning['terrain']) {
    this.cfg = { ...cfg };
    this.first = Math.floor((cfg.backWallAt - 60) / cfg.sampleStep);
    // Integrate from the far left, then shift so the start line is at y = 0.
    let y = 0;
    this.heights.push(0);
    for (let i = this.first; i < 0; i++) {
      y += this.slope((i + 0.5) * cfg.sampleStep) * cfg.sampleStep;
      this.heights.push(y);
    }
    for (let k = 0; k < this.heights.length; k++) this.heights[k]! -= y;
  }

  get step(): number { return this.cfg.sampleStep; }

  /** 0 at the start, approaching 1 far away. */
  difficulty(x: number): number {
    return 1 - Math.exp(-Math.max(0, x - this.cfg.flatStart) / this.cfg.difficultyDistance);
  }

  maxSlope(x: number): number {
    return lerp(this.cfg.maxSlopeStart, this.cfg.maxSlopeEnd, this.difficulty(x));
  }

  private slope(x: number): number {
    const c = this.cfg;
    if (x < c.backWallAt) return -2.6 * smooth((c.backWallAt - x) / 4);
    if (x < c.flatStart) return 0;
    const n =
      c.hillWeight * noise(this.seed, 0, x / c.hillLength) +
      c.rollWeight * noise(this.seed, 1, x / c.rollLength) +
      lerp(c.bumpWeightStart, c.bumpWeightEnd, this.difficulty(x)) * noise(this.seed, 2, x / c.bumpLength);
    return this.maxSlope(x) * Math.tanh(n * 1.5) * smooth((x - c.flatStart) / c.fadeIn);
  }

  private sample(i: number): number {
    const k = Math.max(0, i - this.first);
    const s = this.cfg.sampleStep;
    while (this.heights.length <= k) {
      const last = this.heights.length - 1;
      const x = (this.first + last + 0.5) * s;
      this.heights.push(this.heights[last]! + this.slope(x) * s);
    }
    return this.heights[k]!;
  }

  point(i: number): Point {
    return { x: i * this.cfg.sampleStep, y: this.sample(i) };
  }

  heightAt(x: number): number {
    const f = x / this.cfg.sampleStep;
    const i = Math.floor(f);
    return lerp(this.sample(i), this.sample(i + 1), f - i);
  }

  slopeAt(x: number): number {
    const i = Math.floor(x / this.cfg.sampleStep);
    return (this.sample(i + 1) - this.sample(i)) / this.cfg.sampleStep;
  }
}
