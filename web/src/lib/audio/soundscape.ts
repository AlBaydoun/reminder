import { audioContext } from './player';

/**
 * Background sound for focus sessions, made on the spot.
 *
 * Nothing is downloaded: every soundscape is noise shaped by filters, with a
 * few small events scheduled at random — a raindrop, a crackle, a bird — so
 * it never loops audibly the way a short recording does. It fades in and out
 * rather than starting and stopping, because a sound that snaps on is the
 * opposite of what you put it on for.
 *
 * An analyser sits on the output, so the little level meter in the focus
 * screen shows what is actually playing, not an animation pretending to.
 */

export const SOUNDSCAPES = ['rain', 'waves', 'brown', 'forest', 'fire'] as const;
export type Soundscape = (typeof SOUNDSCAPES)[number];

const FADE_IN = 1.6;
const FADE_OUT = 0.9;

interface Running {
  kind: Soundscape;
  out: GainNode;
  analyser: AnalyserNode;
  nodes: AudioNode[];
  sources: AudioScheduledSourceNode[];
  timers: number[];
  volume: number;
}

let current: Running | null = null;
const buffers = new WeakMap<BaseAudioContext, { white: AudioBuffer; brown: AudioBuffer }>();

/** Four seconds of white and of brown noise, made once per context and looped. */
function noise(ctx: BaseAudioContext) {
  const cached = buffers.get(ctx);
  if (cached) return cached;
  const length = ctx.sampleRate * 4;
  const white = ctx.createBuffer(2, length, ctx.sampleRate);
  const brown = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const w = white.getChannelData(ch);
    const b = brown.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const r = Math.random() * 2 - 1;
      w[i] = r;
      // Brown noise: white, integrated and kept from drifting off.
      last = (last + 0.02 * r) / 1.02;
      b[i] = last * 3.5;
    }
  }
  const made = { white, brown };
  buffers.set(ctx, made);
  return made;
}

function loop(ctx: AudioContext, buffer: AudioBuffer, run: Running): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  // Start each layer at a different point in the buffer so layers never line up.
  source.start(ctx.currentTime, Math.random() * buffer.duration);
  run.sources.push(source);
  return source;
}

function filter(ctx: AudioContext, type: BiquadFilterType, frequency: number, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = q;
  return f;
}

function gain(ctx: AudioContext, value: number) {
  const g = ctx.createGain();
  g.gain.value = value;
  return g;
}

/** Wire a chain of nodes in order, ending at `to`, and remember them for clean-up. */
function chain(run: Running, nodes: AudioNode[], to: AudioNode) {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
  nodes[nodes.length - 1].connect(to);
  run.nodes.push(...nodes);
}

/** A slow wobble on an AudioParam, around its current value. */
function lfo(ctx: AudioContext, run: Running, target: AudioParam, rate: number, depth: number) {
  const osc = ctx.createOscillator();
  osc.frequency.value = rate;
  const amount = gain(ctx, depth);
  osc.connect(amount);
  amount.connect(target);
  osc.start();
  run.sources.push(osc);
  run.nodes.push(amount);
}

/** Call `fire` at random intervals between `min` and `max` ms until stopped. */
function every(run: Running, min: number, max: number, fire: () => void) {
  const next = () => {
    const id = window.setTimeout(() => {
      if (current !== run) return;
      fire();
      next();
    }, min + Math.random() * (max - min));
    run.timers.push(id);
    if (run.timers.length > 64) run.timers.splice(0, 32);
  };
  next();
}

/** A short burst of filtered noise: a raindrop, a crackle, a pop. */
function burst(ctx: AudioContext, run: Running, options: { type: BiquadFilterType; freq: number; q: number; level: number; length: number; pan?: number }) {
  const { white } = noise(ctx);
  const source = ctx.createBufferSource();
  source.buffer = white;
  const f = filter(ctx, options.type, options.freq, options.q);
  const env = ctx.createGain();
  const t = ctx.currentTime + 0.01;
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(options.level, t + 0.002);
  env.gain.exponentialRampToValueAtTime(0.0001, t + options.length);
  const pan = ctx.createStereoPanner();
  pan.pan.value = options.pan ?? Math.random() * 1.6 - 0.8;
  source.connect(f).connect(env).connect(pan).connect(run.out);
  source.start(t, Math.random() * (white.duration - 0.5));
  source.stop(t + options.length + 0.05);
}

/** A bird: two to four quick upward chirps. */
function chirp(ctx: AudioContext, run: Running) {
  const base = 2200 + Math.random() * 1600;
  const pan = ctx.createStereoPanner();
  pan.pan.value = Math.random() * 1.8 - 0.9;
  pan.connect(run.out);
  const notes = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < notes; i++) {
    const t = ctx.currentTime + 0.02 + i * (0.11 + Math.random() * 0.05);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.3), t + 0.06);
    osc.frequency.exponentialRampToValueAtTime(base * 0.95, t + 0.1);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.035, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.connect(env).connect(pan);
    osc.start(t);
    osc.stop(t + 0.12);
  }
}

