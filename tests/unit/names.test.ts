import { describe, expect, it } from 'vitest';
import { CAR_IDS } from '../../src/config/tuning';
import { CAR_INFO } from '../../src/ui/names';

describe('car names', () => {
  it('are our own, never a real maker\'s', () => {
    const makers = /bugatti|chiron|koenigsegg|jesko|ferrari|lamborghini|porsche|mclaren|pagani|mitsubishi|nissan|toyota|honda|subaru|mazda|bmw|audi|mercedes|volkswagen|ford\b|chevrolet|tesla/i;
    for (const id of CAR_IDS) expect(`${id} ${CAR_INFO[id].join(' ')}`).not.toMatch(makers);
  });

  it('are all different', () => { expect(new Set(CAR_IDS.map((id) => CAR_INFO[id][0])).size).toBe(CAR_IDS.length); });
});
