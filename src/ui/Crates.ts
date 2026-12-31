import { CRATES, CRATE_IDS, RARITIES, SPECTACLE, type CrateId } from '../config/tuning';
import { carsIn, type Find } from '../game/Crates';
import { gizmoWorth } from '../game/Gizmos';
import { gizmosOf, type SaveData } from '../save/SaveStore';
import { calm, el, pop } from './dom';
import { copiesToGo, pips } from './GizmoShelf';
import { CAR_INFO, CRATE_INFO, GIZMO_INFO, RARITY_NAMES } from './names';
import { Rift, bangAt, swallow, type Grand } from './Rift';

export interface CrateHooks {
  buy(id: CrateId): boolean;
  open(id: CrateId): Find[];
  picture(name: string): string;
  play(sound: 'crunch' | 'thud' | 'stunt' | 'job' | 'record' | 'rift' | 'zap' | 'nova', gain?: number, pitch?: number): (() => void) | undefined;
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
      const stage = el('div', 'crate-stage', '', tile), img = el('img', '', '', stage);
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

/** What else falls into the hole. Nobody asked for these back. */
const DEBRIS = ['cone', 'menu-driver', 'part-tyres', 'menu-upgrades', 'gizmo-sink', 'coin', 'menu-dare', 'part-engine', 'gizmo-board', 'fuel', 'menu-jobs', 'part-tyres', 'coin', 'menu-maps'];
/** How much of a fuss a find is worth. A car is worth more than a gadget. */
export const fuss = (f: Find): number => Math.min(3, RARITIES.indexOf(f.rarity) + (f.kind === 'car' ? 1 : 0));

/** The moment itself: the crate shakes, the lid flies off, and the things inside come out one by one. Anything rare is announced by the end of the world. */
class Opening {
  private readonly root: HTMLElement;
  private readonly crate: HTMLImageElement;
  private readonly things: HTMLElement;
  private readonly foot: HTMLElement;
  private readonly again: HTMLButtonElement;
  private readonly done: HTMLButtonElement;
  private id: CrateId = 'lost';
  private turn = 0;
  private readonly rift: Rift;
  private readonly debris: HTMLElement;
  private readonly hero: HTMLElement;
  private flying: Animation[] = [];
  private hush: (() => void) | undefined;
  /** Ends the wait that is going on, when tapped. */
  private hurry: (() => void) | null = null;

  constructor(parent: Element, private readonly hooks: CrateHooks, another: (id: CrateId) => void, private readonly more: (id: CrateId) => boolean) {
    this.root = el('div', 'opening', '', parent);
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.rift = new Rift(this.root, (strength) => { hooks.play('zap', 0.5 * strength, 0.8 + Math.random() * 0.5); });
    this.root.append(this.rift.canvas);
    this.debris = el('div', 'debris', '', this.root);
    this.crate = el('img', 'opening-crate', '', this.root);
    this.crate.alt = ''; this.crate.draggable = false;
    this.things = el('div', 'things', '', this.root);
    this.hero = el('div', 'hero', '', this.root);
    this.hero.hidden = true;
    el('p', 'skip', 'Tap to skip', this.root);
    this.foot = el('div', 'buttons', '', this.root);
    this.done = el('button', 'big', 'Take it', this.foot);
    this.again = el('button', 'big primary', '', this.foot);
    this.done.type = this.again.type = 'button';
    this.done.addEventListener('click', () => this.close());
    this.again.addEventListener('click', () => another(this.id));
    this.root.addEventListener('pointerdown', () => this.hurry?.());
  }

  get visible(): boolean { return !this.root.hidden; }
  close(): void { this.turn++; this.calmDown(); this.root.hidden = true; }

  /** Puts back everything that was thrown about. */
  private calmDown(): void {
    for (const a of this.flying.splice(0)) a.cancel();
    this.hush?.(); this.hush = undefined;
    this.debris.replaceChildren();
    this.hero.hidden = true;
    this.rift.stop();
    this.hurry = null;
  }

  /** From one thing's middle to the hole, in the game's own pixels, also when an upright phone has the game on its side. */
  private toHole(e: Element): [number, number] {
    const a = e.getBoundingClientRect(), b = this.root.getBoundingClientRect(), turned = document.documentElement.classList.contains('turned');
    const x = b.left + b.width * (turned ? 1 - SPECTACLE.middle : 0.5) - a.left - a.width / 2, y = b.top + b.height * (turned ? 0.5 : SPECTACLE.middle) - a.top - a.height / 2;
    return turned ? [y, -x] : [x, y];
  }

