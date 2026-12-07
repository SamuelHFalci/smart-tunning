import { centsBetween } from './notes';

export interface Reading {
  value: number;
  /** true quando pelo menos duas batidas recentes concordam. */
  stable: boolean;
  agreeing: number;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/**
 * Uma batida isolada pode pegar o modo errado da pele. Só confia na leitura
 * quando as últimas batidas concordam entre si (dentro de `tolCents`).
 */
export function stableReading(values: number[], tolCents = 15): Reading | null {
  if (!values.length) return null;
  const last = values[values.length - 1];
  const agree = values.slice(-4).filter((v) => Math.abs(centsBetween(v, last)) <= tolCents);
  return agree.length >= 2
    ? { value: median(agree), stable: true, agreeing: agree.length }
    : { value: last, stable: false, agreeing: 1 };
}
