import type { Tuning } from '../config/tuning';

/** The tank. Drains while the engine runs, faster on the gas. */
export class Fuel {
  level: number;
  started = false;

  constructor(private readonly cfg: Tuning['fuel']) { this.level = cfg.capacity; }

  get empty(): boolean { return this.level <= 0; }
  /** 0 to 1. */
  get share(): number { return Math.min(1, this.level / this.cfg.capacity); }
  get low(): boolean { return this.share < this.cfg.warnBelow; }

  /** Nothing drains until the player first touches a pedal. */
  drain(dt: number, gas: boolean, brake: boolean): void {
    this.started ||= gas || brake;
    if (!this.started) return;
    this.level = Math.max(0, this.level - dt * (this.cfg.idleDrain + (gas ? this.cfg.gasDrain : 0)));
  }

  /** Adds a share of a full tank. */
  top(share: number): void { if (share > 0) this.level = Math.min(this.cfg.capacity, this.level + this.cfg.capacity * share); }

  refill(): void {
    this.level = Math.min(this.cfg.capacity, this.level + this.cfg.capacity * this.cfg.canRefill);
  }
}
