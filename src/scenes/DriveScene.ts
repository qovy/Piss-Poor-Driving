import Phaser from 'phaser';
import { PPM } from '../render/units';
import { TUNING, cloneTuning } from '../config/tuning';
import { applyLoadout, buyUpgrade, chooseCar, chooseMap, currentUpgrades } from '../game/Upgrades';
import { Simulation } from '../game/Simulation';
import { InputControls } from '../input/Controls';
import { CarView } from '../render/CarView';
import { Dust } from '../render/Dust';
import { FollowCamera } from '../render/FollowCamera';
import { ForegroundView } from '../render/ForegroundView';
import { PickupView } from '../render/PickupView';
import { TerrainView } from '../render/TerrainView';
import { SaveStore, browserStorage } from '../save/SaveStore';
import { dropOtherMaps, loadPictures, pictureUrl, picturesFor } from '../render/pictures';
import { THEMES } from '../render/themes';
import type { BackdropScene } from './BackdropScene';
import { randomSeed } from '../terrain/noise';
import { DebugPanel } from '../ui/DebugPanel';
import { GameOver } from '../ui/GameOver';
import { Garage } from '../ui/Garage';
import { Hud } from '../ui/Hud';
import { el } from '../ui/dom';
import { Loading } from '../ui/Loading';
import { RotateNotice } from '../ui/RotateNotice';
import { updateReady } from '../pwa/updates';
import { Pedals } from '../ui/Pedals';

/** The tuning panel is for development and playtest builds: add ?debug to the address. */
const SHOW_TUNING = import.meta.env.DEV || import.meta.env.VITE_PLAYTEST === '1' || new URLSearchParams(location.search).has('debug');

/** Connects input, simulation, drawing and UI for a run. Holds no rules itself. */
export class DriveScene extends Phaser.Scene {
  sim!: Simulation;
  private carView!: CarView;
  private foreground!: ForegroundView;
  private dust!: Dust;
  private backdrop!: BackdropScene;
  private pickupView!: PickupView;
  private terrainView!: TerrainView;
  private follow!: FollowCamera;
  private controls!: InputControls;
  private pedals!: Pedals;
  private hud!: Hud;
  private rotate!: RotateNotice;
  private loading!: Loading;
  /** False while a map's pictures load; nothing moves until then. */
  private ready = false;
  private readonly save = new SaveStore(browserStorage(), TUNING.upgrades.maxLevel);
  /** Base tuning plus bought upgrades. This is what the car actually uses. */
  private readonly tuned = cloneTuning();
  private garage!: Garage;
  private bestBefore = 0;
  private over!: GameOver;
  private crashedFor = 0;
  private readonly chassisPose = { x: 0, y: 0, angle: 0 };

  constructor() { super({ key: 'drive', active: true }); }

  create(): void {
    this.backdrop = this.scene.get('backdrop') as BackdropScene;
    const ui = document.getElementById('ui')!;
    ui.style.setProperty('--coin', `url("${pictureUrl('coin')}")`);
    this.controls = new InputControls(window);
    this.hud = new Hud(ui);
    this.pedals = new Pedals(ui, this.controls);
    this.over = new GameOver(ui, () => this.restart(false));
    const { data } = this.save;
    /** Saves straight away whenever a purchase or choice went through. */
    const keep = (done: boolean) => { if (done) this.save.write(); return done; };
    this.garage = new Garage(ui, data, TUNING.upgrades, {
      buyUpgrade: (id) => keep(buyUpgrade(data, id, TUNING.upgrades)),
      chooseCar: (id) => keep(chooseCar(data, id)),
      chooseMap: (id) => keep(chooseMap(data, id)),
      drive: () => this.restart(false),
      picture: (id) => pictureUrl(`card-${id}`),
    });
    const visit = el('button', 'big', 'Garage', this.over.buttons);
    visit.type = 'button';
    visit.addEventListener('click', () => { this.over.hide(); this.garage.open(); });
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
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
    this.rotate = new RotateNotice(ui);
    this.start(this.firstSeed());
  }

  /** ?seed=123 in the address replays a particular road. */
  private firstSeed(): number {
    const s = new URLSearchParams(location.search).get('seed');
    return s !== null && Number.isFinite(Number(s)) ? Number(s) : randomSeed();
  }

  private equip(): void {
    const { data } = this.save;
    applyLoadout(TUNING, currentUpgrades(data), this.tuned, data.car, data.map);
  }

