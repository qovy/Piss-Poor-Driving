import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING } from '../../src/config/tuning';
import { ChunkManager } from '../../src/terrain/ChunkManager';
import { TerrainGenerator } from '../../src/terrain/TerrainGenerator';

const cfg = DEFAULT_TUNING.terrain;
const road = (seed: number) => new TerrainGenerator(seed, cfg, DEFAULT_TUNING.hazards);

const hills = (seed: number) => new TerrainGenerator(seed, cfg, { ...DEFAULT_TUNING.hazards, density: 0 });

describe('terrain generation', () => {
  it('repeats exactly for the same seed, whatever order it is read in', () => {
    const a = road(42), b = road(42);
    b.heightAt(3000);
    for (let x = -20; x < 1500; x += 7.3) expect(a.heightAt(x)).toBe(b.heightAt(x));
  });

  it('differs between seeds', () => {
    expect(road(1).heightAt(400)).not.toBeCloseTo(road(2).heightAt(400), 1);
  });

  it('starts flat at height zero', () => {
    for (let x = -10; x < cfg.flatStart; x++) expect(Math.abs(road(9).heightAt(x))).toBeLessThan(1e-9);
  });

  it('never exceeds the slope limit on any of 60 seeds over 5 km', () => {
    for (let seed = 0; seed < 60; seed++) {
      const t = road(seed);
      let steepest = 0;
      for (let x = 0; x < 5000; x += t.step) if (t.hazards.at(x + t.step / 2)?.kind !== 'bridge') steepest = Math.max(steepest, Math.abs(t.slopeAt(x)) - Math.max(t.maxSlope(x + t.step), DEFAULT_TUNING.hazards.maxSlope));
      expect(steepest).toBeLessThanOrEqual(1e-9);
    }
  });

  it('is smooth: the slope never jumps between neighbouring points', () => {
    for (let seed = 0; seed < 20; seed++) {
      const t = road(seed);
      for (let x = 0; x < 4000; x += t.step) {
        const kind = t.hazards.at(x + t.step)?.kind ?? t.hazards.at(x)?.kind;
        if (kind !== 'bridge') expect(Math.abs(t.slopeAt(x + t.step) - t.slopeAt(x))).toBeLessThan(0.9);
      }
    }
  });

  it('gets harder with distance', () => {
    const roughness = (from: number) => {
      let sum = 0;
      for (let seed = 0; seed < 20; seed++) {
        const profile = hills(seed);
        for (let x = from; x < from + 400; x += 2) sum += Math.abs(profile.slopeAt(x));
      }
      return sum;
    };
    expect(roughness(3000)).toBeGreaterThan(roughness(60) * 1.3);
    expect(road(1).difficulty(2000)).toBeGreaterThan(road(1).difficulty(500));
  }, 20000);
});

describe('terrain chunks', () => {
  it('keeps a small moving window and joins chunks without gaps', () => {
    const m = new ChunkManager(road(5), cfg);
    let live = 0;
    m.listen({ chunkAdded: () => { live++; }, chunkRemoved: () => { live--; } });
    for (let x = 0; x < 2000; x += 5) {
      m.update(x);
      expect(m.chunks.size).toBe(cfg.chunksAhead + cfg.chunksBehind + 1);
      expect(live).toBe(m.chunks.size);
    }
    const list = [...m.chunks.values()].sort((a, b) => a.index - b.index);
    for (let i = 1; i < list.length; i++) expect(list[i]!.points[0]).toEqual(list[i - 1]!.points.at(-1));
  });

  it('rebuilds the same road when reversing', () => {
    const m = new ChunkManager(road(5), cfg);
    m.update(0);
    const before = structuredClone(m.chunks.get(0));
    m.update(500);
    expect(m.chunks.has(0)).toBe(false);
    m.update(0);
    expect(m.chunks.get(0)).toEqual(before);
  });
});
