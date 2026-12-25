import { DEFAULT_TUNING, cloneTuning, CARS, CAR_IDS, MAPS, MAP_IDS, type CarId, type MapId, type Tuning } from '../config/tuning';
import { BODIES, HAIRS, HATS, SHIRTS, SKINS, type Look } from '../config/looks';
import { hatPicture } from '../render/driverLook';
import { Portrait } from '../render/portrait';
import { applyLoadout, currentUpgrades, upgradeCost } from '../game/Upgrades';
import { noUpgrades, type SaveData, type UpgradeId, type UpgradeLevels } from '../save/SaveStore';
import { LONGEST_CODE, tidy } from '../game/codes';
import { el, pop } from './dom';
import { CAR_INFO, DRIVER_INFO, HAT_NAMES, MAP_INFO } from './names';

interface Info { id: UpgradeId; name: string; text: string; art: string; helps: string; gain: (t: Tuning) => number }

const INFO: readonly Info[] = [
  { id: 'engine', name: 'Engine', text: 'More pull, more speed, more regret.', art: 'part-engine', helps: 'pull', gain: (t) => t.engine.torque },
  { id: 'suspension', name: 'Suspension', text: 'Softer landings, steadier in the air.', art: 'part-suspension', helps: 'landing', gain: (t) => t.suspension.damping },
  { id: 'tyres', name: 'Tyres', text: 'More grip, and brakes that mean it.', art: 'part-tyres', helps: 'grip', gain: (t) => t.tyres.grip },
  { id: 'tank', name: 'Fuel tank', text: 'Get further from help before you need it.', art: 'fuel', helps: 'range', gain: (t) => t.fuel.capacity },
];

type Tab = 'upgrades' | 'cars' | 'driver' | 'maps' | 'codes';
interface Pick { tile: HTMLElement; face: HTMLButtonElement; button: HTMLButtonElement; tab: Tab; id: string; name: string; price: number; owned: () => boolean; chosen: () => boolean; choose: () => boolean }

export interface GarageHooks {
  buyUpgrade(id: UpgradeId): boolean;
  chooseCar(id: CarId): boolean;
  chooseMap(id: MapId): boolean;
  /** The driver's look was changed in the save. */
  changeLook(): void;
  /** Coins won with a secret code, or why there are none. */
  redeem(code: string): Promise<number | 'used' | 'wrong'>;
  drive(): void;
  /** Address of a picture. */
  picture(name: string): string;
}

const CAR_STATS = ['Pull', 'Top speed', 'Grip', 'Fuel range'] as const;
const MAP_STATS = ['Grip', 'Gravity', 'Steepness', 'Coin pay'] as const;

/** How a car compares, 0 to 1, worked out from the values it really drives with. */
export function statsOf(car: CarId, levels: UpgradeLevels): number[] {
  const t = applyLoadout(DEFAULT_TUNING, levels, cloneTuning(), car);
  const mass = t.chassis.mass + 2 * t.wheels.mass;
  const raw = [t.engine.torque / t.wheels.radius / mass / 17, t.engine.topSpeed / 35, t.tyres.grip / 2.75, t.fuel.capacity / t.fuel.gasDrain / 130];
  return raw.map((v) => Math.min(1, v));
}

/** The same for a map: what it does to any car. */
export function conditionsOf(map: MapId): number[] {
  const t = applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), 'banger', map), d = DEFAULT_TUNING;
  const steep = (v: Tuning) => v.terrain.maxSlopeStart + v.terrain.maxSlopeEnd;
  return [t.tyres.grip / d.tyres.grip, t.world.gravity / d.world.gravity, steep(t) / steep(d) / 1.15, t.coins.value / d.coins.value / 3].map((v) => Math.min(1, v));
}

