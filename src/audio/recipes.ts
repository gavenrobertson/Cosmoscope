// Designed sound for each body, synthesized with Web Audio (no recordings, nothing to license).
// Each recipe renders offline into a loop with no audible seam: LOOP seconds plus a tail that is crossfaded
// back over the start. Seeded randomness keeps every render of a body identical.
// These are effects designed for Cosmoscope, not recordings or sonified data (docs/plans/arrival-and-life.md).
import type { BodyId } from "../lib/astro";

const LOOP = 16;
const TAIL = 2;

type Rand = () => number;
function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (r: Rand, lo: number, hi: number) => lo + (hi - lo) * r();
const pick = <T,>(r: Rand, xs: T[]) => xs[Math.floor(r() * xs.length)];

/** The tools a recipe draws with, bound to one offline context. */
class Kit {
  readonly white: AudioBuffer;
  readonly pink: AudioBuffer;
  readonly brown: AudioBuffer;
  readonly dry: GainNode;
  readonly wet: GainNode;
  constructor(readonly ctx: OfflineAudioContext, readonly r: Rand, readonly length: number, reverbSeconds: number) {
    const n = Math.ceil(ctx.sampleRate * length);
    this.white = ctx.createBuffer(1, n, ctx.sampleRate);
    this.pink = ctx.createBuffer(1, n, ctx.sampleRate);
    this.brown = ctx.createBuffer(1, n, ctx.sampleRate);
    const w = this.white.getChannelData(0), p = this.pink.getChannelData(0), b = this.brown.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const x = r() * 2 - 1;
      w[i] = x;
      // Paul Kellet's pink filter
      b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759; b2 = 0.969 * b2 + x * 0.153852;
      b3 = 0.8665 * b3 + x * 0.3104856; b4 = 0.55 * b4 + x * 0.5329522; b5 = -0.7616 * b5 - x * 0.016898;
      p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11; b6 = x * 0.115926;
      last = (last + 0.02 * x) / 1.02;
      b[i] = last * 3.5;
    }
    // Master: dry and reverb sends into a gentle compressor.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    comp.connect(ctx.destination);
    this.dry = ctx.createGain(); this.dry.connect(comp);
    this.wet = ctx.createGain();
    const verb = ctx.createConvolver();
    verb.buffer = this.impulse(reverbSeconds);
    this.wet.connect(verb).connect(comp);
  }

  private impulse(seconds: number) {
    const { ctx, r } = this;
    const n = Math.ceil(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (r() * 2 - 1) * Math.pow(1 - i / n, 3);
    }
    return buf;
  }

  /** A gain stage sending to the dry bus and (by `send`) the reverb. */
  bus(level: number, send = 0, pan = 0) {
    const g = this.ctx.createGain(); g.gain.value = level;
    const p = this.ctx.createStereoPanner(); p.pan.value = pan;
    g.connect(p).connect(this.dry);
    if (send) { const s = this.ctx.createGain(); s.gain.value = send; p.connect(s).connect(this.wet); }
    return g;
  }

  /** A noise bed playing for the whole render. */
  noise(kind: "white" | "pink" | "brown", into: AudioNode, offset = 0) {
    const s = this.ctx.createBufferSource();
    s.buffer = this[kind]; s.loop = true; s.connect(into); s.start(0, offset);
    return s;
  }

  filter(type: BiquadFilterType, freq: number, q = 0.707) {
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    return f;
  }

  gain(v: number) { const g = this.ctx.createGain(); g.gain.value = v; return g; }

  /** Slow wobble on a parameter: value ± depth at freq Hz. */
  lfo(param: AudioParam, freq: number, depth: number, type: OscillatorType = "sine") {
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = this.gain(depth); o.connect(g).connect(param); o.start(0);
    return o;
  }

  osc(type: OscillatorType, freq: number) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = freq; return o; }

  /** A short noise event: filtered, enveloped, panned. */
  burst(at: number, dur: number, out: AudioNode, o: { kind?: "white" | "pink" | "brown"; type?: BiquadFilterType; freq: number; q?: number; level: number; attack?: number; pan?: number; to?: number }) {
    const { ctx } = this;
    const s = ctx.createBufferSource(); s.buffer = this[o.kind ?? "white"];
    const f = this.filter(o.type ?? "bandpass", o.freq, o.q ?? 1);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, at + dur);
    const g = this.gain(0); const p = ctx.createStereoPanner(); p.pan.value = o.pan ?? 0;
    const a = o.attack ?? 0.002;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(o.level, at + a);
    g.gain.setTargetAtTime(0, at + a, Math.max(0.001, (dur - a) / 4));
    s.connect(f).connect(g).connect(p).connect(out);
    s.start(at, this.r() * (this.length - dur - 0.1)); s.stop(at + dur + 0.05);
  }

  /** A struck, decaying tone with inharmonic partials (bells, ice, hot metal). */
  ping(at: number, freq: number, decay: number, level: number, out: AudioNode, partials = [1, 2.76, 5.4], pan = 0) {
    const { ctx } = this;
    const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(out);
    partials.forEach((m, i) => {
      const o = this.osc("sine", freq * m);
      const g = this.gain(0);
      const l = level / (i + 1) ** 1.3;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(l, at + 0.004);
      g.gain.setTargetAtTime(0, at + 0.004, decay / (1 + i) / 4);
      o.connect(g).connect(p); o.start(at); o.stop(at + decay + 0.1);
    });
  }

  /** Thunder: a crack, then a rolling low rumble in a few overlapping waves. */
  thunder(at: number, out: AudioNode, level: number, pan = 0) {
    this.burst(at, 0.05, out, { freq: 1800, type: "highpass", level: level * 0.5, pan });
    for (let k = 0; k < 4; k++) {
      const t = at + 0.03 + k * between(this.r, 0.25, 0.7);
      this.burst(t, between(this.r, 2, 3.8), out, { kind: "brown", type: "lowpass", freq: between(this.r, 140, 260), level: level * (1 - k * 0.18), attack: 0.06, pan: pan + between(this.r, -0.2, 0.2) });
    }
  }

  /** Spread `count` events per second over the render with some clumping. */
  times(perSecond: number, from = 0, to = this.length) {
    const out: number[] = [];
    let t = from;
    while (t < to) { t += -Math.log(1 - this.r()) / perSecond; if (t < to) out.push(t); }
    return out;
  }
}

