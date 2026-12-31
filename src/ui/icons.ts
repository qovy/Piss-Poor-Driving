/** Small line pictures, in the same hand as the loudspeaker. The menu itself is made of rendered ones (`art/menu.py`). */
const icon = (paths: string): string => `<svg viewBox="0 0 32 32" aria-hidden="true">${paths}</svg>`;

export const ICONS = {
  jump: icon('<path d="M8 28h16M10 24.500l12-2.500M10 20.500l12-2.500M16 15V4M11.500 8.500L16 4l4.500 4.500"/>'),
  lock: icon('<path d="M8 14h16v13H8zM11.500 14v-4a4.500 4.500 0 0 1 9 0v4"/>'),
  tick: icon('<path d="M7 17l6 6L25 9"/>'),
  back: icon('<path d="M20 6L10 16l10 10"/>'),
  next: icon('<path d="M12 6l10 10-10 10"/>'),
  nitro: icon('<path d="M17 3c1 5 7 7.500 7 14.500A8 8 0 0 1 8 18c0-4 2.500-5.500 3-9 2.500 1.200 3.300 3 3.500 5C16.500 11.500 17.500 8 17 3z"/>'),
} as const;
