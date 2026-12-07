import { fmtHz, noteName } from '../dsp/notes';
import {
  DEFAULT_SIZE, DRUM_TYPES, DrumType, KIT_PRESETS, SIZES, TYPE_LABEL, drumName, kitFromPreset, newId, sortDrums,
} from '../model/drums';
import { PRESETS, presetById } from '../model/presets';
import { Settings, targetFor } from '../model/store';

interface Props {
  settings: Settings;
  update: (p: Partial<Settings>) => void;
  captures: number;
  onExport: () => void;
  onClearCaptures: () => void;
}

export function KitTab({ settings: s, update, captures, onExport, onClearCaptures }: Props) {
  const preset = presetById(s.presetId);
  const groups = [...new Set(PRESETS.map((p) => p.group))];

  const loadKit = (id: string) => {
    const k = KIT_PRESETS.find((p) => p.id === id);
    if (!k) return;
    const drums = kitFromPreset(k);
    update({ drums, selectedId: drums[0].id, custom: {} });
  };
  const add = (type: DrumType) => {
    const d = { id: newId(), type, size: DEFAULT_SIZE[type] };
    update({ drums: sortDrums([...s.drums, d]), selectedId: d.id });
  };
  const setSize = (id: string, size: number) =>
    update({ drums: sortDrums(s.drums.map((d) => (d.id === id ? { ...d, size } : d))) });
  const remove = (id: string) => update({ drums: s.drums.filter((d) => d.id !== id) });

  return (
    <section className="kit">
      <h2>Afinação</h2>
      <select value={s.presetId} onChange={(e) => update({ presetId: e.target.value })}>
        {groups.map((g) => (
          <optgroup key={g} label={g}>
            {PRESETS.filter((p) => p.group === g).map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <p className="hint tip">💡 {preset.tip}</p>

      <h2>Meu kit</h2>
      <select value="" onChange={(e) => loadKit(e.target.value)}>
        <option value="" disabled>Carregar um kit pronto…</option>
        {KIT_PRESETS.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
      </select>

      <div className="drums">
        {s.drums.map((d) => {
          const b = targetFor(s, d, 'batter');
          const r = targetFor(s, d, 'reso');
          return (
            <div className="drum" key={d.id}>
              <div className="drum-head">
                <b>{TYPE_LABEL[d.type]}</b>
                <select value={d.size} onChange={(e) => setSize(d.id, Number(e.target.value))}>
                  {SIZES[d.type].map((sz) => <option key={sz} value={sz}>{sz}"</option>)}
                </select>
                <button className="link danger" onClick={() => remove(d.id)} aria-label={`remover ${drumName(d)}`}>remover</button>
              </div>
              <div className="targets">
                <span>Ataque <b>{noteName(b.hz)}</b> {fmtHz(b.hz)}{b.custom && ' ★'}</span>
                <span>Resposta <b>{noteName(r.hz)}</b> {fmtHz(r.hz)}{r.custom && ' ★'}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="add">
        {DRUM_TYPES.map((t) => <button key={t} className="chip" onClick={() => add(t)}>+ {TYPE_LABEL[t]}</button>)}
      </div>

      <h2>Ajustes</h2>
      <label className="row">
        <span>Arredondar alvo para a nota mais próxima</span>
        <input type="checkbox" checked={s.snap} onChange={(e) => update({ snap: e.target.checked })} />
      </label>
      <label className="row col">
        <span>Tolerância: ±{s.tolerance} cents</span>
        <input type="range" min={3} max={30} value={s.tolerance} onChange={(e) => update({ tolerance: Number(e.target.value) })} />
      </label>
      <label className="row col">
        <span>Sensibilidade do microfone</span>
        <input type="range" min={0} max={1} step={0.05} value={s.sensitivity}
          onChange={(e) => update({ sensitivity: Number(e.target.value) })} />
      </label>
      {Object.keys(s.custom).length > 0 && (
        <button className="secondary" onClick={() => update({ custom: {} })}>
          Apagar minhas afinações salvas (★)
        </button>
      )}
      <h2>Diagnóstico</h2>
      <p className="hint">
        Se a leitura estiver estranha: limpe, faça umas 10 batidas (anote o que fez em cada uma) e envie o
        arquivo. Ele contém só o som das últimas batidas, para ajustar o detector à sua bateria.
      </p>
      <div className="row">
        <span>{captures} {captures === 1 ? 'batida gravada' : 'batidas gravadas'} (máx. 15)</span>
        <button className="link" onClick={onClearCaptures} disabled={!captures}>limpar</button>
      </div>
      <button className="secondary" onClick={onExport} disabled={!captures}>
        Enviar gravação de diagnóstico (WAV)
      </button>
      <p className="hint">
        As faixas de cada peça são pontos de partida aproximados. Peles, cascos e salas mudam o som:
        quando achar uma afinação que te agrada, salve com “minha afinação” na aba Afinar.
      </p>
    </section>
  );
}
