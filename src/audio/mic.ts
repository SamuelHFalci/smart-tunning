import { AnalysisResult, AnalyzeOptions, DrumAnalyzer } from '../dsp/analyzer';
import { HitDetector } from '../dsp/hitDetector';

// O worklet só repassa blocos crus do microfone para a thread principal.
const WORKLET = `
class Capture extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(2048); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      for (let i = 0; i < ch.length; i++) {
        this.buf[this.n++] = ch[i];
        if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice()); this.n = 0; }
      }
    }
    return true;
  }
}
registerProcessor('capture', Capture);
`;

export interface MicConfig extends AnalyzeOptions {
  minRms: number;
}

export class Mic {
  onResult: (r: AnalysisResult) => void = () => {};
  onLevel: (peak: number) => void = () => {};

  private ctx?: AudioContext;
  private stream?: MediaStream;
  private node?: AudioWorkletNode;
  private detector?: HitDetector;
  private analyzer?: DrumAnalyzer;
  private config: MicConfig = { mode: 'drum', minRms: 0.01 };

  get running() {
    return !!this.ctx;
  }

  configure(c: MicConfig) {
    this.config = c;
    if (this.detector) this.apply(this.detector);
  }

  private apply(d: HitDetector) {
    d.captureSeconds = this.config.mode === 'drum' ? 0.9 : 0.45;
    d.minRms = this.config.minRms;
  }

  async start() {
    if (this.ctx) return;
    // Desliga cancelamento de eco, supressão de ruído e ganho automático:
    // eles distorcem a medição (cortam o decaimento e mexem no volume).
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
    const ctx = new AudioContext();
    await ctx.resume();
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);

    const src = ctx.createMediaStreamSource(this.stream);
    const node = new AudioWorkletNode(ctx, 'capture', { numberOfInputs: 1, numberOfOutputs: 0 });
    this.detector = new HitDetector(ctx.sampleRate);
    this.apply(this.detector);
    this.analyzer = new DrumAnalyzer(ctx.sampleRate);
    node.port.onmessage = (e: MessageEvent<Float32Array>) => this.process(e.data);
    src.connect(node);
    this.ctx = ctx;
    this.node = node;
  }

  stop() {
    this.node?.port.close();
    this.node?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    void this.ctx?.close();
    this.ctx = this.node = this.stream = this.detector = this.analyzer = undefined;
  }

  private process(block: Float32Array) {
    let peak = 0;
    for (let i = 0; i < block.length; i++) peak = Math.max(peak, Math.abs(block[i]));
    this.onLevel(peak);
    if (!this.detector || !this.analyzer) return;
    for (const hit of this.detector.feed(block)) {
      const r = this.analyzer.analyze(hit.samples, hit.onset, this.config);
      if (r) this.onResult(r);
    }
  }
}
