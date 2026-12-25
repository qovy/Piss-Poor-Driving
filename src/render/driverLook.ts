import type Phaser from 'phaser';
import { HAIRS, SHIRTS, SKINS, type Look } from '../config/looks';

export const DRIVER_PARTS = ['torso', 'head', 'head-panic', 'upperArm', 'foreArm'] as const;
export type DriverPart = (typeof DRIVER_PARTS)[number];

/** The picture a part is made from. Both drivers share their arms. */
export const partPicture = (part: DriverPart, look: Look) => (look.body === 'girl' && !part.endsWith('Arm') ? `girl-${part}` : part);
export const hatPicture = (look: Look) => (look.hat === 'none' ? null : look.hat === 'helmet' ? 'helmet' : `hat-${look.hat}`);
/** Every picture a look needs. The -mask ones mark skin in red, hair in green and shirt in blue. */
export function picturesOf(look: Look): string[] {
  const hat = hatPicture(look);
  return [...DRIVER_PARTS.flatMap((p) => [partPicture(p, look), `${partPicture(p, look)}-mask`]), ...(hat ? [hat] : [])];
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Colours the pixels of `art` in place, where `mask` says what they are. Both are RGBA. */
export function tint(art: Uint8ClampedArray, mask: Uint8ClampedArray, look: Look): void {
  const paints = [SKINS[look.skin]!, HAIRS[look.hair]!, SHIRTS[look.shirt]!].map(channels);
  for (let i = 0; i < art.length; i += 4) {
    if (!art[i + 3]) continue;
    for (let c = 0; c < 3; c++) {
      let k = 1;
      for (let m = 0; m < 3; m++) k += (mask[i + m]! / 255) * (paints[m]![c]! - 1);
      art[i + c] = art[i + c]! * Math.max(0, k);
    }
  }
}

export function tinted(art: HTMLImageElement, mask: HTMLImageElement, look: Look): HTMLCanvasElement {
  const pixels = (img: HTMLImageElement) => {
    const canvas = document.createElement('canvas');
    canvas.width = art.naturalWidth; canvas.height = art.naturalHeight;
    const pen = canvas.getContext('2d', { willReadFrequently: true })!;
    pen.drawImage(img, 0, 0);
    return { canvas, pen, data: pen.getImageData(0, 0, canvas.width, canvas.height) };
  };
  const out = pixels(art);
  tint(out.data.data, pixels(mask).data.data, look);
  out.pen.putImageData(out.data, 0, 0);
  return out.canvas;
}

let worn = '';
/** Makes the driver-* textures for this look. The plain pictures must be loaded, and nothing may be showing the old ones. */
export function dress(textures: Phaser.Textures.TextureManager, look: Look): void {
  const now = JSON.stringify(look);
  if (now === worn) return;
  const image = (name: string) => textures.get(name).getSourceImage() as HTMLImageElement;
  for (const part of DRIVER_PARTS) {
    const key = `driver-${part}`, name = partPicture(part, look);
    if (textures.exists(key)) textures.remove(key);
    textures.addCanvas(key, tinted(image(name), image(`${name}-mask`), look));
  }
  worn = now;
}
