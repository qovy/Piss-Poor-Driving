import type Phaser from 'phaser';
import type { Tuning } from '../config/tuning';
import type { Car } from '../physics/Car';
import { touchesGround } from '../physics/Car';
import { px } from './units';

/** Smoke and flames from a hurt engine, and sparks wherever metal meets road. Small, fixed pools. */
export class DamageView {
  private readonly smoke: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly fire: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly exhaust: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly pose = { x: 0, y: 0, angle: 0 };
  private wait = 0;
  private scrape = 0;
  private nitroWait = 0;
  private readonly jet: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly rush: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(scene: Phaser.Scene, private readonly car: Car, private readonly t: Tuning) {
    this.smoke = scene.add.particles(0, 0, 'smoke', {
      emitting: false, maxAliveParticles: 80, lifespan: { min: 800, max: 1700 }, rotate: { min: 0, max: 360 },
      scale: { start: 0.25, end: 1.9 }, alpha: { start: 0.75, end: 0 }, speedX: { min: -45, max: -5 }, speedY: { min: -120, max: -55 },
    }).setDepth(11.3);
    this.fire = scene.add.particles(0, 0, 'flame', {
      emitting: false, maxAliveParticles: 40, lifespan: { min: 160, max: 380 }, blendMode: 'ADD',
      scale: { start: 0.5, end: 0.06 }, alpha: { start: 0.8, end: 0 }, speedX: { min: -55, max: 5 }, speedY: { min: -130, max: -60 },
    }).setDepth(11.25);
    this.exhaust = scene.add.particles(0, 0, 'flame', {
      emitting: false, maxAliveParticles: 40, lifespan: { min: 70, max: 170 }, blendMode: 'ADD',
      scale: { start: 0.46, end: 0.06 }, alpha: { start: 0.9, end: 0 },
    }).setDepth(11.25);
    this.jet = scene.add.particles(0, 0, 'flame', {
      emitting: false, maxAliveParticles: 90, lifespan: { min: 130, max: 330 }, blendMode: 'ADD',
      scale: { start: 0.95, end: 0.1 }, alpha: { start: 0.95, end: 0 },
    }).setDepth(6.9);
    this.rush = scene.add.particles(0, 0, 'streak', {
      emitting: false, maxAliveParticles: 24, lifespan: 260, blendMode: 'ADD', scaleX: { min: 1, max: 2.4 }, scaleY: 0.5, alpha: { values: [0, 0.42, 0] },
    }).setDepth(11.9);
    this.sparks = scene.add.particles(0, 0, 'spark', {
      emitting: false, maxAliveParticles: 60, lifespan: { min: 180, max: 480 }, blendMode: 'ADD', gravityY: 900,
      scale: { start: 0.55, end: 0.1 }, alpha: { start: 1, end: 0.2 }, speedX: { min: -260, max: 90 }, speedY: { min: -260, max: -30 },
    }).setDepth(11.6);
  }

  update(dt: number, alpha: number): void {
    const { car, t: { damage: d } } = this, hurt = car.parts.engine;
    this.wait -= dt;
    // Flames ride along with the car.
    const c = car.chassis.pose(alpha, this.pose);
    this.fire.setPosition(px(c.x), px(-c.y));
    this.exhaust.setPosition(px(c.x), px(-c.y));
    if (hurt > d.smokeFrom && this.wait <= 0) {
      const p = car.chassis.body.getWorldPoint({ x: d.engineX, y: d.engineY });
      // Light and thin at first, then black and thick.
      const bad = Math.min(1, (hurt - d.smokeFrom) / (d.blackFrom - d.smokeFrom)), grey = Math.round(225 - 190 * bad);
      this.wait = 0.1 - 0.055 * bad;
      this.smoke.setParticleTint((grey << 16) | (grey << 8) | grey);
      const v = car.velocity;
      this.smoke.setParticleSpeed(px(v.x * 0.45) - 25 - Math.random() * 25, -px(Math.max(0, v.y) * 0.45) - 45 - Math.random() * 50);
      this.smoke.emitParticleAt(px(p.x + (Math.random() - 0.5) * 0.35), px(-p.y - 0.1), 1);
      if (hurt > d.fireFrom) for (let i = 0; i < 3; i++) this.fire.emitParticleAt(px(p.x - c.x + (Math.random() - 0.5) * 0.45), px(c.y - p.y - 0.06), 1);
    }
    const speed = car.velocity.length();
    this.scrape -= dt;
    if (car.shock > d.minHit * 1.5) this.spray(car.shockAt, Math.min(14, Math.round(car.shock * 5)));
    if (this.scrape > 0 || speed < 2.5) return;
    this.scrape = 0.045;
    for (const b of [car.chassis.body, ...car.parts.all.filter((p) => p.state === 'loose').map((p) => p.tracked!.body)]) {
      if (!touchesGround(b)) continue;
      for (let c = b.getContactList(); c; c = c.next ?? null) {
        const at = c.contact.isTouching() ? c.contact.getWorldManifold(null)?.points[0] : null;
        if (at) { this.spray(at, 2); break; }
      }
    }
  }

