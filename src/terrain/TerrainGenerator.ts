import { routes } from './routes';
import type { Tuning } from '../config/tuning';
import { APRON, HazardPlan, gapOf, hazardSlope, hillShare } from './hazards';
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
  private readonly risk: Tuning['hazards'];
  readonly hazards: HazardPlan;
  private readonly heights: number[] = [];
  /** Sample index that heights[0] stands for. */
  private readonly first: number;

  constructor(readonly seed: number, cfg: Tuning['terrain'], risk: Tuning['hazards']) {
    this.cfg = { ...cfg };
    this.risk = { ...risk };
    this.hazards = new HazardPlan(seed, this.risk, cfg.sampleStep);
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
    const hills = this.maxSlope(x) * Math.tanh(n * 1.5) * smooth((x - c.flatStart) / c.fadeIn);
    const h = this.hazards.at(x);
    if (!h) {
      const route = routes[this.risk.route];
      if (route?.approach && this.risk.density > 0 && x < this.risk.first && this.risk.first > c.flatStart) {
        const u = (x - c.flatStart) / (this.risk.first - c.flatStart);
        const approach = route.approach(u) * .85 + hills * .15;
        return lerp(approach, hills, smooth((u - .9) * 10));
      }
      return hills;
    }
    if (h.section) {
      const u = (x - h.from) / (h.to - h.from);
      const blend = smooth(Math.min(x - h.from, h.to - x) / 2);
      const profile = h.section.slope(u) * (.9 + .18 * h.nerve);
      return lerp(hills, profile, blend);
    }
    const total = hills * hillShare(h, x) + hazardSlope(h, x, this.risk);
    if (h.kind === 'gap') return total;
    const limit = h.kind === 'bridge' ? this.risk.ravineSlope : Math.max(this.risk.maxSlope, this.maxSlope(x));
    return Math.min(limit, Math.max(-limit, total));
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

  /** What the car drives on: the road, the deck of a bridge, or thin air between the edges of a gap. */
  surfaceAt(x: number): number {
    const h = this.hazards.at(x);
    if (h?.kind === 'gap') {
      const { from, to } = gapOf(h);
      return x <= from || x >= to ? this.heightAt(x) : lerp(this.heightAt(from), this.heightAt(to), (x - from) / (to - from));
    }
    if (h?.kind !== 'bridge') return this.heightAt(x);
    const a = h.from + APRON, b = h.to - APRON;
    if (x <= a || x >= b) return this.heightAt(x);
    const t = (x - a) / (b - a);
    return lerp(this.heightAt(a), this.heightAt(b), t) - 4 * t * (1 - t) * this.risk.bridgeSag * (b - a);
  }

  slopeAt(x: number): number {
    const i = Math.floor(x / this.cfg.sampleStep);
    return (this.sample(i + 1) - this.sample(i)) / this.cfg.sampleStep;
  }
}
