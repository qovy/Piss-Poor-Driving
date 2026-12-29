import Phaser from 'phaser';
import { hash } from '../terrain/noise';
import type { Chunk, ChunkListener } from '../terrain/ChunkManager';
import { APRON, gapOf, type HazardKind } from '../terrain/hazards';
import type { Point, TerrainGenerator } from '../terrain/TerrainGenerator';
import { drawPlain } from './effects';
import { widthOf } from './pictures';
import { THEMES, type ThemeId } from './themes';
import { ART_SCALE, px } from './units';

// Phaser's Rope has no Canvas renderer. Shear each vertical texture slice
// between the same pair of sampled road vertices used by WebGL.
function drawRoad(renderer: Phaser.Renderer.Canvas.CanvasRenderer, rope: Phaser.GameObjects.Rope, camera: Phaser.Cameras.Scene2D.Camera) {
  const ctx = renderer.currentContext;
  if (!Phaser.Renderer.Canvas.SetTransform(renderer, ctx, rope, camera)) return;
  const image = rope.frame.source.image as HTMLImageElement;
  const v = rope.vertices, uv = rope.uv;
  for (let i = 0; i + 7 < v.length; i += 4) {
    const x = v[i]!, y = v[i+1]!, width = v[i+4]! - x;
    const sx = uv[i]! * image.width, sy = uv[i+1]! * image.height;
    if (width <= 0) continue;
    ctx.save();
    ctx.transform(1, (v[i+5]! - y) / width, 0, 1, x, y);
    ctx.drawImage(image, sx, sy, uv[i+4]! * image.width - sx, image.height - sy, 0, 0, width + 1, v[i+3]! - y);
    ctx.restore();
  }
  ctx.restore();
}

/** Heights below the wheels' path, in metres. They match the pictures made by art/ground.py. */
const GROUND_TOP = -0.85;
const GROUND_BOTTOM = 5.9;
/** On open maps the wall under the road goes on to here. */
const BELOW = GROUND_BOTTOM + 5.9;
export const BANK_TOP = 2.15;
const BANK_BOTTOM = BANK_TOP + 2.6;
/** Roadside things stand here, on the verge behind the road. */
const VERGE = -0.44;
const DEEPEST = 60;
const PROP_GAP = 5.5;
/** Things with words or a flag on them must never be mirrored. */
const WRITING: ReadonlySet<string> = new Set(['moon-flag', 'mug-big', 'shaker', 'diver-sign', 'ticket-booth', 'popcorn', 'candyfloss']);
/** Nothing stands behind these. */
const BUSY: ReadonlySet<HazardKind> = new Set(['bridge', 'seesaw', 'gap', 'loop', 'vent', 'spring', 'boost']);
const MILESTONE_EVERY = 100;
const WARN_AHEAD = 6;

/**
 * The road and its roadside. Each chunk is a few strips of cached texture
 * bent along the terrain once, when the chunk appears.
 */
export class TerrainView implements ChunkListener {
  private readonly parts = new Map<number, Phaser.GameObjects.GameObject[]>();
  constructor(private readonly scene: Phaser.Scene, private readonly theme: ThemeId, private readonly seed: number, private readonly best: number, private readonly terrain: TerrainGenerator) {
    drawPlain(scene, `${theme}-deep`, THEMES[theme].deep);
  }

  chunkAdded(c: Chunk): void {
    const parts: Phaser.GameObjects.GameObject[] = [
      ...this.ground(c),
      ...(THEMES[this.theme].open ? [] : [
        this.strip(c.points, `${this.theme}-bank`, BANK_TOP, BANK_BOTTOM, 19),
        this.strip(c.points, `${this.theme}-deep`, BANK_BOTTOM - 0.05, DEEPEST, 19),
      ]),
    ];
    this.roadside(c, parts);
    this.parts.set(c.index, parts);
  }

