import { CRATES, CRATE_IDS, RARITIES, type CrateId } from '../config/tuning';
import { carsIn, type Find } from '../game/Crates';
import { gizmoWorth } from '../game/Gizmos';
import type { SaveData } from '../save/SaveStore';
import { calm, el, pop } from './dom';
import { copiesToGo, pips } from './GizmoShelf';
import { CAR_INFO, CRATE_INFO, GIZMO_INFO, RARITY_NAMES } from './names';

export interface CrateHooks {
  buy(id: CrateId): boolean;
  open(id: CrateId): Find[];
  picture(name: string): string;
  play(sound: 'crunch' | 'thud' | 'stunt' | 'job' | 'record'): void;
  /** Something changed in the save. */
  changed(): void;
}
const percent = (v: number) => `${+(v * 100).toFixed(1)}%`;

/** The page that sells crates, with the chances of everything printed on them. */
export class CratesPage {
  private readonly rows = new Map<CrateId, { button: HTMLButtonElement; tile: HTMLElement; car: HTMLElement }>();
  private readonly show: Opening;

  constructor(page: HTMLElement, root: Element, private readonly save: SaveData, private readonly hooks: CrateHooks) {
    this.show = new Opening(root, hooks, (id) => this.take(id), (id) => !!save.crates[id] || save.coins >= CRATES[id].price);
    for (const id of CRATE_IDS) {
      const c = CRATES[id], tile = el('section', `crate ${id}`, '', page);
      tile.dataset.crate = id;
      const img = el('img', '', '', tile);
      img.alt = ''; img.draggable = false; img.src = hooks.picture(`crate-${id}`);
      el('h3', '', CRATE_INFO[id][0], tile);
      el('p', '', c.items === 1 ? 'One surprise' : `${c.items} surprises, one of them ${RARITY_NAMES[c.least].toLowerCase()} or better`, tile);
      const bar = el('div', 'odds', '', tile), list = el('ul', '', '', tile);
      RARITIES.forEach((r, i) => {
        el('i', r, '', bar).style.flexGrow = String(c.odds[i]! + 0.03);
        const li = el('li', r, '', list);
        el('span', '', RARITY_NAMES[r], li); el('b', '', percent(c.odds[i]!), li);
      });
      const car = el('li', 'car', '', list);
      const button = el('button', 'buy price', '', tile);
      button.type = 'button';
      button.addEventListener('click', () => this.take(id));
      this.rows.set(id, { button, tile, car });
    }
  }

  get busy(): boolean { return this.show.visible; }
  close(): void { this.show.close(); }

  /** Opens one that is waiting, or buys one and opens it. */
  private take(id: CrateId): void {
    if (!this.save.crates[id] && !this.hooks.buy(id)) return;
    const finds = this.hooks.open(id);
    if (finds.length) this.show.run(id, finds, this.save);
    this.hooks.changed();
  }

  refresh(): void {
    for (const [id, { button, tile, car }] of this.rows) {
      const { price, car: chance } = CRATES[id], have = this.save.crates[id] ?? 0, cars = carsIn(this.save, id).length;
      car.replaceChildren(el('span', '', 'A new car'), el('b', '', cars ? percent(chance) : 'None left'));
      tile.classList.toggle('mine', have > 0);
      button.classList.toggle('maxed', have > 0);
      button.textContent = have ? (have > 1 ? `Open (${have})` : 'Open it') : price.toLocaleString('en');
      button.disabled = !have && price > this.save.coins;
      button.setAttribute('aria-label', have ? `Open ${CRATE_INFO[id][0]}` : `Buy and open ${CRATE_INFO[id][0]} for ${price} coins`);
    }
  }
}

/** The moment itself: the crate shakes, the lid flies off, and the things inside come out one by one. */
class Opening {
  private readonly root: HTMLElement;
  private readonly crate: HTMLImageElement;
  private readonly things: HTMLElement;
  private readonly foot: HTMLElement;
  private readonly again: HTMLButtonElement;
  private readonly done: HTMLButtonElement;
  private id: CrateId = 'lost';
  private turn = 0;

  constructor(parent: Element, private readonly hooks: CrateHooks, another: (id: CrateId) => void, private readonly more: (id: CrateId) => boolean) {
    this.root = el('div', 'opening', '', parent);
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.crate = el('img', 'opening-crate', '', this.root);
    this.crate.alt = ''; this.crate.draggable = false;
    this.things = el('div', 'things', '', this.root);
    this.foot = el('div', 'buttons', '', this.root);
    this.done = el('button', 'big', 'Take it', this.foot);
    this.again = el('button', 'big primary', '', this.foot);
    this.done.type = this.again.type = 'button';
    this.done.addEventListener('click', () => this.close());
    this.again.addEventListener('click', () => another(this.id));
  }

