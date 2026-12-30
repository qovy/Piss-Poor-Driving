import type Phaser from 'phaser';
import type { CarId, Tuning } from '../config/tuning';
import type { Place, Trail } from '../game/Trail';
import { CAR_LOOKS } from './cars';
import { ART_SCALE, PPM, px } from './units';

const KEY = 'ghost', PIXELS = PPM * ART_SCALE;

/** The see-through car of an earlier run, painted once from the pictures of the real one. */
export class GhostView {
  private readonly art: Phaser.GameObjects.Image;
  private readonly place: Place = { x: 0, y: 0, angle: 0 };
  private fade = 0;

  constructor(scene: Phaser.Scene, private readonly trail: Trail, car: CarId, private readonly t: Tuning) {
    const { textures } = scene, look = CAR_LOOKS[car], size = 6 * PIXELS;
    if (textures.exists(KEY)) textures.remove(KEY);
    const sheet = textures.createCanvas(KEY, size, size)!, pen = sheet.getContext();
    const put = (name: string, x = 0, y = 0, scale = 1) => {
      if (!textures.exists(name)) return;
      const img = textures.get(name).getSourceImage() as HTMLImageElement, w = img.width * scale, h = img.height * scale;
      pen.drawImage(img, size / 2 + x * PIXELS - w / 2, size / 2 - y * PIXELS - h / 2, w, h);
    };
    const { wheels: w } = t, k = w.radius / look.wheelRadius;
    const wheels = () => { put(`${car}-rear`, w.rearX, w.y, k); put(`${car}-front`, w.frontX, w.y, k); };
    put(`${car}-back`); put(`${car}-roof-back`);
    if (!look.outerWheels) wheels();
    put(`${car}-roof`); put(`${car}-body`);
    for (const p of t.chassis.parts) put(`${car}-part-${p.name}`, p.x, p.y);
    if (look.outerWheels) wheels();
    pen.globalCompositeOperation = 'source-atop';
    pen.fillStyle = '#0a122e5c';
    pen.fillRect(0, 0, size, size);
    sheet.refresh();
    this.art = scene.add.image(0, 0, KEY).setScale(1 / ART_SCALE).setDepth(6.5).setAlpha(0);
  }

  /** `time` is seconds since the player set off. The nearer it is to the player at `x`, the fainter, so it never hides them. */
  update(dt: number, time: number, x: number): void {
    const on = this.trail.at(time, this.place);
    this.fade += ((on ? 1 : 0) - this.fade) * Math.min(1, dt * 5);
    const { alpha, near, faint } = this.t.ghost, close = Math.max(0, 1 - Math.abs(this.place.x - x) / near);
    this.art.setAlpha(this.fade * alpha * (1 - (1 - faint) * close)).setVisible(this.fade > 0.02);
    if (on) this.art.setPosition(px(this.place.x), px(-this.place.y)).setRotation(-this.place.angle);
  }

  destroy(): void { this.art.destroy(); }
}
