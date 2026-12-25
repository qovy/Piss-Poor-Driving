import type Phaser from 'phaser';
import { hash } from '../terrain/noise';
import { BANK_TOP } from './art/groundArt';
import { ART_SCALE } from './art/bake';
import { FOREGROUND } from './art/propArt';
import { THEMES, type ThemeId } from './art/themes';
import { px } from './units';

const GAP = 3.4;
/** How much faster than the road the foreground slides past. */
const SPEED = 1.22;
const SIZE = 1.5;
const SIZES = new Map(FOREGROUND.map((p) => [p.key, p]));

/**
 * Plants and litter on the near bank. They pass in front of the scene, but
 * always stay well below the road, so they can never hide the car or a landing.
 */
export class ForegroundView {
  private readonly pool: Phaser.GameObjects.Image[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly theme: ThemeId, private readonly seed: number, private readonly groundAt: (x: number) => number) {}

  update(cam: Phaser.Cameras.Scene2D.Camera): void {
    const view = cam.worldView;
    const mid = view.centerX / px(1), half = view.width / px(1) / 2 + 2;
    const list = THEMES[this.theme].foreground;
    let used = 0;
    for (let i = Math.ceil((mid * SPEED - half) / GAP); i * GAP < mid * SPEED + half; i++) {
      const x = i * GAP + hash(this.seed, 50, i) * 1.2 - mid * (SPEED - 1);
      const key = list[Math.floor((hash(this.seed, 51, i) * 0.5 + 0.5) * list.length)]!;
      const def = SIZES.get(key)!;
      const w = (def.w * SIZE) / 2;
      // Stand on the lowest ground under the object, so slopes never lift it.
      const y = Math.min(this.groundAt(x - w), this.groundAt(x), this.groundAt(x + w)) - BANK_TOP - 0.75;
      const img = this.pool[used] ?? (this.pool[used] = this.scene.add.image(0, 0, key).setOrigin(0.5, 1).setDepth(20).setScale(SIZE / ART_SCALE));
      if (img.texture.key !== key) img.setTexture(key);
      img.setPosition(px(x), px(-y)).setFlipX(i % 2 === 0).setVisible(true);
      used++;
    }
    for (let i = used; i < this.pool.length; i++) this.pool[i]!.setVisible(false);
  }

  destroy(): void { for (const i of this.pool) i.destroy(); }
}
