import type { Rarity } from '../config/tuning';
import { SPECTACLE } from '../config/tuning';
import { FRAGMENT, VERTEX } from './riftShader';

export type Grand = Exclude<Rarity, 'common'>;
export type Spectacle = (typeof SPECTACLE)[Grand];
/** Everything the picture needs to know about one instant. */
export interface Moment { dark: number; pull: number; hole: number; bolt: number; blast: number; core: number; jet: number; flow: number; shake: number }

const rise = (from: number, to: number, t: number) => { const k = Math.max(0, Math.min(1, (t - from) / (to - from))); return k * k * (3 - 2 * k); };
/** Seconds from the first tug to the bang. */
export const bangAt = (s: Spectacle): number => s.pull + s.hold + s.crush;

/** What it looks like `t` seconds in. A plain sum of the time, so it can be skipped through and tested. */
export function moment(s: Spectacle, t: number): Moment {
  const full = s.pull + s.hold, bang = bangAt(s), since = t - bang, before = Math.min(t, bang), crushed = rise(full, bang, t);
  const flow = before * 0.2 + before * before * 0.16;
  if (since >= 0) return { dark: 1, pull: 0.35, hole: 0, bolt: s.bolts * Math.exp(-since * 0.7), blast: since, core: 0.5 * Math.exp(-since * 3), jet: 0, flow: flow - 2.4 * (1 - Math.exp(-since * 1.3)), shake: Math.exp(-since * 3) };
  return {
    dark: rise(0, s.pull * 0.95, t), pull: rise(0, full, t), blast: -1, flow,
    hole: s.size * (rise(s.pull * 0.3, s.pull, t) + 0.4 * rise(s.pull, full, t)) * (1 - crushed ** 2),
    bolt: s.bolts * rise(s.pull * 0.4, full, t) * (1 - crushed),
    core: (s.size ? 0 : 0.8 * rise(0, full, t)) + crushed * 1.2,
    jet: s.jets * rise(s.pull, s.pull + s.hold * 0.4, t) * (1 - crushed),
    shake: 0.32 * rise(s.pull * 0.3, full, t),
  };
}

const NUMBERS = ['time', 'dark', 'pull', 'hole', 'bolt', 'blast', 'core', 'jet', 'flow', 'seed'] as const;

/** The sky falling in when something rare comes out of a crate. Draws nothing unless it is running. */
export class Rift {
  readonly canvas = document.createElement('canvas');
  private gl: WebGLRenderingContext | null = null;
  private readonly spot: Record<string, WebGLUniformLocation | null> = {};
  private look: Spectacle | null = null;
  private frame = 0;
  private clock = 0;
  private last = 0;
  private seed = 0;
  private scale = 1;
  private slow = 0;
  private struck = 0;
  private hit: (() => void) | null = null;

  constructor(private readonly shaken: HTMLElement, private readonly strike: (strength: number) => void) {
    this.canvas.className = 'rift';
    this.canvas.hidden = true;
  }

  /** Runs up to the bang, then goes on by itself until `stop`. Tells whether there was anything to see. */
  play(look: Spectacle): Promise<boolean> {
    this.stop();
    if (!this.ready()) return Promise.resolve(false);
    this.look = look;
    this.clock = 0; this.last = performance.now(); this.struck = 0; this.slow = 0;
    this.seed = Math.random() * 40;
    this.canvas.hidden = false;
    this.canvas.classList.remove('gone');
    // Soft light needs few pixels, and phones have few to spare.
    const { clientWidth: w, clientHeight: h } = this.canvas;
    this.scale = Math.min(devicePixelRatio, Math.sqrt(SPECTACLE.pixels / (w * h || 1)));
    this.fit();
    this.draw(moment(look, 0));
    this.frame = requestAnimationFrame(this.tick);
    return new Promise((done) => { this.hit = () => done(true); });
  }

  get running(): boolean { return !!this.look; }
  /** Straight to the bang. */
  skip(): void { if (this.look && this.hit) this.clock = bangAt(this.look); }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.look = null;
    this.canvas.hidden = true;
    this.shaken.style.translate = '';
    const hit = this.hit; this.hit = null; hit?.();
  }

  private readonly tick = (now: number): void => {
    const look = this.look;
    if (!look) return;
    const took = (now - this.last) / 1000;
    this.last = now;
    // A hiccup must not swallow half of the show.
    this.clock += Math.min(took, 0.1);
    if (took > 0.03) this.slow++;
    if (this.slow > 10 && this.scale > 0.4) { this.slow = 0; this.scale *= 0.75; this.fit(); }
    const m = moment(look, this.clock);
    this.draw(m);
    const far = m.shake * look.shake * this.canvas.clientHeight, wobble = this.clock * 47;
    this.shaken.style.translate = `${(far * Math.sin(wobble)).toFixed(1)}px ${(far * Math.sin(wobble * 1.31 + 1)).toFixed(1)}px`;
    if (m.bolt > 0.25 && this.clock - this.struck > 0.42) { this.struck = this.clock; this.strike(Math.min(1, m.bolt)); }
    if (m.blast >= 0 && this.hit) { const hit = this.hit; this.hit = null; hit(); }
    this.frame = requestAnimationFrame(this.tick);
  };

  private fit(): void {
    this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * this.scale));
    this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * this.scale));
  }

  private draw(m: Moment): void {
    const { gl, look, spot, canvas } = this;
    if (!gl || !look) return;
    const now = { ...m, time: this.clock + 3, seed: this.seed };
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(spot.size!, canvas.width, canvas.height);
    gl.uniform3f(spot.tone!, look.tone[0], look.tone[1], look.tone[2]);
    gl.uniform3f(spot.hot!, look.hot[0], look.hot[1], look.hot[2]);
    gl.uniform3f(spot.arc!, look.arc[0], look.arc[1], look.arc[2]);
    for (const n of NUMBERS) gl.uniform1f(spot[n]!, now[n]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Made the first time it is needed. Phones without WebGL simply go without. */
  private ready(): boolean {
    if (this.gl && !this.gl.isContextLost()) return true;
    const gl = this.gl = this.canvas.getContext('webgl', { antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    const program = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, code); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.error('The sky would not fall:', gl.getProgramInfoLog(program)); this.gl = null; return false; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'at');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    for (const n of [...NUMBERS, 'size', 'tone', 'hot', 'arc']) this.spot[n] = gl.getUniformLocation(program, n);
    return true;
  }
}

/** Sends a thing round the hole and down it, stretched on the way. The offsets are from the thing to the hole, in the game's own pixels. */
export function swallow(e: Element, dx: number, dy: number, turns: number, delay: number, duration: number): Animation {
  const steps = 16, frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const k = i / steps, left = 1 - k ** 2.6, a = turns * Math.PI * 2 * k ** 1.7, x = dx - (dx * Math.cos(a) - dy * Math.sin(a)) * left, y = dy - (dx * Math.sin(a) + dy * Math.cos(a)) * left;
    frames.push({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(a * 1.4).toFixed(2)}rad) scale(${(left ** 0.6).toFixed(3)}, ${(left ** 0.6 * (1 + k * 0.7)).toFixed(3)})`, opacity: k > 0.96 ? 0 : 1, offset: k });
  }
  return e.animate(frames, { duration, delay, easing: 'linear', fill: 'both' });
}
