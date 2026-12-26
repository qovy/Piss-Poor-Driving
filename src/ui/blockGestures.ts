/** Stops page scroll, pinch zoom, double-tap zoom and long-press menus and text selection. */
export function blockGestures(): void {
  /** Panels that scroll with a finger. */
  const inPanel = (e: Event) => e.target instanceof Element && e.target.closest('.debug, .upgrades, .picks, .looks, .customise, .draw-pad') !== null;
  const isControl = (e: Event) => e.target instanceof Element && e.target.closest('button:not(.pedal), input, summary, .draw-area, .pedal-preview') !== null;
  const stop = (e: Event) => { if (e.cancelable && !inPanel(e)) e.preventDefault(); };
  // Holding a finger down makes iPhones start selecting text, whatever user-select says. Only cancelling the touch itself stops it.
  document.addEventListener('touchstart', (e) => { if (!isControl(e)) stop(e); }, { passive: false });
  document.addEventListener('touchmove', stop, { passive: false });
  document.addEventListener('dblclick', stop);
  document.addEventListener('contextmenu', stop);
  document.addEventListener('selectstart', stop);
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, (e) => e.preventDefault());
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
}
