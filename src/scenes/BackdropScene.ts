import Phaser from 'phaser';
import { LAYER_H, LAYER_W, THEMES, bakeBackdrop, type ThemeId } from '../render/art/themes';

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
  private time0 = 0;

  constructor() { super('backdrop'); }

  setTheme(id: ThemeId): void {
    if (id === this.theme) return;
    this.children.removeAll(true);
    if (this.theme) {
      // Only the current map's pictures stay in memory.
      this.textures.remove(`${this.theme}-sky`);
      THEMES[this.theme].layers.forEach((_, i) => this.textures.remove(`${this.theme}-layer-${i}`));
    }
    this.theme = id;
    bakeBackdrop(this, id);
    this.sky = this.add.image(0, 0, `${id}-sky`).setOrigin(0);
    this.strips = THEMES[id].layers.map((l) => ({
      images: [], ...scan(this.textures.get(`${id}-layer-${THEMES[id].layers.indexOf(l)}`)),
      below: l.below ? this.add.rectangle(0, 0, 1, 1, Phaser.Display.Color.HexStringToColor(l.below).color).setOrigin(0) : null,
    }));
  }

  /** Camera position in metres; the scenery slides and dips to match. */
  follow(dt: number, camX: number, camY: number): void {
    if (!this.theme) return;
    this.time0 += dt;
    const { width, height } = this.scale;
    // Cover the screen without stretching the sun.
    const cover = Math.max(width / 1024, height / 512);
    this.sky.setScale(cover).setPosition((width - 1024 * cover) / 2, 0);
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
    this.sky.setCrop(0, 0, 1024, Math.min(512, Math.ceil(hidden[0]! / cover)));

    layers.forEach((l, i) => {
      const strip = this.strips[i]!;
      const scale = (l.height * height) / LAYER_H;
      const w = LAYER_W * scale;
      const bottom = bottoms[i]!;
      const end = hidden[i + 1]!;
      const rows = Math.min(LAYER_H, Math.ceil(LAYER_H - (bottom - end) / scale)) - strip.top;
      const need = Math.ceil(width / w) + 1;
      while (strip.images.length < need) strip.images.push(this.add.image(0, 0, `${this.theme}-layer-${i}`).setOrigin(0, 1).setDepth(i * 2 + 1));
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

function scan(texture: Phaser.Textures.Texture): { top: number; solid: number } {
  const { data } = (texture as Phaser.Textures.CanvasTexture).getContext().getImageData(0, 0, LAYER_W, LAYER_H);
  let top = LAYER_H, solid = LAYER_H, filling = true;
  for (let y = LAYER_H - 1; y >= 0; y--) {
    let any = false, all = true;
    for (let x = 0; x < LAYER_W; x += 2) if (data[(y * LAYER_W + x) * 4 + 3]! > 250) any = true; else { all = false; if (data[(y * LAYER_W + x) * 4 + 3]! > 0) any = true; }
    if (any) top = y;
    if (filling && all) solid = y; else filling = false;
  }
  return { top: Math.max(0, top - 1), solid: Math.min(LAYER_H, solid + 1) };
}