  /** Starts at once if the pictures are already here, or as soon as they are. */
  private start(seed: number): void {
    const { car, map } = this.save.data;
    const names = picturesFor(car, map);
    this.ready = false;
    if (names.every((n) => this.textures.exists(n))) { this.begin(seed); return; }
    this.loading.show();
    loadPictures(this.textures, names).then(() => this.begin(seed), () => this.loading.failed(() => this.start(seed)));
  }

  private begin(seed: number): void {
    this.loading.hide();
    this.equip();
    this.sim = new Simulation(this.tuned, seed);
    const theme = this.save.data.map;
    const groundAt = (x: number) => this.sim.terrain.heightAt(x);
    this.backdrop.setTheme(theme);
    dropOtherMaps(this.textures, theme);
    this.terrainView = new TerrainView(this, theme, seed, this.save.best);
    this.sim.chunks.listen(this.terrainView);
    this.carView = new CarView(this, this.sim.car, this.tuned, this.save.data.car, groundAt);
    this.dust = new Dust(this, this.sim.car, this.tuned.wheels.radius, THEMES[theme].dust);
    this.foreground = new ForegroundView(this, theme, seed, groundAt);
    this.pickupView = new PickupView(this, this.sim.pickups);
    this.follow = new FollowCamera(this.cameras.main, TUNING.camera);
    this.bestBefore = this.save.best;
    this.hud.clearBonuses();
    this.crashedFor = 0;
    this.over.hide();
    this.garage.hide();
    this.ready = true;
  }

  restart(sameRoad: boolean): void {
    if (!this.ready) return;
    // Between runs is the one moment a new version can load unnoticed.
    if (updateReady()) { this.save.write(); location.reload(); return; }
    const seed = sameRoad ? this.sim.seed : randomSeed();
    this.carView.destroy();
    this.terrainView.destroy();
    this.pickupView.destroy();
    this.dust.destroy();
    this.foreground.destroy();
    this.start(seed);
  }

  override update(_time: number, delta: number): void {
    if (!this.ready || this.rotate.showing) return;
    if (updateReady() && !this.sim.fuel.started && !this.garage.visible) { location.reload(); return; }
    const dt = delta / 1000;
    const { sim } = this;
    const alpha = sim.advance(dt, this.controls);
    this.carView.update(alpha);
    const watched = sim.state === 'crashed' ? sim.car.driver.torso : sim.car.chassis;
    const p = watched.pose(alpha, this.chassisPose);
    this.follow.update(dt, {
      x: p.x, y: p.y, topSpeed: this.tuned.engine.topSpeed,
      speedX: sim.state === 'driving' ? sim.car.velocity.x : 0,
      groundAt: (x) => sim.terrain.heightAt(x),
    });
    this.dust.update(dt, sim.state === 'driving' && (this.controls.gas || this.controls.brake));
    const cam = this.cameras.main;
    cam.preRender();
    this.foreground.update(cam);
    this.backdrop.follow(dt, cam.worldView.centerX / PPM, -cam.worldView.centerY / PPM);
    const c = sim.car.position;
    this.pickupView.update(dt, c.x, c.y);
    this.pedals.show(sim.state === 'driving');
    this.react();
    this.hud.show(sim.state === 'driving');
    this.hud.showHint(!sim.fuel.started && sim.state === 'driving');
    this.hud.update({
      distance: sim.distance, best: Math.max(this.bestBefore, Math.floor(sim.distance)),
      coins: this.save.data.coins, fuel: sim.fuel.share, fuelLow: sim.fuel.low,
    });

    if (sim.state !== 'driving') {
      this.crashedFor += dt;
      const wait = sim.state === 'crashed' ? TUNING.ragdoll.showTime : 0;
      if (this.crashedFor > wait && !this.over.visible && !this.garage.visible) {
        this.over.show({
          cause: sim.state, distance: Math.floor(sim.distance), best: this.save.best,
          record: this.save.best > this.bestBefore && this.bestBefore > 0, coins: sim.coins,
        });
      }
    }
  }

  /** Turns what happened in the simulation into money and pop-ups. */
  private react(): void {
    for (const e of this.sim.takeEvents()) {
      if (e.type === 'pickup') this.save.addCoins(e.pickup.value);
      if (e.type === 'stunt') { this.save.addCoins(e.stunt.coins); this.hud.bonus(e.stunt); }
      if (e.type === 'end') { this.save.recordDistance(this.sim.distance); this.save.write(); }
    }
  }
}
