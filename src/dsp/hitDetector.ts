export interface HitCapture {
  samples: Float32Array;
  onset: number;
}

/**
 * Detecta batidas pelo salto de energia (RMS em blocos de 256 amostras)
 * em relação ao nível recente, e captura um trecho após cada batida.
 */
export class HitDetector {
  captureSeconds = 0.9;
  minRms = 0.01;
  ratio = 6;

  private readonly hop = 256;
  private readonly preRollLen: number;
  private pending: number[] = [];
  private preRoll: number[] = [];
  private floor = 0;
  private warm: number;
  private capturing = false;
  private capture: number[] = [];
  private captureOnset = 0;
  private refractory = 0;

  constructor(readonly sampleRate: number) {
    this.preRollLen = Math.round(0.03 * sampleRate);
    this.warm = Math.round(0.3 * sampleRate);
  }

  feed(samples: Float32Array): HitCapture[] {
    for (let i = 0; i < samples.length; i++) this.pending.push(samples[i]);
    const out: HitCapture[] = [];
    let idx = 0;
    while (this.pending.length - idx >= this.hop) {
      const hit = this.process(this.pending.slice(idx, idx + this.hop));
      if (hit) out.push(hit);
      idx += this.hop;
    }
    this.pending = this.pending.slice(idx);
    return out;
  }

  private process(b: number[]): HitCapture | null {
    let s = 0;
    let peak = 0;
    for (const v of b) {
      s += v * v;
      const a = Math.abs(v);
      if (a > peak) peak = a;
    }
    const rms = Math.sqrt(s / b.length);
    const result = this.step(b, rms, peak);
    this.preRoll.push(...b);
    if (this.preRoll.length > this.preRollLen) {
      this.preRoll.splice(0, this.preRoll.length - this.preRollLen);
    }
    return result;
  }

  private step(b: number[], rms: number, peak: number): HitCapture | null {
    if (this.warm > 0) {
      this.warm -= this.hop;
      this.floor = this.floor === 0 ? rms : 0.8 * this.floor + 0.2 * rms;
      return null;
    }
    if (this.capturing) {
      this.capture.push(...b);
      this.floor = 0.7 * this.floor + 0.3 * rms; // acompanha o decaimento
      if (this.capture.length >= this.captureOnset + this.captureSeconds * this.sampleRate) {
        this.capturing = false;
        this.refractory = Math.round(0.15 * this.sampleRate);
        const hit = { samples: Float32Array.from(this.capture), onset: this.captureOnset };
        this.capture = [];
        return hit;
      }
      return null;
    }
    if (this.refractory > 0) {
      this.refractory -= this.hop;
      this.floor = 0.7 * this.floor + 0.3 * rms;
      return null;
    }
    if (rms > Math.max(this.floor * this.ratio, this.minRms)) {
      let first = b.findIndex((v) => Math.abs(v) >= 0.3 * peak);
      if (first < 0) first = 0;
      this.capture = [...this.preRoll, ...b];
      this.captureOnset = this.preRoll.length + first;
      this.capturing = true;
      return null;
    }
    this.floor = 0.95 * this.floor + 0.05 * rms;
    return null;
  }
}