type Recipe = (k: Kit) => void;

const RECIPES: Record<BodyId, Recipe> = {
  // A star burning: deep roar, rolling flames, crackle, flares swelling up.
  Sun(k) {
    const roar = k.bus(0.9, 0.1);
    const lp = k.filter("lowpass", 200); k.noise("brown", lp); lp.connect(roar);
    k.lfo(roar.gain, 0.11, 0.25);
    const flames = k.bus(0.5, 0.25);
    const bp = k.filter("bandpass", 650, 0.8); k.noise("pink", bp); bp.connect(flames);
    k.lfo(bp.frequency, 0.19, 260); k.lfo(flames.gain, 0.31, 0.2);
    const hiss = k.bus(0.12, 0.3, 0.2);
    const bp2 = k.filter("bandpass", 1500, 1.2); k.noise("pink", bp2, 3); bp2.connect(hiss);
    k.lfo(bp2.frequency, 0.37, 500);
    const crackle = k.bus(1, 0.35);
    for (const t of k.times(22)) {
      const big = k.r() < 0.08;
      k.burst(t, big ? 0.02 : between(k.r, 0.002, 0.008), crackle, { type: "highpass", freq: between(k.r, 1200, 4500), level: big ? 0.7 : 0.25 * k.r() ** 2, pan: between(k.r, -0.8, 0.8) });
    }
    const flare = k.bus(0.9, 0.3);
    for (const t of k.times(0.28, 0.5, k.length - 2)) k.burst(t, between(k.r, 1.6, 2.6), flare, { kind: "pink", type: "lowpass", freq: 250, to: 900, level: 0.45, attack: 0.7, pan: between(k.r, -0.5, 0.5) });
    const sub = k.bus(0.06); const o = k.osc("sine", 38); o.connect(sub); o.start(0);
  },

  // Airless and scorched: a thin sizzle, a low drone, and hot rock ticking as it expands.
  Mercury(k) {
    const sizzle = k.bus(0.05, 0.2);
    const hp = k.filter("highpass", 5500); k.noise("white", hp); hp.connect(sizzle);
    k.lfo(sizzle.gain, 0.23, 0.02);
    const drone = k.bus(0.05, 0.3);
    for (const f of [55, 82.6, 110.3]) { const o = k.osc("triangle", f); o.connect(drone); o.start(0); }
    k.lfo(drone.gain, 0.07, 0.025);
    const ticks = k.bus(1, 0.6);
    for (const t of k.times(1.1)) k.ping(t, between(k.r, 900, 2300), between(k.r, 0.15, 0.45), between(k.r, 0.05, 0.16), ticks, [1, 2.76, 5.4], between(k.r, -0.7, 0.7));
    for (const t of k.times(0.15, 1, k.length - 2)) k.burst(t, 0.6, ticks, { kind: "brown", type: "bandpass", freq: 180, to: 120, q: 3, level: 0.5, attack: 0.05 });
  },

  // A crushing atmosphere: heavy wind, acid drizzle hissing, thunder rolling under the clouds.
  Venus(k) {
    const wind = k.bus(0.8, 0.15);
    const lp = k.filter("lowpass", 380); k.noise("brown", lp); lp.connect(wind);
    k.lfo(wind.gain, 0.09, 0.3); k.lfo(lp.frequency, 0.23, 120);
    const rain = k.bus(0.06, 0.2);
    const hp = k.filter("highpass", 3800); k.noise("white", hp); hp.connect(rain);
    k.lfo(rain.gain, 0.17, 0.025);
    const drops = k.bus(1, 0.25);
    for (const t of k.times(40)) k.burst(t, 0.004, drops, { type: "highpass", freq: between(k.r, 3000, 7000), level: 0.04 * k.r(), pan: between(k.r, -1, 1) });
    const sky = k.bus(1, 0.5);
    for (const t of [2.2, 9.6, 14.1]) k.thunder(t + between(k.r, -0.4, 0.4), sky, between(k.r, 0.5, 0.8), between(k.r, -0.5, 0.5));
  },

  // Life: a crowd talking, laughter, a band organ playing a waltz across a fairground, birds.
  Earth(k) {
    const air = k.bus(0.05, 0.1);
    const lp = k.filter("lowpass", 1400); k.noise("pink", lp); lp.connect(air);
    k.lfo(air.gain, 0.13, 0.02);

    // Crowd: voices whose pitch and two formants move syllable by syllable.
    const crowd = k.bus(0.55, 0.45);
    const crowdTone = k.filter("lowpass", 2600); crowdTone.connect(crowd);
    const F1 = [320, 400, 520, 650, 760], F2 = [950, 1150, 1450, 1850, 2250];
    for (let v = 0; v < 14; v++) {
      const female = k.r() < 0.5;
      const base = female ? between(k.r, 175, 240) : between(k.r, 95, 140);
      const src = k.osc("sawtooth", base);
      const f1 = k.filter("bandpass", 500, 7), f2 = k.filter("bandpass", 1500, 9);
      const env = k.gain(0);
      const p = k.ctx.createStereoPanner(); p.pan.value = between(k.r, -0.9, 0.9);
      const level = between(k.r, 0.08, 0.35);
      src.connect(f1).connect(env); src.connect(f2); f2.connect(env); env.connect(p).connect(crowdTone);
      src.start(0);
      let t = between(k.r, 0, 1.5);
      const laughs = k.r() < 0.35;
      while (t < k.length - 0.3) {
        const phraseEnd = t + between(k.r, 0.8, 2.6);
        const laughing = laughs && k.r() < 0.25;
        while (t < phraseEnd && t < k.length - 0.3) {
          const syl = laughing ? between(k.r, 0.09, 0.13) : between(k.r, 0.11, 0.26);
          const pitch = base * (laughing ? 1.35 : between(k.r, 0.88, 1.15));
          src.frequency.setTargetAtTime(pitch, t, 0.03);
          f1.frequency.setTargetAtTime(laughing ? 720 : pick(k.r, F1), t, 0.02);
          f2.frequency.setTargetAtTime(laughing ? 1250 : pick(k.r, F2), t, 0.02);
          env.gain.setTargetAtTime(level, t, 0.012);
          env.gain.setTargetAtTime(0, t + syl * 0.7, 0.025);
          if (!laughing && k.r() < 0.3) k.burst(t, 0.04, crowdTone, { type: "highpass", freq: 3500, level: level * 0.25, pan: p.pan.value });
          t += syl + (laughing ? 0.05 : between(k.r, 0.02, 0.09));
        }
        t += between(k.r, 0.3, 1.8);
      }
    }

    // Band organ: a waltz in C at 135 bpm, 12 bars = 16 s, so it loops on the bar.
    const organ = k.bus(0.16, 0.55, -0.35);
    const organTone = k.filter("lowpass", 2800); organTone.connect(organ);
    const beat = 60 / 135;
    const N: Record<string, number> = { G3: 196, A3: 220, B3: 246.9, C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3 };
    // [note, beats] per bar, 3 beats each
    const tune: [string, number][][] = [
      [["E4", 1], ["G4", 1], ["C5", 1]], [["B4", 2], ["G4", 1]], [["A4", 1], ["C5", 1], ["E5", 1]], [["D5", 3]],
      [["D5", 1], ["C5", 1], ["B4", 1]], [["A4", 2], ["F4", 1]], [["G4", 1], ["E4", 1], ["G4", 1]], [["C5", 3]],
      [["E5", 1], ["D5", 1], ["C5", 1]], [["B4", 1], ["A4", 1], ["G4", 1]], [["F4", 1], ["A4", 1], ["D5", 1]], [["C5", 2], ["G4", 1]],
    ];
    const bass = ["C4", "G3", "A3", "G3", "G3", "A3", "C4", "C4", "C4", "G3", "A3", "C4"];
    const note = (at: number, f: number, dur: number, level: number, type: OscillatorType) => {
      const o = k.osc(type, f); const g = k.gain(0);
      const vib = k.osc("sine", 5.5); const vd = k.gain(f * 0.006);
      vib.connect(vd).connect(o.frequency); vib.start(at); vib.stop(at + dur + 0.05);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + 0.015);
      g.gain.setValueAtTime(level * 0.85, at + dur * 0.8); g.gain.linearRampToValueAtTime(0, at + dur);
      o.connect(g).connect(organTone); o.start(at); o.stop(at + dur + 0.05);
    };
    for (let rep = 0; rep * 12 * 3 * beat < k.length; rep++) {
      tune.forEach((bar, b) => {
        const t0 = (rep * 12 + b) * 3 * beat;
        let t = t0;
        for (const [n, d] of bar) { if (t < k.length) { note(t, N[n], d * beat * 0.92, 0.22, "square"); note(t, N[n] * 2, d * beat * 0.92, 0.06, "triangle"); } t += d * beat; }
        if (t0 < k.length) {
          note(t0, N[bass[b]] / 2, beat * 0.8, 0.3, "triangle");
          for (const off of [1, 2]) note(t0 + off * beat, N[bass[b]], beat * 0.5, 0.1, "square");
        }
      });
    }

    // Birds overhead now and then.
    const birds = k.bus(0.12, 0.3, 0.4);
    for (const t of k.times(0.35, 0.5, k.length - 1)) {
      const n = 2 + Math.floor(k.r() * 4), f = between(k.r, 2600, 3800);
      for (let i = 0; i < n; i++) {
        const at = t + i * 0.12;
        const o = k.osc("sine", f); const g = k.gain(0);
        o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 1.5, at + 0.07);
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.5, at + 0.01); g.gain.setTargetAtTime(0, at + 0.03, 0.02);
        o.connect(g).connect(birds); o.start(at); o.stop(at + 0.15);
      }
    }
  },

  // Thin, cold wind over dust: gusts, an eerie whistle, sand grains ticking.
  Mars(k) {
    const wind = k.bus(0.6, 0.2);
    const bp = k.filter("bandpass", 380, 0.9); k.noise("pink", bp); bp.connect(wind);
    k.lfo(bp.frequency, 0.07, 160); k.lfo(wind.gain, 0.05, 0.25); k.lfo(wind.gain, 0.13, 0.15);
    const low = k.bus(0.35);
    const lp = k.filter("lowpass", 140); k.noise("brown", lp); lp.connect(low);
    k.lfo(low.gain, 0.06, 0.15);
    const whistle = k.bus(0.05, 0.5, -0.3);
    const w = k.filter("bandpass", 950, 14); k.noise("white", w); w.connect(whistle);
    k.lfo(w.frequency, 0.09, 230); k.lfo(whistle.gain, 0.11, 0.035);
    const sand = k.bus(1, 0.15);
    for (const t of k.times(28)) k.burst(t, 0.003, sand, { type: "highpass", freq: 5000, level: 0.05 * k.r(), pan: between(k.r, -1, 1) });
  },

  // A planet-sized storm: deep rumble, roaring wind, lightning, and radio whistlers falling in pitch.
  Jupiter(k) {
    const deep = k.bus(1, 0.1);
    const lp = k.filter("lowpass", 110); k.noise("brown", lp); lp.connect(deep);
    k.lfo(deep.gain, 0.08, 0.3);
    const roar = k.bus(0.3, 0.3);
    const bp = k.filter("bandpass", 320, 0.7); k.noise("pink", bp); bp.connect(roar);
    k.lfo(bp.frequency, 0.15, 120); k.lfo(roar.gain, 0.21, 0.12);
    const sky = k.bus(1, 0.5);
    for (const t of [1.4, 7.8, 12.3]) k.thunder(t + between(k.r, -0.3, 0.3), sky, between(k.r, 0.6, 0.9), between(k.r, -0.6, 0.6));
    const radio = k.bus(0.07, 0.6);
    for (const t of [3.6, 5.1, 10.2, 14.6]) {
      const o = k.osc("sine", 5200); const g = k.gain(0); const d = between(k.r, 1.2, 2);
      o.frequency.setValueAtTime(between(k.r, 4500, 6000), t); o.frequency.exponentialRampToValueAtTime(between(k.r, 600, 900), t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.1); g.gain.setTargetAtTime(0, t + d * 0.6, d / 6);
      o.connect(g).connect(radio); o.start(t); o.stop(t + d + 0.3);
    }
  },

  // Rings of ice: a low hum under chiming, tinkling ice, in D major pentatonic.
  Saturn(k) {
    const bed = k.bus(0.12, 0.3);
    const lp = k.filter("lowpass", 500); k.noise("pink", lp); lp.connect(bed);
    k.lfo(bed.gain, 0.07, 0.05);
    const hum = k.bus(0.05, 0.4);
    for (const f of [48.9, 73.4]) { const o = k.osc("sine", f); o.connect(hum); o.start(0); }
    const chimes = k.bus(0.7, 0.8);
    const notes = [587.3, 659.3, 740, 880, 987.8, 1174.7, 1318.5, 1480, 1760, 1975.5, 2349.3];
    for (const t of k.times(3.2)) k.ping(t, pick(k.r, notes), between(k.r, 1.5, 3.2), between(k.r, 0.03, 0.11), chimes, [1, 2, 3.01], between(k.r, -0.8, 0.8));
    const ice = k.bus(0.5, 0.6);
    for (const t of k.times(6)) k.ping(t, between(k.r, 4000, 8000), 0.08, between(k.r, 0.01, 0.04), ice, [1, 1.5], between(k.r, -1, 1));
  },

  // Cold and strange: a slow glassy chord and a thin icy wind turning over.
  Uranus(k) {
    const pad = k.bus(0.6, 0.7);
    const padTone = k.filter("lowpass", 1800); padTone.connect(pad);
    for (const f of [110, 164.8, 246.9, 370]) for (const det of [-0.4, 0.4]) {
      const o = k.osc("triangle", f + det); const g = k.gain(0.05);
      k.lfo(g.gain, between(k.r, 0.03, 0.09), 0.035);
      o.connect(g).connect(padTone); o.start(0);
    }
    const wind = k.bus(0.12, 0.5, 0.3);
    const bp = k.filter("bandpass", 1100, 12); k.noise("white", bp); bp.connect(wind);
    k.lfo(bp.frequency, 0.05, 450); k.lfo(wind.gain, 0.08, 0.06);
    const creak = k.bus(0.8, 0.7);
    for (const t of k.times(0.4, 0.5, k.length - 2)) k.ping(t, between(k.r, 300, 650), 1.2, 0.05, creak, [1, 1.47, 2.09], between(k.r, -0.6, 0.6));
  },

  // The fastest winds in the solar system: howling, roaring, gusts tearing past.
  Neptune(k) {
    const roar = k.bus(0.7, 0.2);
    const lp = k.filter("lowpass", 260); k.noise("brown", lp); lp.connect(roar);
    k.lfo(roar.gain, 0.21, 0.3); k.lfo(roar.gain, 0.53, 0.15);
    for (const [f, rate, pan] of [[520, 0.31, -0.5], [880, 0.43, 0.5]] as const) {
      const howl = k.bus(0.3, 0.5, pan);
      const bp = k.filter("bandpass", f, 6); k.noise("pink", bp, f / 100); bp.connect(howl);
      k.lfo(bp.frequency, rate, f * 0.45); k.lfo(howl.gain, rate * 0.7, 0.15);
    }
    const gusts = k.bus(0.9, 0.3);
    for (const t of k.times(0.45, 0.3, k.length - 2)) k.burst(t, between(k.r, 1.2, 2), gusts, { kind: "pink", type: "bandpass", freq: 300, to: 1600, q: 1.5, level: 0.4, attack: 0.5, pan: between(k.r, -0.8, 0.8) });
  },
};

