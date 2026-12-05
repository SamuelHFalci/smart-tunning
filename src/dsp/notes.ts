const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const midiOf = (f: number) => 69 + 12 * Math.log2(f / 440);
export const freqOf = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
export const snapToNote = (f: number) => freqOf(Math.round(midiOf(f)));
export const centsBetween = (f: number, ref: number) => 1200 * Math.log2(f / ref);

export function noteName(f: number): string {
  const m = Math.round(midiOf(f));
  return `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
}

export const fmtHz = (f: number) =>
  `${f.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Hz`;