  /** Road, except inside ravines, where there is only the ground under the bridge, and at gaps, where there is nothing. */
  private ground(c: Chunk): Phaser.GameObjects.GameObject[] {
    const first = c.points[0]!.x, last = c.points.at(-1)!.x, ropes: Phaser.GameObjects.Rope[] = [], edges: Phaser.GameObjects.Graphics[] = [];
    const { open, cut } = THEMES[this.theme];
    const add = (from: number, to: number, art: string) => {
      const points = c.points.filter((p) => p.x > from - 0.01 && p.x < to + 0.01);
      if (points.length < 2) return;
      const layer = (name: string, top: number, bottom: number) => {
        const rope = this.strip(points, `${this.theme}-${name}`, top, bottom, 5);
        // Show just this part of the picture, so both kinds of ground line up.
        points.forEach((p, i) => { rope.uv[i * 4] = rope.uv[i * 4 + 2] = (p.x - first) / (last - first); });
        ropes.push(rope);
      };
      if (open) { layer('deep', BELOW - 0.05, DEEPEST); layer('bank', GROUND_BOTTOM - 0.02, BELOW); }
      layer(art, GROUND_TOP, GROUND_BOTTOM);
    };
    let x = first;
    for (const h of this.terrain.hazards.between(first, last)) {
      if (h.kind === 'gap') {
        const g = gapOf(h), a = Math.max(first, g.from), b = Math.min(last, g.to);
        if (b < a) continue;
        add(x, a, 'ground'); x = b;
        // The end of the road, in its own shade.
        for (const [at, y, width] of [[g.from, this.terrain.surfaceAt(g.from - 0.01), -0.28], [g.to, this.terrain.surfaceAt(g.to + 0.01), 0.2]] as const) {
          if (at < first || at >= last) continue;
          const g2 = this.scene.add.graphics({ x: px(at), y: px(-y) }).setDepth(5.05), w = px(width);
          for (let i = 0; i < 6; i++) g2.fillStyle(cut ?? 0x100c0a, 0.16).fillRect(Math.min(0, w * (1 - i / 6)), px(0.02), Math.abs(w * (1 - i / 6)), px(DEEPEST));
          edges.push(g2);
        }
        continue;
      }
      if (h.kind !== 'bridge') continue;
      const a = Math.max(first, h.from + APRON), b = Math.min(last, h.to - APRON);
      if (b <= a) continue;
      add(x, a, 'ground'); add(a, b, 'gully'); x = b;
      // The far wall of the ravine, in the shade.
      const { terrain } = this, from = h.from + APRON, to = h.to - APRON, y0 = terrain.heightAt(from), y1 = terrain.heightAt(to);
      const rim = (at: number) => ({ x: at, y: y0 + ((y1 - y0) * (at - from)) / (to - from) });
      const wall = this.strip(Array.from({ length: 9 }, (_, i) => rim(a + ((b - a) * i) / 8)), `${this.theme}-gully`, VERGE, GROUND_BOTTOM, 4);
      // Bare soil only: skip the lit top of the picture.
      for (let i = 1; i < wall.uv.length; i += 4) wall.uv[i] = 0.18;
      wall.setColors(0x7a7480);
      ropes.push(wall);
    }
    add(x, last, 'ground');
    return [...ropes, ...edges];
  }

  /** Bends a texture so its top and bottom edges follow the road. */
  private strip(points: readonly Point[], key: string, from: number, to: number, depth: number): Phaser.GameObjects.Rope {
    const rope = this.scene.add.rope(0, 0, key, undefined, points.map(() => ({ x: 0, y: 0 }))).setDepth(depth);
    const v = rope.vertices;
    points.forEach((p, i) => {
      v[i * 4] = v[i * 4 + 2] = px(p.x);
      v[i * 4 + 1] = px(-p.y + from);
      v[i * 4 + 3] = px(-p.y + to);
    });
    // The strip is finished: stop Phaser rebuilding it from its points.
    rope.dirty = false;
    Object.assign(rope, { renderCanvas: drawRoad });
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

    // Every hazard gets fair warning.
    const busy: Array<[number, number]> = [];
    for (const h of this.terrain.hazards.between(first.x - 2, last.x + WARN_AHEAD + 2)) {
      const sign = h.from - WARN_AHEAD;
      busy.push([sign - 2, sign + 2]);
      if (BUSY.has(h.kind)) busy.push([h.from, h.to]);
      if (sign >= first.x && sign < last.x) {
        const post = stand(`warn-${h.kind}`, sign, 0.8, 2.6);
        if (h.section) parts.push(this.scene.add.text(post.x, post.y - post.displayHeight, h.section.name.toUpperCase(), {
          fontFamily: 'sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#ffdc84',
          backgroundColor: '#231f23', padding: { x: 6, y: 3 },
        }).setOrigin(.5, 1).setResolution(2).setDepth(2.7));
      }
      const surface = h.section?.surface;
      if (!surface || h.from >= last.x || h.to <= first.x) continue;
      const color = { ice: 0xa0eaff, mud: 0x552d1d, sand: 0xffd17a }[surface];
      const paint = this.scene.add.graphics().setDepth(5.1);
      parts.push(paint);
      const end = Math.min(last.x, h.to);
      for (let x = Math.max(first.x, h.from); x < end; x += .4) {
        const b = Math.min(x+.4, end), y = -at(x).y, z = -at(b).y;
        paint.lineStyle(px(.27), color, .65).lineBetween(px(x), px(y), px(b), px(z));
        if (Math.floor(x*2) % 3) paint.lineStyle(2, 0xffffff, surface === 'ice' ? .8 : .25)
          .lineBetween(px(x), px(y-.07), px(b), px(z-.07));
      }
    }

    const list = THEMES[this.theme].props;
    const offset = Math.floor((hash(this.seed, 41, Math.floor(first.x / 80)) * 0.5 + 0.5) * list.length);
    for (let i = Math.ceil(first.x / PROP_GAP); i * PROP_GAP < last.x; i++) {
      const x = i * PROP_GAP + hash(this.seed, 40, i) * PROP_GAP * 0.35;
      if (x < first.x || x >= last.x || Math.abs(x) < 3 || busy.some(([a, b]) => x > a && x < b)) continue;
      // 5 shares no factor with any list length, so every prop appears before one repeats.
      const key = list[(((i * 5 + offset) % list.length) + list.length) % list.length]!;
      const img = stand(key, x, widthOf(key), key.startsWith('sign') ? 2.5 : 2);
      const size = 1 + hash(this.seed, 42, i) * 0.14;
      img.setScale(size / ART_SCALE);
      if (hash(this.seed, 43, i) > 0 && !key.startsWith('sign') && !WRITING.has(key)) img.setFlipX(true);
    }

    for (let m = Math.ceil(Math.max(1, first.x) / MILESTONE_EVERY) * MILESTONE_EVERY; m < last.x; m += MILESTONE_EVERY) {
      if (this.terrain.hazards.at(m)?.kind === 'gap') continue;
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
