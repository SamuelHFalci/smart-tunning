/** FFT radix-2 iterativa com tabelas pré-calculadas. Retorna magnitude em dB. */
export class FFT {
  readonly n: number;
  private readonly cos: Float64Array;
  private readonly sin: Float64Array;
  private readonly rev: Uint32Array;
  private readonly re: Float64Array;
  private readonly im: Float64Array;

  constructor(log2n: number) {
    const n = 1 << log2n;
    this.n = n;
    this.cos = new Float64Array(n / 2);
    this.sin = new Float64Array(n / 2);
    for (let k = 0; k < n / 2; k++) {
      this.cos[k] = Math.cos((-2 * Math.PI * k) / n);
      this.sin[k] = Math.sin((-2 * Math.PI * k) / n);
    }
    this.rev = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      let r = 0;
      let x = i;
      for (let b = 0; b < log2n; b++) {
        r = (r << 1) | (x & 1);
        x >>= 1;
      }
      this.rev[i] = r;
    }
    this.re = new Float64Array(n);
    this.im = new Float64Array(n);
  }

  /** `input.length` <= n; o resto é preenchido com zeros. Retorna n/2+1 valores em dB. */
  magnitudesDb(input: ArrayLike<number>): Float64Array {
    const { n, re, im, rev, cos, sin } = this;
    re.fill(0);
    im.fill(0);
    const len = Math.min(input.length, n);
    for (let i = 0; i < len; i++) re[rev[i]] = input[i];

    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1;
      const step = n / size;
      for (let start = 0; start < n; start += size) {
        for (let k = 0; k < half; k++) {
          const a = start + k;
          const b = a + half;
          const wr = cos[k * step];
          const wi = sin[k * step];
          const tr = re[b] * wr - im[b] * wi;
          const ti = re[b] * wi + im[b] * wr;
          re[b] = re[a] - tr;
          im[b] = im[a] - ti;
          re[a] += tr;
          im[a] += ti;
        }
      }
    }

    const out = new Float64Array(n / 2 + 1);
    for (let i = 0; i <= n / 2; i++) {
      out[i] = 20 * Math.log10(Math.sqrt(re[i] * re[i] + im[i] * im[i]) + 1e-12);
    }
    return out;
  }
}