  /** The hole opens, eats the shop and the crate, and goes bang. */
  private async spectacle(kind: Grand, turn: number): Promise<void> {
    const look = SPECTACLE[kind], ms = 1000 * look.pull, bang = 1000 * bangAt(look);
    const over = this.rift.play(look);
    if (!this.rift.running) return;
    this.root.classList.add('doom', kind);
    this.hurry = () => this.rift.skip();
    this.hush = this.hooks.play('rift', look.size ? 1.1 : 0.6, 3900 / bang);
    if (look.size) {
      this.flying.push(swallow(this.crate, ...this.toHole(this.crate), 0.6, ms * 0.35, ms * 1.1));
      const shop = [...this.root.parentElement!.querySelectorAll('header > *, .crates .crate')].filter((e) => e.getClientRects().length);
      shop.forEach((e, i) => this.flying.push(swallow(e, ...this.toHole(e), 0.5 + (i % 3) * 0.2, ms * 0.12 * (i % 5), ms * 0.95)));
      DEBRIS.forEach((name, i) => {
        const img = el('img', '', '', this.debris), a = i * 2.4 + 1;
        img.alt = ''; img.src = this.hooks.picture(name);
        const { clientWidth: w, clientHeight: h } = this.root, far = Math.hypot(w, h) * 0.6;
        img.style.translate = `${(Math.cos(a) * far).toFixed(0)}px ${(Math.sin(a) * far).toFixed(0)}px`;
        this.flying.push(swallow(img, -Math.cos(a) * far, -Math.sin(a) * far, 0.9, ms * 0.4 + (i / DEBRIS.length) * (bang - ms * 1.5), ms * 0.9));
      });
    } else this.flying.push(this.crate.animate([{ scale: 1 }, { scale: 0.82, rotate: '3deg' }, { scale: 0.7, rotate: '-3deg' }], { duration: bang, fill: 'forwards' }));
    await over;
    if (turn !== this.turn) return;
    this.hush?.(); this.hush = undefined;
    for (const a of this.flying.splice(0)) a.cancel();
    this.debris.replaceChildren();
    this.hurry = null;
    this.hooks.play('nova', look.size ? 1.5 : 0.8, look.size ? 1 : 1.25);
  }

  /** The prize on its own, as big as it goes. */
  private async parade(f: Find, kind: Grand): Promise<void> {
    const seconds = SPECTACLE[kind].hero, rank = `${RARITY_NAMES[f.rarity]}${f.kind === 'car' ? ' car' : ''}`, name = f.kind === 'car' ? CAR_INFO[f.id][0] : GIZMO_INFO[f.id][0];
    if (!seconds) return;
    this.hero.className = `hero ${f.rarity}`;
    const word = el('strong'), img = el('img');
    [...rank].forEach((c, i) => { const s = el('span', '', c === ' ' ? '\u00a0' : c, word); s.style.animationDelay = `${0.15 + i * 0.045}s`; });
    word.setAttribute('aria-label', rank);
    img.alt = ''; img.src = this.hooks.picture(f.kind === 'car' ? `card-${f.id}` : `gizmo-${f.id}`);
    this.hero.replaceChildren(word, img, el('h3', '', name));
    this.hero.hidden = false;
    await new Promise<void>((done) => { const id = setTimeout(done, seconds * 1000); this.hurry = () => { clearTimeout(id); done(); }; });
    this.hurry = null;
    this.hero.hidden = true;
  }

  async run(id: CrateId, finds: readonly Find[], save: SaveData): Promise<void> {
    const turn = ++this.turn, still = calm?.matches, wait = (ms: number) => new Promise((r) => setTimeout(r, still ? 0 : ms));
    this.calmDown();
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
    // The best comes last.
    const order = [...finds].sort((a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity) || Number(a.kind === 'car') - Number(b.kind === 'car'));
    const best = [...order].sort((a, b) => fuss(b) - fuss(a))[0]!, kind = RARITIES[fuss(best)]!, grand = kind !== 'common' && !still;
    if (grand) {
      await this.spectacle(kind, turn);
      if (turn !== this.turn) return;
    }
    this.crate.src = lid.src;
    this.hooks.play('crunch');
    this.root.classList.add('open');
    pop(this.crate, 1.15);
    if (grand) {
      if (this.rift.running) await this.parade(best, kind);
      if (turn !== this.turn) return;
      // It fades by itself behind the cards.
      this.rift.canvas.classList.add('gone');
      this.root.classList.remove('doom');
      setTimeout(() => { if (turn === this.turn) this.rift.stop(); }, 1500);
    }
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
      const more = copiesToGo(gizmosOf(save, f.car)[f.id] ?? 0);
      el('b', 'news', f.spare ? `Spare, sold for ${f.spare.toLocaleString('en')}` : f.fresh ? 'New' : f.better ? `Now level ${f.level}` : `${more} more for level ${f.level + 1}`, card);
      // Which of the player's cars it is for.
      const owner = el('span', 'owner', '', card), car = el('img', '', '', owner);
      car.alt = ''; car.src = this.hooks.picture(`card-${f.car}`);
      el('span', '', `${f.spare ? 'Had enough:' : 'For'} ${CAR_INFO[f.car][0]}`, owner);
      card.dataset.car = f.car;
    }
    card.dataset.find = f.id;
    if (!calm?.matches) card.animate([{ scale: 0.2, translate: '0 60%', opacity: 0 }, { scale: 1.08, translate: '0 -4%', opacity: 1, offset: 0.7 }, { scale: 1, translate: '0 0' }], { duration: 420, easing: 'ease-out' });
  }
}
