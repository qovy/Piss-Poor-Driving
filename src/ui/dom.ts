export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, className = '', text = '', parent?: Element,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  parent?.append(e);
  return e;
}

export const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
/** A quick bounce, to show that something changed. */
export function pop(e: Element | undefined, size = 1.12): void {
  if (!e || calm?.matches) return;
  e.animate([{ scale: 1 }, { scale: size, offset: 0.35 }, { scale: 1 }], { duration: 220, easing: 'ease-out' });
}
