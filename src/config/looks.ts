/** What the player can change about the driver. Looks only: nothing here affects driving. Colours tint pale pictures. */
export const BODIES = ['guy', 'girl'] as const;
export const SKINS = ['#ffffff', '#f3dccb', '#dcb698', '#b98a68', '#8c5f43', '#5f3d2b'] as const;
export const HAIRS = ['#2e2623', '#6a4029', '#a5502a', '#e8bf6c', '#c9c6c2', '#e2589b', '#3d8fd6', '#4fae57'] as const;
export const SHIRTS = ['#c5302a', '#e2782a', '#e9bd35', '#3f9a56', '#2f8f98', '#3a63c4', '#8a4fc0', '#e47ba6', '#4a4a50', '#ffffff'] as const;
export const HATS = ['helmet', 'beanie', 'cowboy', 'cone', 'crown', 'duck', 'none'] as const;

/** Colours are kept by their place in the lists above, so add new ones at the end. */
export interface Look { body: (typeof BODIES)[number]; skin: number; hair: number; shirt: number; hat: (typeof HATS)[number] }

export const defaultLook = (): Look => ({ body: 'guy', skin: 2, hair: 1, shirt: 0, hat: 'helmet' });

/** Keeps the usable parts of a saved look. */
export function readLook(raw: Record<string, unknown>): Look {
  const d = defaultLook();
  const place = (v: unknown, list: readonly string[], fallback: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < list.length ? v as number : fallback);
  return {
    body: BODIES.find((b) => b === raw.body) ?? d.body,
    skin: place(raw.skin, SKINS, d.skin), hair: place(raw.hair, HAIRS, d.hair), shirt: place(raw.shirt, SHIRTS, d.shirt),
    hat: HATS.find((h) => h === raw.hat) ?? d.hat,
  };
}
