import Phaser from 'phaser';
import { PPM } from '../render/units';
import { TUNING, cloneTuning } from '../config/tuning';
import { applyLoadout, buyBoost, buyUpgrade, chooseCar, chooseMap, currentUpgrades, policeTuning } from '../game/Upgrades';
import { Jobs, type JobKind } from '../game/Jobs';
import { medalPay, medalsFor } from '../game/Medals';
import { Simulation } from '../game/Simulation';
import { InputControls } from '../input/Controls';
import { CarView } from '../render/CarView';
import { DamageView } from '../render/DamageView';
import { Dust } from '../render/Dust';
import { FollowCamera } from '../render/FollowCamera';
import { ForegroundView } from '../render/ForegroundView';
import { HazardView } from '../render/HazardView';
import { PoliceView } from '../render/PoliceView';
import { PickupView } from '../render/PickupView';
import { TerrainView } from '../render/TerrainView';
import { SaveStore, boostsOf, browserStorage, styleOf } from '../save/SaveStore';
import { preloadPlayCar } from '../render/carArt';
import { dress } from '../render/driverLook';
import { dropOtherMaps, loadPictures, pictureUrl, picturesFor } from '../render/pictures';
import { THEMES } from '../render/themes';
import type { BackdropScene } from './BackdropScene';
import type { StuntKind } from '../game/Stunts';
import { randomSeed } from '../terrain/noise';
import { DebugPanel } from '../ui/DebugPanel';
import { GameOver } from '../ui/GameOver';
import { Garage } from '../ui/Garage';
import { Hud, type Mark } from '../ui/Hud';
import { el } from '../ui/dom';
import { MAP_INFO, MEDALS, MEDAL_NAMES, nextUnlock } from '../ui/names';
import { PauseMenu } from '../ui/PauseMenu';
import { Loading } from '../ui/Loading';
import { updateReady } from '../pwa/updates';
import { Pedals } from '../ui/Pedals';
import { SoundSwitch } from '../ui/SoundButton';
import { Sound } from '../audio/Sound';
import { DriveSounds } from '../audio/DriveSounds';

/** The tuning panel is for development and playtest builds: add ?debug to the address. */
const SHOW_TUNING = import.meta.env.DEV || import.meta.env.VITE_PLAYTEST === '1' || new URLSearchParams(location.search).has('debug');

/** People who asked for less motion get no camera shake. */
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

const RESUME = 'piss-poor-driving.resume';
/** Reloading for an update mid-game must land back on the road, not in the garage. */
function leaveResume(chase: boolean): void { try { sessionStorage.setItem(RESUME, chase ? 'chase' : 'drive'); } catch { /* Storage is blocked: the garage it is. */ } }
function takeResume(): string | null {
  try { const on = sessionStorage.getItem(RESUME); sessionStorage.removeItem(RESUME); return on; } catch { return null; }
}

const STUNT_JOBS: Partial<Record<StuntKind, JobKind>> = { flip: 'flips', air: 'air', perfect: 'perfect', wheelie: 'wheelie', close: 'close', cop: 'cops', escape: 'escapes' };

