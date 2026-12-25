import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { CAR_IDS, MAP_IDS } from '../../src/config/tuning';
import index from '../../src/render/pictures.json';
import { picture, picturesFor } from '../../src/render/pictures';
import { THEMES } from '../../src/render/themes';

const folder = new URL('../../public/art/', import.meta.url);
const files = readdirSync(folder);

/** Reads the size from a WebP file's header. */
function sizeOf(file: string): { w: number; h: number } {
  const b = readFileSync(new URL(file, folder)), kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  const bits = b.readUInt32LE(21);
  return { w: 1 + (bits & 0x3fff), h: 1 + ((bits >> 14) & 0x3fff) };
}

test('the picture list matches the files', () => {
  expect(files.map((f) => f.replace('.webp', '')).sort()).toEqual(Object.keys(index).sort());
  for (const f of files) expect({ f, ...sizeOf(f) }).toEqual({ f, w: picture(f.replace('.webp', '')).w, h: picture(f.replace('.webp', '')).h });
});

test('every car and map has all of its pictures', () => {
  for (const car of CAR_IDS) for (const map of MAP_IDS) for (const name of [...picturesFor(car, map), `card-${car}`, `card-${map}`]) expect(() => picture(name)).not.toThrow();
});

test('scenery is the size the backdrop expects', () => {
  for (const id of MAP_IDS) {
    expect(picture(`${id}-sky`)).toMatchObject({ w: 1600, h: 800 });
    for (const l of THEMES[id].layers) expect(picture(l.art)).toMatchObject({ w: 2048, h: 510 });
  }
});

test('roadside things take turns: 5 shares no factor with a list length', () => {
  for (const id of MAP_IDS) expect(THEMES[id].props.length % 5).not.toBe(0);
});

test('the pictures stay small enough for a phone', () => {
  const total = files.reduce((n, f) => n + readFileSync(new URL(f, folder)).length, 0);
  expect(total).toBeLessThan(6_500_000);
});
