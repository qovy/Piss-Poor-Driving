import type { Tuning } from '../config/tuning';
import type { Point, TerrainGenerator } from './TerrainGenerator';

export interface Chunk { index: number; points: Point[]; before: Point; after: Point }

export interface ChunkListener {
  chunkAdded(chunk: Chunk): void;
  chunkRemoved(chunk: Chunk): void;
}

/** Keeps only the chunks near the car alive and tells listeners what changed. */
export class ChunkManager {
  readonly chunks = new Map<number, Chunk>();
  private readonly listeners: ChunkListener[] = [];
  private readonly samples: number;
  private readonly length: number;

  constructor(private readonly terrain: TerrainGenerator, private readonly cfg: Tuning['terrain']) {
    this.samples = Math.max(4, Math.round(cfg.chunkLength / terrain.step));
    this.length = this.samples * terrain.step;
  }

  /** New listeners are told about the chunks that already exist. */
  listen(l: ChunkListener): void {
    this.listeners.push(l);
    for (const c of this.chunks.values()) l.chunkAdded(c);
  }

  update(x: number): void {
    const here = Math.floor(x / this.length);
    const from = here - Math.round(this.cfg.chunksBehind);
    const to = here + Math.round(this.cfg.chunksAhead);
    for (const [i, c] of this.chunks) {
      if (i >= from && i <= to) continue;
      this.chunks.delete(i);
      for (const l of this.listeners) l.chunkRemoved(c);
    }
    for (let i = from; i <= to; i++) {
      if (this.chunks.has(i)) continue;
      const c = this.build(i);
      this.chunks.set(i, c);
      for (const l of this.listeners) l.chunkAdded(c);
    }
  }

  private build(index: number): Chunk {
    const a = index * this.samples;
    const points: Point[] = [];
    for (let k = 0; k <= this.samples; k++) points.push(this.terrain.point(a + k));
    return { index, points, before: this.terrain.point(a - 1), after: this.terrain.point(a + this.samples + 1) };
  }
}
