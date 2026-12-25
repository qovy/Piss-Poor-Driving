import { DEFAULT_TUNING, cloneTuning, CARS, CAR_IDS, MAPS, MAP_IDS, type CarId, type MapId, type Tuning } from '../config/tuning';
import { applyLoadout, currentUpgrades, upgradeCost } from '../game/Upgrades';
import type { SaveData, UpgradeId, UpgradeLevels } from '../save/SaveStore';
import { el } from './dom';

interface Info { id: UpgradeId; name: string; text: string; icon: string }

const INFO: readonly Info[] = [
  { id: 'engine', name: 'Engine', text: 'More pull, more speed, more regret.',
    icon: '<path d="M9 24h6v-7h14v5h8l5 6v12h-8l-4 5H17l-4-5H9z"/><path d="M18 17v-6h11v6M4 27v10M9 32H4M20 27h9M20 33h9"/>' },
  { id: 'suspension', name: 'Suspension', text: 'Softer landings, steadier in the air.',
    icon: '<path d="M24 4v6M24 38v6M14 10h20M14 38h20M15 15l18 4M15 21l18 4M15 27l18 4M15 33l18 3M33 19l-18 2M33 25l-18 2M33 31l-18 2M33 13l-18 2"/>' },
  { id: 'tyres', name: 'Tyres', text: 'More grip, and brakes that mean it.',
    icon: '<circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="11"/><circle cx="24" cy="24" r="3"/><path d="M24 5v4M24 39v4M5 24h4M39 24h4M10.6 10.6l2.8 2.8M34.6 34.6l2.8 2.8M37.4 10.6l-2.8 2.8M10.6 37.4l2.8-2.8M24 13v8M24 27v8M13 24h8M27 24h8"/>' },
  { id: 'tank', name: 'Fuel tank', text: 'Get further from help before you need it.',
    icon: '<path d="M9 15h30v27H9z"/><path d="M15 15V8h12v7M33 15v-4h5v4M16 22l16 13M32 22L16 35"/>' },
];

type Tab = 'upgrades' | 'cars' | 'maps';

const CAR_INFO: Record<CarId, readonly [string, string]> = {
  banger: ['The Regret', 'Passed an inspection once. Allegedly.'],
  trolley: ['Aisle Be Back', 'Light, twitchy, stolen from a shop.'],
  bathtub: ['Rub-a-Dub Truck', 'Climbs anything. Arrives eventually.'],
  icecream: ['The Meltdown', 'Fast, tall, heavy. What could go wrong?'],
};
const MAP_INFO: Record<MapId, readonly [string, string]> = {
  country: ['Back of Beyond', 'Rolling hills and unhelpful road signs.'],
  snow: ['Mount Nope', 'Ice everywhere. Brakes are a suggestion. Coins pay 40% more.'],
  moon: ['Moon, Probably', 'Low gravity, lower standards. Coins pay double.'],
};

export interface GarageHooks {
  buyUpgrade(id: UpgradeId): boolean;
  chooseCar(id: CarId): boolean;
  chooseMap(id: MapId): boolean;
  drive(): void;
  /** Address of a picture. */
  picture(name: string): string;
}

const STATS = ['Pull', 'Top speed', 'Grip', 'Fuel range'] as const;

/** How a car compares, 0 to 1, worked out from the values it really drives with. */
export function statsOf(car: CarId, levels: UpgradeLevels): number[] {
  const t = applyLoadout(DEFAULT_TUNING, levels, cloneTuning(), car);
  const mass = t.chassis.mass + 2 * t.wheels.mass;
  const raw = [t.engine.torque / t.wheels.radius / mass / 15, t.engine.topSpeed / 27, t.tyres.grip / 2.3, t.fuel.capacity / t.fuel.gasDrain / 130];
  return raw.map((v) => Math.min(1, v));
}

/** The shop: upgrades for the current car, and cars and maps to unlock. */
export class Garage {
  private readonly root: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly rows = new Map<UpgradeId, { pips: HTMLElement; buy: HTMLButtonElement }>();
  private readonly tabs = new Map<Tab, { button: HTMLButtonElement; page: HTMLElement }>();
  private readonly picks: Array<{ card: HTMLElement; button: HTMLButtonElement; name: string; price: number; owned: () => boolean; chosen: () => boolean; note?: () => string; line: HTMLElement; text: string }> = [];
  private readonly heading: HTMLElement;
  private readonly blurb: HTMLElement;
  private readonly car: HTMLImageElement;
  private readonly where: HTMLElement;
  private readonly stats: HTMLElement[] = [];
  private pictured = false;

