import { useEffect, useRef, useState } from 'react';
import { Mic, MicConfig } from '../audio/mic';
import type { AnalysisResult } from '../dsp/analyzer';
import { useSettings } from '../model/store';
import { KitTab } from './KitTab';
import { LugTab } from './LugTab';
import { TunerTab } from './TunerTab';

type Tab = 'tuner' | 'lug' | 'kit';

export interface Hit {
  seq: number;
  result: AnalysisResult;
}

export function App() {
  const [settings, update] = useSettings();
  const [tab, setTab] = useState<Tab>('tuner');
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hit, setHit] = useState<Hit | null>(null);
  const [level, setLevel] = useState(0);
  const [captures, setCaptures] = useState(0);
  const mic = useRef(new Mic());

  useEffect(() => {
    const m = mic.current;
    let seq = 0;
    m.onResult = (result) => setHit({ seq: ++seq, result });
    m.onLevel = (p) => setLevel((prev) => Math.max(p, prev * 0.85));
    m.onCapture = setCaptures;
    const onHide = () => {
      if (document.hidden && m.running) {
        m.stop();
        setListening(false);
      }
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      m.stop();
    };
  }, []);

  const lastMode = useRef<MicConfig['mode'] | null>(null);
  const configure = (c: MicConfig) => {
    mic.current.configure(c);
    // No modo tambor, trocar de peça/pele invalida a última leitura.
    // No modo equalizar, a referência muda a cada batida e a leitura continua válida.
    if (c.mode === 'drum' || lastMode.current !== c.mode) setHit(null);
    lastMode.current = c.mode;
  };

  const toggle = async () => {
    if (listening) {
      mic.current.stop();
      setListening(false);
      return;
    }
    try {
      setError(null);
      await mic.current.start();
      setListening(true);
    } catch (e) {
      const name = (e as Error).name;
      setError(
        name === 'NotAllowedError'
          ? 'Sem permissão para o microfone. Libere nas configurações do navegador e tente de novo.'
          : `Não consegui abrir o microfone (${name}). A página precisa estar em HTTPS.`,
      );
    }
  };

  const exportDiag = async () => {
    const blob = mic.current.diagnosticWav();
    if (!blob) return;
    const name = `diagnostico-afinador-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.wav`;
    const file = new File([blob], name, { type: 'audio/wav' });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Diagnóstico do afinador' });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  const db = level > 0 ? 20 * Math.log10(level) : -60;
  const meter = Math.max(0, Math.min(1, (db + 60) / 60));

  return (
    <div className="app">
      <header>
        <button className={`listen ${listening ? 'on' : ''}`} onClick={toggle}>
          {listening ? '■ Parar' : '● Começar a ouvir'}
        </button>
        <div className="meter" aria-label="nível do microfone">
          <div style={{ width: `${listening ? meter * 100 : 0}%` }} />
        </div>
      </header>
      {error && <p className="error">{error}</p>}

      <main>
        {tab === 'tuner' && (
          <TunerTab settings={settings} update={update} hit={hit} configure={configure} listening={listening} />
        )}
        {tab === 'lug' && (
          <LugTab settings={settings} update={update} hit={hit} configure={configure} listening={listening} />
        )}
        {tab === 'kit' && (
          <KitTab settings={settings} update={update} captures={captures} onExport={exportDiag}
            onClearCaptures={() => mic.current.clearCaptures()} />
        )}
      </main>

      <nav>
        <button className={tab === 'tuner' ? 'active' : ''} onClick={() => setTab('tuner')}>
          <span>🎯</span>Afinar
        </button>
        <button className={tab === 'lug' ? 'active' : ''} onClick={() => setTab('lug')}>
          <span>⭕</span>Equalizar
        </button>
        <button className={tab === 'kit' ? 'active' : ''} onClick={() => setTab('kit')}>
          <span>🥁</span>Kit
        </button>
      </nav>
    </div>
  );
}
