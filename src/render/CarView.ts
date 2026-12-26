import type Phaser from 'phaser';
import type { Look } from '../config/looks';
import type { CarId, Tuning } from '../config/tuning';
import type { CarStyle } from '../config/customise';
import type { Car } from '../physics/Car';
import type { LimbKind } from '../physics/Driver';
import type { Pose, TrackedBody } from '../physics/TrackedBody';
import { bendArm, grip, shoulder } from './arms';
import { CAR_LOOKS, type CarLook } from './cars';
import { preparePlayCar, type PlayCarArt } from './carArt';
import { hatPicture } from './driverLook';
import { drawEffects } from './effects';
import { SoftPicture, type Bendy } from './SoftPicture';
import { ART_SCALE, px } from './units';

const SHADOW_HEIGHT = 6;

interface Arm { upper: Phaser.GameObjects.Image; fore: Phaser.GameObjects.Image }

/** Cached pictures of the car, driver and shadow that only move, turn and swap. */
export class CarView {
  private readonly parts: Array<{ body: TrackedBody; art: Bendy }> = [];
  /** Pictures that follow the dents. */
  private readonly soft: SoftPicture[] = [];
  /** Bumpers and such, where they sit on the car. */
  private readonly bits: Phaser.GameObjects.Image[];
  /** Player bolt-ons: bumper and spoiler, with where they sit on the chassis. */
  private readonly bolted: Array<{ img: Phaser.GameObjects.Image; at: { x: number; y: number } }> = [];
  private readonly pose: Pose = { x: 0, y: 0, angle: 0 };
  private readonly arms: Arm[];
  private readonly head: Phaser.GameObjects.Image;
  private readonly hat: Phaser.GameObjects.Image | null;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly look: CarLook;
  private ragdoll = false;
  /** Both halves of the roof while it is still on the car. */
  private roof: Array<{ body: TrackedBody; art: Bendy }> = [];

  private readonly art: PlayCarArt;

  constructor(private readonly scene: Phaser.Scene, private readonly car: Car, private readonly t: Tuning, id: CarId, private readonly wears: Look, private readonly groundAt: (x: number) => number, style?: CarStyle) {
    const look = this.look = CAR_LOOKS[id];
    this.art = preparePlayCar(scene.textures, id, style ?? { paint: 'stock', finish: 'gloss', decal: 'none', drawing: null, wheel: 'stock', tyre: 'stock', bumper: 'stock', spoiler: 'stock' });
    drawEffects(scene);
    const d = car.driver;
    this.shadow = this.image('shadow', 6);
    this.bodywork(this.art.key(`${id}-back`), 8);
    this.arms = [this.arm(8.5), this.arm(10.5)];
    this.part(d.torso, 'driver-torso', 9);
    const headScale = t.driver.headRadius / 0.24;
    this.head = this.part(d.head, 'driver-head', 10).setScale(headScale / ART_SCALE);
    const hat = hatPicture(wears);
    this.hat = hat ? this.part(d.head, hat, 10.1).setScale(headScale / ART_SCALE) : null;
    const wheelScale = t.wheels.radius / look.wheelRadius;
    const wheelDepth = look.outerWheels ? 11.2 : 10.8;
    // A player's wheel design uses one texture for both axles; stock keeps the car's own pair.
    this.part(car.rear.tracked, this.art.wheelKey ?? `${id}-rear`, wheelDepth).setScale(wheelScale / ART_SCALE);
    this.part(car.front.tracked, this.art.wheelKey ?? `${id}-front`, wheelDepth).setScale(wheelScale / ART_SCALE);
    this.bodywork(this.art.key(`${id}-body`), 11);
    this.bits = car.parts.all.map((p) => this.image(`${id}-part-${p.spec.name}`, 11.05));
    if (this.art.spoilerKey) this.bolted.push({ img: this.image(this.art.spoilerKey, 11.1), at: look.tail });
    if (this.art.bumperKey) this.bolted.push({ img: this.image(this.art.bumperKey, 11.12), at: look.nose });
    if (look.roof) {
      const from = this.parts.length;
      this.bodywork(this.art.key(`${id}-roof-back`), 8.2); this.bodywork(this.art.key(`${id}-roof`), 10.95);
      this.roof = this.parts.slice(from);
    }
  }

  private image(key: string, depth: number): Phaser.GameObjects.Image {
    return this.scene.add.image(0, 0, key).setScale(1 / ART_SCALE).setDepth(depth);
  }

  private bodywork(key: string, depth: number): void {
    const s = new SoftPicture(this.scene, key, depth, this.car.bodywork);
    this.soft.push(s);
    this.parts.push({ body: this.car.chassis, art: s.art });
  }

