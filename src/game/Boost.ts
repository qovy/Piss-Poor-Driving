import type { Tuning } from '../config/tuning';

/** The boost bottle, 0 to 1. Tricks fill it; holding the button empties it. */
export class Boost {
  level: number;
  /** Pushing right now. */
  active = false;

  constructor(private readonly cfg: Tuning['boost']) { this.level = cfg.start; }

  add(share: number): void { this.level = Math.min(1, this.level + share); }

  /** Call every step. An empty bottle needs a little in it before it lights again. */
  step(dt: number, wanted: boolean): boolean {
    this.active = wanted && this.level > (this.active ? 0 : this.cfg.least);
    if (this.active) this.level = Math.max(0, this.level - dt / this.cfg.seconds);
    return this.active;
  }
}
