import type Phaser from 'phaser';
import type { CarId, GizmoId, Tuning } from '../config/tuning';
import type { Gizmos } from '../game/Gizmos';
import type { Car } from '../physics/Car';
import { CAR_LOOKS } from './cars';
import { ART_SCALE, px } from './units';

/** Gadgets that can be seen on the car. The rest are under the bonnet. */
export const WORN = ['balloons', 'board', 'goose', 'magnet', 'glider', 'mattress', 'boing'] as const satisfies readonly GizmoId[];
type Worn = (typeof WORN)[number];

/** What is strapped to the car, drawn with the same pictures as on the cards. */
export class GizmoView {
  private readonly art: Array<{ id: Worn; img: Phaser.GameObjects.Image; x: number; y: number; size: number; shown: number }> = [];
  private readonly pose = { x: 0, y: 0, angle: 0 };

  constructor(scene: Phaser.Scene, private readonly gizmos: Gizmos, private readonly car: Car, id: CarId, t: Tuning) {
    const { tail, nose } = CAR_LOOKS[id], has = gizmos.levels, floor = t.wheels.y - t.wheels.radius;
    const places: Record<Worn, readonly [x: number, y: number, size: number, depth: number]> = {
      balloons: [tail.x + 0.25, tail.y + 1.05, 1.15, 7.8],
      board: [tail.x + 0.42, tail.y + 0.36, 0.78, 8.05],
      goose: [tail.x + 0.4, tail.y + (has.board ? 0.98 : 0.36), 0.62, 11.3],
      magnet: [nose.x + 0.12, nose.y + 0.18, 0.5, 11.3],
      glider: [0.05, 1.75, 1.7, 11.5],
      mattress: [0.05, floor - 0.12, 1.5, 7.7],
      boing: [0.05, floor + 0.05, 0.9, 7.7],
    };
    for (const g of WORN) if (has[g]) { const [x, y, size, depth] = places[g]; this.art.push({ id: g, img: scene.add.image(0, 0, `gizmo-${g}`).setDepth(depth), x, y, size, shown: 0 }); }
  }

  update(dt: number, alpha: number): void {
    const p = this.car.chassis.pose(alpha, this.pose), { bodywork } = this.car, wrecked = this.car.driver.limp;
    for (const a of this.art) {
      const on = !wrecked && (a.id === 'glider' ? this.gizmos.gliding : a.id === 'mattress' ? this.gizmos.bracing : a.id === 'boing' ? this.gizmos.boinged > 0 : true);
      a.shown += ((on ? 1 : 0) - a.shown) * Math.min(1, dt * 14);
      a.img.setVisible(a.shown > 0.03);
      if (a.shown <= 0.03) continue;
      const s = bodywork.wobbled({ x: a.x, y: a.y }), c = Math.cos(p.angle), n = Math.sin(p.angle);
      let x = p.x + s.x * c - s.y * n, y = p.y + s.x * n + s.y * c, turn = p.angle;
      // Balloons are tied on by their string and always hang upwards.
      if (a.id === 'balloons') { const knot = a.y - 0.75; x = p.x + a.x * c - knot * n; y = p.y + a.x * n + knot * c + 0.6 * a.size; turn = Math.max(-0.5, Math.min(0.5, this.car.velocity.x * 0.035)); x -= Math.sin(turn) * 0.6 * a.size; }
      a.img.setPosition(px(x), px(-y)).setRotation(-turn).setScale((a.size * (0.5 + 0.5 * a.shown)) / (ART_SCALE * 1.5)).setAlpha(a.shown);
    }
  }

  destroy(): void { for (const a of this.art) a.img.destroy(); }
}