  /** Nitro has just lit: a ball of fire and a cloud of smoke where the car was. */
  launch(): void {
    for (let i = 0; i < 26; i++) this.flare(0.5 + Math.random() * 1.1, i % 3 ? 0x63c8ff : 0xffb45a);
    const { voice: v } = this.t, p = this.car.chassis.body.getWorldPoint({ x: v.exhaustX - 0.2, y: v.exhaustY });
    this.smoke.setParticleTint(0xe8eef5);
    this.smoke.emitParticleAt(px(p.x), px(-p.y), 9);
  }

  private flare(strength: number, tint: number): void {
    const { voice: v } = this.t, { body } = this.car.chassis;
    const back = body.getWorldVector({ x: -(4 + Math.random() * 5) * strength, y: (Math.random() - 0.5) * 1.1 * strength });
    const p = body.getWorldPoint({ x: v.exhaustX - 0.05 - Math.random() * 0.25, y: v.exhaustY + (Math.random() - 0.5) * 0.08 }), u = this.car.velocity;
    this.jet.setParticleSpeed(px(back.x + u.x), px(-back.y - u.y));
    this.jet.setParticleTint(tint);
    this.jet.emitParticleAt(px(p.x), px(-p.y), 1);
  }

  /** Blue flames out of the exhaust while nitro is burning. */
  nitro(dt: number, calm = false): void {
    this.nitroWait -= dt;
    if (this.nitroWait > 0) return;
    this.nitroWait = 0.022;
    const { voice: v } = this.t, { body } = this.car.chassis, c = body.getPosition();
    this.flare(0.9, Math.random() < 0.7 ? 0x4fb8ff : 0xffa040);
    if (!calm) {
      const u = this.car.velocity;
      this.rush.setParticleSpeed(px(-u.x * 0.6), 0);
      this.rush.emitParticleAt(px(c.x + 2 + Math.random() * 7), px(-c.y - 2.6 + Math.random() * 4), 1);
    }
    for (let i = 0; i < 2; i++) {
      const back = body.getWorldVector({ x: -(3.6 + Math.random() * 2.4), y: (Math.random() - 0.5) * 0.7 + 0.12 });
      const p = body.getWorldPoint({ x: v.exhaustX - i * 0.22, y: v.exhaustY + (Math.random() - 0.5) * 0.05 });
      this.exhaust.setParticleSpeed(px(back.x), px(-back.y));
      this.exhaust.setParticleTint(i ? 0xa8e8ff : 0x4fb8ff);
      this.exhaust.emitParticleAt(px(p.x - c.x), px(c.y - p.y), 1);
    }
  }

  /** A burst of flame out of the exhaust. */
  backfire(strength: number): void {
    const { voice: v } = this.t, { body } = this.car.chassis, c = body.getPosition(), n = Math.round(5 + strength * 8);
    for (let i = 0; i < n; i++) {
      // The first ones go furthest, so the flame has a point.
      const far = 1 - i / n, back = body.getWorldVector({ x: -(0.6 + 3.2 * far) * strength, y: (Math.random() - 0.5) * 0.5 + 0.15 });
      const p = body.getWorldPoint({ x: v.exhaustX - far * 0.34 * strength, y: v.exhaustY + (Math.random() - 0.5) * 0.03 });
      this.exhaust.setParticleSpeed(px(back.x), px(-back.y));
      this.exhaust.setParticleTint(i > n * 0.65 ? 0x86b4ff : 0xffffff);
      this.exhaust.emitParticleAt(px(p.x - c.x), px(c.y - p.y), 1);
    }
  }

  private spray(at: { x: number; y: number }, count: number): void { this.sparks.emitParticleAt(px(at.x), px(-at.y), count); }
  destroy(): void { this.smoke.destroy(); this.fire.destroy(); this.exhaust.destroy(); this.jet.destroy(); this.rush.destroy(); this.sparks.destroy(); }
}
