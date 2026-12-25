import { CARS, CAR_IDS, MAPS, MAP_IDS, type CarId, type MapId, type Tuning } from '../config/tuning';
import { currentUpgrades, upgradeCost } from '../game/Upgrades';
import type { SaveData, UpgradeId } from '../save/SaveStore';
import { el } from './dom';

interface Info { id: UpgradeId; name: string; text: string; icon: string }

const INFO: readonly Info[] = [
  { id: 'engine', name: 'Engine', text: 'More pull, more speed, more regret.',
    icon: '<path d="M8 24h7v-7h14v5h8l5 6v12h-8l-4 5H17l-4-5H8z" fill="#d9503c"/><path d="M18 17v-6h11v6M4 27v10M8 32H4" fill="none"/><path d="M19 27h11M19 33h11" fill="none" stroke="#fff4dc"/>' },
  { id: 'suspension', name: 'Suspension', text: 'Softer landings, steadier in the air.',
    icon: '<path d="M24 5v6M24 37v6" fill="none"/><path d="M14 11h20l-20 7h20l-20 7h20l-20 7h20l-10 5" fill="none" stroke-width="8"/><path d="M14 11h20l-20 7h20l-20 7h20l-20 7h20l-10 5" fill="none" stroke="#ff9b2f" stroke-width="3.5"/>' },
  { id: 'tyres', name: 'Tyres', text: 'More grip, and brakes that mean it.',
    icon: '<circle cx="24" cy="24" r="18" fill="#54465c"/><circle cx="24" cy="24" r="9" fill="#e9dcc3"/><circle cx="24" cy="24" r="2.5"/><path d="M24 3v5M24 40v5M3 24h5M40 24h5M9 9l4 4M35 35l4 4M39 9l-4 4M9 39l4-4" fill="none"/>' },
  { id: 'tank', name: 'Fuel tank', text: 'Get further from help before you need it.',
    icon: '<path d="M9 15h30v26H9z" fill="#1f8a8a"/><path d="M15 15V8h12v7M33 15v-4h5v4" fill="none"/><path d="M24 20c5 6 6 8 6 11a6 6 0 0 1-12 0c0-3 1-5 6-11z" fill="#fff4dc"/>' },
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
  carPicture(id: CarId): HTMLCanvasElement;
  mapPicture(id: MapId): HTMLCanvasElement;
}

/** The shop: upgrades for the current car, and cars and maps to unlock. */
export class Garage {
  private readonly root: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly rows = new Map<UpgradeId, { pips: HTMLElement; buy: HTMLButtonElement }>();
  private readonly tabs = new Map<Tab, { button: HTMLButtonElement; page: HTMLElement }>();
  private readonly picks: Array<{ card: HTMLElement; button: HTMLButtonElement; name: string; price: number; owned: () => boolean; chosen: () => boolean; note?: () => string; line: HTMLElement; text: string }> = [];
  private readonly heading: HTMLElement;
  private pictured = false;

  constructor(parent: Element, private readonly save: SaveData, private readonly cfg: Tuning['upgrades'], private readonly hooks: GarageHooks) {
    this.root = el('div', 'screen garage', '', parent);
    this.root.hidden = true;
    const card = el('div', 'card', '', this.root);
    const top = el('header', '', '', card);
    this.heading = el('h2', '', 'Garage', top);
    const tabs = el('nav', 'tabs', '', top);
    this.coins = el('div', 'price', '', top);
    const grid = this.tab('upgrades', 'Upgrades', tabs, card);
    for (const info of INFO) this.upgradeRow(info, grid);
    const cars = this.tab('cars', 'Cars', tabs, card), maps = this.tab('maps', 'Maps', tabs, card);
    for (const id of CAR_IDS) this.pick(cars, `car-${id}`, CAR_INFO[id], CARS[id].price, () => !!save.cars[id], () => save.car === id, () => hooks.chooseCar(id));
    for (const id of MAP_IDS) this.pick(maps, `map-${id}`, MAP_INFO[id], MAPS[id].price, () => save.maps[id] !== undefined, () => save.map === id, () => hooks.chooseMap(id),
      () => (save.maps[id] ? `Best ${save.maps[id]} m` : ''));
    const drive = el('button', 'big primary', 'Drive', el('div', 'buttons', '', card));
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
    icon.innerHTML = `<svg viewBox="0 0 48 48" stroke="#2b2233" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${info.icon}</svg>`;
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
      const pictures = [...CAR_IDS.map((id) => this.hooks.carPicture(id)), ...MAP_IDS.map((id) => this.hooks.mapPicture(id))];
      pictures.forEach((p, i) => this.picks[i]!.card.prepend(p));
    }
    this.refresh();
    this.root.hidden = false;
  }

  private refresh(): void {
    this.coins.textContent = this.save.coins.toLocaleString('en');
    this.heading.textContent = CAR_INFO[this.save.car][0];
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
