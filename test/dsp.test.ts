import { describe, expect, it } from 'vitest';
import { DrumAnalyzer } from '../src/dsp/analyzer';
import { FFT } from '../src/dsp/fft';
import { HitDetector } from '../src/dsp/hitDetector';
import { centsBetween } from '../src/dsp/notes';

const SR = 48000;
const RATIOS = [1, 1.593, 2.136, 2.296, 2.653, 2.918];

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  const u = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const gauss = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
  return { u, gauss };
}

interface DrumOpts {
  amps?: number[];
  taus?: number[];
  glide?: number;
  twoHead?: number;
  noise?: number;
  hpf?: number;
  seed?: number;
  dur?: number;
}

/** Tambor sintético: modos de membrana, subida de nota no ataque, ruído e HPF do microfone. */
function drum(f0: number, o: DrumOpts = {}): Float32Array {
  const amps = o.amps ?? [1, 0.6, 0.4, 0.3, 0.2, 0.15];
  const taus = o.taus ?? [0.5, 0.25, 0.2, 0.18, 0.12, 0.1];
  const glide = o.glide ?? 0.04;
  const r = rng(o.seed ?? 1);
  const n = Math.round((o.dur ?? 1.6) * SR);
  const pre = Math.round(0.4 * SR);
  const out = new Float32Array(pre + n);
  const phases = RATIOS.map(() => r.u() * 6);
  const ph = new Array(RATIOS.length).fill(0);
  let ph2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const g = 1 + glide * Math.exp(-t / 0.06);
    let v = 0;
    for (let k = 0; k < RATIOS.length; k++) {
      ph[k] += (2 * Math.PI * f0 * RATIOS[k] * g) / SR;
      v += amps[k] * Math.exp(-t / taus[k]) * Math.sin(ph[k] + phases[k]);
    }
    if (o.twoHead) {
      ph2 += (2 * Math.PI * f0 * (1 + o.twoHead) * g) / SR;
      v += 0.5 * Math.exp(-t / 0.35) * Math.sin(ph2);
    }
    v += r.gauss() * Math.exp(-t / 0.01) * 0.8;
    out[pre + i] = v * 0.3;
  }
  const noise = o.noise ?? 0.003;
  for (let i = 0; i < out.length; i++) out[i] += r.gauss() * noise;
  if (o.hpf) {
    // biquad passa-altas (RBJ), Q = 0,707
    const w = (2 * Math.PI * o.hpf) / SR;
    const alpha = Math.sin(w) / (2 * Math.SQRT1_2);
    const c = Math.cos(w);
    const a0 = 1 + alpha;
    const b0 = (1 + c) / 2 / a0, b1 = -(1 + c) / a0, b2 = b0;
    const a1 = (-2 * c) / a0, a2 = (1 - alpha) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < out.length; i++) {
      const x = out[i];
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      out[i] = y;
    }
  }
  return out;
}

/** Simula o microfone entregando blocos de 128 amostras. */
function detect(sig: Float32Array, captureSeconds = 0.9) {
  const d = new HitDetector(SR);
  d.captureSeconds = captureSeconds;
  const hits = [];
  for (let i = 0; i < sig.length; i += 128) hits.push(...d.feed(sig.subarray(i, i + 128)));
  return hits;
}

function measure(sig: Float32Array, range?: [number, number]) {
  const hits = detect(sig);
  expect(hits.length).toBeGreaterThan(0);
  const r = new DrumAnalyzer(SR).analyze(hits[0].samples, hits[0].onset, { mode: 'drum', range });
  expect(r).not.toBeNull();
  return r!.pitch;
}

describe('FFT', () => {
  it('acha a frequência de uma senoide', () => {
    const fft = new FFT(12);
    const x = new Float64Array(4096).map((_, i) => Math.sin((2 * Math.PI * 100 * i) / 4096));
    const db = fft.magnitudesDb(x);
    let best = 0;
    for (let i = 1; i < db.length; i++) if (db[i] > db[best]) best = i;
    expect(best).toBe(100);
  });
});

