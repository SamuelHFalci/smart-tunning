import { useEffect, useState } from 'react';
import { snapToNote } from '../dsp/notes';
import { Drum, HeadSide, drumRange, kitFromPreset, KIT_PRESETS } from './drums';
import { presetById, presetPos, presetReso } from './presets';

export interface Settings {
  drums: Drum[];
  presetId: string;
  snap: boolean;
  tolerance: number; // cents
  sensitivity: number; // 0..1
  custom: Record<string, number>; // "drumId:head" -> Hz
  selectedId: string | null;
}

const KEY = 'afinador-bateria:v1';

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Settings;
  } catch {
    /* ignora */
  }
  const drums = kitFromPreset(KIT_PRESETS[1]);
  return { drums, presetId: 'l3', snap: true, tolerance: 10, sensitivity: 0.5, custom: {}, selectedId: drums[0].id };
}

export function useSettings() {
  const [s, setS] = useState<Settings>(load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* ignora */
    }
  }, [s]);
  const update = (patch: Partial<Settings>) => setS((prev) => ({ ...prev, ...patch }));
  return [s, update] as const;
}

export const customKey = (d: Drum, h: HeadSide) => `${d.id}:${h}`;

/** Nota alvo (Hz) de uma pele, segundo o preset (ou a afinação salva pelo usuário). */
export function targetFor(s: Settings, d: Drum, head: HeadSide): { hz: number; custom: boolean } {
  const c = s.custom[customKey(d, head)];
  if (c) return { hz: c, custom: true };
  const preset = presetById(s.presetId);
  const [lo, hi] = drumRange(d);
  let f = lo * Math.pow(hi / lo, presetPos(preset, d.type)); // interpolação logarítmica
  if (head === 'reso') f *= Math.pow(2, presetReso(preset, d.type) / 12);
  return { hz: s.snap ? snapToNote(f) : f, custom: false };
}

/** Faixa de busca para o analisador: a faixa da peça, alargada em torno do alvo. */
export function searchRange(d: Drum, target: number): [number, number] {
  const [lo, hi] = drumRange(d);
  return [Math.min(lo, target / 1.35), Math.max(hi, target * 1.35)];
}

/** Sensibilidade 0..1 -> nível mínimo (RMS) para contar como batida. */
export const minRmsFor = (sensitivity: number) => 0.03 * Math.pow(0.1, sensitivity);
