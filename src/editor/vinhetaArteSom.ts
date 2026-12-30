// O som da abertura feita da arte da pessoa: sai do movimento, do ritmo e dos sons do template dela (kit.som), nos mesmos tempos do desenho
// (temposDaArte). Mudou o movimento ou o ritmo, o som acompanha sozinho. Os instrumentos são os de vinhetaSintese.ts.
import { temposDaArte, type ArranjoArte, type ArteAbertura, type RevelaArte, type RitmoArte, type TemposArte } from '../core/arteAbertura'
import type { SomKit } from '../core/kits'
import { semente } from './motionBase'
import { brilhos, cada, DO, DO_M, FA, type Jeito, LA_B, LA_M, MI_M, type Nota, RE, RE_M, ritmo, SI_B, SOL, type Tela } from './vinhetaNotas'

type Toque = [som: Nota[1], forca: number, jeito?: Jeito]
/** O que segue embaixo depois do título. */
type Base = 'calma' | 'dedilhado' | 'piano' | 'batida' | 'pulso' | 'sintetizador' | 'fliper'
interface Voz {
  /** Um elemento que chega: i = qual deles, n = uma nota do acorde. */
  el: (i: number, n: number) => Toque
  /** Cada palavra do título. */
  letra: Toque
  humor: 'claro' | 'serio'
  base: Base
  /** Os acordes batidos rasgam. */
  metal?: boolean
  /** Um som que fica no fundo do começo ao fim. */
  fundo?: Toque
}
const VOZES: Record<SomKit, Voz> = {
  suave: { el: (_, n) => ['sino', 0.3, { n: n + 12, d: 1.2 }], letra: ['sino', 0.28, { d: 1.6 }], humor: 'claro', base: 'calma' },
  vidro: { el: (_, n) => ['gota', 0.44, { n: n + 12 }], letra: ['sino', 0.26, { d: 1.8 }], humor: 'claro', base: 'calma' },
  magia: { el: (_, n) => ['sino', 0.32, { n: n + 17, d: 0.9 }], letra: ['sino', 0.3, { d: 1.4 }], humor: 'claro', base: 'dedilhado' },
  bolha: { el: (_, n) => ['gota', 0.56, { n: n + 5 }], letra: ['gota', 0.5], humor: 'claro', base: 'dedilhado' },
  pop: { el: (i) => ['pop', 0.62, { k: 0.78 + (i % 6) * 0.09 }], letra: ['nota', 0.44, { d: 0.24 }], humor: 'claro', base: 'dedilhado' },
  flap: { el: (i) => ['aba', 0.6, { k: 0.95 + (i % 4) * 0.08 }], letra: ['tique', 0.5], humor: 'claro', base: 'dedilhado' },
  fliper: { el: (_, n) => ['chip', 0.3, { n: n + 12, d: 0.08 }], letra: ['chip', 0.28, { d: 0.09 }], humor: 'claro', base: 'fliper' },
  papel: { el: (i) => ['aba', 0.62, { k: 0.85 + (i % 5) * 0.09 }], letra: ['piano', 0.42], humor: 'claro', base: 'piano' },
  lapis: { el: (i) => ['raspa', 0.3, { d: 0.2, claro: 3200, k: 1.4, pan: i % 2 ? 0.4 : -0.4 }], letra: ['piano', 0.4], humor: 'claro', base: 'piano' },
  giz: { el: (i) => ['raspa', 0.32, { d: 0.18, claro: 2400, k: 1.2, pan: i % 2 ? 0.4 : -0.4 }], letra: ['piano', 0.4], humor: 'claro', base: 'piano' },
  impressora: { el: (i) => ['tecla', 0.55, { n: i }], letra: ['tecla', 0.45], humor: 'claro', base: 'piano' },
  carimbo: { el: () => ['baque', 0.8, { n: 45, d: 0.12, claro: 1500 }], letra: ['piano', 0.4], humor: 'claro', base: 'batida' },
  spray: { el: (i) => ['jato', 0.32, { d: 0.24, pan: i % 2 ? 0.5 : -0.5, para: 0 }], letra: ['nota', 0.4, { d: 0.2 }], humor: 'serio', base: 'batida' },
  placar: { el: () => ['palma', 0.42], letra: ['baque', 0.5, { d: 0.1 }], humor: 'claro', base: 'batida', metal: true },
  grave: { el: (i) => ['baque', 0.85, { n: 38 + (i % 3) * 2, d: 0.16, claro: 1700 }], letra: ['nota', 0.42, { d: 0.2, claro: 2600 }], humor: 'serio', base: 'batida' },
  metal: { el: (i) => ['baque', 0.7, { n: 50 + (i % 3) * 3, d: 0.1, claro: 4200 }], letra: ['nota', 0.4, { d: 0.18, claro: 3600 }], humor: 'serio', base: 'batida', metal: true },
  cinema: { el: (i) => ['sopro', 0.34, { d: 0.42, de: 320, ate: 2600, k: 0.5, pan: i % 2 ? 0.7 : -0.7, para: 0 }], letra: ['sino', 0.2, { d: 2 }], humor: 'serio', base: 'pulso', metal: true },
  noticia: { el: (_, n) => ['nota', 0.42, { n, d: 0.2, claro: 3400 }], letra: ['nota', 0.42, { d: 0.18 }], humor: 'serio', base: 'pulso', metal: true },
  digital: { el: (i) => ['tique', 0.6, { k: 0.9 + (i % 4) * 0.12 }], letra: ['nota', 0.36, { d: 0.14 }], humor: 'serio', base: 'sintetizador' },
  janela: { el: () => ['clique', 0.6], letra: ['tecla', 0.45], humor: 'claro', base: 'fliper' },
  neon: { el: () => ['faisca', 0.42], letra: ['nota', 0.38, { d: 0.26, claro: 2400 }], humor: 'serio', base: 'sintetizador', fundo: ['zumbe', 0.16] },
  retro: { el: (_, n) => ['nota', 0.46, { n, d: 0.26, claro: 1700 }], letra: ['nota', 0.42, { d: 0.3, claro: 2200 }], humor: 'claro', base: 'sintetizador' },
}
/** Os acordes: cada arte fica sempre com os mesmos. */
const ACORDES: Record<Voz['humor'], number[][][]> = {
  claro: [[SOL, MI_M, DO, RE], [DO, SOL, LA_M, FA], [FA, DO, SOL, LA_M], [RE, SOL, MI_M, SOL]],
  serio: [[RE_M, SI_B, FA, DO], [LA_M, FA, DO, SOL], [DO_M, LA_B, SI_B, SOL], [LA_B, SI_B, DO_M, DO_M]],
}
const ANDA: Record<RitmoArte, number> = { calmo: 1.3, vivo: 1, rapido: 0.8 }

