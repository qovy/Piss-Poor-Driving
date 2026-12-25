import type Phaser from 'phaser';
import type { Chunk, ChunkListener } from '../terrain/ChunkManager';
import { px } from './units';

const DEPTH = 45;

/** Placeholder ground: earth, grass band, and a distance post every 10 m. */
export class TerrainView implements ChunkListener {
  private readonly parts = new Map<number, Phaser.GameObjects.GameObject[]>();
  constructor(private readonly scene: Phaser.Scene) {}

  chunkAdded(c: Chunk): void {
    const g = this.scene.add.graphics().setDepth(5);
    const top = c.points.map((p) => ({ x: px(p.x), y: px(-p.y) }));
    const band = (from: number, to: number, colour: number) => {
      g.fillStyle(colour);
      g.fillPoints([
        ...top.map((p) => ({ x: p.x, y: p.y + px(from) })),
        ...top.map((p) => ({ x: p.x, y: p.y + px(to) })).reverse(),
      ] as Phaser.Math.Vector2[], true);
    };
    band(0.3, DEPTH, 0x8a6546);
    band(0, 0.34, 0x4f9a4a);
    g.lineStyle(px(0.09), 0xb9e07a);
    g.strokePoints(top as Phaser.Math.Vector2[]);
    const parts: Phaser.GameObjects.GameObject[] = [g];
    for (const p of c.points.slice(0, -1)) {
      const m = Math.round(p.x);
      if (Math.abs(p.x - m) > 0.01 || m % 10 !== 0 || m < 0) continue;
      const post = this.scene.add.graphics().setDepth(1);
      post.fillStyle(0xffffff).fillRect(px(m) - 3, px(-p.y - 1.3), 6, px(1.3));
      parts.push(post, this.scene.add.text(px(m), px(-p.y - 1.55), `${m}`, {
        fontFamily: 'sans-serif', fontSize: '20px', color: '#23303a', fontStyle: 'bold',
      }).setOrigin(0.5).setDepth(1).setResolution(2));
    }
    this.parts.set(c.index, parts);
  }

  chunkRemoved(c: Chunk): void {
    for (const o of this.parts.get(c.index) ?? []) o.destroy();
    this.parts.delete(c.index);
  }

  destroy(): void {
    for (const list of this.parts.values()) for (const o of list) o.destroy();
    this.parts.clear();
  }
}
