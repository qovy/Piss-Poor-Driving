export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, className = '', text = '', parent?: Element,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  parent?.append(e);
  return e;
}
