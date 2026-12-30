import type Phaser from 'phaser';
import type { Tuning } from '../config/tuning';
import type { Car } from '../physics/Car';
import { px } from './units';

const KEY = 'night', PIXELS = 1024;
/** Wide enough to cover the picture wherever the car is in it. */
const METRES = 120;

/** Darkness with a hole in it: some light around the car and a beam down the road. One picture that follows the car. */
export class NightView {
  private readonly dark: Phaser.GameObjects.Image;
  private readonly pose = { x: 0, y: 0, angle: 0 };

  constructor(scene: Phaser.Scene, private readonly car: Car, { darkness, glow, beam }: Tuning['dare']) {
    if (!scene.textures.exists(KEY)) {
      const sheet = scene.textures.createCanvas(KEY, PIXELS, PIXELS)!, pen = sheet.getContext(), m = PIXELS / METRES;
      pen.fillStyle = `rgba(6, 8, 20, ${darkness})`;
      pen.fillRect(0, 0, PIXELS, PIXELS);
      pen.globalCompositeOperation = 'destination-out';
      pen.translate(PIXELS / 2, PIXELS / 2);
      const light = (x: number, r: number, tall: number, strength: number) => {
        pen.save();
        pen.translate(x * m, 0); pen.scale(1, tall);
        const g = pen.createRadialGradient(0, 0, 0, 0, 0, r * m);
        g.addColorStop(0, `rgba(0, 0, 0, ${strength})`); g.addColorStop(0.45, `rgba(0, 0, 0, ${strength * 0.75})`); g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        pen.fillStyle = g; pen.fillRect(-r * m, -r * m, 2 * r * m, 2 * r * m);
        pen.restore();
      };
      light(0, glow, 0.9, 0.95);
      light(beam * 0.5, beam * 0.58, 0.42, 0.95);
      sheet.refresh();
    }
    this.dark = scene.add.image(0, 0, KEY).setScale(px(METRES) / PIXELS).setDepth(30);
  }

  update(alpha: number): void {
    const p = this.car.chassis.pose(alpha, this.pose);
    this.dark.setPosition(px(p.x), px(-p.y)).setRotation(-p.angle);
  }

  destroy(): void { this.dark.destroy(); }
}
