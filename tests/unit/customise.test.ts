import { describe, expect, it } from 'vitest';
import { CARS, CAR_IDS, DEFAULT_TUNING, MAPS, MAP_IDS } from '../../src/config/tuning';
import {
  BUMPERS, DECALS, DRAW_COLORS, FINISHES, PAINTS, PEDAL_LIMITS, SPOILERS, TYRES, WHEELS,
  defaultPedals, defaultStyle, paintColor, readDrawing, readPedals, readStyle, styleKey, type CarStyle,
} from '../../src/config/customise';
import { CAR_INFO, MAP_INFO } from '../../src/ui/names';
import { SAVE_KEY, SaveStore, boostsOf, emptySave, noBoosts, readSave, styleOf } from '../../src/save/SaveStore';
import { boostCost, buyBoost, chooseCar, chooseMap, priceFactor } from '../../src/game/Upgrades';

const memory = (start: Record<string, string> = {}) => {
  const m = new Map(Object.entries(start));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
};

describe('pedal layout', () => {
  it('starts at the stock layout', () => {
    expect(defaultPedals()).toEqual({ size: 1, spacing: 1, shift: 0, opacity: 0.95 });
    expect(readPedals(undefined)).toEqual(defaultPedals());
    expect(readPedals({})).toEqual(defaultPedals());
  });

  it('clamps every slider to what the pedals can do', () => {
    expect(readPedals({ size: 9, spacing: 0, shift: -9, opacity: 9 })).toEqual({
      size: PEDAL_LIMITS.size[1], spacing: PEDAL_LIMITS.spacing[0], shift: PEDAL_LIMITS.shift[0], opacity: PEDAL_LIMITS.opacity[1],
    });
    expect(readPedals({ size: 0.1, spacing: 5, shift: 9, opacity: 0 })).toEqual({
      size: PEDAL_LIMITS.size[0], spacing: PEDAL_LIMITS.spacing[1], shift: PEDAL_LIMITS.shift[1], opacity: PEDAL_LIMITS.opacity[0],
    });
  });

  it('falls back to the stock layout for nonsense, and rounds the rest', () => {
    expect(readPedals({ size: 'big', spacing: NaN, shift: Infinity, opacity: null })).toEqual(defaultPedals());
    expect(readPedals({ size: 1.23456, spacing: 0.5, shift: 0.25, opacity: 0.6 })).toEqual({ size: 1.235, spacing: 0.5, shift: 0.25, opacity: 0.6 });
  });
});