/** The shop: upgrades for the current car, and cars and maps to try on and unlock. */
export class Garage {
  private readonly root: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly rows = new Map<UpgradeId, { pips: HTMLElement; gain: HTMLElement; buy: HTMLButtonElement }>();
  private readonly tabs = new Map<Tab, { button: HTMLButtonElement; page: HTMLElement }>();
  private readonly picks: Pick[] = [];
  private readonly bay: HTMLElement;
  private readonly heading: HTMLElement;
  private readonly blurb: HTMLElement;
  private readonly ride: Portrait;
  private readonly swatches: Array<{ button: HTMLButtonElement; on: () => boolean }> = [];
  private readonly photo: HTMLImageElement;
  private readonly best: HTMLElement;
  private readonly where: HTMLButtonElement;
  private readonly drive: HTMLButtonElement;
  private readonly stats: Array<{ name: HTMLElement; bar: HTMLElement; more: HTMLElement }> = [];
  private readonly art: Array<[HTMLImageElement, string]> = [];
  private tabNow: Tab = 'upgrades';
  /** What the big picture shows, so it is only redrawn for a change. */
  private viewNow = '';
  /** A locked car or map being looked at. Driving still uses the owned one. */
  private looking: Pick | null = null;
  /** An upgrade being pointed at, to show what it would add. */
  private eyeing: UpgradeId | null = null;

  constructor(parent: Element, private readonly save: SaveData, private readonly cfg: Tuning['upgrades'], private readonly hooks: GarageHooks) {
    this.root = el('div', 'garage', '', parent);
    this.root.hidden = true;
    const top = el('header', '', '', this.root);
    const logo = el('h1', 'logo', 'Piss Poor Driving', top);
    logo.setAttribute('aria-label', 'Piss Poor Driving');
    this.coins = el('div', 'price purse', '', top);

    const redeem = el('button', 'redeem', 'Codes', top);
    redeem.type = 'button';
    redeem.addEventListener('click', () => this.show(this.tabNow === 'codes' ? 'upgrades' : 'codes'));

    this.bay = el('div', 'bay', '', this.root);
    this.ride = new Portrait(el('canvas', 'ride', '', this.bay), hooks.picture);
    const frame = el('div', 'postcard', '', this.bay);
    this.photo = this.image(frame);
    this.best = el('span', '', '', frame);
    const plate = el('div', 'nameplate', '', this.bay);
    this.heading = el('h2', '', '', plate);
    this.blurb = el('p', '', '', plate);
    const stats = el('dl', 'stats', '', this.bay);
    for (let i = 0; i < CAR_STATS.length; i++) {
      const row = el('div', '', '', stats);
      const name = el('dt', '', '', row), dd = el('dd', '', '', row);
      this.stats.push({ name, more: el('i', 'more', '', dd), bar: el('i', '', '', dd) });
    }

    const card = el('div', 'card', '', this.root);
    const tabs = el('nav', 'tabs', '', card);
    const grid = this.tab('upgrades', 'Upgrades', tabs, card);
    for (const info of INFO) this.upgradeRow(info, grid);
    const cars = this.tab('cars', 'Cars', tabs, card);
    this.wardrobe(this.tab('driver', 'Driver', tabs, card));
    const maps = this.tab('maps', 'Maps', tabs, card);
    for (const id of CAR_IDS) this.pick(cars, { tab: 'cars', id, name: CAR_INFO[id][0], price: CARS[id].price, owned: () => !!save.cars[id], chosen: () => save.car === id, choose: () => hooks.chooseCar(id) });
    for (const id of MAP_IDS) this.pick(maps, { tab: 'maps', id, name: MAP_INFO[id][0], price: MAPS[id].price, owned: () => save.maps[id] !== undefined, chosen: () => save.map === id, choose: () => hooks.chooseMap(id) });

    const codes = el('div', 'codes', '', card);
    this.tabs.set('codes', { button: redeem, page: codes });
    this.keypad(codes);

    const foot = el('footer', '', '', card);
    this.where = el('button', 'where', '', foot);
    this.where.type = 'button';
    this.where.addEventListener('click', () => this.show('maps'));
    this.drive = el('button', 'big primary', 'Drive', foot);
    this.drive.type = 'button';
    this.drive.addEventListener('click', () => hooks.drive());
    this.show('upgrades');
  }

  private image(parent: Element, kind = '', name?: string): HTMLImageElement {
    const img = el('img', kind, '', parent);
    img.alt = '';
    img.draggable = false;
    if (name) this.art.push([img, name]);
    return img;
  }

