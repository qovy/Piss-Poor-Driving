import { el } from './dom';

/** Covers the game while a map's pictures arrive. */
export class Loading {
  private readonly root: HTMLElement;
  private readonly name: HTMLElement;
  private readonly text: HTMLElement;
  private readonly again: HTMLButtonElement;
  private retry: () => void = () => {};

  constructor(parent: Element) {
    this.root = el('div', 'loading', '', parent);
    this.root.setAttribute('role', 'status');
    this.name = el('h2', '', '', this.root);
    this.text = el('p', '', '', this.root);
    el('i', 'loading-bar', '', this.root);
    this.again = el('button', 'big primary', 'Try again', this.root);
    this.again.type = 'button';
    this.again.addEventListener('click', () => this.retry());
  }

  show(name: string, view: string): void { this.root.style.setProperty('--view', `url("${view}")`); this.name.textContent = name; this.text.textContent = 'Finding the car keys…'; this.again.hidden = true; this.root.hidden = false; }
  failed(retry: () => void): void { this.retry = retry; this.text.textContent = 'The scenery did not arrive. Check your connection.'; this.again.hidden = false; }
  hide(): void { this.root.hidden = true; }
}
