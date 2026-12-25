import type { Body } from 'planck';

export interface Pose { x: number; y: number; angle: number }

/** Remembers the previous step so rendering can blend between steps. */
export class TrackedBody {
  private px = 0; private py = 0; private pa = 0;
  constructor(readonly body: Body) { this.remember(); }

  remember(): void {
    const p = this.body.getPosition();
    this.px = p.x; this.py = p.y; this.pa = this.body.getAngle();
  }

  pose(alpha: number, out: Pose): Pose {
    const p = this.body.getPosition();
    out.x = this.px + (p.x - this.px) * alpha;
    out.y = this.py + (p.y - this.py) * alpha;
    out.angle = this.pa + (this.body.getAngle() - this.pa) * alpha;
    return out;
  }
}
