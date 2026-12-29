import type { Look } from '../config/looks';
import { DEFAULT_TUNING, cloneTuning, type CarId } from '../config/tuning';
import { defaultStyle, type CarStyle } from '../config/customise';
import { applyLoadout } from '../game/Upgrades';
import { noUpgrades } from '../save/SaveStore';
import { bendArm, grip, shoulder, type Point } from './arms';
import { CAR_LOOKS } from './cars';
import { BOLT_PX, boltOnCanvas, drawWheel, loadPicture, styledBig } from './carArt';
import { hatPicture, partPicture, tinted, type DriverPart } from './driverLook';

/** Size in metres and density of the big-<car> pictures: chassis in the middle, wheels on the bottom edge. */
const WIDE = 3.9, HIGH = 3.2, CAR_PPM = 230, DRIVER_PPM = 460;
/** Width in metres shown when looking at the driver. */
const CLOSE = 1.75;

/** Draws a car with the player's driver at the wheel. Drawn once per change, never per frame. */
export class Portrait {
  private turn = 0;
  constructor(readonly canvas: HTMLCanvasElement, private readonly url: (name: string) => string) {
    canvas.width = WIDE * CAR_PPM; canvas.height = HIGH * CAR_PPM;
  }

  async show(car: CarId, look: Look, close: boolean, style: CarStyle = defaultStyle()): Promise<void> {
    const turn = ++this.turn;
    const get = (name: string) => loadPicture(this.url(`big-${name}`));
    const part = async (p: DriverPart) => { const n = partPicture(p, look); return tinted(...await Promise.all([get(n), get(`${n}-mask`)]), look); };
    const hat = hatPicture(look);
    const roofed = CAR_LOOKS[car].roof && !close; // Off while picking clothes, so the driver can be seen.
    const raw = await Promise.all([get(`${car}-back`), get(`${car}-front`), part('torso'), part('head'), part('upperArm'), part('foreArm'), hat ? get(hat) : null, roofed ? get(`${car}-roof-back`) : null, roofed ? get(`${car}-roof`) : null]);
    const [backRaw, frontRaw, torso, head, upper, fore, cap, roofBackRaw, roofRaw] = raw;

    const t = applyLoadout(DEFAULT_TUNING, noUpgrades(), cloneTuning(), car), d = t.driver;
    const big = CAR_LOOKS[car].big ?? 1;
    // Where the chassis middle is in a big picture: the pictures are 230 px per metre and the frame is big metres wide.
    const imgW = backRaw.naturalWidth, imgH = backRaw.naturalHeight;
    const middle = { ppm: CAR_PPM, x: imgW / 2, y: imgH / 2 + (HIGH * big / 2 - (t.wheels.radius - t.wheels.y)) * CAR_PPM };
    const [back, front, roofBack, roof] = await Promise.all([
      styledBig(car, 'back', backRaw, style, middle), styledBig(car, 'front', frontRaw, style, middle),
      roofBackRaw ? styledBig(car, 'roof-back', roofBackRaw, style, middle) : null, roofRaw ? styledBig(car, 'roof', roofRaw, style, middle) : null,
    ]);
    if (turn !== this.turn) return; // Something else was picked meanwhile.

    const pen = this.canvas.getContext('2d')!, w = this.canvas.width, h = this.canvas.height;
    const fit = CAR_LOOKS[car];
    const left = style.spoiler === 'stock' ? 0 : -fit.tail.x + 0.72 * fit.mount;
    const right = style.bumper === 'stock' ? 0 : fit.nose.x + 0.5 * fit.mount;
    const k = close ? w / CLOSE : w / Math.max(WIDE * big, 2 * left, 2 * right);
    /** The chassis middle on the canvas. */
    const at = close ? { x: w / 2 - (d.seatX + 0.08) * k, y: h * 0.5 + (d.seatY + 0.62) * k } : { x: w / 2, y: h - (t.wheels.radius - t.wheels.y) * k };
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, w, h);
    pen.imageSmoothingQuality = 'high';
    const put = (img: HTMLImageElement | HTMLCanvasElement, ppm: number, p: Point, angle = 0, size = 1) => {
      pen.setTransform(k * size / ppm, 0, 0, k * size / ppm, at.x + p.x * k, at.y - p.y * k);
      pen.rotate(-angle);
      pen.drawImage(img, -img.width / 2, -img.height / 2);
      pen.setTransform(1, 0, 0, 1, 0, 0);
    };
    const body = { x: 0, y: HIGH * big / 2 - (t.wheels.radius - t.wheels.y) };
    const chest = { x: d.seatX, y: d.seatY + d.torsoLength / 2 }, face = { x: d.seatX, y: d.seatY + d.torsoLength + d.neckLength };
    const arm = (i: number) => {
      const s = shoulder(i, d.torsoLength), from = { x: chest.x + s.x, y: chest.y + s.y };
      const { elbow, hand } = bendArm(from, grip(i, CAR_LOOKS[car].hands), t.ragdoll.armLength);
      const bone = (img: HTMLCanvasElement, a: Point, b: Point) => put(img, DRIVER_PPM, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2);
      bone(upper, from, elbow); bone(fore, elbow, hand);
    };
    put(back, CAR_PPM, body);
    if (roofBack) put(roofBack, CAR_PPM, body);
    arm(0);
    const size = d.headRadius / DEFAULT_TUNING.driver.headRadius;
    put(torso, DRIVER_PPM, chest, 0, d.torsoLength / DEFAULT_TUNING.driver.torsoLength); put(head, DRIVER_PPM, face, 0, size);
    if (cap) put(cap, DRIVER_PPM, face, 0, size);
    arm(1);
    if (roof) put(roof, CAR_PPM, body);
    put(front, CAR_PPM, body);

    // Player wheels, then bolt-ons, in front of the finished car.
    if (style.wheel !== 'stock' || style.tyre !== 'stock') {
      for (const x of [t.wheels.rearX, t.wheels.frontX]) drawWheel(pen, at.x + x * k, at.y - t.wheels.y * k, t.wheels.radius * k, style.wheel, style.tyre, fit.trim, true);
    }
    const bolt = (kind: 'bumper' | 'spoiler', id: typeof style.bumper | typeof style.spoiler, anchor: { x: number; y: number }) => {
      const c = boltOnCanvas(kind, id, car);
      if (!c) return;
      const s = k / 100; // Sprites are drawn at 100 px per metre.
      pen.drawImage(c, at.x + anchor.x * k - BOLT_PX / 2 * s, at.y - anchor.y * k - BOLT_PX / 2 * s, BOLT_PX * s, BOLT_PX * s);
    };
    bolt('spoiler', style.spoiler, CAR_LOOKS[car].tail);
    bolt('bumper', style.bumper, CAR_LOOKS[car].nose);
    this.canvas.dataset.shown = `${car} ${Object.values(look).join(' ')}${close ? ' close' : ''}`;
  }
}