  private tab(id: Tab, name: string, bar: Element, card: Element): HTMLElement {
    const button = el('button', '', name, bar);
    button.type = 'button';
    button.dataset.tab = id;
    button.addEventListener('click', () => this.show(id));
    const page = el('div', id === 'upgrades' ? 'upgrades' : id === 'driver' ? 'looks' : `picks ${id}`, '', card);
    this.tabs.set(id, { button, page });
    return page;
  }

  /** Rows of things to change about the driver. All free. */
  private wardrobe(page: Element): void {
    const { look } = this.save;
    const row = (title: string, kind = '') => {
      const box = el('section', kind, '', page);
      el('h3', '', title, box);
      const set = el('div', 'choices', '', box);
      set.setAttribute('role', 'group');
      set.setAttribute('aria-label', title);
      return set;
    };
    const choice = <K extends keyof Look>(set: Element, key: K, value: Look[K], label: string, text = '') => {
      const button = el('button', '', text, set);
      button.type = 'button';
      button.dataset.look = `${key}-${value}`;
      button.setAttribute('aria-label', label);
      button.addEventListener('click', () => {
        if (look[key] === value) return;
        look[key] = value;
        this.hooks.changeLook();
        this.refresh();
      });
      this.swatches.push({ button, on: () => look[key] === value });
      return button;
    };
    const who = row('Who', 'who');
    for (const b of BODIES) choice(who, 'body', b, b === 'guy' ? 'Guy' : 'Girl', b === 'guy' ? 'Guy' : 'Girl');
    for (const [title, key, colours] of [['Skin', 'skin', SKINS], ['Hair', 'hair', HAIRS], ['Shirt', 'shirt', SHIRTS]] as const) {
      const set = row(title);
      // Tints go on a slightly off-white picture, so the swatch shows them that way too.
      colours.forEach((c, i) => { choice(set, key, i, `${title} colour ${i + 1}`).style.background = `linear-gradient(${c}, ${c}), ${key === 'skin' ? '#f0c6a8' : '#e9e5dd'}`; });
      for (const b of set.children) (b as HTMLElement).style.backgroundBlendMode = 'multiply';
    }
    const hats = row('Hat', 'hats');
    for (const h of HATS) {
      const picture = hatPicture({ ...look, hat: h }), button = choice(hats, 'hat', h, HAT_NAMES[h], picture ? '' : 'None');
      if (picture) this.image(button, h, `big-${picture}`);
    }
  }