/** O que segue embaixo, de `t0` ao fim. `z` = o quanto ele é mais lento. */
const BASES: Record<Base, (t0: number, D: number, z: number, A: number[][], metal?: boolean) => Nota[]> = {
  calma: (t0, D, z, A) => [
    ...ritmo(t0, D, 1.6 * z, (i, t) => [[t, 'acorde', 0.34, { ns: A[i % 4], d: Math.min(1.9 * z, D - t), a: Math.min(0.3, (D - t) / 2), claro: 1900 }]]),
    ...ritmo(t0, D, 0.4 * z, (i, t) => [[t, 'sino', i % 4 ? 0.18 : 0.26, { n: A[Math.floor(i / 4) % 4][[4, 2, 3, 4][i % 4]] + 24, d: 1.6, pan: i % 2 ? 0.45 : -0.45 }]]),
  ],
  dedilhado: (t0, D, z, A) => ritmo(t0, D, 0.2 * z, (i, t) => {
    const ns = A[Math.floor(i / 8) % 4]
    return [
      [t, 'nota', i % 8 ? 0.48 : 0.62, { n: ns[[2, 4, 3, 4, 2, 3, 4, 3][i % 8]] + 12, d: 0.17, claro: 3000, pan: i % 2 ? 0.45 : -0.45 }],
      i % 8 === 0 && [t, 'nota', 0.78, { n: ns[0], d: 0.42, claro: 1300 }],
      i % 4 === 0 && [t, 'bumbo', 0.66],
      i % 4 === 2 && [t, 'palma', 0.2],
      i % 2 === 1 && [t, 'chiado', 0.12],
    ]
  }),
  piano: (t0, D, z, A) => ritmo(t0, D, 0.24 * z, (i, t) => {
    const ns = A[Math.floor(i / 8) % 4]
    return [
      i % 8 === 0 && [t, 'piano', 0.56, { n: ns[0], d: 2.2 }],
      [t, 'piano', i % 4 ? 0.36 : 0.5, { n: ns[[2, 3, 4, 3, 4, 2, 3, 4][i % 8]] + 12, d: 1.2, pan: i % 2 ? 0.3 : -0.3 }],
      i % 4 === 0 && [t, 'baque', 0.4, { n: 38 }],
      i % 4 === 2 && [t, 'aba', 0.3, { k: 1.25 }],
    ]
  }),
  batida: (t0, D, z, A, metal) => ritmo(t0, D, 0.15 * z, (i, t) => {
    const ns = A[Math.floor(i / 16) % 4]
    return [
      (i % 8 === 0 || i % 16 === 6) && [t, 'bumbo', 0.8],
      i % 8 === 4 && [t, 'palma', 0.46],
      i % 2 === 0 && [t, 'chiado', i % 4 ? 0.2 : 0.12],
      [0, 3, 6, 10, 12].includes(i % 16) && [t, 'nota', 0.6, { n: ns[0], d: 0.26, claro: 1100 }],
      i % 16 === 0 && [t, 'golpe', 0.42, { ns: ns.slice(1).map((n) => n + 12), d: 0.9 * z, claro: 2400, metal }],
    ]
  }),
  pulso: (t0, D, z, A, metal) => ritmo(t0, D, 0.16 * z, (i, t) => {
    const ns = A[Math.floor(i / 8) % 4]
    return [
      [t, 'nota', i % 4 ? 0.26 : 0.42, { n: ns[i % 4 === 2 ? 2 : 1] + 12, d: 0.13, claro: 2200, pan: i % 2 ? 0.3 : -0.3 }],
      i % 8 === 0 && [t, 'boom', 0.62, { n: ns[0] - 12, d: 1.2 }],
      i % 8 === 0 && [t, 'acorde', 0.3, { ns, d: Math.min(1.5 * z, D - t), a: 0.08, claro: metal ? 1500 : 2000 }],
    ]
  }),
  sintetizador: (t0, D, z, A) => ritmo(t0, D, 0.17 * z, (i, t) => {
    const ns = A[Math.floor(i / 16) % 4]
    return [
      [t, 'nota', 0.5, { n: ns[0] + (i % 2 ? 12 : 0), d: 0.15, claro: 1500 }],
      i % 2 === 0 && [t, 'nota', 0.26, { n: ns[[2, 4, 3, 4][(i / 2) % 4]] + 12, d: 0.2, claro: 3200, pan: i % 4 ? 0.5 : -0.5 }],
      i % 4 === 0 && [t, 'bumbo', 0.7],
      i % 8 === 4 && [t, 'palma', 0.34],
      i % 4 === 2 && [t, 'chiado', 0.2],
    ]
  }),
  fliper: (t0, D, z, A) => ritmo(t0, D, 0.12 * z, (i, t) => {
    const ns = A[Math.floor(i / 12) % 4]
    return [
      [t, 'chip', 0.28, { n: ns[[1, 2, 3, 4, 3, 2][i % 6]] + 12, d: 0.08, pan: i % 2 ? 0.3 : -0.3 }],
      i % 6 === 0 && [t, 'nota', 0.8, { n: ns[0], d: 0.28, claro: 1200 }],
      i % 6 === 0 && [t, 'bumbo', 0.6],
      i % 6 === 3 && [t, 'chiado', 0.3],
    ]
  }),
}

