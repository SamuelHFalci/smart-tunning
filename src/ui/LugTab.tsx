import { useEffect, useMemo, useState } from 'react';
import { centsBetween, fmtHz } from '../dsp/notes';
import { defaultLugs, drumRange } from '../model/drums';
import { stableReading } from '../dsp/stable';
import { minRmsFor } from '../model/store';
import { DrumChips, selectedDrum, Spectrum, TabProps } from './common';

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : undefined;
};

export function LugTab({ settings, update, hit, configure, listening }: TabProps) {
  const drum = selectedDrum(settings);
  const [count, setCount] = useState(drum ? defaultLugs(drum) : 6);
  const [pitches, setPitches] = useState<(number | null)[]>(() => Array(count).fill(null));
  const [current, setCurrent] = useState(0);
  const [pending, setPending] = useState<number[]>([]);

  const measured = pitches.filter((p): p is number => p !== null);
  const ref = median(measured);

  const reset = (n = count) => {
    setPitches(Array(n).fill(null));
    setCurrent(0);
    setPending([]);
  };

  useEffect(() => {
    if (!drum) return;
    const n = defaultLugs(drum);
    setCount(n);
    reset(n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drum?.id]);

  useEffect(() => {
    if (!drum) return;
    const [lo, hi] = drumRange(drum);
    configure({ mode: 'lug', range: [lo * 0.9, hi * 1.8], reference: ref, minRms: minRmsFor(settings.sensitivity) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, settings.sensitivity, drum?.id, drum?.size]);

  // Só grava o ponto quando duas batidas concordam; aí avança para o próximo.
  useEffect(() => {
    if (!hit || hit.result.mode !== 'lug') return;
    const buf = [...pending, hit.result.pitch];
    const r = stableReading(buf);
    if (r?.stable) {
      setPitches((prev) => {
        const next = [...prev];
        next[current] = r.value;
        return next;
      });
      setCurrent((c) => (c + 1) % count);
      setPending([]);
    } else {
      setPending(buf.slice(-3));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hit?.seq]);

  const tol = settings.tolerance;
  const spread = useMemo(() => {
    if (measured.length < 2) return null;
    return centsBetween(Math.max(...measured), Math.min(...measured));
  }, [measured]);

  if (!drum) return <p className="hint">Adicione as peças do seu kit na aba Kit.</p>;

  const size = 300;
  const R = 112;
  const done = measured.length === count;

  return (
    <section>
      <DrumChips settings={settings} update={update} />
      <div className="row">
        <span>Afinadores</span>
        <div className="stepper">
          <button onClick={() => { const n = Math.max(3, count - 1); setCount(n); reset(n); }}>−</button>
          <b>{count}</b>
          <button onClick={() => { const n = Math.min(16, count + 1); setCount(n); reset(n); }}>+</button>
        </div>
        <button className="link" onClick={() => reset()}>recomeçar</button>
      </div>

      <svg className="lugs" viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={R} className="head" />
        {pitches.map((p, i) => {
          const a = -Math.PI / 2 + (2 * Math.PI * i) / count;
          const x = size / 2 + R * Math.cos(a);
          const y = size / 2 + R * Math.sin(a);
          const c = p !== null && ref ? centsBetween(p, ref) : null;
          const state = c === null ? 'empty' : Math.abs(c) <= tol ? 'ok' : c < 0 ? 'low' : 'high';
          const lx = size / 2 + (R - 38) * Math.cos(a);
          const ly = size / 2 + (R - 38) * Math.sin(a);
          return (
            <g key={i} onClick={() => { setCurrent(i); setPending([]); }} className="lug">
              <circle cx={x} cy={y} r={20} className={`dot ${state} ${i === current ? 'current' : ''}`} />
              <text x={x} y={y + 5} className="num">{i + 1}</text>
              {c !== null && (
                <text x={lx} y={ly + 4} className={`cents ${state}`}>
                  {state === 'ok' ? '✓' : `${c > 0 ? '+' : '−'}${Math.round(Math.abs(c))}`}
                </text>
              )}
            </g>
          );
        })}
        <text x={size / 2} y={size / 2 - 6} className="center big">
          {listening ? `Ponto ${current + 1}` : 'Parado'}
        </text>
        <text x={size / 2} y={size / 2 + 16} className="center">
          {pending.length ? 'bata de novo para confirmar' : ref ? `referência ${fmtHz(ref)}` : 'bata perto do parafuso'}
        </text>
      </svg>

      <div className={`card ${done && spread !== null && spread <= tol * 2 ? 'ok' : ''}`}>
        {spread === null
          ? 'Bata de leve com a baqueta a ~3 cm de cada parafuso, seguindo a numeração. O ponto só é aceito quando duas batidas seguidas concordam. Toque num ponto para medir de novo.'
          : done && spread <= tol * 2
            ? `Pele uniforme ✓ (diferença máxima de ${Math.round(spread)} cents). Agora ajuste a nota na aba Afinar, girando todos os parafusos por igual.`
            : `Diferença entre o mais agudo e o mais grave: ${Math.round(spread)} cents. Vermelho/− = aperte, azul/+ = afrouxe, em pequenos giros, e meça de novo.`}
      </div>

      <Spectrum result={hit?.result.mode === 'lug' ? hit.result : null} />
      <p className="hint">Abafe a outra pele com a mão e o centro com um dedo para isolar cada ponto.</p>
    </section>
  );
}
