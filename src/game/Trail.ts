import type { Tuning } from '../config/tuning';

export interface Place { x: number; y: number; angle: number }

/** Where a car was, moment by moment since it set off. Whole numbers, x y angle in hundredths, so that it saves small. */
export class Trail {
  constructor(private readonly cfg: Tuning['ghost'], readonly points: number[] = []) {}

  get length(): number { return this.points.length / 3; }

  /** Call every frame with the seconds since setting off. */
  note(time: number, at: Place): void {
    while (this.length < this.cfg.most && this.length * this.cfg.every <= time) this.points.push(Math.round(at.x * 100), Math.round(at.y * 100), Math.round(at.angle * 100));
  }

  /** Where it was then, or false once it had stopped. */
  at(time: number, out: Place): boolean {
    const i = Math.max(0, time / this.cfg.every), a = Math.floor(i), k = i - a;
    if (a + 1 >= this.length) return false;
    const mix = (n: number) => { const from = this.points[a * 3 + n]!, to = this.points[a * 3 + 3 + n]!; return (from + (to - from) * k) / 100; };
    out.x = mix(0); out.y = mix(1); out.angle = mix(2);
    return true;
  }
}
