import type Phaser from 'phaser';
import type { Car } from '../physics/Car';
import { px } from './units';

/** Dust from the wheels and a bigger puff on landing. A small, fixed pool. */
export class Dust {
  private readonly emitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private wait = 0;
  private wasAirborne = 0;

  constructor(scene: Phaser.Scene, private readonly car: Car, private readonly radius: number, colour: number) {
    this.emitter = scene.add.particles(0, 0, 'puff', {
      emitting: false, maxAliveParticles: 48, lifespan: { min: 350, max: 750 },
      scale: { start: 0.35, end: 1.7 }, alpha: { start: 0.85, end: 0 }, tint: colour,
      speedX: { min: -70, max: 10 }, speedY: { min: -70, max: -15 },
    }).setDepth(6.5);
  }

  update(dt: number, working: boolean): void {
    const { car } = this;
    if (car.airTime === 0 && this.wasAirborne > 0.35) for (const w of car.wheels) this.puff(w.tracked.body.getPosition(), 5);
    this.wasAirborne = car.airTime;
    this.wait -= dt;
    if (!working || this.wait > 0 || !car.rear.grounded || Math.abs(car.forwardSpeed) < 1.5) return;
    this.wait = 0.05;
    this.puff(car.rear.tracked.body.getPosition(), 1);
  }

  private puff(p: { x: number; y: number }, count: number): void {
    // Spread along the ground behind the wheel, so it reads as a cloud.
    for (let i = 0; i < count; i++) this.emitter.emitParticleAt(px(p.x + (Math.random() - 0.65) * (count > 1 ? 1.3 : 0.4)), px(-p.y + this.radius + (Math.random() - 0.7) * 0.2), 1);
  }
  destroy(): void { this.emitter.destroy(); }
}