  private part(body: TrackedBody, key: string, depth: number): Phaser.GameObjects.Image {
    const art = this.image(key, depth);
    this.parts.push({ body, art });
    return art;
  }

  private arm(depth: number): Arm {
    return { upper: this.image('driver-upperArm', depth), fore: this.image('driver-foreArm', depth + 0.05) };
  }

  update(alpha: number): void {
    const { car, pose } = this;
    if (car.driver.limp && !this.ragdoll) this.letGo();
    if (car.lostRoof && this.roof.length) {
      this.roof.forEach((p, i) => { p.body = car.lostRoof!; p.art.setDepth(11.4 + i * 0.1); });
      this.roof = [];
    }
    for (const s of this.soft) s.update();
    for (const { body, art } of this.parts) {
      const p = body.pose(alpha, pose);
      art.setPosition(px(p.x), px(-p.y)).setRotation(-p.angle);
    }
    this.bits.forEach((art, i) => {
      const { tracked, spec } = car.parts.all[i]!;
      const p = (tracked ?? car.chassis).pose(alpha, pose), at = tracked ? p : local(p, ...this.seat(spec.x, spec.y));
      art.setPosition(px(at.x), px(-at.y)).setRotation(-p.angle);
    });
    for (const { img, at: where } of this.bolted) {
      const p = car.chassis.pose(alpha, pose), at = local(p, ...this.seat(where.x, where.y));
      img.setPosition(px(at.x), px(-at.y)).setRotation(-p.angle);
    }
    const face = car.driver.limp || car.airTime > 0.45 ? 'driver-head-panic' : 'driver-head';
    if (this.head.texture.key !== face) this.head.setTexture(face);
    if (!this.ragdoll) this.holdWheel(alpha);

    // The shadow lies on the road, shrinking and fading as the car climbs.
    const c = car.chassis.pose(alpha, pose);
    const g = this.groundAt(c.x);
    const slope = Math.atan((this.groundAt(c.x + 0.9) - this.groundAt(c.x - 0.9)) / 1.8);
    const lift = Math.min(1, Math.max(0, (c.y - g - this.t.wheels.radius + this.t.wheels.y) / SHADOW_HEIGHT));
    this.shadow.setPosition(px(c.x), px(-g + 0.02)).setRotation(-slope)
      .setScale((this.look.shadow * (1 - lift * 0.6)) / ART_SCALE, (1 - lift * 0.4) / ART_SCALE).setAlpha(0.85 * (1 - lift) ** 1.4);
  }

  /** Where the bodywork has carried a point on the car. */
  private seat(x: number, y: number): [number, number] {
    const p = this.car.bodywork.wobbled(this.car.bodywork.dented(x, y, { x: 0, y: 0 }));
    return [p.x, p.y];
  }

  /** Bends both arms so the hands stay on the steering wheel. */
  private holdWheel(alpha: number): void {
    const len = this.t.ragdoll.armLength;
    const torso = this.car.driver.torso.pose(alpha, { x: 0, y: 0, angle: 0 });
    const chassis = this.car.chassis.pose(alpha, { x: 0, y: 0, angle: 0 });
    this.arms.forEach((arm, i) => {
      const a = shoulder(i, this.t.driver.torsoLength), g = grip(i, this.look.hands);
      const s = local(torso, a.x, a.y);
      const { elbow, hand } = bendArm(s, local(chassis, g.x, g.y), len);
      place(arm.upper, s.x, s.y, elbow.x, elbow.y);
      place(arm.fore, elbow.x, elbow.y, hand.x, hand.y);
    });
  }

  private letGo(): void {
    this.ragdoll = true;
    this.hat?.setVisible(false);
    for (const a of this.arms) { a.upper.setVisible(false); a.fore.setVisible(false); }
    const { torso, head, limbs } = this.car.driver;
    // The driver tumbles in front of the car, where everyone can enjoy it.
    for (const p of this.parts) if (p.body === torso) p.art.setDepth(13); else if (p.body === head) p.art.setDepth(14);
    const depth: Record<LimbKind, number> = { upperArm: 13.2, foreArm: 13.3, shin: 12.8, thigh: 12.9, helmet: 14.1 };
    for (const l of limbs) {
      const art = l.kind === 'helmet' ? hatPicture(this.wears) : l.kind.endsWith('Arm') ? `driver-${l.kind}` : l.kind;
      if (art) this.part(l.body, art, l.near ? depth[l.kind] : depth[l.kind] - 1);
    }
  }

  destroy(): void {
    for (const p of this.parts) p.art.destroy();
    for (const b of this.bits) b.destroy();
    for (const b of this.bolted) b.img.destroy();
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