  /** A plate to type secret codes on, with keys on the screen. A real keyboard and pasting work too. */
  private keypad(page: Element): void {
    let code = '', busy = false;
    const entry = el('div', 'entry', '', page), plate = el('output', '', '', entry);
    const send = el('button', 'buy', 'Redeem', entry);
    send.type = 'button';
    const says = el('p', '', '', page);
    says.setAttribute('role', 'status');
    const say = (text: string, won = false) => { says.textContent = text; says.className = won ? 'won' : ''; };
    const type = (next: string) => { code = tidy(next); plate.textContent = code; send.disabled = !code; };
    const submit = async () => {
      if (!code || busy) return;
      busy = true;
      const won = await this.hooks.redeem(code).catch(() => 'broken' as const);
      busy = false;
      if (typeof won === 'number') {
        say(`${won.toLocaleString('en')} coins. Spend them irresponsibly.`, true);
        type('');
        this.refresh();
        pop(this.coins, 1.3);
      } else say(won === 'used' ? 'Already used. Nice try, though.' : won === 'wrong' ? 'That is not a code. That is just typing.' : 'Codes do not work in this browser.');
    };
    const add = (c: string) => { if (code.length < LONGEST_CODE) type(code + c); };
    const rub = () => type(code.slice(0, -1));
    const keys = el('div', 'keys', '', page);
    for (const c of '1234567890QWERTYUIOPASDFGHJKLZXCVBNM') {
      const b = el('button', '', c, keys);
      b.type = 'button';
      b.addEventListener('click', () => add(c));
    }
    const back = el('button', 'wide', 'Delete', keys), clear = el('button', 'wide', 'Clear', keys);
    back.type = clear.type = 'button';
    back.addEventListener('click', rub);
    clear.addEventListener('click', () => type(''));
    send.addEventListener('click', () => { void submit(); });
    const typing = (e: Event) => this.visible && this.tabNow === 'codes' && !(e.target instanceof HTMLInputElement);
    // Caught early, because elsewhere R, P and Enter start or pause the game.
    window.addEventListener('keydown', (e) => {
      if (!typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      // Typing lets go of the last button clicked, so Enter redeems instead of pressing it again.
      if (/^[a-z0-9]$/i.test(e.key)) { add(e.key); (document.activeElement as HTMLElement | null)?.blur(); }
      else if (e.key === 'Backspace') rub();
      else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) void submit();
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
    window.addEventListener('paste', (e) => { if (typing(e)) type(e.clipboardData?.getData('text') ?? ''); });
    type('');
  }

  private show(tab: Tab): void {
    for (const [id, { button, page }] of this.tabs) { page.hidden = id !== tab; button.setAttribute('aria-pressed', String(id === tab)); }
    this.tabNow = tab;
    this.looking = null;
    this.refresh();
  }

  private upgradeRow(info: Info, grid: Element): void {
    const row = el('section', '', '', grid);
    row.dataset.upgrade = info.id;
    this.image(row, 'part', info.art);
    const words = el('div', 'words', '', row);
    el('h3', '', info.name, words);
    el('p', '', info.text, words);
    const pips = el('div', 'pips', '', words);
    const gain = el('span', 'gain', '', el('div', 'offer', '', row));
    const buy = el('button', 'buy price', '', gain.parentElement!);
    buy.type = 'button';
    buy.addEventListener('click', () => {
      if (!this.hooks.buyUpgrade(info.id)) return;
      this.refresh();
      pop(pips.querySelectorAll('.on')[currentUpgrades(this.save)[info.id] - 1]);
      pop(this.coins);
    });
    row.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { this.eyeing = info.id; this.refresh(); } });
    row.addEventListener('pointerleave', () => { if (this.eyeing) { this.eyeing = null; this.refresh(); } });
    this.rows.set(info.id, { pips, gain, buy });
  }

  /** Tapping the picture looks at a locked one, or switches to an owned one. The button buys. */
  private pick(page: Element, p: Omit<Pick, 'tile' | 'face' | 'button'>): void {
    const tile = el('section', '', '', page);
    tile.dataset.pick = `${p.tab === 'cars' ? 'car' : 'map'}-${p.id}`;
    const face = el('button', 'face', '', tile);
    face.type = 'button';
    this.image(face, '', `card-${p.id}`);
    el('h3', '', p.name, face);
    const button = el('button', 'buy price', '', tile);
    button.type = 'button';
    const pick: Pick = { ...p, tile, face, button };
    const take = () => { const bought = !pick.owned(); if (!pick.choose()) return; this.looking = null; this.refresh(); pop(tile); if (bought) pop(this.coins); };
    face.addEventListener('click', () => { if (pick.owned()) take(); else { this.looking = pick; this.refresh(); } });
    button.addEventListener('click', take);
    this.picks.push(pick);
  }

  get visible(): boolean { return !this.root.hidden; }
  hide(): void { this.root.hidden = true; }
  open(): void {
    for (const [img, name] of this.art.splice(0)) img.src = this.hooks.picture(name);
    this.looking = null;
    this.root.hidden = false;
    this.refresh();
  }

