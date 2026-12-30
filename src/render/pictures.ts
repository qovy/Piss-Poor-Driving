import type Phaser from 'phaser';
import type { Look } from '../config/looks';
import { PARTS, type CarId, type GizmoId, type MapId } from '../config/tuning';
import { HAZARD_KINDS, type HazardKind } from '../terrain/hazards';
import { routes } from '../terrain/routes';
import { CAR_LOOKS } from './cars';
import { WORN } from './GizmoView';
import { picturesOf } from './driverLook';
import index from './pictures.json';
import { THEMES } from './themes';
import { ART_SCALE, PPM } from './units';

/**
 * The finished pictures in public/art, all rendered from the models in art/.
 * pictures.json lists their sizes. `art/make.py index` rebuilds it.
 */
export interface Picture { w: number; h: number; top?: number; solid?: number; below?: string }
const PICTURES: Readonly<Record<string, Picture>> = index;

export function picture(name: string): Picture {
  const p = PICTURES[name];
  if (!p) throw new Error(`No picture called ${name}`);
  return p;
}
/** Width of a picture in metres. */
export const widthOf = (name: string) => picture(name).w / (PPM * ART_SCALE);

/** The one-file playtest build carries its pictures inside the page. */
const inlined = (globalThis as { PPD_ART?: Record<string, string> }).PPD_ART;
export const pictureUrl = (name: string) => inlined?.[name] ?? `${import.meta.env.BASE_URL}art/${name}.webp`;

const ALWAYS = ['thigh', 'shin', 'fuel', 'coin', 'milestone', 'flag'];
/** The hazards a map can have, each with a warning sign. */
const kindsOn = (id: MapId): readonly HazardKind[] => {
  const r = routes[id];
  return r ? [...new Set([...r.obstacles, ...r.sections.map((s) => s.kind)])] : HAZARD_KINDS;
};
const ofMap = (id: MapId) => {
  const t = THEMES[id];
  return [`${id}-sky`, `${id}-ground`, `${id}-bank`, ...(t.hazards ? [`${id}-gully`, 'seesaw', 'seesaw-foot', ...Object.values(t.hazards)] : []), ...(t.gadgets ?? []), ...kindsOn(id).map((k) => `warn-${k}`), ...t.layers.map((l) => l.art), ...t.props, ...t.foreground];
};

const POLICE = ['body', 'rear', 'front', ...PARTS.cruiser!.map((p) => `part-${p.name}`)].map((n) => `cruiser-${n}`);

export function picturesFor(car: CarId, map: MapId, look: Look, chase = false, gizmos: readonly GizmoId[] = []): string[] {
  return [...new Set([...ALWAYS, ...(chase ? POLICE : []), ...WORN.filter((g) => gizmos.includes(g)).map((g) => `gizmo-${g}`), ...picturesOf(look), ...['back', 'body', 'rear', 'front'].map((p) => `${car}-${p}`), ...(CAR_LOOKS[car].roof ? [`${car}-roof-back`, `${car}-roof`] : []), ...PARTS[car]!.map((p) => `${car}-part-${p.name}`), ...ofMap(map)])];
}

/** Loads whatever is missing. Rejects if any picture cannot be fetched. */
export async function loadPictures(textures: Phaser.Textures.TextureManager, names: readonly string[]): Promise<void> {
  await Promise.all(names.filter((n) => !textures.exists(n)).map(async (n) => {
    const img = new Image();
    img.src = pictureUrl(n);
    await img.decode();
    if (!textures.exists(n)) textures.addImage(n, img);
  }));
}

/** Frees the pictures of maps other than this one. Nothing may be showing them. */
export function dropOtherMaps(textures: Phaser.Textures.TextureManager, map: MapId): void {
  const keep = new Set([...ALWAYS, ...ofMap(map)]);
  for (const id of Object.keys(THEMES) as MapId[]) for (const n of ofMap(id)) if (!keep.has(n) && textures.exists(n)) textures.remove(n);
}
