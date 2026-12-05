import type { DrumType } from './drums';

type Group = 'Estilos' | 'Afinação padrão (versátil)';
type Cat = 'kick' | 'snare' | 'toms';

export interface TuningPreset {
  id: string;
  name: string;
  group: Group;
  /** Posição dentro da faixa da peça: 0 = mais grave, 1 = mais aguda. */
  pos: Record<Cat, number>;
  /** Semitons da pele de resposta em relação à de ataque. */
  reso: Record<Cat, number>;
  tip: string;
}

const cat = (t: DrumType): Cat => (t === 'kick' ? 'kick' : t === 'snare' ? 'snare' : 'toms');

const style = (
  id: string, name: string, kick: number, snare: number, toms: number,
  reso: [number, number, number], tip: string,
): TuningPreset => ({
  id, name, group: 'Estilos', pos: { kick, snare, toms },
  reso: { kick: reso[0], snare: reso[1], toms: reso[2] }, tip,
});

const level = (id: string, name: string, p: number, tip: string): TuningPreset => ({
  id, name, group: 'Afinação padrão (versátil)', pos: { kick: p, snare: p, toms: p },
  reso: { kick: 1, snare: 5, toms: p < 0.5 ? 2 : 0 }, tip,
});

export const PRESETS: TuningPreset[] = [
  style('rock', 'Rock', 0.3, 0.45, 0.35, [2, 5, 2],
    'Toms encorpados, com a nota caindo levemente depois da batida. Bumbo com ataque e pouco sustain (travesseiro encostado na pele).'),
  style('metal', 'Metal', 0.15, 0.55, 0.2, [3, 5, 3],
    'Toms graves e gordos, bumbo grave e seco (o "clique" vem da pele/batedor). Caixa média com bastante estalo.'),
  style('hardrock', 'Hard rock / anos 80', 0.25, 0.35, 0.3, [2, 4, 2],
    'Caixa mais grave e "gorda", toms profundos. Ótimo com reverb.'),
  style('pop', 'Pop', 0.4, 0.5, 0.45, [2, 5, 2],
    'Equilibrado e controlado; peles um pouco abafadas para soar limpo na mixagem.'),
  style('funk', 'Funk / soul', 0.45, 0.85, 0.6, [2, 5, 1],
    'Caixa aguda e estalada para ghost notes; bumbo médio e curto; toms médio-agudos.'),
  style('reggae', 'Reggae', 0.5, 1.0, 0.75, [0, 3, 0],
    'Caixa bem aguda e seca, quase timbal (rimshot e cross-stick). Toms agudos e bumbo médio, sem muito grave.'),
  style('jazz', 'Jazz', 0.9, 0.85, 0.85, [0, 5, 0],
    'Tudo agudo e aberto, sem abafar. Bumbo 18" cantando como um tom grave; as duas peles dos toms na mesma nota.'),
  style('blues', 'Blues', 0.45, 0.4, 0.4, [1, 5, 1],
    'Médio-grave e quente, com sustain natural. Caixa sem excesso de esteira.'),
  style('samba', 'Samba / MPB', 0.55, 0.7, 0.55, [1, 4, 1],
    'Bumbo médio fazendo o papel do surdo; caixa média-aguda e articulada para o "partido".'),
  style('gospel', 'Gospel', 0.35, 0.75, 0.5, [2, 5, 1],
    'Caixa aguda e cortante, toms cantados com intervalos claros entre eles, bumbo com punch.'),
  level('l1', 'Bem grave', 0.05, 'O mais grave antes da pele perder definição (enrugar). Muito sustain grave, pouca articulação.'),
  level('l2', 'Grave', 0.27, 'Grave e encorpado; serve bem para rock e pop em palco.'),
  level('l3', 'Médio', 0.5, 'O ponto mais versátil: toca de quase tudo sem retocar a afinação.'),
  level('l4', 'Agudo', 0.73, 'Mais articulação e projeção; bom para funk, fusion e salas pequenas.'),
  level('l5', 'Bem agudo', 0.95, 'Próximo do limite da pele; som de jazz/bebop e caixa de reggae.'),
];

export const presetById = (id: string) => PRESETS.find((p) => p.id === id) ?? PRESETS[12];
export const presetPos = (p: TuningPreset, t: DrumType) => p.pos[cat(t)];
export const presetReso = (p: TuningPreset, t: DrumType) => p.reso[cat(t)];
