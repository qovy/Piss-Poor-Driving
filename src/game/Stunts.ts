import type { Tuning } from '../config/tuning';

export interface Stunt { name: string; coins: number }

const TURN = Math.PI * 2;

/** Watches flips and air time. Bonuses are only paid after a clean landing. */
export class Stunts {
  private spin = 0;
  private air = 0;
  private landed = 0;

  constructor(private readonly cfg: Tuning['stunts']) {}

  step(dt: number, airborne: boolean, angularVelocity: number): Stunt[] {
    if (airborne) {
      // A quick touch between two hops keeps the same stunt going.
      this.landed = 0;
      this.air += dt;
      this.spin += angularVelocity * dt;
      return [];
    }
    if (this.air === 0) return [];
    this.landed += dt;
    if (this.landed < this.cfg.landTime) return [];
    const earned = this.score();
    this.spin = this.air = this.landed = 0;
    return earned;
  }

  /** That was not a landing. */
  spoil(): void { this.spin = this.air = this.landed = 0; }

  private score(): Stunt[] {
    const c = this.cfg;
    const out: Stunt[] = [];
    const flips = Math.floor((Math.abs(this.spin) + c.flipTolerance) / TURN);
    if (flips > 0) {
      const kind = this.spin > 0 ? 'Backflip' : 'Front flip';
      const name = flips === 1 ? kind : `${flips}x ${kind.toLowerCase()}`;
      // Each extra flip in one jump is worth more than the last.
      out.push({ name, coins: c.flipCoins * (flips * (flips + 1)) / 2 });
    }
    if (this.air >= c.airMin) out.push({ name: `${this.air.toFixed(1)}s air`, coins: Math.round(this.air * c.airCoinsPerSecond) });
    return out;
  }
}
