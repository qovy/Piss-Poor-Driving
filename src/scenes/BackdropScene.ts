import { Weather } from '../render/Weather';
import Phaser from 'phaser';
import { picture } from '../render/pictures';
import { THEMES, type ThemeId } from '../render/themes';

const LAYER_W = 2048;
/** Not a power of two: Phaser would then repeat it and leak the bottom row into the top. */
const LAYER_H = 510;
const SKY_W = 1600;
const SKY_H = 800;

interface Strip {
  images: Phaser.GameObjects.Image[]; below: Phaser.GameObjects.Rectangle | null;
  /** First row with any paint, and first row with no gaps. */
  top: number; solid: number;
}

/** Sky and parallax scenery. Its own scene, so the game camera's zoom leaves it alone. */
export class BackdropScene extends Phaser.Scene {
  private theme: ThemeId | null = null;
  private sky!: Phaser.GameObjects.Image;
  private strips: Strip[] = [];
  private weather!: Weather;
  private time0 = 0;

  constructor() { super('backdrop'); }

  setTheme(id: ThemeId): void {
    if (id === this.theme) return;
    this.children.removeAll(true);
    this.theme = id;
    this.weather = new Weather(this, id);
    this.sky = this.add.image(0, 0, `${id}-sky`).setOrigin(0);
    this.strips = THEMES[id].layers.map((l) => {
      const { top = 0, solid = LAYER_H, below } = picture(l.art);
      return { images: [], top, solid, below: below ? this.add.rectangle(0, 0, 1, 1, Phaser.Display.Color.HexStringToColor(below).color).setOrigin(0) : null };
    });
  }

  /** Camera position in metres; the scenery slides and dips to match. */
  follow(dt: number, camX: number, camY: number): void {
    if (!this.theme) return;
    this.time0 += dt;
    const { width, height } = this.scale;
    this.weather.draw(width, height, camX, this.time0);
    // Cover the screen without stretching the sun.
    const cover = Math.max(width / SKY_W, height / SKY_H);
    this.sky.setScale(cover).setPosition((width - SKY_W * cover) / 2, 0);
    // Climbing lowers the horizon a little. Bounded, as roads can climb forever.
    const rise = Math.tanh(camY / 45);
    const pixelsPerMetre = height / 11;

    const layers = THEMES[this.theme].layers;
    const bottoms = layers.map((l) => Math.round((l.bottom + rise * l.scroll * 0.3) * height));
    // Screen row below which later layers hide everything. Skipping hidden
    // pixels matters more than anything else for phone frame rates.
    const hidden: number[] = [];
    for (let i = layers.length - 1, y = height; i >= -1; i--) {
      hidden[i + 1] = y;
      // Clouds never hide a full row, so they are skipped.
      if (i >= 0 && this.strips[i]!.solid < LAYER_H) y = Math.min(y, bottoms[i]! - (1 - this.strips[i]!.solid / LAYER_H) * layers[i]!.height * height + 1);
    }
    this.sky.setCrop(0, 0, SKY_W, Math.min(SKY_H, Math.ceil(hidden[0]! / cover)));

    layers.forEach((l, i) => {
      const strip = this.strips[i]!;
      const scale = (l.height * height) / LAYER_H;
      const w = LAYER_W * scale;
      const bottom = bottoms[i]!;
      const end = hidden[i + 1]!;
      const rows = Math.min(LAYER_H, Math.ceil(LAYER_H - (bottom - end) / scale)) - strip.top;
      const need = Math.ceil(width / w) + 1;
      while (strip.images.length < need) strip.images.push(this.add.image(0, 0, l.art).setOrigin(0, 1).setDepth(i * 2 + 1));
      const offset = Phaser.Math.Wrap(camX * l.scroll * pixelsPerMetre + this.time0 * (l.drift ?? 0) * height, 0, w);
      strip.images.forEach((img, n) => {
        const x = n * w - offset;
        // One extra pixel of width hides the join.
        img.setPosition(x, bottom).setScale(scale + 1 / LAYER_W, scale).setVisible(x < width && rows > 0).setCrop(0, strip.top, LAYER_W, rows);
      });
      strip.below?.setPosition(0, bottom - 1).setSize(width, Math.max(1, end - bottom + 2)).setVisible(end >= bottom).setDepth(i * 2 + 1);
    });
  }
}
