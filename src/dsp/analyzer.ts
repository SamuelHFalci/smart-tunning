import { FFT } from './fft';

export type AnalysisMode = 'drum' | 'lug';

export interface Peak {
  freq: number;
  db: number;
}

export interface AnalysisResult {
  mode: AnalysisMode;
  pitch: number;
  peaks: Peak[];
  /** Espectro para exibição: dB relativo ao pico (-60..0), pontos em escala log. */
  spectrum: Float32Array;
  spectrumRange: [number, number];
  snr: number;
}

export interface AnalyzeOptions {
  mode: AnalysisMode;
  /** Faixa esperada da nota (modo tambor). */
  range?: [number, number];
  /** Mediana das afinações já medidas (modo equalizar). */
  reference?: number;
}

const DISPLAY_POINTS = 180;

/**
 * Identifica a nota de uma batida de tambor.
 *
 * 1. Pula o ataque (ruidoso e com a nota ainda "descendo").
 * 2. Espectro de alta resolução da parte que decai (zero-padding para 2^17).
 * 3. Escolhe o pico mais grave relevante dentro da faixa esperada.
 * 4. Confere a janela inicial: se havia um modo fundamental (0,1) que já morreu,
 *    ~1,5–1,75x abaixo do pico escolhido, usa ele (comum em pele simples).
 */
export class DrumAnalyzer {
  private readonly late = new FFT(17);
  private readonly early = new FFT(15);

  constructor(readonly sampleRate: number) {}

  analyze(x: Float32Array, onset: number, opts: AnalyzeOptions): AnalysisResult | null {
    const sr = this.sampleRate;
    const drum = opts.mode === 'drum';
    const skip = Math.round((drum ? 0.04 : 0.015) * sr);
    const len = Math.round((drum ? 0.8 : 0.4) * sr);
    const start = onset + skip;
    const end = Math.min(x.length, start + len, start + this.late.n);
    if (end - start < 0.1 * sr) return null;

    const db = spectrumDb(x.subarray(start, end), this.late);
    const binHz = sr / this.late.n;
    const [fmin, fmax] = drum ? [30, 1200] : [50, 2000];
    const { peaks, median } = findPeaks(db, binHz, fmin, fmax, 30);
    if (!peaks.length) return null;
    const top = peaks[0].db;
    const snr = top - median;
    if (snr < 10) return null;

    let pitch: number;
    if (drum) {
      let cands = peaks.filter((p) => p.db >= top - 15);
      if (opts.range) {
        const lo = opts.range[0] * 0.75;
        const hi = opts.range[1] * 1.25;
        const inRange = cands.filter((p) => p.freq >= lo && p.freq <= hi);
        if (inRange.length) cands = inRange;
      }
      pitch = cands.reduce((a, b) => (b.freq < a.freq ? b : a)).freq;
      pitch = this.checkEarlyFundamental(x, onset, pitch, fmin, fmax, opts.range);
    } else {
      // Perto do parafuso vários modos soam com volume parecido, e "o mais forte"
      // muda a cada batida. Regra estável: o pico mais grave relevante na faixa.
      let cands = peaks.filter((p) => p.db >= top - 12);
      if (opts.range) {
        const [lo, hi] = opts.range;
        const inRange = cands.filter((p) => p.freq >= lo * 0.8 && p.freq <= hi * 1.25);
        if (inRange.length) cands = inRange;
      }
      pitch = cands.reduce((a, b) => (b.freq < a.freq ? b : a)).freq;
      // Depois do primeiro ponto medido, segue o mesmo modo nos outros pontos.
      const ref = opts.reference;
      if (ref) {
        const near = peaks.filter((p) => Math.abs(p.freq / ref - 1) < 0.08 && p.db >= top - 20);
        if (near.length) {
          pitch = near.reduce((a, b) => (Math.abs(b.freq - ref) < Math.abs(a.freq - ref) ? b : a)).freq;
        }
      }
    }

    return {
      mode: opts.mode,
      pitch,
      peaks,
      snr,
      spectrum: displaySpectrum(db, binHz, fmin, fmax, top),
      spectrumRange: [fmin, fmax],
    };
  }