/** Connects input, simulation, drawing and UI for a run. Holds no rules itself. */
export class DriveScene extends Phaser.Scene {
  sim!: Simulation;
  private carView!: CarView;
  private foreground!: ForegroundView;
  private dust!: Dust;
  private damage!: DamageView;
  private backdrop!: BackdropScene;
  private pickupView!: PickupView;
  private policeView: PoliceView | null = null;
  private terrainView!: TerrainView;
  private hazardView!: HazardView;
  private follow!: FollowCamera;
  private controls!: InputControls;
  private pedals!: Pedals;
  private hud!: Hud;
  private loading!: Loading;
  private pause!: PauseMenu;
  /** False while a map's pictures load; nothing moves until then. */
  private ready = false;
  /** Set when a run was asked for, so the garage closes once the road is ready. */
  private leaving = false;
  /** Whether this run, and the next, has the police behind it. */
  private chasing = false;
  private readonly save = new SaveStore(browserStorage(), TUNING.upgrades.maxLevel, TUNING.boosts.maxLevel);
  /** Base tuning plus bought upgrades. This is what the car actually uses. */
  private readonly tuned = cloneTuning();
  /** The same for the police car. */
  private readonly policeTuned = cloneTuning();
  private readonly speaker = new Sound(TUNING.sound, this.save.data.sound);
  private sounds!: DriveSounds;
  private garage!: Garage;
  private bestBefore = 0;
  private readonly jobs = new Jobs(this.save.data.jobs, TUNING.jobs);
  /** Coins from jobs and medals this run. */
  private bonuses = 0;
  private medals = 0;
  private canCount = 0;
  private travelled = 0;
  private over!: GameOver;
  private wasNitro = false;
  private crashedFor = 0;
  private readonly chassisPose = { x: 0, y: 0, angle: 0 };

  constructor() { super({ key: 'drive', active: true }); }

