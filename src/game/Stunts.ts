import type { Tuning } from '../config/tuning';

export type StuntKind = 'flip' | 'air' | 'perfect' | 'wheelie' | 'close' | 'cop' | 'escape' | 'loop';
export interface Stunt {
  kind: StuntKind;
  name: string;
  /** Already multiplied by the combo. */
  coins: number;
  /** 1 = the first trick, 2 = the second in a row, and so on. */
  combo: number;
  /** Flips turned, or seconds. */
  amount: number;
  /** What it adds to the nitro tank. */
  charge: number;
}

/** How the car sits, for tricks that need more than being in the air. */
export interface Pose {
  rear: boolean;
  front: boolean;
  speed: number;
  /** Nose up compared with the road, in radians. */
  lift: number;
  /** Gap between an upside-down driver and the road. Infinity when upright. */
  headroom: number;
}
const LEVEL: Pose = { rear: true, front: true, speed: 0, lift: 0, headroom: Infinity };
const TURN = Math.PI * 2;

/** Watches for tricks. Bonuses are only paid after a clean landing, and tricks in a row pay more. */
export class Stunts {
  /** Tricks in a row so far. */
  combo = 0;
  /** Seconds left to add another. Stands still in the air and on the back wheels. */
  left = 0;
  private spin = 0;
  private air = 0;
  private landed = 0;
  /** Seconds between the first and the second wheel touching down. */
  private uneven = -1;
  private nearest = Infinity;
  private wheelie = 0;

  constructor(private readonly cfg: Tuning['stunts'], private readonly fill: Tuning['charge']) {}

  step(dt: number, airborne: boolean, angularVelocity: number, pose: Pose = LEVEL): Stunt[] {
    if (airborne) {
      // A quick touch between two hops keeps the same stunt going.
      this.landed = 0;
      this.uneven = -1;
      this.air += dt;
      this.spin += angularVelocity * dt;
      this.nearest = Math.min(this.nearest, pose.headroom);
      return [];
    }
    const earned: Stunt[] = [];
    const up = pose.rear && !pose.front && pose.lift > this.cfg.wheelieLift && pose.speed > this.cfg.wheelieSpeed;
    if (up) this.wheelie += dt;
    else if (pose.front) {
      if (this.wheelie >= this.cfg.wheelieMin) earned.push(this.pay('wheelie', `${this.wheelie.toFixed(1)}s wheelie`, this.wheelie * this.cfg.wheelieCoinsPerSecond, this.wheelie, this.wheelie * this.fill.wheelie));
      this.wheelie = 0;
    }
    if (this.air > 0) {
      if (this.uneven < 0 && pose.front && pose.rear) this.uneven = this.landed;
      this.landed += dt;
      if (this.landed >= this.cfg.landTime) {
        earned.push(...this.score());
        this.spin = this.air = this.landed = 0;
        this.uneven = -1;
        this.nearest = Infinity;
      }
    } else if (!up && this.left > 0 && (this.left -= dt) <= 0) this.combo = this.left = 0;
    return earned;
  }

  /** The police made a mistake, which counts as a trick. */
  police(kind: 'cop' | 'escape', coins: number): Stunt {
    return this.pay(kind, kind === 'cop' ? 'Police car written off' : 'Shook them off', coins, 1, this.fill[kind]);
  }

  /** Forgets the trick being done, for a car that was picked up and put down. */
  forget(): void { this.spin = this.air = this.landed = this.wheelie = this.combo = this.left = 0; this.uneven = -1; this.nearest = Infinity; }

  loop(): Stunt { return this.pay('loop', 'Round the loop', this.cfg.loopCoins, 1, this.fill.loop); }

  private pay(kind: StuntKind, name: string, coins: number, amount: number, charge: number): Stunt {
    this.combo++;
    this.left = this.cfg.comboTime;
    return { kind, name, coins: Math.round(coins * Math.min(this.combo, this.cfg.comboMax)), combo: this.combo, amount, charge };
  }

  private score(): Stunt[] {
    const c = this.cfg, b = this.fill, out: Stunt[] = [];
    const flips = Math.floor((Math.abs(this.spin) + c.flipTolerance) / TURN);
    if (flips > 0) {
      const kind = this.spin > 0 ? 'Backflip' : 'Front flip';
      const name = flips === 1 ? kind : `${flips}x ${kind.toLowerCase()}`;
      // Each extra flip in one jump is worth more than the last.
      out.push(this.pay('flip', name, (c.flipCoins * (flips * (flips + 1))) / 2, flips, flips * b.flip));
    }
    if (this.air >= c.airMin) out.push(this.pay('air', `${this.air.toFixed(1)}s air`, this.air * c.airCoinsPerSecond, this.air, this.air * b.air));
    if (this.nearest < c.closeGap) out.push(this.pay('close', 'Close shave', c.closeCoins, 1, b.close));
    if (this.air >= c.perfectAir && this.uneven >= 0 && this.uneven <= c.perfectTime) out.push(this.pay('perfect', 'Perfect landing', c.perfectCoins, 1, b.perfect));
    return out;
  }
}
