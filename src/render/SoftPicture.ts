import Phaser from 'phaser';
import type { Crumple, Point } from '../physics/Crumple';
import { ART_SCALE, PPM } from './units';

const COLS = 16, ROWS = 11;
const DOT = PPM * ART_SCALE;

/** What a car's picture is drawn with: a plain image, or a bendy grid where the browser can. */
export type Bendy = Phaser.GameObjects.Image | Phaser.GameObjects.Rope;

/** A picture centred on the chassis that follows the dents and wobble of the bodywork. */
export class SoftPicture {
  readonly art: Bendy;
  /** Grid corners in metres, undamaged and dented. */
  private readonly plain: Point[] = [];
  private readonly dented: Point[] = [];
  private readonly order: number[] = [];
  private seen = -1;

  constructor(scene: Phaser.Scene, key: string, depth: number, private readonly body: Crumple) {
    if (!(scene.game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) { this.art = scene.add.image(0, 0, key).setScale(1 / ART_SCALE).setDepth(depth); return; }
    // One strip that zigzags through every row, turning back over itself between rows.
    for (let r = 0; r < ROWS - 1; r++) {
      if (r) this.order.push(r * COLS);
      for (let c = 0; c < COLS; c++) this.order.push(r * COLS + c, (r + 1) * COLS + c);
      if (r < ROWS - 2) this.order.push((r + 1) * COLS + COLS - 1);
    }
    const rope = this.art = scene.add.rope(0, 0, key, undefined, Array.from({ length: this.order.length / 2 }, () => new Phaser.Math.Vector2())).setScale(1 / ART_SCALE).setDepth(depth);
    const { width, height } = rope.frame;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const u = c / (COLS - 1), v = r / (ROWS - 1);
      this.plain.push({ x: ((u - 0.5) * width) / DOT, y: ((0.5 - v) * height) / DOT });
      this.dented.push({ x: 0, y: 0 });
    }
    this.order.forEach((n, i) => { rope.uv[i * 2] = (n % COLS) / (COLS - 1); rope.uv[i * 2 + 1] = Math.floor(n / COLS) / (ROWS - 1); });
    rope.dirty = false; // The strip above replaces the ribbon a rope would draw.
  }

  update(): void {
    const { art, body, plain, dented } = this;
    if (art instanceof Phaser.GameObjects.Image) return;
    if (this.seen !== body.version) { plain.forEach((p, i) => body.dented(p.x, p.y, dented[i]!)); this.seen = body.version; }
    const at = { x: 0, y: 0 }, out = art.vertices, now = dented.map((p) => { at.x = p.x; at.y = p.y; body.wobbled(at); return [at.x * DOT, -at.y * DOT] as const; });
    this.order.forEach((n, i) => { out[i * 2] = now[n]![0]; out[i * 2 + 1] = now[n]![1]; });
  }
}
