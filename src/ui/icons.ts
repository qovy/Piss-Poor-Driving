/** Line pictures for the garage menu, in the same hand as the loudspeaker. */
const icon = (paths: string): string => `<svg viewBox="0 0 32 32" aria-hidden="true">${paths}</svg>`;

export const ICONS = {
  upgrades: icon('<path d="M27 8.500a7 7 0 0 1-9.300 8.200L9.300 25.100a3 3 0 0 1-4.300-4.200l8.500-8.500A7 7 0 0 1 22 4.300l-4 4 .8 4.900 4.900.8z"/>'),
  customise: icon('<path d="M9 14h9v14H9zM11 14v-4h5v4M12 10V6h4M9 19h9"/><path d="M21 5h.1M25 4h.1M21 9h.1M25.500 8.500h.1M29 6.500h.1"/>'),
  cars: icon('<path d="M3 21v-5l5-2 3.500-5h8l4.500 5 5 1.500V21h-2.500M20 21h-8M6 21H3"/><circle cx="9" cy="21.500" r="3"/><circle cx="23" cy="21.500" r="3"/><path d="M8 14h16"/>'),
  driver: icon('<path d="M5 20C4 10 10 5 16.500 5S28 10 27.500 18l-1 6H12c-4 0-6.500-1-7-4z"/><path d="M27.500 13H17a3 3 0 0 0 0 6h10.300"/>'),
  maps: icon('<path d="M16 29V4M16 6h9l3.500 3.500L25 13h-9M16 15H7l-3.500 3.500L7 22h9"/>'),
  jobs: icon('<path d="M7 6h18v22H7zM12 4h8v5h-8z"/><path d="M11.500 15l1.500 1.500 2.500-3M19 15h2.500M11.500 22l1.500 1.500 2.500-3M19 22h2.500"/>'),
  crates: icon('<path d="M5 13l11-5 11 5v12l-11 4-11-4zM5 13l11 4.500L27 13M16 17.500V29"/><path d="M10.500 10.500l11 4.700"/>'),
  dare: icon('<path d="M5 8h22v20H5zM5 14h22M11 4.500v6M21 4.500v6"/><path d="M16 16.500l1.400 2.900 3.100.400-2.300 2.200.600 3.100-2.800-1.500-2.800 1.500.600-3.100-2.300-2.200 3.100-.400z"/>'),
  jump: icon('<path d="M8 28h16M10 24.500l12-2.500M10 20.500l12-2.500M16 15V4M11.500 8.500L16 4l4.500 4.500"/>'),
  lock: icon('<path d="M8 14h16v13H8zM11.500 14v-4a4.500 4.500 0 0 1 9 0v4"/>'),
  tick: icon('<path d="M7 17l6 6L25 9"/>'),
  close: icon('<path d="M8 8l16 16M24 8L8 24"/>'),
  back: icon('<path d="M20 6L10 16l10 10"/>'),
  next: icon('<path d="M12 6l10 10-10 10"/>'),
  nitro: icon('<path d="M17 3c1 5 7 7.500 7 14.500A8 8 0 0 1 8 18c0-4 2.500-5.500 3-9 2.500 1.200 3.300 3 3.500 5C16.500 11.500 17.500 8 17 3z"/>'),
} as const;
