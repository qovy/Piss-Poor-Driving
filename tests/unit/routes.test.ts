import { expect, it } from 'vitest';
import { MAP_IDS, DEFAULT_TUNING, cloneTuning, type MapId } from '../../src/config/tuning';
import { applyLoadout } from '../../src/game/Upgrades';
import { noUpgrades } from '../../src/save/SaveStore';
import { TerrainGenerator } from '../../src/terrain/TerrainGenerator';
import { routes } from '../../src/terrain/routes';
import { HAZARD_KINDS } from '../../src/terrain/hazards';

function road(map: MapId, seed = 3) {
  const t = applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), 'banger', map);
  return new TerrainGenerator(seed, t.terrain, t.hazards);
}

it('gives the same seed eight different approaches while keeping a flat starting grid', () => {
  const profiles = MAP_IDS.map(map => {
    const t = road(map);
    expect(t.heightAt(12)).toBe(0);
    return [17,21,25,29,33].map(x => t.heightAt(x).toFixed(2)).join('/');
  });
  expect(new Set(profiles).size).toBe(MAP_IDS.length);
});

it.each(MAP_IDS)('keeps %s repeatable, varied and free of overlapping sections', map => {
  const a = road(map), b = road(map);
  b.heightAt(1500);
  const events = a.hazards.between(0,800);
  expect(events).toEqual(b.hazards.between(0,800));
  expect(events).not.toEqual(road(map,9).hazards.between(0,800));
  const seen = new Set(events.map(h => h.section?.name ?? h.kind));
  const route = routes[map];
  for (const key of route ? [...route.obstacles, ...route.sections.map(s => s.name)] : HAZARD_KINDS) expect(seen.has(key)).toBe(true);
  for (const [i,h] of events.entries()) {
    if (i) expect(h.from).toBeGreaterThan(events[i-1]!.to+2);
    if (!h.section) continue;
    for(let x=h.from; x<h.to-.4; x+=.4) expect(Math.abs(a.slopeAt(x))).toBeLessThan(.8);
  }
});

it('leaves the selected route behind when switching back to country', () => {
  const t = cloneTuning();
  for (const id of ['moon','bog','country'] as const) applyLoadout(DEFAULT_TUNING,noUpgrades(),t,'banger',id);
  expect(t.hazards).toEqual(DEFAULT_TUNING.hazards);
});
