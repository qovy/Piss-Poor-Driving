import { Vec2 } from 'planck';
import type { Tuning } from '../config/tuning';
import type { Car } from '../physics/Car';
import { gapOf, loopAt, zoneOf, type Hazard } from '../terrain/hazards';
import type { TerrainGenerator } from '../terrain/TerrainGenerator';

export type GadgetNews = 'loop' | 'spring' | 'boost' | 'fell';

/** Everything on a road that pushes, throws or swallows a car. One of these per car. */
export class Gadgets {
  /** The loop being driven: which side of it is solid, 'up' or 'down', or 'done'. */
  loop: { hazard: Hazard; side: 'up' | 'down' | 'done'; within: boolean } | null = null;
  /** The last spring used, so that one bounce counts once. */
  private sprung = -1;
  private sprungAt = -9;
  private boosted = -1;

  constructor(private readonly car: Car, private readonly terrain: TerrainGenerator, private readonly t: Tuning) {}

  /** Call before each physics step. */
  step(time: number): GadgetNews[] {
    const { car, terrain, t: { hazards: c, world } } = this, p = car.position, h = terrain.hazards.at(p.x), news: GadgetNews[] = [];
    if (!h) { this.loop = null; return news; }
    const on = car.rear.grounded || car.front.grounded, zone = zoneOf(h, c), inside = p.x > zone.from - 0.6 && p.x < zone.to + 0.6;
    const push = (x: number, y: number) => car.forEachBody(({ body }) => body.applyForceToCenter(new Vec2(x * body.getMass(), y * body.getMass()), true));
    switch (h.kind) {
      case 'gap': {
        const { from, to } = gapOf(h);
        if (p.x > from - 1 && p.x < to + 1 && terrain.surfaceAt(Math.min(to, Math.max(from, p.x))) - p.y > c.gapFatal) news.push('fell');
        break;
      }
      // A loop has a booster in front of it.
      case 'loop': case 'boost':
        if (h.kind === 'loop') this.round(h, news);
        if (inside && on && car.velocity.x > 0.5 && car.velocity.x < c.boostSpeed) {
          push(c.boostPush, 0);
          if (this.boosted !== h.id) { this.boosted = h.id; news.push('boost'); }
        }
        break;
      case 'spring':
        if (inside && on && (this.sprung !== h.id || time - this.sprungAt > 1)) {
          this.sprung = h.id; this.sprungAt = time;
          car.forEachBody(({ body }) => {
            body.setLinearVelocity(new Vec2(body.getLinearVelocity().x, c.springUp));
            body.setAngularVelocity(body === car.rear.tracked.body || body === car.front.tracked.body ? body.getAngularVelocity() : car.chassis.body.getAngularVelocity() * (1 - c.springSteady));
          });
          news.push('spring');
        }
        break;
      case 'vent': {
        const high = p.y - terrain.surfaceAt(p.x);
        if (inside && high < c.ventHeight) push(0, world.gravity * c.ventLift * (1 - 0.5 * high / c.ventHeight));
        break;
      }
      case 'current': if (inside) push(c.currentPush * Math.min(1, (p.x - zone.from + 0.6) / 3), 0); break;
    }
    return news;
  }

  /** The way up is solid until the car is over the top, then the way down is. */
  private round(h: Hazard, news: GadgetNews[]): void {
    const { hazards: c } = this.t, x = loopAt(h, c), p = this.car.position, high = p.y - this.terrain.heightAt(x);
    if (this.loop?.hazard !== h) this.loop = { hazard: h, side: p.x < x + c.loopRadius ? 'up' : 'done', within: false };
    const l = this.loop;
    // Flying into one from outside must not be a wall.
    l.within = Math.hypot(p.x - x, high - c.loopRadius) < c.loopRadius;
    if (l.side === 'up' && l.within && p.x < x - 0.2 && high > c.loopRadius) l.side = 'down';
    else if (l.side === 'down' && p.x > x + 0.3 && high < c.loopRadius) { l.side = 'done'; news.push('loop'); }
    else if (l.side === 'done' && p.x < x - c.loopRadius) l.side = 'up';
  }
}
