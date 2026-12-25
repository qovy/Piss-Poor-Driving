import { el } from './dom';

/** Covers the game while a phone or tablet is held upright. */
export class RotateNotice {
  private readonly upright = window.matchMedia('(orientation: portrait) and (pointer: coarse)');

  constructor(parent: Element) {
    const root = el('div', 'rotate', '', parent);
    root.setAttribute('role', 'alert');
    el('div', 'rotate-phone', '', root).setAttribute('aria-hidden', 'true');
    el('h2', '', 'Rotate your phone', root);
    el('p', '', 'The road goes sideways. So will you, shortly.', root);
    const update = () => { root.hidden = !this.upright.matches; };
    this.upright.addEventListener('change', update);
    update();
  }

  /** The game waits while this is showing. */
  get showing(): boolean { return this.upright.matches; }
}