  private checkEarlyFundamental(
    x: Float32Array,
    onset: number,
    pitch: number,
    fmin: number,
    fmax: number,
    range?: [number, number],
  ): number {
    const sr = this.sampleRate;
    const s = onset + Math.round(0.015 * sr);
    const e = Math.min(x.length, onset + Math.round(0.15 * sr));
    if (e - s < 0.05 * sr) return pitch;
    const db = spectrumDb(x.subarray(s, e), this.early);
    const { peaks } = findPeaks(db, sr / this.early.n, fmin, fmax, 20);
    if (!peaks.length) return pitch;
    const top = peaks[0].db;
    let sub = peaks.filter((p) => {
      const r = pitch / p.freq;
      return r >= 1.45 && r <= 1.75 && p.db >= top - 15;
    });
    if (range) sub = sub.filter((p) => p.freq >= range[0] * 0.75 && p.freq <= range[1] * 1.25);
    if (!sub.length) return pitch;
    const f01 = sub.reduce((a, b) => (b.db > a.db ? b : a)).freq;
    // Mede a razão entre os dois modos na mesma janela e aplica ao pico estável,
    // descontando a subida de nota do início da batida.
    const f11early = peaks.reduce((a, b) =>
      Math.abs(b.freq - pitch) < Math.abs(a.freq - pitch) ? b : a,
    ).freq;
    return Math.abs(f11early / pitch - 1) < 0.08 ? (pitch * f01) / f11early : f01;
  }
}

function spectrumDb(seg: Float32Array, fft: FFT): Float64Array {
  const n = seg.length;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += seg[i];
  mean /= n;
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const hann = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    w[i] = (seg[i] - mean) * hann;
  }
  return fft.magnitudesDb(w);
}

export function findPeaks(
  db: Float64Array,
  binHz: number,
  fmin: number,
  fmax: number,
  floorDb: number,
  maxPeaks = 12,
  minSepHz = 3,
): { peaks: Peak[]; median: number } {
  const lo = Math.max(1, Math.floor(fmin / binHz));
  const hi = Math.min(db.length - 2, Math.floor(fmax / binHz));
  let top = -Infinity;
  for (let i = lo; i < hi; i++) if (db[i] > top) top = db[i];

  const band = Array.from(db.subarray(lo, hi)).sort((a, b) => a - b);
  const median = band[Math.floor(band.length / 2)] ?? -Infinity;

  const raw: Peak[] = [];
  for (let i = lo + 1; i < hi - 1; i++) {
    const b = db[i];
    if (b > db[i - 1] && b >= db[i + 1] && b > top - floorDb) {
      const a = db[i - 1];
      const c = db[i + 1];
      const den = a - 2 * b + c;
      const p = den !== 0 ? (0.5 * (a - c)) / den : 0; // interpolação parabólica
      raw.push({ freq: (i + p) * binHz, db: b - 0.25 * (a - c) * p });
    }
  }
  raw.sort((p, q) => q.db - p.db);
  const peaks: Peak[] = [];
  for (const p of raw) {
    if (peaks.every((k) => Math.abs(k.freq - p.freq) >= minSepHz)) peaks.push(p);
    if (peaks.length >= maxPeaks) break;
  }
  return { peaks, median };
}

function displaySpectrum(db: Float64Array, binHz: number, fmin: number, fmax: number, top: number) {
  const out = new Float32Array(DISPLAY_POINTS);
  const ratio = fmax / fmin;
  for (let k = 0; k < DISPLAY_POINTS; k++) {
    const f0 = fmin * Math.pow(ratio, k / DISPLAY_POINTS);
    const f1 = fmin * Math.pow(ratio, (k + 1) / DISPLAY_POINTS);
    let m = -Infinity;
    for (let i = Math.floor(f0 / binHz); i <= Math.ceil(f1 / binHz); i++) if (db[i] > m) m = db[i];
    out[k] = Math.max(-60, Math.min(0, m - top));
  }
  return out;
}
