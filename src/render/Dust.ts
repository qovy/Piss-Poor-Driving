import type Phaser from 'phaser';
import type { Car } from '../physics/Car';
import { px } from './units';

/** Dust from the wheels and a bigger puff on landing. A small, fixed pool. */
export class Dust {
  private readonly emitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private wait = 0;
  private wasAirborne = 0;

  constructor(scene: Phaser.Scene, private readonly car: Car, colour: number) {
    this.emitter = scene.add.particles(0, 0, 'puff', {
      emitting: false, maxAliveParticles: 40, lifespan: { min: 350, max: 750 },
      scale: { start: 0.25, end: 1.1 }, alpha: { start: 0.6, end: 0 }, tint: colour,
      speedX: { min: -70, max: 10 }, speedY: { min: -70, max: -15 },
    }).setDepth(11.5);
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

  private puff(p: { x: number; y: number }, count: number): void { this.emitter.emitParticleAt(px(p.x - 0.1), px(-p.y + 0.36), count); }
  destroy(): void { this.emitter.destroy(); }
}