describe('afinação de tambor', () => {
  const cases: [string, number, Float32Array, [number, number]][] = [
    ['tom 12" 150 Hz', 150, drum(150), [140, 235]],
    ['tom com 2 peles', 150, drum(150, { twoHead: 0.04 }), [140, 235]],
    ['surdo 16" 95 Hz', 95, drum(95, { taus: [0.7, 0.3, 0.2, 0.2, 0.1, 0.1] }), [80, 140]],
    ['bumbo 22" 55 Hz com graves cortados pelo mic', 55,
      drum(55, { hpf: 80, taus: [0.3, 0.15, 0.1, 0.1, 0.08, 0.08] }), [45, 70]],
    ['caixa 14" 300 Hz com ruído', 300, drum(300, { noise: 0.02, taus: [0.25, 0.15, 0.1, 0.1, 0.08, 0.08] }), [180, 380]],
    ['pele simples (fundamental curta)', 200,
      drum(200, { amps: [0.5, 1, 0.5, 0.3, 0.2, 0.1], taus: [0.08, 0.4, 0.2, 0.2, 0.1, 0.1] }), [170, 280]],
    ['caixa reggae 480 Hz', 480, drum(480), [180, 380]],
  ];
  for (const [name, f, sig, range] of cases) {
    it(name, () => {
      expect(Math.abs(centsBetween(measure(sig, range), f))).toBeLessThan(10);
    });
  }

  it('casos aleatórios (60)', () => {
    const r = rng(7);
    let misses = 0;
    for (let k = 0; k < 60; k++) {
      const f = 50 + r.u() * 450;
      const range: [number, number] = [f / (1.05 + r.u() * 0.55), f * (1.05 + r.u() * 0.55)];
      const sig = drum(f, {
        glide: r.u() * 0.06,
        twoHead: [0, 0.03, 0.06][Math.floor(r.u() * 3)],
        noise: 0.001 + r.u() * 0.019,
        hpf: f < 90 ? 80 : undefined,
        seed: k + 10,
      });
      if (Math.abs(centsBetween(measure(sig, range), f)) > 20) misses++;
    }
    expect(misses).toBe(0);
  });

  it('silêncio e ruído não disparam batida', () => {
    const r = rng(3);
    const sig = new Float32Array(SR * 3).map(() => r.gauss() * 0.01);
    expect(detect(sig)).toHaveLength(0);
  });
});

describe('equalizar afinadores', () => {
  it('mede cada ponto com precisão', () => {
    const an = new DrumAnalyzer(SR);
    const measured: number[] = [];
    [400, 404, 392, 401, 420, 398].forEach((f, i) => {
      const sig = drum(f, {
        dur: 0.8, amps: [0.3, 1, 0.4, 0.3, 0.2, 0.1], taus: [0.05, 0.2, 0.1, 0.1, 0.05, 0.05], glide: 0.01, seed: i + 1,
      });
      const h = detect(sig, 0.45)[0];
      const sorted = [...measured].sort((a, b) => a - b);
      const ref = sorted.length ? sorted[Math.floor(sorted.length / 2)] : undefined;
      const p = an.analyze(h.samples, h.onset, { mode: 'lug', reference: ref })!.pitch;
      measured.push(p);
      expect(Math.abs(centsBetween(p, f * 1.593))).toBeLessThan(5);
    });
  });
});

describe('leitura estável perto do parafuso', () => {
  it('mesma nota em batidas com modos de volume parecido', () => {
    const an = new DrumAnalyzer(SR);
    const r = rng(42);
    const f = 160; // tom 12"
    const readings: number[] = [];
    for (let k = 0; k < 12; k++) {
      // cada batida acerta um ponto um pouco diferente: volumes dos modos variam
      const amps = [0.05 + r.u() * 0.2, 0.6 + r.u() * 0.4, 0.6 + r.u() * 0.4, 0.5 + r.u() * 0.5, 0.3 + r.u() * 0.4, 0.2 + r.u() * 0.3];
      const sig = drum(f, { dur: 0.8, amps, taus: [0.05, 0.25, 0.2, 0.18, 0.1, 0.08], glide: 0.01, noise: 0.004, seed: 100 + k });
      const h = detect(sig, 0.45)[0];
      readings.push(an.analyze(h.samples, h.onset, { mode: 'lug', range: [140 * 0.9, 235 * 1.8] })!.pitch);
    }
    const spread = centsBetween(Math.max(...readings), Math.min(...readings));
    expect(spread).toBeLessThan(10);
  });

  it('stableReading só confirma quando duas batidas concordam', async () => {
    const { stableReading } = await import('../src/dsp/stable');
    expect(stableReading([200])!.stable).toBe(false);
    expect(stableReading([200, 260])!.stable).toBe(false);
    const r = stableReading([200, 260, 201])!;
    expect(r.stable).toBe(true);
    expect(Math.abs(r.value - 200.5)).toBeLessThan(1);
  });
});
