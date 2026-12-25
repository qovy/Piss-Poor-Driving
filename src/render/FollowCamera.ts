import type Phaser from 'phaser';
import type { Tuning } from '../config/tuning';
import { PPM, px } from './units';

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** Smoothly follows the car, looking ahead and zooming out with speed. */
export class FollowCamera {
  private x = 0; private y = 0; private lead = 0; private height = 0; private tilt = 0;
  private ready = false;

  constructor(private readonly cam: Phaser.Cameras.Scene2D.Camera, private readonly cfg: Tuning['camera']) {}

  update(dt: number, carX: number, carY: number, groundAhead: number, speedX: number, topSpeed: number): void {
    const c = this.cfg;
    const wantLead = Math.max(-c.maxLookAhead * 0.5, Math.min(c.maxLookAhead, speedX * c.lookAhead));
    const wantHeight = c.viewHeight + c.zoomOutAtSpeed * Math.min(1.2, Math.abs(speedX) / topSpeed);
    const wantTilt = Math.max(-c.maxGroundLook, Math.min(c.maxGroundLook, (groundAhead - carY) * c.groundLookShare));
    if (!this.ready) { this.ready = true; this.y = carY; this.height = wantHeight; }
    this.lead += (wantLead - this.lead) * ease(c.leadSpeed, dt);
    this.tilt += (wantTilt - this.tilt) * ease(c.tiltSpeed, dt);
    this.height += (wantHeight - this.height) * ease(c.zoomSpeed, dt);
    // X follows exactly so the car never judders; Y is softened over bumps.
    this.x = carX + this.lead;
    this.y += (carY - this.y) * ease(c.followSpeed, dt);

    const { width, height } = this.cam;
    const tall = Math.max(this.height, (c.minViewWidth * height) / width);
    const zoom = height / px(tall);
    this.cam.setZoom(zoom);
    const viewW = width / zoom / PPM;
    const cx = this.x + viewW * (0.5 - c.carScreenX);
    const cy = this.y + this.tilt + tall * (c.carScreenY - 0.5);
    this.cam.centerOn(px(cx), px(-cy));
  }
}