describe('car styles', () => {
  it('keeps every known choice', () => {
    const style = readStyle({ paint: 'cherry', finish: 'chrome', decal: 'flames', wheel: 'alloy', tyre: 'rally', bumper: 'bull', spoiler: 'big', drawing: null });
    expect(style).toEqual({ paint: 'cherry', finish: 'chrome', decal: 'flames', drawing: null, wheel: 'alloy', tyre: 'rally', bumper: 'bull', spoiler: 'big' });
    for (const list of [PAINTS, FINISHES, DECALS, WHEELS, TYRES, BUMPERS, SPOILERS]) expect(list.length).toBeGreaterThan(2);
  });

  it('replaces unknown choices with stock', () => {
    expect(readStyle({ paint: 'rust', finish: 7, decal: 'nope', wheel: 'x', tyre: 'x', bumper: 'x', spoiler: 'x' })).toEqual(defaultStyle());
    expect(readStyle(null)).toEqual(defaultStyle());
    expect(defaultStyle()).toEqual({ paint: 'stock', finish: 'gloss', decal: 'none', drawing: null, wheel: 'stock', tyre: 'stock', bumper: 'stock', spoiler: 'stock' });
    expect(paintColor('stock')).toBeNull();
    expect(paintColor('cherry')).toBe('#c62f2a');
  });

  it('cleans up a drawing and caps how much a save may carry', () => {
    const d = readDrawing({
      strokes: [
        { color: DRAW_COLORS[2], width: 0.05, pts: [0.2, 0.4, 1.4, -0.2] },
        { color: '#ff00ff', width: 0.02, pts: [0, 0] },
        { color: DRAW_COLORS[0], width: 9, pts: [0, 0, 'x', 0.5] },
      ],
    });
    expect(d).toEqual({
      strokes: [
        { color: DRAW_COLORS[2], width: 0.05, pts: [0.2, 0.4, 1, 0] },
        { color: DRAW_COLORS[0], width: 0.08, pts: [0, 0] },
      ],
    });
    expect(readDrawing({ strokes: [] })).toBeNull();
    expect(readDrawing('no')).toBeNull();
    const many = { strokes: Array.from({ length: 200 }, () => ({ color: DRAW_COLORS[0], width: 0.02, pts: [0, 0, 1, 1] })) };
    expect(readDrawing(many)!.strokes.length).toBe(60);
    const long = { strokes: [{ color: DRAW_COLORS[0], width: 0.02, pts: Array.from({ length: 2000 }, (_, i) => (i % 2) * 0.5) }] };
    expect(readDrawing(long)!.strokes[0]!.pts.length).toBe(800);
  });

  it('notices every visible change', () => {
    const base = defaultStyle();
    const keys = [
      { ...base, paint: 'cherry' }, { ...base, finish: 'matte' }, { ...base, decal: 'flames' },
      { ...base, decal: 'custom', drawing: { strokes: [{ color: DRAW_COLORS[0], width: 0.02, pts: [0, 0, 1, 1] }] } },
      { ...base, wheel: 'neon' }, { ...base, tyre: 'snow' }, { ...base, bumper: 'plough' }, { ...base, spoiler: 'wing' },
    ].map((s) => styleKey(readStyle(s)));
    expect(new Set([styleKey(base), ...keys]).size).toBe(9);
  });
});

