import type Phaser from 'phaser';
import type { CarId, Tuning } from '../config/tuning';
import type { Car } from '../physics/Car';
import type { LimbKind } from '../physics/Driver';
import type { Pose, TrackedBody } from '../physics/TrackedBody';
import { ART_SCALE, bake } from './art/bake';
import { CAR_ART, drawDriver, drawEffects, type CarArt } from './art/carArt';
import { px } from './units';

const SHADOW_HEIGHT = 6;

interface Arm { upper: Phaser.GameObjects.Image; fore: Phaser.GameObjects.Image }

/** Cached pictures of the car, driver and shadow that only move, turn and swap. */
export class CarView {
  private readonly parts: Array<{ body: TrackedBody; art: Phaser.GameObjects.Image }> = [];
  private readonly pose: Pose = { x: 0, y: 0, angle: 0 };
  private readonly arms: Arm[];
  private readonly head: Phaser.GameObjects.Image;
  private readonly helmet: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly look: CarArt;
  private ragdoll = false;

  constructor(private readonly scene: Phaser.Scene, private readonly car: Car, private readonly t: Tuning, id: CarId, private readonly groundAt: (x: number) => number) {
    const look = this.look = CAR_ART[id];
    look.draw((key, w, h, draw) => bake(scene, `${id}-${key}`, w, h, draw));
    drawDriver((key, w, h, draw) => bake(scene, key, w, h, draw));
    drawEffects((key, w, h, draw) => bake(scene, key, w, h, draw));
    const d = car.driver;
    this.shadow = this.image('shadow', 6);
    this.part(car.chassis, `${id}-back`, 8);
    this.arms = [this.arm(8.5), this.arm(10.5)];
    this.part(d.torso, 'torso', 9);
    const headScale = t.driver.headRadius / 0.24;
    this.head = this.part(d.head, 'head', 10).setScale(headScale / ART_SCALE);
    this.helmet = this.part(d.head, 'helmet', 10.1).setScale(headScale / ART_SCALE);
    const wheelScale = t.wheels.radius / look.wheelRadius;
    this.part(car.rear.tracked, `${id}-rear`, 10.8).setScale(wheelScale / ART_SCALE);
    this.part(car.front.tracked, `${id}-front`, 10.8).setScale(wheelScale / ART_SCALE);
    this.part(car.chassis, `${id}-body`, 11);
  }

  private image(key: string, depth: number): Phaser.GameObjects.Image {
    return this.scene.add.image(0, 0, key).setScale(1 / ART_SCALE).setDepth(depth);
  }

  private part(body: TrackedBody, key: string, depth: number): Phaser.GameObjects.Image {
    const art = this.image(key, depth);
    this.parts.push({ body, art });
    return art;
  }

  private arm(depth: number): Arm {
    return { upper: this.image('upperArm', depth), fore: this.image('foreArm', depth + 0.05) };
  }

  update(alpha: number): void {
    const { car, pose } = this;
    if (car.driver.limp && !this.ragdoll) this.letGo();
    for (const { body, art } of this.parts) {
      const p = body.pose(alpha, pose);
      art.setPosition(px(p.x), px(-p.y)).setRotation(-p.angle);
    }
    const face = car.driver.limp || car.airTime > 0.45 ? 'head-panic' : 'head';
    if (this.head.texture.key !== face) this.head.setTexture(face);
    if (!this.ragdoll) this.holdWheel(alpha);

    // The shadow lies on the road, shrinking and fading as the car climbs.
    const c = car.chassis.pose(alpha, pose);
    const g = this.groundAt(c.x);
    const slope = Math.atan((this.groundAt(c.x + 0.9) - this.groundAt(c.x - 0.9)) / 1.8);
    const lift = Math.min(1, Math.max(0, (c.y - g - this.t.wheels.radius + this.t.wheels.y) / SHADOW_HEIGHT));
    this.shadow.setPosition(px(c.x), px(-g + 0.04)).setRotation(-slope)
      .setScale((this.look.shadow * (1 - lift * 0.6)) / ART_SCALE, (1 - lift * 0.4) / ART_SCALE).setAlpha(0.85 * (1 - lift) ** 1.4);
  }

  /** Bends both arms so the hands stay on the steering wheel. */
  private holdWheel(alpha: number): void {
    const len = this.t.ragdoll.armLength;
    const torso = this.car.driver.torso.pose(alpha, { x: 0, y: 0, angle: 0 });
    const chassis = this.car.chassis.pose(alpha, { x: 0, y: 0, angle: 0 });
    this.arms.forEach((arm, i) => {
      const s = local(torso, i ? 0.02 : 0.08, this.t.driver.torsoLength / 2 - 0.09);
      const h = local(chassis, this.look.hands.x + (i ? 0 : 0.04), this.look.hands.y);
      const dx = h.x - s.x, dy = h.y - s.y;
      const d = Math.min(len * 1.98, Math.max(0.05, Math.hypot(dx, dy)));
      const aim = Math.atan2(dy, dx), bend = Math.acos(d / (2 * len));
      const ex = s.x + Math.cos(aim - bend) * len, ey = s.y + Math.sin(aim - bend) * len;
      place(arm.upper, s.x, s.y, ex, ey);
      place(arm.fore, ex, ey, ex + Math.cos(aim + bend) * len, ey + Math.sin(aim + bend) * len);
    });
  }

  private letGo(): void {
    this.ragdoll = true;
    this.helmet.setVisible(false);
    for (const a of this.arms) { a.upper.setVisible(false); a.fore.setVisible(false); }
    const { torso, head, limbs } = this.car.driver;
    // The driver tumbles in front of the car, where everyone can enjoy it.
    for (const p of this.parts) if (p.body === torso) p.art.setDepth(13); else if (p.body === head) p.art.setDepth(14);
    const depth: Record<LimbKind, number> = { upperArm: 13.2, foreArm: 13.3, shin: 12.8, thigh: 12.9, helmet: 14.1 };
    for (const l of limbs) this.part(l.body, l.kind, l.near ? depth[l.kind] : depth[l.kind] - 1);
  }

  destroy(): void {
    for (const p of this.parts) p.art.destroy();
    for (const a of this.arms) { a.upper.destroy(); a.fore.destroy(); }
    this.shadow.destroy();
  }
}

function local(p: Pose, x: number, y: number): { x: number; y: number } {
  const c = Math.cos(p.angle), s = Math.sin(p.angle);
  return { x: p.x + x * c - y * s, y: p.y + x * s + y * c };
}

/** Lays a limb picture (drawn hanging down) between two points. */
function place(img: Phaser.GameObjects.Image, x0: number, y0: number, x1: number, y1: number): void {
  img.setPosition(px((x0 + x1) / 2), px(-(y0 + y1) / 2)).setRotation(-(Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2));
}