/** Tudo o que cada movimento precisa para virar som. */
interface Palco {
  T: TemposArte
  k: number
  D: number
  /** Um elemento que chega em t, com esta força. */
  el: (t: number, i: number, forca?: number) => Nota
  /** O acorde batido, com o grave por baixo. */
  bate: (t: number, forca: number) => Nota[]
  /** A frase de uma pancada só: o que enche antes dela. */
  enche: (de: number, ate: number, forca: number) => Nota
  /** As notas do primeiro acorde, bem agudas. */
  altas: number[]
}
const lado = (i: number) => (i % 2 ? 0.7 : -0.7)
const MOVE: Record<ArranjoArte, (p: Palco) => Nota[]> = {
  moldura: ({ T, k, el, bate }) => [
    [0, 'sopro', 0.3, { d: 0.75 * k, de: 260, ate: 2600, k: 0.45, pan: -0.6, para: 0.6 }],
    ...T.els.map((t, i) => el(t + 0.28 * k, i, 1 - i * 0.07)),
    ...bate(T.tit, 0.62),
  ],
  explode: ({ T, k, el, bate, enche, altas }) => [
    ...T.els.map((t, i) => el(t + 0.07 * k, i, 0.9)),
    enche(T.els[T.els.length - 1] + 0.1 * k, T.vira!, 0.42),
    ...bate(T.vira!, 0.82),
    [T.vira!, 'estouro', 0.46],
    [T.vira!, 'sopro', 0.36, { d: 0.6 * k, de: 5200, ate: 500, k: 0.08, pan: 0, para: 0 }],
    ...brilhos(T.vira! + 0.1 * k, 0.55 * k, 6, 0.2, altas),
  ],
  gigante: ({ T, k, el, bate, enche }) => [
    el(T.els[0] + 0.12 * k, 0, 1.1),
    [T.els[0] + 0.12 * k, 'bumbo', 0.5],
    [T.els[0] + 0.5 * k, 'bumbo', 0.34],
    enche(T.vira! - 0.42 * k, T.vira! + 0.36 * k, 0.4),
    // ele passa por cima de quem vê
    [T.vira! - 0.05 * k, 'sopro', 0.5, { d: 0.5 * k, de: 240, ate: 5600, k: 0.82, pan: 0, para: 0 }],
    ...bate(T.vira! + 0.36 * k, 0.86),
    ...cada(4, (i) => el(T.tit + (0.28 + i * 0.09) * k, i + 1, 0.7)),
  ],
  desfile: ({ T, k, el, bate }) => [
    // as fileiras entram de um lado e do outro
    ...T.els.flatMap((t, i): Nota[] => [[t, 'sopro', 0.3, { d: 0.5 * k, de: 300 + 120 * i, ate: 2400 + 500 * i, k: 0.35, pan: lado(i), para: -lado(i) }], el(t + 0.24 * k, i, 0.9)]),
    ...bate(T.tit - 0.1 * k, 0.8),
  ],
  lado: ({ T, k, el, bate }) => [
    [0, 'sopro', 0.44, { d: 0.6 * k, de: 280, ate: 3800, k: 0.7, pan: 0.9, para: 0.1 }],
    ...bate(0.48 * k, 0.72),
    ...T.els.map((t, i) => el(t + 0.15 * k, i, 1 - i * 0.08)),
  ],
  faixas: ({ T, k, el, bate, enche }) => [
    ...T.els.map((t, i): Nota => [t, 'sopro', 0.38, { d: 0.5 * k, de: 380 + 160 * i, ate: 3000 + 500 * i, k: 0.5, pan: lado(i), para: -lado(i) }]),
    ...T.els.map((t, i) => el(t + 0.36 * k, i, 0.7)),
    enche(T.vira! - 0.3 * k, T.vira! + 0.12 * k, 0.32),
    ...bate(T.vira! + 0.12 * k, 0.9),
    ...cada(4, (i) => el(T.vira! + (0.26 + i * 0.08) * k, i + 1, 0.55)),
  ],
  cartaz: ({ T, k, el, bate }) => [
    ...bate(T.tit, 0.85),
    [T.tit + 0.16 * k, 'bumbo', 0.5],
    [T.tit + 0.32 * k, 'bumbo', 0.5],
    ...T.els.map((t, i) => el(t + 0.15 * k, i, 1 - i * 0.06)),
  ],
  carimbo: ({ T, k, el, bate }) => {
    // cada um bate na tela no fim da queda
    const cai = 0.17 * k
    return [
      ...T.els.flatMap((t, i): Nota[] => [el(t + cai, i, 0.9), [t + cai, 'bumbo', 0.72 + i * 0.05], [t + cai, 'baque', 0.5, { n: 42 + i, d: 0.1 }]]),
      ...bate(T.tit + cai, 0.86),
      [T.tit + cai, 'palma', 0.36],
    ]
  },
}
/** Com a logo da pessoa: o som de cada jeito de ela aparecer, com a pancada no instante em que ela está inteira. */
const REVELA: Record<RevelaArte, (p: Palco) => Nota[]> = {
  luz: ({ T, k, bate, altas }) => {
    const d = T.vira! - T.els[0]
    return [
      // a luz passa da esquerda para a direita
      [T.els[0], 'sopro', 0.34, { d: d + 0.2 * k, de: 420, ate: 5200, k: 0.7, pan: -0.85, para: 0.85 }],
      [T.els[0], 'traco', 0.2, { d }],
      ...brilhos(T.els[0] + d * 0.25, d * 0.7, 7, 0.16, altas),
      ...bate(T.vira!, 0.6),
      [T.vira!, 'sino', 0.3, { n: altas[0], d: 2 }],
    ]
  },
  partes: ({ T, k, el, bate, enche }) => {
    const ult = T.els[T.els.length - 1]
    return [
      // cada letra é uma nota, subindo
      ...T.els.flatMap((t, i): Nota[] => [el(t + 0.17 * k, i, 1), [t + 0.17 * k, 'baque', 0.3, { n: 44 + (i % 5) * 2, d: 0.08, claro: 2200, pan: T.els.length > 1 ? (i / (T.els.length - 1)) * 1.2 - 0.6 : 0 }]]),
      enche(Math.max(0, ult - 0.1 * k), T.vira!, 0.3),
      ...bate(T.vira!, 0.8),
    ]
  },
  particulas: ({ T, k, bate, enche, altas }) => {
    const d = T.vira! - T.els[0]
    return [
      // o enxame gira e se fecha
      [T.els[0], 'sopro', 0.3, { d: d * 0.62, de: 900, ate: 4600, k: 0.5, pan: -0.9, para: 0.9 }],
      [T.els[0] + d * 0.36, 'sopro', 0.3, { d: d * 0.64, de: 5200, ate: 700, k: 0.5, pan: 0.9, para: 0 }],
      ...cada(16, (i): Nota => [T.els[0] + 0.05 * k + (i / 16) * d * 0.9, 'sino', 0.09 + 0.05 * (i % 3), { n: altas[(i * 3) % 4] + (i % 5 === 4 ? 12 : 0), d: 0.6, pan: i % 2 ? 0.7 : -0.7 }]),
      enche(T.els[0] + d * 0.4, T.vira!, 0.36),
      ...bate(T.vira!, 0.76),
      ...brilhos(T.vira! + 0.06 * k, 0.6 * k, 6, 0.18, altas),
    ]
  },
  mergulho: ({ T, k, bate, altas }) => [
    // a câmera começa colada nela e recua de uma vez
    [0, 'boom', 0.46, { n: 31, d: 1 }],
    [0.04 * k, 'sopro', 0.52, { d: T.vira! * 0.94, de: 4800, ate: 260, k: 0.86, pan: 0, para: 0 }],
    [T.vira! * 0.34, 'sopro', 0.3, { d: T.vira! * 0.6, de: 320, ate: 2600, k: 0.8, pan: -0.7, para: 0.7 }],
    ...bate(T.vira!, 0.84),
    [T.vira!, 'sino', 0.22, { n: altas[1], d: 1.8 }],
  ],
  traco: ({ T, k, el, bate, enche }) => {
    const ate = T.vira! - 0.4 * k
    return [
      // a caneta acesa corre o contorno; depois, a tinta sobe
      [T.els[0], 'traco', 0.3, { d: ate }],
      ...T.els.slice(0, 4).map((t): Nota => [t + 0.02, 'faisca', 0.24]),
      ...cada(5, (i) => el(ate * (0.24 + i * 0.17), i, 0.6)),
      enche(ate, T.vira!, 0.34),
      ...bate(T.vira!, 0.76),
    ]
  },
  impacto: ({ T, k, bate, altas }) => [
    // vem de trás da câmera e bate
    [0, 'sopro', 0.62, { d: T.vira! + 0.05 * k, de: 240, ate: 6200, k: 0.9, pan: 0, para: 0 }],
    [0, 'subida', 0.34, { d: T.vira!, n: 41 }],
    ...bate(T.vira!, 1.05),
    [T.vira!, 'baque', 0.9, { n: 36, d: 0.22, claro: 2600 }],
    [T.vira!, 'estouro', 0.34],
    [T.vira! + 0.02, 'boom', 0.62, { n: 26, d: 1.6 }],
    ...brilhos(T.vira! + 0.16 * k, 0.7 * k, 5, 0.14, altas),
  ],
  cortina: ({ T, k, el, bate }) => [
    // cada painel cruza a tela, e o último se abre
    ...T.els.flatMap((t, i): Nota[] => [[t, 'sopro', 0.38, { d: 0.46 * k, de: 340 + 150 * i, ate: 3000 + 700 * i, k: 0.55, pan: -0.85, para: 0.85 }], el(t + 0.24 * k, i, 0.8)]),
    [T.vira! - 0.46 * k, 'sopro', 0.42, { d: 0.5 * k, de: 520, ate: 5600, k: 0.6, pan: -0.9, para: 0.9 }],
    ...bate(T.vira! - 0.06 * k, 0.76),
  ],
  fatias: ({ T, k, el, bate }) => [
    // as fatias chegam de um lado e do outro, tremem e se encaixam
    ...T.els.flatMap((t, i): Nota[] => [[t, 'sopro', 0.24, { d: 0.34 * k, de: 500 + 160 * i, ate: 3600, k: 0.4, pan: lado(i + 1), para: 0 }], el(t + 0.2 * k, i, 0.55)]),
    [T.vira! - 0.2 * k, 'falha', 0.3, { d: 0.18 * k, n: 3 }],
    ...bate(T.vira!, 0.88),
    [T.vira!, 'baque', 0.7, { n: 48, d: 0.1, claro: 4200 }],
    [T.vira! + 0.03, 'falha', 0.18, { d: 0.14 * k, n: 5 }],
  ],
}
/** As notas da abertura desta arte. */
export function partituraDaArte({ D, m, palavras }: Pick<Tela, 'D' | 'm' | 'palavras'>, a: ArteAbertura): (Nota | false)[] {
  const comEla = !!a.revela && !!m.logo
  const T = temposDaArte(a, D, comEla)
  const { k } = T
  const V = VOZES[a.kit.som]
  const listas = ACORDES[V.humor]
  const A = listas[Math.round(semente(a.id) * 7) % listas.length]
  const [um] = A
  const altas = um.slice(1).map((n) => n + 24)
  const p: Palco = {
    T, k, D, altas,
    el(t, i, forca = 1) {
      const [som, f, jeito] = V.el(i, um[1 + (i % 4)] + 12)
      return [t, som, f * forca, { pan: i % 2 ? 0.4 : -0.4, ...jeito }]
    },
    bate: (t, forca) => [
      [t, 'golpe', 0.72 * forca, { ns: [um[0], ...um.slice(1).map((n) => n + 12)], d: 1.9, claro: V.humor === 'claro' ? 3400 : 2200, metal: V.metal }],
      [t, 'bumbo', 0.8 * forca],
      [t, 'boom', 0.5 * forca, { n: um[0] - 12, d: 1.2 }],
    ],
    enche: (de, ate, forca) => [Math.max(0, de), 'subida', forca, { d: Math.max(0.12, ate - Math.max(0, de)), n: um[0] }],
  }
  // o que segue embaixo começa depois da pancada mais tardia
  const depois = Math.max(T.tit, (T.vira ?? 0) + 0.36 * k) + 0.62 * k
  const [letra, forca, jeito] = V.letra
  return [
    [0, 'acorde', 0.17, { ns: um, d: Math.min(D, depois + 0.4), a: Math.min(0.9, depois * 0.7), claro: 1700 }],
    !!V.fundo && [0, V.fundo[0], V.fundo[1], { d: D }],
    ...(comEla ? REVELA[a.revela!] : MOVE[a.arranjo])(p),
    // uma nota para cada palavra do título, subindo pelo acorde
    ...cada(Math.min(6, palavras), (i): Nota => [T.tit + (0.05 + i * 0.07) * k, letra, forca, { n: (altas[i % 4] ?? 84) + (i > 3 ? 12 : 0) - 12, pan: i % 2 ? 0.32 : -0.32, ...jeito }]),
    !!m.sub.trim() && [T.sub + 0.05 * k, 'sino', 0.15, { n: altas[2], d: 1.3 }],
    ...BASES[V.base](depois, D, ANDA[a.ritmo], A, V.metal),
  ]
}
