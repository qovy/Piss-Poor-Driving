import type { Tuning } from '../config/tuning';
import { hash } from '../terrain/noise';
import type { TerrainGenerator } from '../terrain/TerrainGenerator';

export interface Pickup { id: number; kind: 'fuel' | 'coin'; x: number; y: number; value: number }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const FUEL_CHANNEL = 20;

/** Places fuel cans along the seeded road and hands them over when the car is close. */
export class Pickups {
  readonly active = new Map<number, Pickup>();
  private nextId = 1;
  private cans = 0;
  private nextCanX: number;

  constructor(private readonly terrain: TerrainGenerator, private readonly t: Tuning) {
    this.nextCanX = t.fuel.firstCan;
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
  }

  private add(kind: Pickup['kind'], x: number, height: number, value: number): void {
    const id = this.nextId++;
    this.active.set(id, { id, kind, x, y: this.terrain.heightAt(x) + height, value });
  }
}
