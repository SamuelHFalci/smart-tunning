import type { MicConfig } from '../audio/mic';
import type { AnalysisResult } from '../dsp/analyzer';
import { Drum, drumName } from '../model/drums';
import type { Settings } from '../model/store';
import type { Hit } from './App';

export interface TabProps {
  settings: Settings;
  update: (p: Partial<Settings>) => void;
  hit: Hit | null;
  configure: (c: MicConfig) => void;
  listening: boolean;
}

export function selectedDrum(s: Settings): Drum | undefined {
  return s.drums.find((d) => d.id === s.selectedId) ?? s.drums[0];
}

export function DrumChips({ settings, update }: Pick<TabProps, 'settings' | 'update'>) {
  const sel = selectedDrum(settings);
  return (
    <div className="chips">
      {settings.drums.map((d) => (
        <button key={d.id} className={d.id === sel?.id ? 'chip active' : 'chip'} onClick={() => update({ selectedId: d.id })}>
          {drumName(d)}
        </button>
      ))}
    </div>
  );
}

/** Ponteiro de -50 a +50 cents, com a zona verde da tolerância. */
export function Gauge({ cents, tolerance }: { cents: number | null; tolerance: number }) {
  const clamp = (c: number) => Math.max(-50, Math.min(50, c));
  const pos = (c: number) => ((clamp(c) + 50) / 100) * 100;
  const ok = cents !== null && Math.abs(cents) <= tolerance;
  return (
    <div className="gauge">
      <div className="zone" style={{ left: `${pos(-tolerance)}%`, width: `${pos(tolerance) - pos(-tolerance)}%` }} />
      <div className="tick" style={{ left: '50%' }} />
      {cents !== null && <div className={`needle ${ok ? 'ok' : ''}`} style={{ left: `${pos(cents)}%` }} />}
      <span className="lbl l">−50</span>
      <span className="lbl r">+50</span>
    </div>
  );
}

export function Spectrum({ result, target }: { result: AnalysisResult | null; target?: number }) {
  const W = 340;
  const H = 110;
  if (!result) return <div className="spectrum empty">O espectro aparece depois da primeira batida</div>;
  const [lo, hi] = result.spectrumRange;
  const x = (f: number) => (Math.log(f / lo) / Math.log(hi / lo)) * W;
  const n = result.spectrum.length;
  const pts = Array.from(result.spectrum, (v, i) => `${(i / (n - 1)) * W},${(-v / 60) * H}`).join(' ');
  const ticks = [50, 100, 200, 500, 1000, 2000].filter((f) => f > lo && f < hi);
  return (
    <svg className="spectrum" viewBox={`0 0 ${W} ${H + 14}`}>
      {ticks.map((f) => (
        <g key={f}>
          <line x1={x(f)} x2={x(f)} y1={0} y2={H} className="grid" />
          <text x={x(f)} y={H + 12} className="axis">{f >= 1000 ? `${f / 1000}k` : f}</text>
        </g>
      ))}
      <polyline points={`0,${H} ${pts} ${W},${H}`} className="area" />
      {target && target > lo && target < hi && <line x1={x(target)} x2={x(target)} y1={0} y2={H} className="target" />}
      <line x1={x(result.pitch)} x2={x(result.pitch)} y1={0} y2={H} className="pitch" />
    </svg>
  );
}