  get visible(): boolean { return !this.root.hidden; }
  close(): void { this.turn++; this.root.hidden = true; }

  async run(id: CrateId, finds: readonly Find[], save: SaveData): Promise<void> {
    const turn = ++this.turn, still = calm?.matches, wait = (ms: number) => new Promise((r) => setTimeout(r, still ? 0 : ms));
    this.id = id;
    this.root.hidden = false;
    this.things.replaceChildren();
    this.foot.classList.add('later');
    this.root.className = 'opening';
    this.crate.src = this.hooks.picture(`crate-${id}`);
    // The lid must be ready to come off when its time comes.
    const lid = new Image();
    lid.src = this.hooks.picture(`crate-${id}-open`);
    this.hooks.play('thud');
    if (!still) this.crate.animate([{ translate: '0 -60cqh', rotate: '-6deg' }, { translate: '0 0', rotate: '0deg', offset: 0.32 }, { translate: '0 -3%', offset: 0.4 }, { translate: '0 0', offset: 0.48 }, { rotate: '-4deg', offset: 0.6 }, { rotate: '5deg', offset: 0.7 }, { rotate: '-6deg', offset: 0.8 }, { rotate: '6deg', offset: 0.9 }, { rotate: '0deg' }], { duration: 950, easing: 'ease-out' });
    await Promise.all([wait(960), lid.decode().catch(() => undefined)]);
    if (turn !== this.turn) return;
    this.crate.src = lid.src;
    this.hooks.play('crunch');
    this.root.classList.add('open');
    pop(this.crate, 1.15);
    // The best comes last.
    const order = [...finds].sort((a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity) || Number(a.kind === 'car') - Number(b.kind === 'car'));
    for (const f of order) {
      await wait(320);
      if (turn !== this.turn) return;
      this.thing(f, save);
      const rank = RARITIES.indexOf(f.rarity) + (f.kind === 'car' ? 2 : 0);
      this.hooks.play(rank > 2 ? 'record' : rank > 0 ? 'job' : 'stunt');
      await wait(260);
    }
    if (turn !== this.turn) return;
    this.done.textContent = finds.length > 1 ? 'Take the lot' : 'Take it';
    this.again.hidden = !this.more(id);
    const have = save.crates[id];
    this.again.textContent = have ? 'Open another' : `Another for ${CRATES[id].price.toLocaleString('en')}`;
    this.foot.classList.remove('later');
    this.done.focus({ preventScroll: true });
  }

  private thing(f: Find, save: SaveData): void {
    const card = el('article', `thing ${f.rarity}`, '', this.things), img = el('img', '', '', card);
    img.alt = '';
    img.src = this.hooks.picture(f.kind === 'car' ? `card-${f.id}` : `gizmo-${f.id}`);
    el('span', 'rank', f.kind === 'car' ? `${RARITY_NAMES[f.rarity]} car` : RARITY_NAMES[f.rarity], card);
    if (f.kind === 'car') { el('h3', '', CAR_INFO[f.id][0], card); el('p', '', CAR_INFO[f.id][1], card); el('b', 'news', 'Yours to keep', card); }
    else {
      const [name, blurb, effect] = GIZMO_INFO[f.id];
      el('h3', '', name, card);
      el('p', '', f.fresh ? blurb : effect(gizmoWorth(f.id, f.level)), card);
      pips(f.level, card);
      const more = copiesToGo(save.gizmos[f.id] ?? 0);
      el('b', 'news', f.spare ? `Spare, sold for ${f.spare.toLocaleString('en')}` : f.fresh ? 'New' : f.better ? `Now level ${f.level}` : `${more} more for level ${f.level + 1}`, card);
      if (f.fresh) el('small', '', save.fitted.includes(f.id) ? 'It is on your car' : `Fit it under Upgrades`, card);
    }
    card.dataset.find = f.id;
    if (!calm?.matches) card.animate([{ scale: 0.2, translate: '0 60%', opacity: 0 }, { scale: 1.08, translate: '0 -4%', opacity: 1, offset: 0.7 }, { scale: 1, translate: '0 0' }], { duration: 420, easing: 'ease-out' });
  }
}
