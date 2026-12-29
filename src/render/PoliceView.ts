import type Phaser from 'phaser';
import type { Tuning } from '../config/tuning';
import type { Police } from '../game/Police';
import type { Car } from '../physics/Car';
import { DamageView } from './DamageView';
import { SoftPicture } from './SoftPicture';
import { ART_SCALE, px } from './units';

const WHEEL_RADIUS = 0.42;
/** Where the two lamps sit on the roof, from the chassis middle. */
const LAMPS = [{ x: -0.27, y: 0.86, tint: 0xff3020 }, { x: -0.09, y: 0.86, tint: 0x3a7bff }] as const;
/** Flashes of each lamp per second. Kept well under what could trouble people sensitive to flashing. */
const BLINK = 1.1;

/** One police car, drawn behind the player's own. */
class Cruiser {
  private readonly soft: SoftPicture;
  private readonly wheels: Phaser.GameObjects.Image[];
  private readonly bits: Phaser.GameObjects.Image[];
  private readonly lamps: Phaser.GameObjects.Image[];
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly damage: DamageView;
  private readonly pose = { x: 0, y: 0, angle: 0 };

  constructor(scene: Phaser.Scene, readonly car: Car, private readonly t: Tuning, private readonly groundAt: (x: number) => number) {
    const image = (key: string, depth: number) => scene.add.image(0, 0, key).setScale(1 / ART_SCALE).setDepth(depth);
    this.shadow = image('shadow', 5.9).setScale(1.12 / ART_SCALE, 1 / ART_SCALE);
    this.wheels = ['rear', 'front'].map((n) => image(`cruiser-${n}`, 7.4).setScale(t.wheels.radius / WHEEL_RADIUS / ART_SCALE));
    this.soft = new SoftPicture(scene, 'cruiser-body', 7.5, car.bodywork);
    this.bits = car.parts.all.map((p) => image(`cruiser-part-${p.spec.name}`, 7.55));
    this.lamps = LAMPS.map(({ tint }) => scene.add.image(0, 0, 'glow').setDepth(7.6).setTint(tint).setBlendMode('ADD'));
    this.damage = new DamageView(scene, car, t);
  }

  update(dt: number, alpha: number, beat: number): void {
    const { car, pose } = this;
    this.soft.update();
    const c = car.chassis.pose(alpha, pose), { x, y, angle } = c, cos = Math.cos(angle), sin = Math.sin(angle);
    const put = (art: { setPosition(x: number, y: number): unknown }, at: { x: number; y: number }) => {
      const p = car.bodywork.wobbled(car.bodywork.dented(at.x, at.y, { x: 0, y: 0 }));
      art.setPosition(px(x + p.x * cos - p.y * sin), px(-(y + p.x * sin + p.y * cos)));
    };
    this.soft.art.setPosition(px(x), px(-y)).setRotation(-angle);
    const off = car.parts.all.some((p) => p.spec.name === 'lights' && p.state !== 'on');
    this.lamps.forEach((lamp, i) => {
      const on = Math.max(0, Math.sin((beat + i / 2) * Math.PI * 2 * BLINK));
      put(lamp, LAMPS[i]!);
      lamp.setAlpha(off ? 0 : 0.15 + 0.7 * on).setScale(0.55 + 0.35 * on);
    });
    this.bits.forEach((art, i) => {
      const { tracked, spec } = car.parts.all[i]!;
      if (!tracked) { put(art, spec); art.setRotation(-angle); return; }
      const p = tracked.pose(alpha, this.pose);
      art.setPosition(px(p.x), px(-p.y)).setRotation(-p.angle);
    });
    this.wheels.forEach((art, i) => {
      const p = car.wheels[i]!.tracked.pose(alpha, this.pose);
      art.setPosition(px(p.x), px(-p.y)).setRotation(-p.angle);
    });
    const g = this.groundAt(x), lift = Math.min(1, Math.max(0, (y - g - this.t.wheels.radius + this.t.wheels.y) / 6));
    this.shadow.setPosition(px(x), px(-g + 0.02)).setAlpha(0.85 * (1 - lift) ** 1.4)
      .setRotation(-Math.atan((this.groundAt(x + 0.9) - this.groundAt(x - 0.9)) / 1.8));
    this.damage.update(dt, alpha);
    car.shock = 0;
  }

  destroy(): void {
    for (const art of [this.shadow, this.soft.art, ...this.wheels, ...this.bits, ...this.lamps]) art.destroy();
    this.damage.destroy();
  }
}

/** Every police car in the chase. */
export class PoliceView {
  private readonly shown = new Map<Car, Cruiser>();
  private beat = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly police: Police, private readonly t: Tuning, private readonly groundAt: (x: number) => number, private readonly calm: boolean) {}

  update(dt: number, alpha: number): void {
    if (!this.calm) this.beat += dt;
    const here = new Set(this.police.cops.map((c) => c.car));
    for (const [car, view] of this.shown) if (!here.has(car)) { view.destroy(); this.shown.delete(car); }
    for (const car of here) {
      let view = this.shown.get(car);
      if (!view) this.shown.set(car, view = new Cruiser(this.scene, car, this.t, this.groundAt));
      view.update(dt, alpha, this.beat);
    }
  }

  destroy(): void { for (const v of this.shown.values()) v.destroy(); this.shown.clear(); }
}
