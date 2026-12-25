import { describe, expect, it } from 'vitest';
import { HAIRS, SHIRTS, SKINS, defaultLook } from '../../src/config/looks';
import { tint } from '../../src/render/driverLook';
import { bendArm } from '../../src/render/arms';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

describe('driver looks', () => {
  it('colours skin, hair and shirt, and leaves everything else alone', () => {
    const look = { ...defaultLook(), skin: 4, hair: 6, shirt: 3 };
    const art = new Uint8ClampedArray([255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 90, 60, 30, 255, 255, 255, 255, 0]);
    const mask = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 0, 0, 0, 255, 255, 0, 0, 0]);
    tint(art, mask, look);
    expect([...art]).toEqual([...rgb(SKINS[4]), 255, ...rgb(HAIRS[6]), 255, ...rgb(SHIRTS[3]), 255, 90, 60, 30, 255, 255, 255, 255, 0]);
  });

  it('keeps the hand on the wheel when it can reach, and never stretches', () => {
    const near = bendArm({ x: 0, y: 0 }, { x: 0.3, y: 0.1 }, 0.27).hand;
    expect(near.x).toBeCloseTo(0.3); expect(near.y).toBeCloseTo(0.1);
    const far = bendArm({ x: 0, y: 0 }, { x: 5, y: 0 }, 0.27).hand;
    expect(Math.hypot(far.x, far.y)).toBeLessThanOrEqual(0.54);
  });
});

describe('more control in the air', async () => {
  const { DEFAULT_TUNING, CAR_IDS, cloneTuning } = await import('../../src/config/tuning');
  const { Simulation } = await import('../../src/game/Simulation');
  const { applyLoadout } = await import('../../src/game/Upgrades');
  const { noUpgrades } = await import('../../src/save/SaveStore');
  it.each(CAR_IDS)('a %s can tip a quarter turn either way within a second', (car) => {
    for (const gas of [true, false]) {
      const s = new Simulation(applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), car), 1);
      for (let i = 0; i < 60; i++) s.step({ gas: false, brake: false });
      s.car.forEachBody((b) => { const p = b.body.getPosition(); b.body.setPosition({ x: p.x, y: p.y + 30 }); });
      for (let i = 0; i < 12; i++) s.step({ gas: false, brake: false });
      const from = s.car.angle;
      for (let i = 0; i < 120; i++) s.step({ gas, brake: !gas });
      expect((s.car.angle - from) * (gas ? 1 : -1)).toBeGreaterThan(Math.PI / 2);
    }
  });
});