describe('saving customised cars, pedals and boosts', () => {
  const style: CarStyle = {
    paint: 'teal', finish: 'matte', decal: 'custom', drawing: { strokes: [{ color: DRAW_COLORS[1], width: 0.03, pts: [0.1, 0.2, 0.9, 0.8] }] },
    wheel: 'dish', tyre: 'snow', bumper: 'plough', spoiler: 'ducktail',
  };

  it('keeps the paint, drawing, bolt-ons, pedals and boost kit across a reload', () => {
    const disk = memory(), a = new SaveStore(disk, 8, 10);
    a.data.custom.banger = style;
    a.data.pedals = readPedals({ size: 1.3, spacing: 0.6, shift: 0.4, opacity: 0.7 });
    a.data.boosts.banger!.nitro = 3;
    a.data.boosts.banger!.magnet = 2;
    a.write();
    const b = new SaveStore(disk, 8, 10);
    expect(b.data.custom.banger).toEqual(style);
    expect(b.data.pedals).toEqual(a.data.pedals);
    expect(b.data.pedals).not.toEqual(defaultPedals());
    expect(boostsOf(b.data, 'banger')).toEqual({ ...noBoosts(), nitro: 3, magnet: 2 });
    expect(styleOf(b.data, 'banger')).toEqual(style);
    expect(styleOf(b.data, 'trolley')).toEqual(defaultStyle());
    expect(boostsOf(b.data, 'trolley')).toEqual(noBoosts());
  });

  it('never stores a stock look', () => {
    const disk = memory(), a = new SaveStore(disk, 8, 10);
    a.data.custom.trolley = readStyle({ paint: 'cherry' });
    a.data.cars.trolley = { engine: 0, suspension: 0, tyres: 0, tank: 0 };
    a.data.boosts.trolley = noBoosts();
    a.write();
    expect(JSON.parse(disk.getItem(SAVE_KEY)!).custom.trolley.paint).toBe('cherry');
    expect(readSave('{"cars":{"banger":{}},"custom":{"banger":{"paint":"stock"}}}', 8).custom).toEqual({});
  });

  it('brings old saves along: stock pedals, no custom paint, an empty boost kit', () => {
    const old = readSave('{"version":2,"coins":100,"car":"banger","map":"country","cars":{"banger":{"engine":1,"suspension":0,"tyres":0,"tank":0}},"maps":{"country":50},"sound":true}', 8, 10);
    expect(old.pedals).toEqual(defaultPedals());
    expect(old.custom).toEqual({});
    expect(old.boosts).toEqual({ banger: noBoosts() });
    expect(old.cars.banger!.engine).toBe(1);
    const v1 = readSave('{"version":1,"coins":70,"best":812,"upgrades":{"engine":2}}', 8, 10);
    expect(v1.boosts).toEqual({ banger: noBoosts() });
    expect(v1.pedals).toEqual(defaultPedals());
  });

  it('repairs damaged custom data and ignores cars the player does not own', () => {
    const s = readSave('{"cars":{"banger":{"engine":0},"trolley":{}},"custom":{"banger":{"paint":"lime","wheel":"neon","spoiler":"nope"},"trolley":{"paint":"cherry"},"evader":{"paint":"gold"}},"pedals":{"size":99,"opacity":"x"},"boosts":{"banger":{"nitro":99,"magnet":"x"},"trolley":{"nitro":4},"evader":{"nitro":5}}}', 8, 10);
    expect(s.custom.banger).toEqual({ ...defaultStyle(), paint: 'lime', wheel: 'neon' });
    expect(s.custom.trolley).toEqual({ ...defaultStyle(), paint: 'cherry' });
    expect(s.custom.evader).toBeUndefined();
    expect(s.pedals).toEqual(readPedals({ size: 99, opacity: 'x' }));
    expect(boostsOf(s, 'banger')).toEqual({ ...noBoosts(), nitro: 10 });
    expect(boostsOf(s, 'trolley')).toEqual({ ...noBoosts(), nitro: 4 });
    expect(boostsOf(s, 'evader')).toEqual(noBoosts());
  });
});

describe('the boost kit', () => {
  const cfg = DEFAULT_TUNING.boosts;

  it('costs more every level, up to the top', () => {
    expect(boostCost(cfg, 0, 'banger')).toBe(cfg.baseCost * priceFactor('banger'));
    expect(boostCost(cfg, cfg.maxLevel, 'banger')).toBeNull();
    for (let l = 1; l < cfg.maxLevel; l++) expect(boostCost(cfg, l, 'banger')!).toBeGreaterThan(boostCost(cfg, l - 1, 'banger')!);
  });

  it('takes coins, adds a level, and belongs to one car at a time', () => {
    const s = emptySave();
    s.coins = 10_000;
    expect(buyBoost(s, 'nitro', cfg)).toBe(true);
    expect(boostsOf(s, 'banger').nitro).toBe(1);
    expect(s.coins).toBe(10_000 - boostCost(cfg, 0, 'banger')!);
    expect(chooseCar(s, 'trolley')).toBe(true);
    expect(boostsOf(s, 'trolley')).toEqual(noBoosts());
    expect(boostsOf(s, 'banger').nitro).toBe(1);
    expect(buyBoost(s, 'nitro', cfg)).toBe(true);
    expect(boostsOf(s, 'trolley').nitro).toBe(1);
    expect(boostsOf(s, 'banger').nitro).toBe(1);
    expect(s.cars.banger).toEqual({ engine: 0, suspension: 0, tyres: 0, tank: 0 });
  });

  it('refuses when short of coins or fully upgraded, changing nothing', () => {
    const s = emptySave();
    s.coins = boostCost(cfg, 0, 'banger')! - 1;
    const before = structuredClone(s);
    expect(buyBoost(s, 'magnet', cfg)).toBe(false);
    expect(s).toEqual(before);
    s.coins = 1e6;
    s.boosts.banger!.armour = cfg.maxLevel;
    const maxed = structuredClone(s);
    expect(buyBoost(s, 'armour', cfg)).toBe(false);
    expect(s).toEqual(maxed);
  });
});