  constructor(parent: Element, private readonly save: SaveData, private readonly cfg: Tuning['upgrades'], private readonly hooks: GarageHooks) {
    this.root = el('div', 'garage', '', parent);
    this.root.hidden = true;
    const top = el('header', '', '', this.root);
    const logo = el('h1', 'logo', 'Piss Poor Driving', top);
    logo.setAttribute('aria-label', 'Piss Poor Driving');
    this.coins = el('div', 'price purse', '', top);

    const bay = el('div', 'bay', '', this.root);
    this.car = el('img', '', '', bay);
    this.car.alt = '';
    this.car.draggable = false;
    const plate = el('div', 'nameplate', '', bay);
    this.heading = el('h2', '', '', plate);
    this.blurb = el('p', '', '', plate);
    const stats = el('dl', 'stats', '', bay);
    for (const name of STATS) {
      const row = el('div', '', '', stats);
      el('dt', '', name, row);
      this.stats.push(el('i', '', '', el('dd', '', '', row)));
    }

    const card = el('div', 'card', '', this.root);
    const tabs = el('nav', 'tabs', '', card);
    const grid = this.tab('upgrades', 'Upgrades', tabs, card);
    for (const info of INFO) this.upgradeRow(info, grid);
    const cars = this.tab('cars', 'Cars', tabs, card), maps = this.tab('maps', 'Maps', tabs, card);
    for (const id of CAR_IDS) this.pick(cars, `car-${id}`, CAR_INFO[id], CARS[id].price, () => !!save.cars[id], () => save.car === id, () => hooks.chooseCar(id));
    for (const id of MAP_IDS) this.pick(maps, `map-${id}`, MAP_INFO[id], MAPS[id].price, () => save.maps[id] !== undefined, () => save.map === id, () => hooks.chooseMap(id),
      () => (save.maps[id] ? `Best ${save.maps[id]} m` : ''));

    const foot = el('footer', '', '', card);
    this.where = el('p', '', '', foot);
    const drive = el('button', 'big primary', 'Drive', foot);
    drive.type = 'button';
    drive.addEventListener('click', () => hooks.drive());
    this.show('upgrades');
  }

  private tab(id: Tab, name: string, bar: Element, card: Element): HTMLElement {
    const button = el('button', '', name, bar);
    button.type = 'button';
    button.dataset.tab = id;
    button.addEventListener('click', () => this.show(id));
    const page = el('div', id === 'upgrades' ? 'upgrades' : `picks ${id}`, '', card);
    this.tabs.set(id, { button, page });
    return page;
  }

  private show(tab: Tab): void {
    for (const [id, { button, page }] of this.tabs) { page.hidden = id !== tab; button.setAttribute('aria-pressed', String(id === tab)); }
  }

  private upgradeRow(info: Info, grid: Element): void {
    const row = el('section', '', '', grid);
    row.dataset.upgrade = info.id;
    const icon = el('div', 'icon', '', row);
    icon.innerHTML = `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${info.icon}</svg>`;
    const words = el('div', 'words', '', row);
    el('h3', '', info.name, words);
    el('p', '', info.text, words);
    const pips = el('div', 'pips', '', words);
    const buy = el('button', 'buy price', '', row);
    buy.type = 'button';
    buy.addEventListener('click', () => { if (this.hooks.buyUpgrade(info.id)) this.refresh(); });
    this.rows.set(info.id, { pips, buy });
  }

  private pick(page: Element, key: string, [name, text]: readonly [string, string], price: number, owned: () => boolean, chosen: () => boolean, choose: () => boolean, note?: () => string): void {
    const card = el('section', '', '', page);
    card.dataset.pick = key;
    const words = el('div', 'words', '', card);
    el('h3', '', name, words);
    const line = el('p', '', text, words);
    const button = el('button', 'buy price', '', card);
    button.type = 'button';
    button.addEventListener('click', () => { if (choose()) this.refresh(); });
    this.picks.push({ card, button, name, price, owned, chosen, note, line, text });
  }

  get visible(): boolean { return !this.root.hidden; }
  hide(): void { this.root.hidden = true; }
  open(): void {
    if (!this.pictured) {
      this.pictured = true;
      [...CAR_IDS, ...MAP_IDS].forEach((id, i) => {
        const img = el('img');
        img.src = this.hooks.picture(`card-${id}`);
        img.alt = '';
        img.draggable = false;
        this.picks[i]!.card.prepend(img);
      });
    }
    this.refresh();
    this.root.hidden = false;
  }

  private refresh(): void {
    this.coins.textContent = this.save.coins.toLocaleString('en');
    [this.heading.textContent, this.blurb.textContent] = CAR_INFO[this.save.car];
    const picture = this.hooks.picture(`big-${this.save.car}`);
    if (this.car.getAttribute('src') !== picture) this.car.src = picture;
    const best = this.save.maps[this.save.map];
    this.where.textContent = MAP_INFO[this.save.map][0] + (best ? `, best ${best} m` : '');
    statsOf(this.save.car, currentUpgrades(this.save)).forEach((v, i) => { this.stats[i]!.style.transform = `scaleX(${v.toFixed(3)})`; });
    for (const [id, { pips, buy }] of this.rows) {
      const level = currentUpgrades(this.save)[id];
      const cost = upgradeCost(this.cfg, level);
      pips.replaceChildren(...Array.from({ length: this.cfg.maxLevel }, (_, i) => el('i', i < level ? 'on' : '')));
      pips.setAttribute('aria-label', `Level ${level} of ${this.cfg.maxLevel}`);
      buy.textContent = cost === null ? 'Maxed' : cost.toLocaleString('en');
      buy.classList.toggle('maxed', cost === null);
      buy.disabled = cost === null || cost > this.save.coins;
      buy.setAttribute('aria-label', cost === null ? `${id} fully upgraded` : `Buy ${id} upgrade for ${cost} coins`);
    }
    for (const p of this.picks) {
      const owned = p.owned(), chosen = p.chosen();
      p.card.classList.toggle('chosen', chosen);
      p.card.classList.toggle('locked', !owned);
      p.line.textContent = p.note?.() || p.text;
      p.button.textContent = chosen ? 'Selected' : owned ? 'Select' : p.price.toLocaleString('en');
      p.button.classList.toggle('maxed', owned);
      p.button.disabled = chosen || (!owned && p.price > this.save.coins);
      p.button.setAttribute('aria-label', chosen ? `${p.name} is selected` : owned ? `Select ${p.name}` : `Unlock ${p.name} for ${p.price} coins`);
    }
  }
}
