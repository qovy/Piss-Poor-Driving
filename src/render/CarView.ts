import type Phaser from 'phaser';
import type { Tuning } from '../config/tuning';
import { CHASSIS_OUTLINE, type Car } from '../physics/Car';
import type { Pose, TrackedBody } from '../physics/TrackedBody';
import { px } from './units';

/** Placeholder car and driver, drawn once per run and then only moved. */
export class CarView {
  private readonly parts: Array<{ body: TrackedBody; art: Phaser.GameObjects.Graphics }> = [];
  private readonly pose: Pose = { x: 0, y: 0, angle: 0 };

  constructor(private readonly scene: Phaser.Scene, car: Car, t: Tuning) {
    const torso = this.part(car.driver.torso, 9);
    const h = t.driver.torsoLength;
    torso.fillStyle(0x3b6ea8).fillRoundedRect(px(-0.17), px(-h / 2), px(0.34), px(h), 7);
    const head = this.part(car.driver.head, 10);
    const r = px(t.driver.headRadius);
    head.fillStyle(0xe9b48c).fillCircle(0, 0, r);
    head.fillStyle(0xd8432e).slice(0, -1, r * 1.08, Math.PI, 0).fillPath();
    head.fillStyle(0x23303a).fillCircle(r * 0.5, r * 0.15, 2.5);

    const body = this.part(car.chassis, 11);
    body.fillStyle(0xe8b52c).fillPoints(CHASSIS_OUTLINE.map(([x, y]) => ({ x: px(x), y: px(-y) })) as Phaser.Math.Vector2[], true);
    body.fillStyle(0xb98512).fillRect(px(-1.25), px(0.14), px(2.6), px(0.1));

    for (const w of car.wheels) {
      const g = this.part(w.tracked, 12);
      const R = px(t.wheels.radius);
      g.fillStyle(0x2a2d33).fillCircle(0, 0, R);
      g.fillStyle(0xc9ced6).fillCircle(0, 0, R * 0.55);
      g.lineStyle(4, 0x6b727d).lineBetween(-R * 0.5, 0, R * 0.5, 0).lineBetween(0, -R * 0.5, 0, R * 0.5);
    }
  }

  private part(body: TrackedBody, depth: number): Phaser.GameObjects.Graphics {
    const art = this.scene.add.graphics().setDepth(depth);
    this.parts.push({ body, art });
    return art;
  }

  update(alpha: number): void {
    for (const { body, art } of this.parts) {
      const p = body.pose(alpha, this.pose);
      art.setPosition(px(p.x), px(-p.y)).setRotation(-p.angle);
    }
  }

  destroy(): void { for (const p of this.parts) p.art.destroy(); }
}