describe('the new cars and maps', () => {
  it('adds three new cars and three new maps, all for sale', () => {
    expect(CAR_IDS).toEqual(expect.arrayContaining(['truck', 'van', 'bubble']));
    expect(MAP_IDS).toEqual(expect.arrayContaining(['canyon', 'bog', 'aurora']));
    expect(CAR_IDS.length).toBeGreaterThanOrEqual(10);
    expect(MAP_IDS.length).toBeGreaterThanOrEqual(8);
    expect(CAR_IDS.filter((id) => CARS[id].price === 0)).toEqual(['banger']);
    expect(MAP_IDS.filter((id) => MAPS[id].price === 0)).toEqual(['country']);
    for (const id of CAR_IDS) {
      expect(CAR_INFO[id][0].length, id).toBeGreaterThan(2);
      expect(CAR_INFO[id][1].length, id).toBeGreaterThan(5);
      expect(CARS[id].price, id).toBeGreaterThanOrEqual(0);
    }
    for (const id of MAP_IDS) {
      expect(MAP_INFO[id][0].length, id).toBeGreaterThan(2);
      expect(MAP_INFO[id][1].length, id).toBeGreaterThan(5);
      expect(MAPS[id].price, id).toBeGreaterThanOrEqual(0);
    }
  });

  it('unlocks them with coins', () => {
    const s = emptySave();
    s.coins = CARS.truck.price;
    expect(chooseCar(s, 'truck')).toBe(true);
    expect([s.coins, s.car]).toEqual([0, 'truck']);
    expect(boostsOf(s, 'truck')).toEqual(noBoosts());
    s.coins = MAPS.canyon.price;
    expect(chooseMap(s, 'canyon')).toBe(true);
    expect([s.coins, s.map, s.maps.canyon]).toEqual([0, 'canyon', 0]);
    const before = structuredClone(s);
    expect(chooseCar(s, 'van')).toBe(false);
    expect(chooseMap(s, 'aurora')).toBe(false);
    expect(s).toEqual(before);
  });
});

describe.each(['frank', 'skipper', 'mortgage', 'flightrisk'] as const)('premium car %s', (car) => {
  it('charges its listed price once and keeps its own kit and artwork after reloading', () => {
    const s = emptySave();
    s.coins = (car === 'flightrisk' ? 125000 : car === 'mortgage' ? 100000 : 50000) - 1;
    expect(chooseCar(s, car)).toBe(false);
    s.coins++;
    expect(chooseCar(s, car)).toBe(true);
    expect(s.coins).toBe(0);
    s.boosts[car]!.nitro = 2;
    s.custom[car] = { ...defaultStyle(), decal: 'custom', wheel: 'dish', tyre: 'snow',
      drawing: { strokes: [{ color: DRAW_COLORS[0], width: 0.05, pts: [0, 0, 1, 1] }] } };
    const loaded = readSave(JSON.stringify(s), DEFAULT_TUNING.upgrades.maxLevel);
    expect(loaded.car).toBe(car);
    expect(chooseCar(loaded, 'banger')).toBe(true);
    expect(chooseCar(loaded, car)).toBe(true);
    expect(loaded.custom[car]).toEqual(s.custom[car]);
    expect(boostsOf(loaded, car).nitro).toBe(2);
  });

  it('beats the Tax Evader on power, top speed, brakes and grip', () => {
    const { engine, tyres } = CARS[car].scale;
    for (const key of ['torque', 'topSpeed', 'brakeTorque'] as const)
      expect(engine[key]).toBeGreaterThan(CARS.evader.scale.engine[key]);
    expect(tyres.grip).toBeGreaterThan(CARS.evader.scale.tyres.grip);
  });
});