  create(): void {
    this.backdrop = this.scene.get('backdrop') as BackdropScene;
    const ui = document.getElementById('ui')!;
    ui.style.setProperty('--coin', `url("${pictureUrl('coin')}")`);
    ui.style.setProperty('--garage', `url("${pictureUrl('garage')}")`);
    ui.style.setProperty('--dial', `url("${pictureUrl('dial')}")`);
    ui.style.setProperty('--logo', `url("${pictureUrl('logo')}")`);
    this.controls = new InputControls(window);
    this.hud = new Hud(ui, () => this.setPaused(true), (down) => { this.controls.touch.nitro = down; });
    this.pedals = new Pedals(ui, this.controls);
    this.over = new GameOver(ui, () => this.restart(false), (goal) => { visit(); this.garage.offer(goal.tab, goal.id); }, pictureUrl);
    const { data } = this.save;
    /** Saves straight away whenever a purchase or choice went through. */
    let purse = 0;
    const keep = (done: boolean) => { if (done) this.save.write(); if (data.coins < purse) this.speaker.play('buy', 0.6); return done; };
    const soundSwitch = new SoundSwitch(data.sound, (on) => { this.speaker.enabled = data.sound = on; this.save.write(); });
    // Before the button's own action, so that a purchase can be told from a look around.
    ui.addEventListener('click', (e) => {
      purse = data.coins;
      if (e.target instanceof Element && e.target.closest('button:not(.pedal)')) this.speaker.play('click', 0.35);
    }, true);
    this.garage = new Garage(ui, data, TUNING, {
      buyUpgrade: (id) => keep(buyUpgrade(data, id, TUNING.upgrades)),
      buyBoost: (id) => keep(buyBoost(data, id, TUNING.boosts)),
      chooseCar: (id) => keep(chooseCar(data, id)),
      chooseMap: (id) => keep(chooseMap(data, id)),
      changeLook: () => this.save.write(),
      changeStyle: (car, style) => { data.custom[car] = style; this.save.write(); },
      changePedals: (pedals) => { data.pedals = pedals; this.pedals.applyStyle(pedals); this.save.write(); },
      drive: (chase) => { this.chasing = chase; this.restart(false); },
      picture: pictureUrl,
      soundSwitch,
    });
    const visit = () => { this.retire(); this.over.hide(); this.pause.hide(); this.hud.show(false); this.pedals.show(false); this.jobs.begin(); this.garage.open(); };
    const button = el('button', 'big', 'Garage', this.over.buttons);
    button.type = 'button';
    button.addEventListener('click', visit);
    this.pause = new PauseMenu(ui, { resume: () => this.setPaused(false), restart: () => this.restart(false), garage: visit, soundSwitch });
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'KeyM') { soundSwitch.toggle(); return; }
      if (e.code === 'Escape' && this.garage.visible) { this.garage.back(); return; }
      if (e.code === 'Escape' || e.code === 'KeyP') { this.setPaused(!this.pause.visible); return; }
      const confirm = (this.over.visible || this.garage.visible) && !(e.target instanceof HTMLButtonElement) && (e.code === 'Enter' || e.code === 'Space');
      if (e.code === 'KeyR' || confirm) { e.preventDefault(); this.restart(false); }
    });
    if (SHOW_TUNING) new DebugPanel(ui, TUNING, {
      changed: () => { this.equip(); if (this.ready) this.sim.applyTuning(); },
      restart: (same) => this.restart(same),
    });
    // Never lose coins to a closed tab.
    window.addEventListener('pagehide', () => this.save.write());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save.write(); });
    this.loading = new Loading(ui);
    const query = new URLSearchParams(location.search), resume = takeResume();
    this.chasing = resume ? resume === 'chase' : query.has('chase');
    this.start(this.firstSeed());
    // The game opens in the garage. ?play goes straight to the road, and ?chase with it brings the police.
    if (!query.has('play') && !resume) visit();
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.ready && this.sim.fuel.started) this.setPaused(true); });
  }

  private setPaused(on: boolean): void {
    if (!on) this.pause.hide();
    else if (this.ready && this.sim.state === 'driving' && !this.garage.visible) this.pause.show(`${Math.floor(this.sim.distance).toLocaleString('en')} m and ${this.sim.coins.toLocaleString('en')} coins so far`, this.jobs.views);
  }

  /** Leaving a run early still counts the distance. */
  private retire(): void {
    if (!this.ready || this.garage.visible) return;
    this.save.recordDistance(this.sim.distance, this.chasing);
    this.save.write();
  }

  /** ?seed=123 in the address replays a particular road. */
  private firstSeed(): number {
    const s = new URLSearchParams(location.search).get('seed');
    return s !== null && Number.isFinite(Number(s)) ? Number(s) : randomSeed();
  }

  private equip(): void {
    const { data } = this.save;
    applyLoadout(TUNING, currentUpgrades(data), this.tuned, data.car, data.map);
    policeTuning(TUNING, this.tuned, this.policeTuned, data.map);
    this.pedals.applyStyle(data.pedals);
  }

  /** Starts at once if the pictures are already here, or as soon as they are. */
  private start(seed: number): void {
    const { car, map, look } = this.save.data;
    const names = picturesFor(car, map, look, this.chasing);
    this.ready = false;
    const go = () => {
      if (names.every((n) => this.textures.exists(n))) { this.begin(seed); return; }
      this.loading.show(MAP_INFO[map][0], pictureUrl(`card-${map}`));
      loadPictures(this.textures, names).then(() => this.begin(seed), () => this.loading.failed(() => this.start(seed)));
    };
    // Paint masks come alongside the pictures; if one will not load, the car simply keeps its stock paint.
    preloadPlayCar(car, styleOf(this.save.data, car)).then(go, go);
  }

  private begin(seed: number): void {
    this.loading.hide();
    this.equip();
    const { car, look } = this.save.data;
    dress(this.textures, look);
    this.pedals.fit(car);
    this.sim = new Simulation(this.tuned, seed, boostsOf(this.save.data, car), this.chasing ? this.policeTuned : null);
    const theme = this.save.data.map;
    const groundAt = (x: number) => this.sim.terrain.surfaceAt(x);
    this.backdrop.setTheme(theme);
    dropOtherMaps(this.textures, theme);
    this.terrainView = new TerrainView(this, theme, seed, this.save.best(this.chasing), this.sim.terrain);
    this.hazardView = new HazardView(this, this.sim.hazards, theme, this.tuned.world.gravity);
    this.sim.chunks.listen(this.terrainView);
    this.carView = new CarView(this, this.sim.car, this.tuned, car, { ...look }, groundAt, styleOf(this.save.data, car));
    this.policeView = this.sim.police && new PoliceView(this, this.sim.police, this.policeTuned, groundAt, CALM);
    this.dust = new Dust(this, this.sim.car, this.tuned.wheels.radius, THEMES[theme].dust);
    this.damage = new DamageView(this, this.sim.car, this.tuned);
    this.foreground = new ForegroundView(this, theme, seed, groundAt);
    this.pickupView = new PickupView(this, this.sim.pickups);
    this.sounds = new DriveSounds(this.speaker, this.sim, this.tuned, (strength) => this.damage.backfire(strength));
    this.follow = new FollowCamera(this.cameras.main, TUNING.camera);
    this.bestBefore = this.save.best(this.chasing);
    this.hud.begin(this.bestBefore, this.sim.tuning.engine.topSpeed);
    this.jobs.begin();
    this.bonuses = this.canCount = this.travelled = 0;
    this.medals = medalsFor(this.save.best(), TUNING.medals);
    this.crashedFor = 0;
    this.over.hide();
    this.pause.hide();
    if (this.leaving) this.garage.hide();
    this.leaving = false;
    this.ready = true;
  }

  restart(sameRoad: boolean): void {
    if (!this.ready) return;
    this.retire();
    this.leaving = true;
    // Between runs is the one moment a new version can load unnoticed.
    if (updateReady()) { this.save.write(); leaveResume(this.chasing); location.reload(); return; }
    const seed = sameRoad || !this.sim.fuel.started ? this.sim.seed : randomSeed();
    this.carView.destroy();
    this.policeView?.destroy();
    this.terrainView.destroy();
    this.pickupView.destroy();
    this.hazardView.destroy();
    this.dust.destroy();
    this.damage.destroy();
    this.foreground.destroy();
    this.start(seed);
  }

  override update(_time: number, delta: number): void {
    this.speaker.prepare();
    if (!this.ready || this.pause.visible || this.garage.visible) { this.speaker.quiet(); return; }
    if (updateReady() && !this.sim.fuel.started && !this.garage.visible) { leaveResume(this.chasing); location.reload(); return; }
    const dt = delta / 1000;
    const { sim } = this;
    const alpha = sim.advance(dt, this.controls);
    this.carView.update(alpha);
    this.policeView?.update(dt, alpha);
    this.hazardView.update(alpha);
    const watched = sim.state === 'crashed' ? sim.car.driver.torso : sim.car.chassis;
    const p = watched.pose(alpha, this.chassisPose);
    if (!CALM) this.follow.jolt(sim.car.shock);
    this.follow.update(dt, {
      x: p.x, y: p.y, topSpeed: this.tuned.engine.topSpeed,
      speedX: sim.state === 'driving' ? sim.car.velocity.x : 0,
      groundAt: (x) => sim.terrain.surfaceAt(x),
      chased: sim.state !== 'crashed' && sim.police !== null && sim.police.gap < TUNING.chase.farBehind,
      rush: sim.nitroActive && !CALM,
    });
    this.damage.update(dt, alpha);
    if (sim.nitroActive && !this.wasNitro) { this.damage.launch(); if (!CALM) this.follow.jolt(TUNING.camera.rushJolt); }
    this.wasNitro = sim.nitroActive;
    if (sim.nitroActive) this.damage.nitro(dt, CALM);
    this.sounds.update(dt, this.controls);
    sim.car.shock = 0;
    this.dust.update(dt, sim.state === 'driving' && (this.controls.gas || this.controls.brake));
    const cam = this.cameras.main;
    cam.preRender();
    this.foreground.update(cam);
    this.backdrop.follow(dt, cam.worldView.centerX / PPM, -cam.worldView.centerY / PPM);
    this.pickupView.update(dt);
    this.pedals.show(sim.state === 'driving', !sim.fuel.started);
    this.react();
    this.work();
    this.hud.show(sim.state === 'driving');
    this.hud.update({
      distance: sim.distance, best: Math.max(this.bestBefore, Math.floor(sim.distance)),
      coins: this.save.data.coins, fuel: sim.fuel.share, fuelLow: sim.fuel.low,
      speed: sim.car.forwardSpeed, combo: sim.stunts.combo, comboLeft: sim.stunts.left / this.tuned.stunts.comboTime, nextCan: sim.pickups.nextCan(sim.car.position.x), mark: this.nextMark(),
    });
    this.hud.updatePolice(sim.police ? sim.police.gap : null, sim.police?.grip ?? 0);
    this.hud.updateNitro(sim.nitroLevel, sim.nitroCharge, sim.nitroActive);

    if (sim.state !== 'driving') {
      this.crashedFor += dt;
      const wait = sim.state === 'crashed' ? TUNING.ragdoll.showTime : sim.state === 'busted' ? TUNING.chase.showTime : 0, best = this.save.best(this.chasing);
      if (this.crashedFor > wait && !this.over.visible && !this.garage.visible) {
        if (best > this.bestBefore && this.bestBefore > 0) this.speaker.play('record', 0.5);
        this.over.show({
          chase: this.chasing, cause: sim.state, culprit: sim.culprit, distance: Math.floor(sim.distance), best,
          record: best > this.bestBefore && this.bestBefore > 0, found: sim.coins - sim.trickCoins, tricks: sim.trickCoins, bonuses: this.bonuses,
          combo: sim.bestCombo, jobs: this.jobs.views, goal: nextUnlock(this.save.data),
        });
      }
    }
  }

  /** What to drive for: the next medal, or the best run once every medal is won. The police are enough of a reason by themselves. */
  private nextMark(): Mark | null {
    if (this.chasing) return null;
    const { at } = TUNING.medals, next = at[this.medals];
    if (next !== undefined) return { at: next, from: at[this.medals - 1] ?? 0, kind: MEDALS[this.medals]!, name: `to ${MEDALS[this.medals]}` };
    return this.sim.distance < this.bestBefore ? { at: this.bestBefore, from: 0, kind: 'flag', name: 'to your best' } : null;
  }

  /** Jobs and medals that go by distance. */
  private work(): void {
    const { sim } = this;
    if (sim.state !== 'driving') return;
    if (sim.distance > this.travelled) { this.job('distance', sim.distance); this.job('total', sim.distance - this.travelled); this.travelled = sim.distance; }
    // Medals are for the open road. A chase keeps its own records.
    if (this.chasing || medalsFor(sim.distance, TUNING.medals) <= this.medals) return;
    // Kept at once, so that a medal is never paid for twice.
    this.save.recordDistance(sim.distance);
    this.reward(MEDAL_NAMES[this.medals]!, medalPay(this.medals++, TUNING.medals, this.tuned.coins.value / TUNING.coins.value));
  }

  private job(kind: JobKind, amount: number): void { for (const done of this.jobs.note(kind, amount)) this.reward(done.text, done.pay); }

  private reward(words: string, coins: number): void {
    this.save.addCoins(coins);
    this.bonuses += coins;
    this.hud.reward(words, coins);
    this.speaker.play('job', 0.5);
    this.save.write();
  }

  /** Turns what happened in the simulation into money and pop-ups. */
  private react(): void {
    for (const e of this.sim.takeEvents()) {
      this.sounds.heard(e);
      if (e.type === 'pickup') { this.save.addCoins(e.pickup.value); this.hud.picked(e.pickup.kind); if (e.pickup.kind === 'coin') this.job('coins', 1); else this.job('cans', ++this.canCount); }
      if (e.type === 'stunt') { this.save.addCoins(e.stunt.coins); this.hud.bonus(e.stunt); const job = STUNT_JOBS[e.stunt.kind]; if (job) this.job(job, e.stunt.amount); this.job('combo', e.stunt.combo); }
      if (e.type === 'gadget') { if (e.gadget === 'spring') this.hazardView.used(this.sim.car.position.x); if (e.gadget === 'boost' && !CALM) this.follow.jolt(3); }
      if (e.type === 'end') { this.save.recordDistance(this.sim.distance, this.chasing); this.save.write(); }
    }
  }
}
