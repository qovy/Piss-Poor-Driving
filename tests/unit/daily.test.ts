import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING, CAR_IDS, MAP_IDS, cloneTuning } from '../../src/config/tuning';
import { applyTwist, dareBest, dareFor, dayOf, noteDare, prizePay, readDare, secondsLeft, streakOn } from '../../src/game/Daily';
import { TROPHIES, collect, readTrophies, tell, waiting } from '../../src/game/Trophies';
import { emptySave, readSave, SaveStore } from '../../src/save/SaveStore';

const cfg = DEFAULT_TUNING.dare, DAY = 20817;

describe('the daily dare', () => {
  it('is the same all day and goes through every car and road', () => {
    expect(dareFor(DAY)).toEqual(dareFor(DAY));
    // Rounds start at a multiple of the length of the list.
    const from = 20820, days = Array.from({ length: 60 }, (_, i) => dareFor(from + i));
    expect(new Set(days.slice(0, 20).map((d) => d.car)).size).toBe(CAR_IDS.length);
    expect(new Set(days.slice(0, 12).map((d) => d.map)).size).toBe(MAP_IDS.length);
    expect(new Set(days.map((d) => d.twist)).size).toBe(4);
    expect(new Set(days.map((d) => d.seed)).size).toBe(60);
    for (const d of days) if (d.map === 'moon' || d.map === 'seabed') expect(d.twist).not.toBe('floaty');
  });

  it('changes at midnight where the player is', () => {
    const late = new Date(2026, 11, 30, 23, 59, 30), next = new Date(2026, 11, 31, 0, 0, 1);
    expect(dayOf(next) - dayOf(late)).toBe(1);
    expect(dayOf(new Date(2026, 11, 30, 0, 0, 1))).toBe(dayOf(late));
    expect(secondsLeft(late)).toBe(30);
  });

  it('pays each prize once a day, and more for days in a row', () => {
    const d = readDare(null);
    expect(noteDare(d, DAY, 100, cfg)).toEqual([]);
    expect(noteDare(d, DAY, cfg.at[1]!, cfg)).toEqual([{ index: 0, pay: cfg.pay[0] }, { index: 1, pay: cfg.pay[1] }]);
    expect(noteDare(d, DAY, cfg.at[1]! + 5, cfg)).toEqual([]);
    expect(noteDare(d, DAY, cfg.at[2]!, cfg)).toHaveLength(1);
    expect([d.streak, d.firsts, dareBest(d, DAY), dareBest(d, DAY + 1)]).toEqual([1, 1, cfg.at[2], 0]);
    expect(noteDare(d, DAY + 1, cfg.at[0]!, cfg)[0]!.pay).toBe(prizePay(0, 2, cfg));
    expect(prizePay(0, 2, cfg)).toBeGreaterThan(cfg.pay[0]!);
    expect(prizePay(0, 500, cfg)).toBe(prizePay(0, cfg.streakMost + 1, cfg));
    expect([streakOn(d, DAY + 1), streakOn(d, DAY + 2), streakOn(d, DAY + 3)]).toEqual([2, 2, 0]);
    noteDare(d, DAY + 5, cfg.at[0]!, cfg);
    expect([d.streak, d.longest]).toEqual([1, 2]);
    expect(noteDare(d, DAY, 5000, cfg)).toEqual([]);
  });

  it('twists change what they say', () => {
    const t = cloneTuning();
    applyTwist('rich', t, cfg);
    expect(t.coins.value).toBe(DEFAULT_TUNING.coins.value * cfg.richCoins);
    applyTwist('floaty', t, cfg);
    expect(t.world.gravity).toBeLessThan(DEFAULT_TUNING.world.gravity);
  });

  it('keeps its ghost for the day, and shrugs off nonsense', () => {
    const disk = new Map<string, string>(), box = { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, v); } };
    const s = new SaveStore(box, 8);
    expect(s.ghost(DAY)).toBeNull();
    s.keepGhost(DAY, [1, 2, 3, 4, 5, 6]);
    expect([s.ghost(DAY), s.ghost(DAY + 1)]).toEqual([[1, 2, 3, 4, 5, 6], null]);
    for (const bad of ['{', '7', `{"day":${DAY},"points":[1,2]}`, `{"day":${DAY},"points":[1,2,"x"]}`]) { disk.set('piss-poor-driving.ghost', bad); expect(s.ghost(DAY)).toBeNull(); }
    expect(readDare({ day: 'x', best: -4, streak: 2.5 })).toEqual({ day: 0, best: 0, streak: 2, won: 0, longest: 0, firsts: 0 });
  });
});

describe('trophies', () => {
  it('have their own ids and names, and all of them can be earned', () => {
    for (const key of ['id', 'name', 'text'] as const) expect(new Set(TROPHIES.map((t) => t[key])).size).toBe(TROPHIES.length);
    for (const t of TROPHIES) { expect(t.goal).toBeGreaterThan(0); expect(t.pay).toBeGreaterThan(0); }
  });

  it('add up or keep the best, and pay once', () => {
    const s = emptySave();
    expect(waiting(s)).toEqual([]);
    tell(s.trophies, 'wrecks', 1);
    tell(s.trophies, 'air', 5); tell(s.trophies, 'air', 2);
    expect(s.trophies.tally).toEqual({ wrecks: 1, air: 5 });
    expect(waiting(s).map((t) => t.id)).toEqual(['wreck1', 'air4']);
    expect(collect(s, 'wreck1')).toBe(100);
    expect(collect(s, 'wreck1')).toBe(0);
    expect(collect(s, 'cars')).toBe(0);
    expect([s.coins, waiting(s).length]).toEqual([100, 1]);
    expect(readSave(JSON.stringify(s), 8).trophies).toEqual(s.trophies);
    expect(readTrophies({ tally: { flips: 'x', nope: 3, cans: 4 }, got: ['wreck1', 'bogus', 5] })).toEqual({ tally: { cans: 4 }, got: ['wreck1'] });
  });
});