const SEED: Record<BodyId, number> = { Sun: 11, Mercury: 23, Venus: 37, Earth: 41, Mars: 53, Jupiter: 67, Saturn: 71, Uranus: 83, Neptune: 97 };

/** Level every loop to the same loudness, under a peak ceiling. */
function normalize(buf: AudioBuffer, targetRms = 0.1, ceiling = 0.9) {
  let sum = 0, peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) for (const x of buf.getChannelData(c)) { sum += x * x; peak = Math.max(peak, Math.abs(x)); }
  const rms = Math.sqrt(sum / (buf.length * buf.numberOfChannels)) || 1;
  const k = Math.min(targetRms / rms, ceiling / (peak || 1));
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= k; }
}

/** Fold the tail over the start with an equal-power crossfade, so the loop has no seam. */
function loopify(ctx: BaseAudioContext, full: AudioBuffer, loop: number, tail: number) {
  const n = Math.round(loop * full.sampleRate), x = Math.round(tail * full.sampleRate);
  const out = ctx.createBuffer(full.numberOfChannels, n, full.sampleRate);
  for (let c = 0; c < full.numberOfChannels; c++) {
    const src = full.getChannelData(c), dst = out.getChannelData(c);
    dst.set(src.subarray(0, n));
    for (let i = 0; i < x; i++) {
      const a = (i / x) * (Math.PI / 2);
      dst[i] = src[i] * Math.sin(a) + src[n + i] * Math.cos(a);
    }
  }
  return out;
}

