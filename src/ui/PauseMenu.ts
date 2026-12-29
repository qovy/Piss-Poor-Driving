import { el } from './dom';
import type { JobView } from '../game/Jobs';
import { jobNote } from './JobNote';
import type { SoundSwitch } from './SoundButton';

export interface PauseHooks { resume(): void; restart(): void; garage(): void; soundSwitch: SoundSwitch }

export class PauseMenu {
  private readonly root: HTMLElement;
  private readonly so: HTMLElement;
  private readonly papers: HTMLElement;
  private note: HTMLElement | null = null;
  private readonly first: HTMLButtonElement;

  constructor(parent: Element, hooks: PauseHooks) {
    this.root = el('div', 'screen pause', '', parent);
    this.root.hidden = true;
    this.papers = el('div', 'papers', '', this.root);
    const card = el('div', 'board', '', this.papers);
    hooks.soundSwitch.add(card);
    el('h2', '', 'Parked', card);
    el('p', '', 'Nothing can go wrong while you are here.', card);
    this.so = el('p', 'so-far', '', card);
    const buttons = el('div', 'buttons', '', card);
    const add = (text: string, kind: string, run: () => void) => {
      const b = el('button', `big ${kind}`, text, buttons);
      b.type = 'button';
      b.addEventListener('click', run);
      return b;
    };
    this.first = add('Keep driving', 'primary', hooks.resume);
    add('Start over', '', hooks.restart);
    add('Garage', '', hooks.garage);
  }

  get visible(): boolean { return !this.root.hidden; }
  show(soFar: string, jobs: readonly JobView[]): void {
    this.note?.remove();
    this.note = jobNote(jobs, this.papers);
    this.so.textContent = soFar; this.root.hidden = false; this.first.focus({ preventScroll: true }); }
  hide(): void { this.root.hidden = true; }
}
