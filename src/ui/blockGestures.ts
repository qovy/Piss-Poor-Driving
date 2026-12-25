/** Stops page scroll, pinch zoom, double-tap zoom and long-press menus. */
export function blockGestures(): void {
  /** Panels that scroll with a finger. */
  const inPanel = (e: Event) => e.target instanceof Element && e.target.closest('.debug, .upgrades, .picks') !== null;
  const stop = (e: Event) => { if (e.cancelable && !inPanel(e)) e.preventDefault(); };
  document.addEventListener('touchmove', stop, { passive: false });
  document.addEventListener('dblclick', stop);
  document.addEventListener('contextmenu', stop);
  document.addEventListener('selectstart', stop);
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, (e) => e.preventDefault());
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
}
