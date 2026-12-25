import { Vec2, World } from 'planck';
import type { Tuning } from '../config/tuning';
import { Car, type Controls } from '../physics/Car';
import { HEAD } from '../physics/Driver';
import { GROUND, TerrainBodies } from '../physics/TerrainBodies';
import { ChunkManager } from '../terrain/ChunkManager';
import { TerrainGenerator } from '../terrain/TerrainGenerator';

export type RunState = 'driving' | 'crashed';

const NO_INPUT: Controls = { gas: false, brake: false };

/** One run of the game, with no rendering or browser code, so tests can drive it. */
export class Simulation {
  readonly world: World;
  readonly terrain: TerrainGenerator;
  readonly chunks: ChunkManager;
  readonly car: Car;
  state: RunState = 'driving';
  distance = 0;
  time = 0;
  private crashTime = 0;
  private headHit = false;
  private spare = 0;

  constructor(readonly tuning: Tuning, readonly seed: number) {
    this.world = new World({ gravity: new Vec2(0, -tuning.world.gravity) });
    this.terrain = new TerrainGenerator(seed, tuning.terrain);
    this.chunks = new ChunkManager(this.terrain, tuning.terrain);
    this.chunks.listen(new TerrainBodies(this.world));
    this.chunks.update(0);
    const w = tuning.wheels;
    this.car = new Car(this.world, tuning, 0, w.radius - w.y + 0.02);
    this.world.on('begin-contact', (c) => {
      const a = c.getFixtureA().getBody().getUserData();
      const b = c.getFixtureB().getBody().getUserData();
      if ((a === HEAD && b === GROUND) || (b === HEAD && a === GROUND)) this.headHit = true;
    });
  }

  get dt(): number { return 1 / this.tuning.world.stepsPerSecond; }

  applyTuning(): void {
    this.world.setGravity(new Vec2(0, -this.tuning.world.gravity));
    this.car.applyTuning();
  }

  /** Advances by real elapsed time in fixed steps. Returns the blend factor for drawing. */
  advance(seconds: number, controls: Controls): number {
    const dt = this.dt;
    const { slowMotion, slowTime } = this.tuning.ragdoll;
    const slow = this.state === 'crashed' && this.time - this.crashTime < slowTime * slowMotion;
    this.spare = Math.min(this.spare + seconds * (slow ? slowMotion : 1), dt * this.tuning.world.maxStepsPerFrame);
    while (this.spare >= dt) { this.step(controls); this.spare -= dt; }
    return this.spare / dt;
  }

  step(controls: Controls): void {
    const { velocityIterations, positionIterations } = this.tuning.world;
    this.car.forEachBody((b) => b.remember());
    const driving = this.state === 'driving';
    this.car.step(this.dt, driving ? controls : NO_INPUT, driving ? 1 : 0);
    this.world.step(this.dt, velocityIterations, positionIterations);
    this.time += this.dt;
    if (driving) this.distance = Math.max(this.distance, this.car.position.x);
    if (this.headHit && driving) {
      this.state = 'crashed';
      this.car.driver.goLimp();
      this.crashTime = this.time;
    }
    this.chunks.update(this.focus.x);
  }

  /** What the camera should watch: the car, or the driver once they have left it. */
  get focus(): Vec2 { return this.state === 'crashed' ? this.car.driver.torso.body.getPosition() : this.car.position; }
}
