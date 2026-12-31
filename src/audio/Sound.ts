import type { Tuning } from '../config/tuning';
import { ENGINE_HZ, LAYER_SPEEDS, RATE, SOUNDS, engine, engineLayer, layerSpeeds, type Layer, type SoundName } from './synth';

/** Something that plays all the time, turned up and down. */
class Loop {
  private source: AudioBufferSourceNode | null = null;
  private readonly gain: GainNode;
  private readonly filter: BiquadFilterNode;
  private readonly now: Record<'gain' | 'pitch' | 'tone', number> = { gain: 0, pitch: 1, tone: 9000 };

  constructor(private readonly ctx: AudioContext, out: AudioNode, buffer: AudioBuffer, pitch = 1) {
    this.now.pitch = pitch;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = this.now.tone;
    this.filter.connect(this.gain).connect(out);
    this.play(buffer);
  }

  play(buffer: AudioBuffer): void {
    this.source?.stop();
    this.source?.disconnect();
    this.source = this.ctx.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.source.playbackRate.value = this.now.pitch;
    this.source.connect(this.filter);
    this.source.start();
  }

  stop(): void { this.source?.stop(); this.source?.disconnect(); this.gain.disconnect(); }

  /** For layers that must keep step with each other: no change of pitch is too small. */
  follow(gain: number, pitch: number, tone: number, when: number): void {
    this.move('gain', gain, this.gain.gain, 0.002);
    this.source!.playbackRate.setTargetAtTime(pitch, when, 0.035);
    this.move('tone', tone, this.filter.frequency, 20);
  }

  set(gain: number, pitch = 1, tone = 9000): void {
    this.move('gain', gain, this.gain.gain, 0.002);
    this.move('pitch', pitch, this.source!.playbackRate, 0.004);
    this.move('tone', tone, this.filter.frequency, 20);
  }

  /** Changes too small to hear are not worth a message to the audio thread. */
  private move(key: 'gain' | 'pitch' | 'tone', to: number, param: AudioParam, least: number): void {
    if (Math.abs(to - this.now[key]) < least && !(to === 0 && this.now[key] !== 0)) return;
    this.now[key] = to;
    param.setTargetAtTime(to, this.ctx.currentTime, 0.035);
  }
}

export type LoopName = 'engine' | 'wind' | 'roll' | 'skid' | 'gravel' | 'scrape' | 'fire' | 'spool' | 'siren';
const LOOPS: readonly LoopName[] = ['wind', 'roll', 'skid', 'gravel', 'scrape', 'fire', 'spool', 'siren'];

/**
 * The game's loudspeaker. Browsers allow no sound before the first tap or key,
 * so nothing exists until then, and every call is safe to make regardless.
 */
export class Sound {
  /** How often each sound has been played. For the browser tests. */
  readonly played: Partial<Record<SoundName, number>> = {};
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private readonly queue = Object.keys(SOUNDS) as SoundName[];
  private readonly loops = new Map<LoopName, Loop>();
  private readonly last = new Map<SoundName, number>();
  private voice: Tuning['voice'] | null = null;
  private silent = true;
  /** A layered engine: all layers turn together, and only the nearest are heard. */
  private layers: Array<{ loop: Loop; hz: number; load: 0 | 1 }> = [];
  /** Layers still to be made, one per frame. */
  private wanted: Array<() => Layer> = [];
  private made: Layer[] = [];

