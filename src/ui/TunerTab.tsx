import { useEffect, useState } from 'react';
import { centsBetween, fmtHz, noteName } from '../dsp/notes';
import { stableReading } from '../dsp/stable';
import { HEAD_LABEL, HeadSide } from '../model/drums';
import { presetById } from '../model/presets';
import { customKey, minRmsFor, searchRange, targetFor } from '../model/store';
import { DrumChips, Gauge, selectedDrum, Spectrum, TabProps } from './common';

export function TunerTab({ settings, update, hit, configure, listening }: TabProps) {
  const [head, setHead] = useState<HeadSide>('batter');
  const drum = selectedDrum(settings);
  const target = drum ? targetFor(settings, drum, head) : null;
  const preset = presetById(settings.presetId);
  const [history, setHistory] = useState<number[]>([]);

  useEffect(() => setHistory([]), [drum?.id, head]);
  useEffect(() => {
    if (hit?.result.mode === 'drum') setHistory((h) => [...h.slice(-5), hit.result.pitch]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hit?.seq]);

  useEffect(() => {
    if (!drum || !target) return;
    configure({ mode: 'drum', range: searchRange(drum, target.hz), minRms: minRmsFor(settings.sensitivity) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drum?.id, drum?.size, head, target?.hz, settings.sensitivity]);

  if (!drum || !target) return <p className="hint">Adicione as peças do seu kit na aba Kit.</p>;

  const result = hit?.result.mode === 'drum' ? hit.result : null;
  const reading = stableReading(history);
  const cents = reading?.stable ? centsBetween(reading.value, target.hz) : null;
  const tol = settings.tolerance;

  let status = listening ? 'Bata no centro da pele' : 'Toque em “Começar a ouvir”';
  let cls = '';
  if (reading && !reading.stable) {
    status = history.length < 2 ? 'Bata de novo para confirmar' : 'Leituras diferentes · bata de novo, mesmo lugar e força';
    cls = 'wait';
  }
  if (cents !== null) {
    const amount = Math.abs(cents) >= 100
      ? `${(Math.abs(cents) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} semitons`
      : `${Math.round(Math.abs(cents))} cents`;
    if (Math.abs(cents) <= tol) {
      status = 'Afinado ✓';
      cls = 'ok';
    } else if (cents < 0) {
      status = `Aperte · ${amount} abaixo`;
      cls = 'low';
    } else {
      status = `Afrouxe · ${amount} acima`;
      cls = 'high';
    }
  }

  const saveMine = () => {
    if (!reading?.stable) return;
    update({ custom: { ...settings.custom, [customKey(drum, head)]: reading.value } });
  };
  const resetMine = () => {
    const custom = { ...settings.custom };
    delete custom[customKey(drum, head)];
    update({ custom });
  };

  return (
    <section>
      <DrumChips settings={settings} update={update} />
      <div className="segmented">
        {(['batter', 'reso'] as HeadSide[]).map((h) => (
          <button key={h} className={h === head ? 'active' : ''} onClick={() => setHead(h)}>
            Pele de {HEAD_LABEL[h].toLowerCase()}
          </button>
        ))}
      </div>

      <div className="card target">
        <div>
          <small>Alvo · {target.custom ? 'minha afinação' : preset.name}</small>
          <strong>{noteName(target.hz)}</strong> <span>{fmtHz(target.hz)}</span>
        </div>
        {target.custom && <button className="link" onClick={resetMine}>voltar ao preset</button>}
      </div>

      <div className="readout">
        <div className={`note ${reading && !reading.stable ? 'dim' : ''}`}>{reading ? noteName(reading.value) : '—'}</div>
        <div className="hz">{reading ? fmtHz(reading.value) : ' '}</div>
        <Gauge cents={cents} tolerance={tol} />
        <div className={`status ${cls}`}>{status}</div>
      </div>

      <Spectrum result={result} target={target.hz} />
      <p className="legend"><i className="dot pitch" /> medido <i className="dot target" /> alvo</p>

      <button className="secondary" disabled={!reading?.stable} onClick={saveMine}>
        Salvar esta medida como minha afinação
      </button>

      <p className="hint">
        Abafe a outra pele com a mão (ou apoie o tambor num pano) e bata no centro com força média.
        Antes, iguale os afinadores na aba Equalizar.
      </p>
      <p className="hint tip">💡 {preset.tip}</p>
    </section>
  );
}