  /** The big picture, name and bars on the left. */
  private present(): void {
    const { save } = this, maps = this.tabNow === 'maps', driver = this.tabNow === 'driver';
    const id = this.looking?.id ?? (maps ? save.map : save.car);
    const [name, blurb] = maps ? MAP_INFO[id as MapId] : driver ? DRIVER_INFO[save.look.body] : CAR_INFO[id as CarId];
    this.bay.classList.toggle('scenic', maps);
    this.bay.classList.toggle('close', driver);
    this.bay.classList.toggle('locked', !!this.looking);
    this.heading.textContent = name;
    this.blurb.textContent = blurb;
    if (maps) {
      const src = this.hooks.picture(`card-${id}`);
      if (this.photo.getAttribute('src') !== src) { this.photo.src = src; pop(this.photo); }
    } else {
      const view = `${id} ${JSON.stringify(save.look)} ${driver}`;
      if (view !== this.viewNow) {
        const moved = !this.viewNow.startsWith(`${id} `);
        this.viewNow = view;
        this.ride.show(id as CarId, save.look, driver).then(() => { if (moved) pop(this.ride.canvas); }, () => { this.viewNow = ''; });
      }
    }
    const best = save.maps[id as MapId];
    this.best.textContent = this.looking ? 'Locked' : best ? `Best ${best.toLocaleString('en')} m` : 'Never driven';
    const levels = this.looking ? noUpgrades() : currentUpgrades(save);
    const now = maps ? conditionsOf(id as MapId) : statsOf(id as CarId, levels);
    const eye = this.eyeing;
    const then = eye && !maps && levels[eye] < this.cfg.maxLevel ? statsOf(id as CarId, { ...levels, [eye]: levels[eye] + 1 }) : now;
    this.stats.forEach((s, i) => {
      s.name.textContent = (maps ? MAP_STATS : CAR_STATS)[i]!;
      s.bar.style.transform = `scaleX(${now[i]!.toFixed(3)})`;
      s.more.style.transform = `scaleX(${then[i]!.toFixed(3)})`;
    });
  }

  private refresh(): void {
    // Runs once during construction too, before anything is on screen.
    if (!this.drive || this.root.hidden) return;
    const { save } = this;
    this.present();
    this.coins.textContent = save.coins.toLocaleString('en');
    const best = save.maps[save.map];
    this.where.replaceChildren();
    el('b', '', MAP_INFO[save.map][0], this.where);
    el('span', '', best ? `Best ${best.toLocaleString('en')} m` : 'Never driven', this.where);
    this.where.style.setProperty('--view', `url("${this.hooks.picture(`card-${save.map}`)}")`);
    this.where.setAttribute('aria-label', `Road: ${MAP_INFO[save.map][0]}. Change`);
    const levels = currentUpgrades(save), power = (l: UpgradeLevels) => applyLoadout(DEFAULT_TUNING, l, cloneTuning(), save.car);
    const now = power(levels);
    for (const { id, helps, gain } of INFO) {
      const row = this.rows.get(id)!, level = levels[id], cost = upgradeCost(this.cfg, level);
      row.pips.replaceChildren(...Array.from({ length: this.cfg.maxLevel }, (_, i) => el('i', i < level ? 'on' : '')));
      row.pips.setAttribute('aria-label', `Level ${level} of ${this.cfg.maxLevel}`);
      row.gain.textContent = cost === null ? '' : `+${Math.round((gain(power({ ...levels, [id]: level + 1 })) / gain(now) - 1) * 100)}% ${helps}`;
      row.buy.textContent = cost === null ? 'Maxed' : cost.toLocaleString('en');
      row.buy.classList.toggle('maxed', cost === null);
      row.buy.disabled = cost === null || cost > save.coins;
      row.buy.setAttribute('aria-label', cost === null ? `${id} fully upgraded` : `Buy ${id} upgrade for ${cost} coins`);
    }
    for (const { button, on } of this.swatches) button.setAttribute('aria-pressed', String(on()));
    for (const p of this.picks) {
      const owned = p.owned(), chosen = p.chosen();
      p.tile.classList.toggle('chosen', chosen);
      p.tile.classList.toggle('locked', !owned);
      p.tile.classList.toggle('looking', p === this.looking);
      p.button.textContent = chosen ? 'Selected' : owned ? 'Select' : p.price.toLocaleString('en');
      p.button.classList.toggle('maxed', owned);
      p.button.disabled = chosen || (!owned && p.price > save.coins);
      p.button.setAttribute('aria-label', chosen ? `${p.name} is selected` : owned ? `Select ${p.name}` : `Unlock ${p.name} for ${p.price} coins`);
      p.face.setAttribute('aria-label', owned ? `Select ${p.name}` : `Look at ${p.name}`);
    }
  }
}
