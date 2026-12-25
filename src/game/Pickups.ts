import type { Tuning } from '../config/tuning';
import { hash } from '../terrain/noise';
import type { TerrainGenerator } from '../terrain/TerrainGenerator';

export interface Pickup { id: number; kind: 'fuel' | 'coin'; x: number; y: number; value: number }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const FUEL_CHANNEL = 20;
const COIN_GAP_CHANNEL = 21;
const COIN_ARC_CHANNEL = 22;

/** Places fuel cans and coins along the seeded road and hands them over when the car is close. */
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
  update(carX: number, carY: number): Pickup[] {
    const { spawnAhead, keepBehind } = this.t.pickups;
    this.spawnUntil(carX + spawnAhead);
    const taken: Pickup[] = [];
    for (const p of this.active.values()) {
      if (p.x < carX - keepBehind) { this.active.delete(p.id); continue; }
      const dx = p.x - carX, dy = p.y - carY;
      const hit = p.kind === 'fuel' ? Math.abs(dx) < this.t.fuel.reach : dx * dx + dy * dy < this.t.coins.reach ** 2;
      if (hit) { this.active.delete(p.id); taken.push(p); }
    }
    return taken;
  }

  private spawnUntil(x: number): void {
    const f = this.t.fuel;
    while (this.nextCanX < x) {
      const at = this.nextCanX;
      this.add('fuel', at, f.canHeight, 0);
      const jitter = 1 + f.canJitter * hash(this.terrain.seed, FUEL_CHANNEL, this.cans++);
      this.nextCanX = at + this.canGap(at) * jitter;
    }
    const c = this.t.coins;
    while (this.nextGroupX < x) {
      const n = this.groups++;
      const arc = hash(this.terrain.seed, COIN_ARC_CHANNEL, n) > 0 ? c.arcHeight : 0;
      const value = c.value * (1 + Math.floor(this.nextGroupX / c.valueStepDistance));
      const count = Math.round(c.perGroup);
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
