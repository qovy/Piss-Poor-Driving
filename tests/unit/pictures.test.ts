import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { PARTS, CAR_IDS, MAP_IDS } from '../../src/config/tuning';
import { BODIES, HATS, defaultLook } from '../../src/config/looks';
import { hatPicture, partPicture } from '../../src/render/driverLook';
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
  for (const car of CAR_IDS) for (const map of MAP_IDS) for (const name of [...picturesFor(car, map, defaultLook()), `card-${car}`, `card-${map}`, `big-${car}-back`, `big-${car}-front`, `${car}-gas`, `${car}-brake`]) expect(() => picture(name)).not.toThrow();
});

test('everything that falls off a car has a picture of exactly its size', () => {
  for (const car of CAR_IDS) {
    expect(PARTS[car]!.length).toBeGreaterThanOrEqual(3);
    for (const p of PARTS[car]!) expect({ n: p.name, ...picture(`${car}-part-${p.name}`) }).toEqual({ n: p.name, w: Math.round(p.w * 100), h: Math.round(p.h * 100) });
  }
});

test('the police car has its pictures, and only a chase loads them', () => {
  expect(picturesFor('banger', 'country', defaultLook(), true).filter((n) => n.startsWith('cruiser')).length).toBe(6);
  for (const n of picturesFor('banger', 'country', defaultLook(), true)) expect(() => picture(n)).not.toThrow();
  expect(picturesFor('banger', 'country', defaultLook()).join()).not.toContain('cruiser');
  for (const p of PARTS.cruiser!) expect(picture(`cruiser-part-${p.name}`)).toMatchObject({ w: Math.round(p.w * 100), h: Math.round(p.h * 100) });
});

test('a car with a roof has it as separate pictures, small and large', () => {
  for (const n of ['evader-roof', 'evader-roof-back', 'big-evader-roof', 'big-evader-roof-back']) expect(() => picture(n)).not.toThrow();
  expect(picturesFor('evader', 'country', defaultLook())).toContain('evader-roof');
  expect(picturesFor('banger', 'country', defaultLook()).join()).not.toContain('roof');
});

test('every driver and hat has its pictures, small and large, each with a mask of the same size', () => {
  for (const body of BODIES) for (const part of ['torso', 'head', 'head-panic', 'upperArm', 'foreArm'] as const) {
    const name = partPicture(part, { ...defaultLook(), body });
    for (const n of part === 'head-panic' ? [name] : [name, `big-${name}`]) expect({ n, ...picture(`${n}-mask`) }).toEqual({ n, ...picture(n) });
  }
  for (const hat of HATS) {
    const n = hatPicture({ ...defaultLook(), hat });
    if (n) expect(picture(`big-${n}`).w / picture(n).w).toBeCloseTo(4.6);
  }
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
