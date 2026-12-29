import type Phaser from 'phaser';
import type { Tuning } from '../config/tuning';
import { PPM, px } from './units';

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const clamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));

export interface CameraTarget {
  x: number; y: number; speedX: number; topSpeed: number;
  groundAt(x: number): number;
  /** Something behind the car is worth seeing. */
  chased?: boolean;
  /** Nitro is burning: the car surges ahead of the camera. */
  rush?: boolean;
}

/**
 * Smoothly follows the car up close, but always keeps the car and the road it
 * is about to land on inside the picture, zooming out as far as that needs.
 */
export class FollowCamera {
  private place: number; private y = 0; private lead = 0; private height = 0;
  private ready = false;
  private shaking = 0; private clock = 0;

  constructor(private readonly cam: Phaser.Cameras.Scene2D.Camera, private readonly cfg: Tuning['camera']) { this.place = cfg.carScreenX; }

  /** How far down the road must stay visible at this speed. */
  static lookDistance(cfg: Tuning['camera'], speedX: number): number {
    return cfg.roadLook + cfg.roadLookPerSpeed * Math.abs(speedX);
  }

  /** A hard knock, in m/s. */
  jolt(speed: number): void { this.shaking = Math.min(this.cfg.maxShake, Math.max(this.shaking, speed * this.cfg.shake)); }

  update(dt: number, t: CameraTarget): void {
    const c = this.cfg;
    let low = t.y - c.carMargin, high = t.y + c.carMargin;
    const look = FollowCamera.lookDistance(c, t.speedX) * (t.speedX < -1 ? -1 : 1);
    for (let i = 0; i <= 8; i++) {
      const g = t.groundAt(t.x + (look * i) / 8);
      low = Math.min(low, g - c.roadMargin);
      high = Math.max(high, g + c.roadMargin);
    }

    this.place += ((t.chased ? c.chasedScreenX : c.carScreenX) + (t.rush ? c.rushAhead : 0) - this.place) * ease(c.placeSpeed, dt);
    const { width, height } = this.cam;
    const cruise = c.viewHeight + c.zoomOutAtSpeed * Math.min(1.2, Math.abs(t.speedX) / t.topSpeed) + (t.rush ? c.rushZoom : 0);
    // Upright phones are capped, or the car would shrink to a dot.
    const shape = Math.min(0.8, height / width);
    const needed = Math.max((high - low) / (1 - c.dashboard), ((Math.abs(look) + 1) / (1 - this.place)) * shape);
    const wantHeight = Math.max(cruise, needed, (c.minViewWidth * height) / width);
    const wantLead = clamp(t.speedX * c.lookAhead, -c.maxLookAhead / 2, c.maxLookAhead);
    if (!this.ready) { this.height = wantHeight; this.y = t.y; }
    // Zooming out is quick and never too late; zooming back in is lazy.
    this.height += (wantHeight - this.height) * ease(wantHeight > this.height ? c.zoomOutSpeed : c.zoomInSpeed, dt);
    this.height = Math.max(this.height, needed);
    this.lead += (wantLead - this.lead) * ease(c.leadSpeed, dt);

    const half = this.height / 2;
    low -= this.height * c.dashboard; // The road stays clear of the dials.
    const wantY = clamp(t.y + this.height * (c.carScreenY - 0.5), high - half, low + half);
    this.y += (wantY - this.y) * (this.ready ? ease(c.followSpeed, dt) : 1);
    this.y = clamp(this.y, high - half, low + half);
    this.ready = true;

    const zoom = height / px(this.height);
    this.cam.setZoom(zoom);
    // X follows exactly so the car never judders.
    const cx = t.x + this.lead + (width / zoom / PPM) * (0.5 - this.place);
    this.shaking *= Math.exp(-this.cfg.shakeSettle * dt);
    this.clock += dt;
    this.cam.centerOn(px(cx + this.shaking * Math.sin(this.clock * 71)), px(-this.y + this.shaking * Math.sin(this.clock * 93)));
  }
}
