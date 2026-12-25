import type { Tuning } from '../config/tuning';

interface Dent { x: number; y: number; dx: number; dy: number }
export interface Point { x: number; y: number }
/** One wobble: how far, and how fast it is going. */
interface Wobble { at: number; speed: number }

/**
 * Soft bodywork. Hits leave dents that stay, and the whole body squashes and leans
 * a little on its own springs whenever the car is thrown about.
 */
export class Crumple {
  /** Goes up with every new dent. */
  version = 0;
  private readonly dents: Dent[] = [];
  private readonly squash: Wobble = { at: 0, speed: 0 };
  private readonly lean: Wobble = { at: 0, speed: 0 };

  constructor(private readonly t: Tuning['body']) {}

  /** Pushes the metal around a point in, along (nx, ny), for a hit of `speed` m/s. True if it left a mark. */
  hit(x: number, y: number, nx: number, ny: number, speed: number): boolean {
    const deep = Math.min(this.t.dentMax, (speed - this.t.dentFrom) * this.t.dentPerSpeed);
    if (deep <= 0 || (nx === 0 && ny === 0)) return false;
    this.dents.push({ x, y, dx: nx * deep, dy: ny * deep });
    // Old dents merge instead of piling up.
    if (this.dents.length > this.t.dentCount) {
      const [a, b] = this.dents.splice(0, 2) as [Dent, Dent];
      this.dents.unshift({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dx: (a.dx + b.dx) * 0.7, dy: (a.dy + b.dy) * 0.7 });
    }
    this.version++;
    return true;
  }

  /** Moves a point on the undamaged car to where the dents have pushed it. */
  dented(x: number, y: number, out: Point): Point {
    let dx = 0, dy = 0;
    const r2 = this.t.dentSize ** 2;
    for (const d of this.dents) {
      const k = Math.exp(-((x - d.x) ** 2 + (y - d.y) ** 2) / r2);
      dx += d.dx * k; dy += d.dy * k;
    }
    const far = Math.hypot(dx, dy), k = far > this.t.dentMax ? this.t.dentMax / far : 1;
    out.x = x + dx * k; out.y = y + dy * k;
    return out;
  }

  /** Adds the wobble of this moment. The sills are bolted to the axles and hardly move. */
  wobbled(p: Point): Point {
    const up = p.y - this.t.sill;
    p.x += this.lean.at * up;
    p.y -= this.squash.at * up;
    return p;
  }

  /** (ax, ay): how the chassis speeds up, in its own directions. */
  step(dt: number, ax: number, ay: number): void {
    this.sway(this.squash, dt, ay);
    this.sway(this.lean, dt, -ax);
  }

  private sway(w: Wobble, dt: number, push: number): void {
    const { wobbleRate, wobbleDamping, wobbleGain, wobbleMax } = this.t, k = 2 * Math.PI * wobbleRate;
    w.speed += (push * wobbleGain - k * k * w.at - 2 * wobbleDamping * k * w.speed) * dt;
    w.at += w.speed * dt;
    if (Math.abs(w.at) > wobbleMax) { w.at = Math.sign(w.at) * wobbleMax; w.speed *= -0.3; }
  }
}