const BUILD: Record<Soundscape, (ctx: AudioContext, run: Running) => void> = {
  rain(ctx, run) {
    const { white, brown } = noise(ctx);
    // The hiss of rain on everything, and a low rumble under it.
    chain(run, [loop(ctx, white, run), filter(ctx, 'highpass', 500), filter(ctx, 'lowpass', 7000), gain(ctx, 0.16)], run.out);
    chain(run, [loop(ctx, brown, run), filter(ctx, 'lowpass', 400), gain(ctx, 0.35)], run.out);
    // Individual drops, close by.
    every(run, 30, 140, () =>
      burst(ctx, run, { type: 'bandpass', freq: 2500 + Math.random() * 4000, q: 3, level: 0.04 + Math.random() * 0.08, length: 0.03 }),
    );
  },
  waves(ctx, run) {
    const { brown, white } = noise(ctx);
    // Surf: noise that swells and drains every eleven seconds or so.
    const lowpass = filter(ctx, 'lowpass', 700);
    const swell = gain(ctx, 0.45);
    chain(run, [loop(ctx, brown, run), lowpass, swell], run.out);
    lfo(ctx, run, lowpass.frequency, 0.09, 450);
    lfo(ctx, run, swell.gain, 0.09, 0.3);
    const foamGain = gain(ctx, 0.04);
    chain(run, [loop(ctx, white, run), filter(ctx, 'highpass', 2500), foamGain], run.out);
    lfo(ctx, run, foamGain.gain, 0.09, 0.035);
  },
  brown(ctx, run) {
    const { brown } = noise(ctx);
    chain(run, [loop(ctx, brown, run), filter(ctx, 'lowpass', 520), gain(ctx, 0.6)], run.out);
  },
  forest(ctx, run) {
    const { white } = noise(ctx);
    // Wind in leaves, coming and going, and now and then a bird.
    const band = filter(ctx, 'bandpass', 500, 0.4);
    const wind = gain(ctx, 0.12);
    chain(run, [loop(ctx, white, run), band, wind], run.out);
    lfo(ctx, run, wind.gain, 0.05, 0.06);
    lfo(ctx, run, band.frequency, 0.03, 200);
    every(run, 1800, 6500, () => chirp(ctx, run));
  },
  fire(ctx, run) {
    const { brown } = noise(ctx);
    // The roar, and the crackles and pops of the wood.
    const roar = gain(ctx, 0.4);
    chain(run, [loop(ctx, brown, run), filter(ctx, 'lowpass', 650), roar], run.out);
    lfo(ctx, run, roar.gain, 0.3, 0.08);
    every(run, 25, 260, () =>
      burst(ctx, run, { type: 'highpass', freq: 1500 + Math.random() * 3000, q: 0.8, level: 0.03 + Math.random() * 0.12, length: 0.008 + Math.random() * 0.01 }),
    );
    every(run, 700, 3000, () => burst(ctx, run, { type: 'bandpass', freq: 700 + Math.random() * 500, q: 2, level: 0.25, length: 0.05 }));
  },
};

/** Start a soundscape, fading out whatever was playing. Resolves false where audio is unavailable. */
export async function playSoundscape(kind: Soundscape, volume = 0.6): Promise<boolean> {
  const ctx = audioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') await ctx.resume();
  } catch {
    return false;
  }
  if (current?.kind === kind) {
    setSoundscapeVolume(volume);
    return true;
  }
  stopSoundscape();

  const out = ctx.createGain();
  out.gain.setValueAtTime(0, ctx.currentTime);
  out.gain.linearRampToValueAtTime(volume, ctx.currentTime + FADE_IN);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.8;
  // Steady noise sits high in the default -100…-30 dB window and pins the
  // meter at full; a wider window leaves room to show the volume change.
  analyser.minDecibels = -90;
  analyser.maxDecibels = -10;
  out.connect(analyser);
  analyser.connect(ctx.destination);

  const run: Running = { kind, out, analyser, nodes: [], sources: [], timers: [], volume };
  current = run;
  BUILD[kind](ctx, run);
  return true;
}

export function setSoundscapeVolume(volume: number) {
  const ctx = audioContext();
  if (!ctx || !current) return;
  current.volume = volume;
  current.out.gain.cancelScheduledValues(ctx.currentTime);
  current.out.gain.setTargetAtTime(volume, ctx.currentTime, 0.15);
}

/** Fade out and tear down. Safe to call when nothing is playing. */
export function stopSoundscape() {
  const ctx = audioContext();
  const run = current;
  current = null;
  if (!ctx || !run) return;
  run.timers.forEach((id) => window.clearTimeout(id));
  const end = ctx.currentTime + FADE_OUT;
  run.out.gain.cancelScheduledValues(ctx.currentTime);
  run.out.gain.setValueAtTime(run.out.gain.value, ctx.currentTime);
  run.out.gain.linearRampToValueAtTime(0, end);
  window.setTimeout(() => {
    for (const s of run.sources) {
      try {
        s.stop();
      } catch {
        /* already stopped */
      }
    }
    for (const n of [...run.nodes, run.out, run.analyser]) n.disconnect();
  }, FADE_OUT * 1000 + 100);
}

export const playingSoundscape = (): Soundscape | null => current?.kind ?? null;

/**
 * How loud each of four bands is right now, 0..1 — for the level meter. Zero
 * when nothing plays, so the meter can only move if sound really is coming out.
 */
export function soundscapeLevels(into: Uint8Array<ArrayBuffer> = new Uint8Array(128)): [number, number, number, number] {
  if (!current) return [0, 0, 0, 0];
  current.analyser.getByteFrequencyData(into);
  const bands: [number, number, number, number] = [0, 0, 0, 0];
  const edges = [1, 4, 12, 32, 96];
  for (let b = 0; b < 4; b++) {
    let sum = 0;
    for (let i = edges[b]; i < edges[b + 1]; i++) sum += into[i];
    bands[b] = sum / ((edges[b + 1] - edges[b]) * 255);
  }
  return bands;
}
