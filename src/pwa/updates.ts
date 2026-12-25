let ready = false;

/** True once a newer version is stored and a reload would start it. */
export const updateReady = (): boolean => ready;

/** Turns on offline play, and spots new versions. */
export function startOffline(): void {
  if (!import.meta.env.PROD || import.meta.env.VITE_PLAYTEST === '1' || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  const first = !sw.controller;
  let claims = 0;
  // The very first claim is the initial install, not an update.
  sw.addEventListener('controllerchange', () => { ready = !first || ++claims > 1; });
  const register = () => {
    sw.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' }).then((r) => {
      // Installed apps can stay open for days: look again when they come back.
      document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => { /* offline */ }); });
    }).catch(() => { /* private mode or blocked: the game still works online */ });
  };
  if (document.readyState === 'complete') register(); else window.addEventListener('load', register);
}
