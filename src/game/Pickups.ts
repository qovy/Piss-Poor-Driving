import type { Tuning } from '../config/tuning';
import { hash } from '../terrain/noise';
import type { TerrainGenerator } from '../terrain/TerrainGenerator';

export interface Pickup { id: number; kind: 'fuel' | 'coin'; x: number; y: number; value: number }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const FUEL_CHANNEL = 20;
const COIN_GAP_CHANNEL = 21;

/** Is any part of the car within r of this point? */
export type Touch = (x: number, y: number, r: number) => boolean;

/** Places fuel cans and coins along the seeded road and hands them over when the car touches them. */
export class Pickups {
  readonly active = new Map<number, Pickup>();
  private nextId = 1;
  private cans = 0;
  private nextCanX: number;
  private groups = 0;
  private nextGroupX: number;

  constructor(private readonly terrain: TerrainGenerator, private readonly t: Tuning) {
    this.nextCanX = t.fuel.firstCan;
    this.nextGroupX = t.coins.firstGroup;
  }

  /** Gap to the following can. Grows with distance, so the tank matters more and more. */
  canGap(x: number): number {
    const f = this.t.fuel;
    return lerp(f.canGapStart, f.canGapEnd, 1 - Math.exp(-x / f.canGapDistance));
  }

  /** Spawns what is coming up, forgets what is far behind, returns what was collected. */
  update(carX: number, touches: Touch): Pickup[] {
    const { spawnAhead, keepBehind } = this.t.pickups;
    this.spawnUntil(carX + spawnAhead);
    const taken: Pickup[] = [];
    for (const p of this.active.values()) {
      if (p.x < carX - keepBehind) { this.active.delete(p.id); continue; }
      if (touches(p.x, p.y, (p.kind === 'fuel' ? this.t.fuel : this.t.coins).radius)) { this.active.delete(p.id); taken.push(p); }
    }
    return taken;
  }

  /** Pulls coins inside `radius` towards a point at `pull` metres per second. Fuel cans stay where they are. */
  attract(x: number, y: number, radius: number, pull: number, dt: number): void {
    if (radius <= 0 || pull <= 0) return;
    for (const p of this.active.values()) {
      if (p.kind !== 'coin') continue;
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
      if (d > radius || d < 1e-6) continue;
      const step = Math.min(d, pull * dt);
      p.x += (dx / d) * step; p.y += (dy / d) * step;
    }
  }

  /** Metres to the nearest can ahead, or to where the next one is planned. */
  nextCan(carX: number): number {
    let best = this.nextCanX;
    for (const p of this.active.values()) if (p.kind === 'fuel' && p.x > carX) best = Math.min(best, p.x);
    return Math.max(0, best - carX);
  }

  /** How high the road's middle stands above a straight line between its ends. Negative in a dip. */
  private crest(x: number, length: number): number {
    const h = (at: number) => this.terrain.surfaceAt(at);
    return h(x + length / 2) - (h(x) + h(x + length)) / 2;
  }

  /** The spot nearby where a car is surest to be on the ground: a dip, clear of hazards and what they throw. */
  private settled(x: number): number {
    const reach = this.t.fuel.settle;
    let best = x, score = -Infinity;
    for (let d = 0; d <= reach; d += 1) {
      for (const at of [x + d, x - d]) {
        const s = -this.crest(at - 4, 8) - (this.terrain.hazards.between(at - 9, at + 1).length ? 5 : 0) - (this.terrain.hazards.between(at - 1, at + 1).length ? 20 : 0) - d * 0.02;
        if (s > score) { score = s; best = at; }
      }
    }
    return best;
  }

  private spawnUntil(x: number): void {
    const f = this.t.fuel;
    while (this.nextCanX < x) {
      const at = this.nextCanX;
      this.add('fuel', this.settled(at), f.canHeight, 0);
      const jitter = 1 + f.canJitter * hash(this.terrain.seed, FUEL_CHANNEL, this.cans++);
      this.nextCanX = at + this.canGap(at) * jitter;
    }
    const c = this.t.coins;
    while (this.nextGroupX < x) {
      const n = this.groups++;
      const value = c.value * (1 + Math.floor(this.nextGroupX / c.valueStepDistance));
      const count = Math.round(c.perGroup);
      const arc = this.crest(this.nextGroupX, count * c.spacing) > c.arcCrest ? c.arcHeight : 0;
      for (let i = 0; i < count; i++) {
        const lift = arc * Math.sin((Math.PI * (i + 0.5)) / count);
        this.add('coin', this.nextGroupX + i * c.spacing, c.height + lift, value);
      }
      this.nextGroupX += count * c.spacing + c.groupGap * (1 + c.groupJitter * hash(this.terrain.seed, COIN_GAP_CHANNEL, n));
    }
  }

  private add(kind: Pickup['kind'], x: number, height: number, value: number): void {
    const id = this.nextId++;
    this.active.set(id, { id, kind, x, y: this.terrain.surfaceAt(x) + height, value });
  }
}