  constructor(private readonly volume: Tuning['sound'], private on: boolean) {
    const wake = () => this.wake();
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(type, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) void this.ctx?.suspend(); else this.wake(); });
  }

  get enabled(): boolean { return this.on; }
  set enabled(on: boolean) {
    this.on = on;
    if (on) this.wake();
    else void this.ctx?.suspend();
  }

  private wake(): void {
    if (!this.on || document.hidden) return;
    if (!this.ctx) {
      if (!globalThis.AudioContext) return;
      try { this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
      this.out = this.ctx.createGain();
      this.out.gain.value = this.volume.master;
      // Keeps a pile-up from crackling on small speakers.
      const squeeze = this.ctx.createDynamicsCompressor();
      squeeze.threshold.value = -14;
      squeeze.ratio.value = 6;
      this.out.connect(squeeze).connect(this.ctx.destination);
    }
    // iPhones also stop it for phone calls.
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => { /* The next tap tries again. */ });
  }

  private wrap(samples: Float32Array): AudioBuffer {
    const b = this.ctx!.createBuffer(1, samples.length, RATE);
    b.getChannelData(0).set(samples);
    return b;
  }

  private buffer(name: SoundName): AudioBuffer {
    let b = this.buffers.get(name);
    if (!b) this.buffers.set(name, b = this.wrap(SOUNDS[name]()));
    return b;
  }

  /** Call every frame. Makes one sound at a time, so that no frame waits for all of them. */
  prepare(): void {
    if (!this.ctx) return;
    const layer = this.wanted.shift();
    if (layer) { this.made.push(layer()); if (!this.wanted.length) this.assemble(); return; }
    const next = this.queue.pop();
    if (next) this.buffer(next);
  }

  /** A sound comes at most every `gap` seconds, however often it is asked for. Gives back a way to cut it short. */
  play(name: SoundName, gain = 1, pitch = 1, gap = 0.05): (() => void) | undefined {
    const { ctx } = this;
    if (!ctx || !this.on || ctx.state !== 'running' || ctx.currentTime - (this.last.get(name) ?? -1) < gap) return undefined;
    this.last.set(name, ctx.currentTime);
    this.played[name] = (this.played[name] ?? 0) + 1;
    const source = ctx.createBufferSource(), g = ctx.createGain();
    source.buffer = this.buffer(name);
    source.playbackRate.value = pitch;
    g.gain.value = gain * this.volume.effects;
    source.connect(g).connect(this.out!);
    source.onended = () => g.disconnect();
    source.start();
    return () => { g.gain.setTargetAtTime(0, ctx.currentTime, 0.02); source.stop(ctx.currentTime + 0.12); };
  }

  /** Fits the engine of the car being driven. */
  fit(voice: Tuning['voice']): void {
    const v = this.voice, same = v && (Object.keys(voice) as Array<keyof typeof voice>).every((k) => v[k] === voice[k]);
    if (!this.ctx || same) return;
    this.voice = { ...voice };
    for (const l of this.layers) l.loop.stop();
    this.layers = [];
    this.made = [];
    this.wanted = voice.layered ? ([0, 1] as const).flatMap((load) => layerSpeeds(voice).map((hz) => () => engineLayer(this.voice!, hz, load))) : [];
    // Also stands in for the layers until they are ready.
    const b = this.wrap(engine(voice)), old = this.loops.get('engine');
    if (old) old.play(b); else this.loops.set('engine', new Loop(this.ctx, this.out!, b));
  }

  set(name: LoopName, gain: number, pitch = 1, tone = 9000): void {
    if (!this.ctx) return;
    if (this.loops.size < LOOPS.length) for (const n of LOOPS) if (!this.loops.has(n)) this.loops.set(n, new Loop(this.ctx, this.out!, this.buffer(n as SoundName)));
    this.loops.get(name)?.set(gain * (name === 'engine' ? this.volume.engine : this.volume.road), pitch, tone);
    if (gain > 0) this.silent = false;
  }

  /** Starts every layer at the same moment and the same engine speed, so that their strokes line up for good. */
  private assemble(): void {
    const start = this.voice!.idle;
    this.layers = this.made.map((l) => ({ hz: l.hz, load: l.load, loop: new Loop(this.ctx!, this.out!, this.wrap(l.samples), start / l.hz) }));
    this.made = [];
  }

  /** Engine speed as strokes per second. load: 0 = off the gas, 1 = flat out. */
  rev(gain: number, hz: number, tone: number, load: number): void {
    this.set('engine', this.layers.length ? 0 : gain, hz / ENGINE_HZ, tone);
    if (!this.layers.length) return;
    if (gain > 0) this.silent = false;
    const speeds = this.layers.slice(0, LAYER_SPEEDS).map((l) => l.hz), at = Math.max(0, Math.min(1, Math.log(hz / speeds[0]!) / Math.log(speeds.at(-1)! / speeds[0]!))) * (LAYER_SPEEDS - 1), now = this.ctx!.currentTime;
    this.layers.forEach((l, i) => {
      const near = Math.max(0, 1 - Math.abs((i % LAYER_SPEEDS) - at));
      l.loop.follow(gain * this.volume.engine * near * (l.load ? load : 1 - load), hz / l.hz, tone, now);
    });
  }

  /** Stops everything that plays all the time: paused, or in the garage. */
  quiet(): void {
    if (this.silent) return;
    for (const l of this.loops.values()) l.set(0);
    for (const l of this.layers) l.loop.set(0);
    this.silent = true;
  }
}
