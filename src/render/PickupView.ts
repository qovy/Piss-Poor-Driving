import type Phaser from 'phaser';
import type { Pickup, Pickups } from '../game/Pickups';
import { ART_SCALE } from './art/bake';
import { bakePickups } from './art/pickupArt';
import { px } from './units';

interface Leaving { img: Phaser.GameObjects.Image; age: number }

/** Shows cans and coins, and whisks collected ones into the car. */
export class PickupView {
  private readonly shown = new Map<number, Phaser.GameObjects.Image>();
  private readonly spare: Phaser.GameObjects.Image[] = [];
  private leaving: Leaving[] = [];
  private time = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly pickups: Pickups) { bakePickups(scene); }

  private show(p: Pickup): Phaser.GameObjects.Image {
    const img = this.spare.pop() ?? this.scene.add.image(0, 0, p.kind);
    img.setTexture(p.kind).setPosition(px(p.x), px(-p.y)).setScale(1 / ART_SCALE).setAlpha(1).setVisible(true).setDepth(7);
    this.shown.set(p.id, img);
    return img;
  }

  update(dt: number, carX: number, carY: number): void {
    this.time += dt;
    for (const p of this.pickups.active.values()) {
      const img = this.shown.get(p.id) ?? this.show(p);
      if (p.kind === 'fuel') img.y = px(-p.y - 0.08 * Math.sin(this.time * 3 + p.x));
      else img.scaleX = Math.cos(this.time * 3 + p.x * 0.7) / ART_SCALE;
    }
    for (const [id, img] of this.shown) {
      if (this.pickups.active.has(id)) continue;
      this.shown.delete(id);
      this.leaving.push({ img, age: 0 });
    }
    this.leaving = this.leaving.filter((l) => {
      l.age += dt * 5;
      const k = Math.min(1, l.age);
      l.img.x += (px(carX) - l.img.x) * k; l.img.y += (px(-carY) - l.img.y) * k;
      l.img.setScale((1 - k * 0.7) / ART_SCALE).setAlpha(1 - k * k);
      if (k < 1) return true;
      this.spare.push(l.img.setVisible(false));
      return false;
    });
  }

  destroy(): void {
    for (const i of [...this.shown.values(), ...this.spare, ...this.leaving.map((l) => l.img)]) i.destroy();
  }
}
