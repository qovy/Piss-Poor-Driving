import { GIZMOS, GIZMO_IDS, RARITIES, TUNING, type GizmoId } from '../config/tuning';
import { gizmoWorth, levelOf } from '../game/Gizmos';
import type { SaveData } from '../save/SaveStore';
import { el, pop } from './dom';
import { ICONS } from './icons';
import { GIZMO_INFO, RARITY_NAMES } from './names';

const picture = (parent: Element, src: string): HTMLImageElement => { const i = el('img', '', '', parent); i.alt = ''; i.draggable = false; i.src = src; return i; };
/** The commonest first, as they turn up. */
const ORDER = [...GIZMO_IDS].sort((a, b) => RARITIES.indexOf(GIZMOS[a].rarity) - RARITIES.indexOf(GIZMOS[b].rarity));

/** How many more copies the next level takes, or 0 at the top. */
export const copiesToGo = (copies: number): number => { const next = TUNING.gizmos.copies.find((n) => n > copies); return next ? next - copies : 0; };
export function pips(level: number, parent: Element): HTMLElement {
  const row = el('div', 'pips', '', parent);
  for (let i = 0; i < TUNING.gizmos.copies.length; i++) el('i', i < level ? 'on' : '', '', row);
  return row;
}

/** Every gadget there is: tap one to put it on the car or take it off. */
export class GizmoShelf {
  constructor(private readonly grid: HTMLElement, private readonly save: SaveData, private readonly url: (name: string) => string, private readonly fit: (id: GizmoId) => boolean, private readonly crates: () => void) {}

  refresh(): void {
    const { save, grid } = this, full = save.fitted.length >= TUNING.gizmos.slots;
    grid.replaceChildren(...ORDER.map((id) => {
      const copies = save.gizmos[id] ?? 0, level = levelOf(copies), on = save.fitted.includes(id), { rarity } = GIZMOS[id], [name, blurb, effect] = GIZMO_INFO[id];
      const tile = el('button', `gizmo ${rarity}${on ? ' on' : ''}${level ? '' : ' unknown'}`);
      tile.type = 'button';
      tile.dataset.gizmo = id;
      picture(tile, this.url(`gizmo-${id}`));
      const words = el('span', 'gizmo-words', '', tile);
      el('b', '', name, words);
      el('small', '', effect(gizmoWorth(id, Math.max(1, level))), words);
      if (level) pips(level, words); else el('em', '', `${RARITY_NAMES[rarity]}. Found in crates.`, words);
      const state = el('span', 'gizmo-state', on ? 'Fitted' : !level ? '' : full ? 'No room' : 'Fit', tile);
      if (!level) state.innerHTML = ICONS.lock;
      const more = copiesToGo(copies);
      tile.title = level && more ? `${blurb} ${more} more for level ${level + 1}.` : blurb;
      tile.setAttribute('aria-pressed', String(on));
      tile.addEventListener('click', () => { if (!level) this.crates(); else if (this.fit(id)) pop(this.grid.querySelector(`[data-gizmo=${id}]`) ?? undefined, 1.05); else for (const f of this.grid.querySelectorAll('.on')) pop(f, 1.05); });
      return tile;
    }));
  }
}

/** The places for gadgets, on the home view of the garage. */
export function slots(box: HTMLElement, save: SaveData, url: (name: string) => string): void {
  box.replaceChildren(...Array.from({ length: TUNING.gizmos.slots }, (_, i) => {
    const id = save.fitted[i], slot = el('i', id ? GIZMOS[id].rarity : 'empty');
    if (id) picture(slot, url(`gizmo-${id}`));
    return slot;
  }));
  box.setAttribute('aria-label', save.fitted.length ? `Gadgets: ${save.fitted.map((id) => GIZMO_INFO[id][0]).join(', ')}. Change` : 'No gadgets fitted. Choose');
}
