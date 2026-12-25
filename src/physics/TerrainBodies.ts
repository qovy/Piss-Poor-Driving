import { Chain, Vec2, type Body, type World } from 'planck';
import type { Chunk, ChunkListener } from '../terrain/ChunkManager';

export const GROUND = 'ground';
/** Things that get knocked about. Wheels grip them, but one bouncing off the driver is not a crash. */
export const LOOSE = 'loose';
/** Collision groups, so bridge decks ignore the banks they hang from. */
export const ROAD = 4;
export const DECK = 2;

/** Collision shapes for terrain chunks. */
export class TerrainBodies implements ChunkListener {
  private readonly bodies = new Map<number, Body>();
  constructor(private readonly world: World) {}

  chunkAdded(c: Chunk): void {
    const chain = new Chain(c.points.map((p) => new Vec2(p.x, p.y)), false);
    // Ghost vertices stop wheels snagging on the seam between chunks.
    chain.setPrevVertex(new Vec2(c.before.x, c.before.y));
    chain.setNextVertex(new Vec2(c.after.x, c.after.y));
    const body = this.world.createBody({ type: 'static', userData: GROUND });
    body.createFixture({ shape: chain, friction: 1, filterCategoryBits: ROAD });
    this.bodies.set(c.index, body);
  }

  chunkRemoved(c: Chunk): void {
    const b = this.bodies.get(c.index);
    if (b) this.world.destroyBody(b);
    this.bodies.delete(c.index);
  }

}
