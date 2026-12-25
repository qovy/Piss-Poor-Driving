import type Phaser from 'phaser';
import { hash } from '../terrain/noise';
import type { Chunk, ChunkListener } from '../terrain/ChunkManager';
import { drawPlain } from './effects';
import { widthOf } from './pictures';
import { THEMES, type ThemeId } from './themes';
import { ART_SCALE, px } from './units';

/** Heights below the wheels' path, in metres. They match the pictures made by art/ground.py. */
const GROUND_TOP = -0.85;
const GROUND_BOTTOM = 5.9;
export const BANK_TOP = 2.15;
const BANK_BOTTOM = BANK_TOP + 2.6;
/** Roadside things stand here, on the verge behind the road. */
const VERGE = -0.44;
const DEEPEST = 60;
const PROP_GAP = 5.5;
const MILESTONE_EVERY = 100;

/**
 * The road and its roadside. Each chunk is a few strips of cached texture
 * bent along the terrain once, when the chunk appears.
 */
export class TerrainView implements ChunkListener {
  private readonly parts = new Map<number, Phaser.GameObjects.GameObject[]>();
  constructor(private readonly scene: Phaser.Scene, private readonly theme: ThemeId, private readonly seed: number, private readonly best: number) {
    drawPlain(scene, `${theme}-deep`, THEMES[theme].deep);
  }

  chunkAdded(c: Chunk): void {
    const parts: Phaser.GameObjects.GameObject[] = [
      this.strip(c, `${this.theme}-ground`, GROUND_TOP, GROUND_BOTTOM, 5),
      this.strip(c, `${this.theme}-bank`, BANK_TOP, BANK_BOTTOM, 19),
      this.strip(c, `${this.theme}-deep`, BANK_BOTTOM - 0.05, DEEPEST, 19),
    ];
    this.roadside(c, parts);
    this.parts.set(c.index, parts);
  }

  /** Bends a texture so its top and bottom edges follow the road. */
  private strip(c: Chunk, key: string, from: number, to: number, depth: number): Phaser.GameObjects.Rope {
    const rope = this.scene.add.rope(0, 0, key, undefined, c.points.map(() => ({ x: 0, y: 0 }))).setDepth(depth);
    const v = rope.vertices;
    c.points.forEach((p, i) => {
      v[i * 4] = v[i * 4 + 2] = px(p.x);
      v[i * 4 + 1] = px(-p.y + from);
      v[i * 4 + 3] = px(-p.y + to);
    });
    // The strip is finished: stop Phaser rebuilding it from its points.
    rope.dirty = false;
    return rope;
  }

  private roadside(c: Chunk, parts: Phaser.GameObjects.GameObject[]): void {
    const first = c.points[0]!, last = c.points[c.points.length - 1]!;
    const at = (x: number) => {
      const f = ((x - first.x) / (last.x - first.x)) * (c.points.length - 1);
      const i = Math.min(c.points.length - 2, Math.max(0, Math.floor(f)));
      const a = c.points[i]!, b = c.points[i + 1]!;
      return { y: a.y + (b.y - a.y) * (f - i), slope: (b.y - a.y) / (b.x - a.x) };
    };
    const stand = (key: string, x: number, w: number, depth: number) => {
      const g = at(x);
      // Sink the base so nothing floats on a slope; the road hides the rest.
      const sink = Math.abs(g.slope) * w * 0.32 + 0.1;
      const img = this.scene.add.image(px(x), px(-g.y + VERGE + sink), key).setOrigin(0.5, 1).setScale(1 / ART_SCALE).setDepth(depth);
      parts.push(img);
      return img;
    };

    const list = THEMES[this.theme].props;
    const offset = Math.floor((hash(this.seed, 41, 0) * 0.5 + 0.5) * list.length);
    for (let i = Math.ceil(first.x / PROP_GAP); i * PROP_GAP < last.x; i++) {
      const x = i * PROP_GAP + hash(this.seed, 40, i) * PROP_GAP * 0.35;
      if (x < first.x || x >= last.x || Math.abs(x) < 3) continue;
      // 5 shares no factor with any list length, so every prop appears before one repeats.
      const key = list[(((i * 5 + offset) % list.length) + list.length) % list.length]!;
      const img = stand(key, x, widthOf(key), key.startsWith('sign') ? 2.5 : 2);
      const size = 1 + hash(this.seed, 42, i) * 0.14;
      img.setScale(size / ART_SCALE);
      if (hash(this.seed, 43, i) > 0 && !key.startsWith('sign') && key !== 'moon-flag') img.setFlipX(true);
    }

    for (let m = Math.ceil(Math.max(1, first.x) / MILESTONE_EVERY) * MILESTONE_EVERY; m < last.x; m += MILESTONE_EVERY) {
      const s = stand('milestone', m, 0.8, 3).setScale(1.25 / ART_SCALE);
      parts.push(this.scene.add.text(s.x, s.y - px(0.62), String(m), {
        fontFamily: '"Trebuchet MS", sans-serif', fontStyle: 'bold', fontSize: '15px', color: '#26241f',
      }).setOrigin(0.5).setResolution(2.5).setDepth(3.1));
    }
    if (this.best > 20 && this.best >= first.x && this.best < last.x) stand('flag', this.best, 0.3, 3.2);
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