/** Render a body's loop. Earth's loop is the waltz's 12 bars, so the tune repeats on the bar. */
export async function renderBody(id: BodyId, sampleRate: number): Promise<AudioBuffer> {
  const loop = id === "Earth" ? 12 * 3 * (60 / 135) : LOOP;
  const length = loop + TAIL;
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: Math.ceil(length * sampleRate), sampleRate });
  RECIPES[id](new Kit(ctx, seeded(SEED[id]), length, id === "Saturn" || id === "Uranus" ? 4 : 2.5));
  const full = await ctx.startRendering();
  const out = loopify(ctx, full, loop, TAIL);
  normalize(out);
  return out;
}

/** The fly-in: air rushing past, rising and falling, moving across the stereo field. */
export async function renderWhoosh(sampleRate: number): Promise<AudioBuffer> {
  const length = 1.8;
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: Math.ceil(length * sampleRate), sampleRate });
  const k = new Kit(ctx, seeded(7), length, 1.5);
  const out = k.bus(1, 0.3);
  const p = ctx.createStereoPanner(); p.pan.setValueAtTime(-0.7, 0); p.pan.linearRampToValueAtTime(0.7, 1.4);
  const bp = k.filter("bandpass", 250, 1.4);
  bp.frequency.setValueAtTime(250, 0); bp.frequency.exponentialRampToValueAtTime(2400, 0.7); bp.frequency.exponentialRampToValueAtTime(500, 1.6);
  const g = k.gain(0);
  g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(0.9, 0.65); g.gain.setTargetAtTime(0, 0.75, 0.25);
  k.noise("pink", bp); bp.connect(g).connect(p).connect(out);
  const buf = await ctx.startRendering();
  normalize(buf, 0.12, 0.8);
  return buf;
}
