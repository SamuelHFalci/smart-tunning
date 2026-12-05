export type DrumType = 'kick' | 'snare' | 'tom' | 'floorTom';
export type HeadSide = 'batter' | 'reso';

export interface Drum {
  id: string;
  type: DrumType;
  size: number; // polegadas
}

export const DRUM_TYPES: DrumType[] = ['kick', 'snare', 'tom', 'floorTom'];

export const TYPE_LABEL: Record<DrumType, string> = {
  kick: 'Bumbo',
  snare: 'Caixa',
  tom: 'Tom',
  floorTom: 'Surdo',
};

export const HEAD_LABEL: Record<HeadSide, string> = { batter: 'Ataque', reso: 'Resposta' };

/**
 * Faixa útil de afinação (Hz) de cada pele, medida com a outra abafada.
 * Pontos de partida aproximados, não um padrão oficial.
 */
const RANGES: Record<DrumType, Record<number, [number, number]>> = {
  kick: { 16: [60, 95], 18: [55, 85], 20: [50, 78], 22: [45, 70], 24: [40, 62], 26: [37, 56] },
  snare: { 10: [280, 520], 12: [240, 450], 13: [210, 400], 14: [180, 380] },
  tom: { 6: [260, 440], 8: [200, 340], 10: [170, 280], 12: [140, 235], 13: [125, 210], 14: [110, 185] },
  floorTom: { 14: [95, 165], 15: [90, 155], 16: [80, 140], 18: [65, 115] },
};

export const SIZES: Record<DrumType, number[]> = {
  kick: [16, 18, 20, 22, 24, 26],
  snare: [10, 12, 13, 14],
  tom: [6, 8, 10, 12, 13, 14],
  floorTom: [14, 15, 16, 18],
};

export const DEFAULT_SIZE: Record<DrumType, number> = { kick: 22, snare: 14, tom: 12, floorTom: 16 };

export function drumRange(d: Drum): [number, number] {
  const table = RANGES[d.type];
  if (table[d.size]) return table[d.size];
  const sizes = Object.keys(table).map(Number);
  const nearest = sizes.reduce((a, b) => (Math.abs(b - d.size) < Math.abs(a - d.size) ? b : a));
  const k = nearest / d.size;
  return [table[nearest][0] * k, table[nearest][1] * k];
}

export const drumName = (d: Drum) => `${TYPE_LABEL[d.type]} ${d.size}"`;

export function defaultLugs(d: Drum): number {
  switch (d.type) {
    case 'kick':
      return d.size <= 18 ? 8 : 10;
    case 'snare':
      return d.size <= 12 ? 8 : 10;
    case 'tom':
      return d.size <= 13 ? 6 : 8;
    case 'floorTom':
      return d.size <= 14 ? 6 : 8;
  }
}

const ORDER: Record<DrumType, number> = { kick: 0, snare: 1, tom: 2, floorTom: 3 };
export const sortDrums = (ds: Drum[]) =>
  [...ds].sort((a, b) => ORDER[a.type] - ORDER[b.type] || a.size - b.size);

export const newId = () => Math.random().toString(36).slice(2, 10);

export interface KitPreset {
  id: string;
  name: string;
  pieces: [DrumType, number][];
}

export const KIT_PRESETS: KitPreset[] = [
  { id: 'rock', name: 'Rock clássico (22 · 12 · 16)', pieces: [['kick', 22], ['snare', 14], ['tom', 12], ['floorTom', 16]] },
  { id: 'rockmod', name: 'Rock moderno (22 · 10 · 12 · 16)', pieces: [['kick', 22], ['snare', 14], ['tom', 10], ['tom', 12], ['floorTom', 16]] },
  { id: 'fusion', name: 'Fusion (20 · 10 · 12 · 14)', pieces: [['kick', 20], ['snare', 14], ['tom', 10], ['tom', 12], ['floorTom', 14]] },
  { id: 'jazz', name: 'Jazz / bop (18 · 12 · 14)', pieces: [['kick', 18], ['snare', 14], ['tom', 12], ['floorTom', 14]] },
  { id: 'igreja', name: 'Pop / igreja (22 · 10 · 12 · 14 · 16)', pieces: [['kick', 22], ['snare', 14], ['tom', 10], ['tom', 12], ['floorTom', 14], ['floorTom', 16]] },
  { id: 'metal', name: 'Metal (22 · 10 · 12 · 16 · 18)', pieces: [['kick', 22], ['snare', 14], ['tom', 10], ['tom', 12], ['floorTom', 16], ['floorTom', 18]] },
  { id: 'compacto', name: 'Compacto (16 · 13 · 8 · 14)', pieces: [['kick', 16], ['snare', 13], ['tom', 8], ['floorTom', 14]] },
];

export const kitFromPreset = (p: KitPreset): Drum[] =>
  p.pieces.map(([type, size]) => ({ id: newId(), type, size }));
