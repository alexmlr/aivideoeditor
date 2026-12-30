// O som de cada modelo de abertura dos estilos (modernas, cinema, letras, papel, retrô, tech e temas), no tempo do desenho dele: o papel que
// cai, a letra que se escreve, a moeda que o corredor pega. Os instrumentos são os de vinhetaSintese.ts. Os tempos em segundos valem para 4 s
// ou mais; numa abertura mais curta, tudo entra mais depressa (k), como na imagem.
import {
  acaso, brilhos, cada, cama, DO, DO_M, FA, type Jeito, LA_B, LA_M, MI_M, type Nota, type Partitura, RE, RE_M, ritmo, SI_B, SOL, type Tela,
} from './vinhetaNotas'
import { tempoElastica } from './vinhetaLetras'
import { MOEDAS } from './vinhetaRetro'

/** Uma nota para cada palavra do título, até acabarem as notas: a primeira aos `ini`, e as outras de `passo` em `passo`. */
const naPalavra = (q: Tela, ini: number, passo: number, som: Nota[1], forca: number, notas: number[], jeito: Jeito = {}): Nota[] =>
  cada(Math.min(notas.length, q.palavras), (i) => [(ini + i * passo) * q.k, som, forca, { n: notas[i], pan: i % 2 ? 0.32 : -0.32, ...jeito }])
/** Em quantas linhas o título costuma ficar. */
const linhas = (q: Tela, max = 3) => Math.max(1, Math.min(max, Math.round(q.palavras / 2.4)))
const letras = (q: Tela) => [...q.m.titulo.replace(/\s+/g, '')].length
/** De um lado para o outro, conforme anda. */
const lado = (i: number, n: number) => -0.5 + i / Math.max(1, n - 1)

export const DAS_ABERTURAS: Record<string, Partitura> = {
  // ---------- modernas ----------
  liquido: (q) => {
    const { D, k, m } = q
    return [
      [0, 'acorde', 0.26, { ns: FA, d: D, a: k, claro: 1900 }],
      // as três ondas
      ...cada(3, (i): Nota => [[0, 0.2, 0.42][i] * k, 'sopro', 0.42 - i * 0.05, { d: 0.95 * k, de: 170 + 50 * i, ate: 900 + 500 * i, k: 0.6, pan: i % 2 ? 0.6 : -0.6, para: i % 2 ? -0.6 : 0.6 }]),
      [0.9 * k, 'boom', 0.55, { n: 29, d: 1.4 }],
      ...naPalavra(q, 0.9, 0.07, 'gota', 0.5, [69, 72, 76, 77, 81, 84]),
      !!m.sub && [1.4 * k, 'gota', 0.34, { n: 88 }],
      ...ritmo(1.65 * k, D, 0.36, (i, t) => [
        [t, 'gota', 0.14 + 0.1 * acaso(i), { n: [77, 84, 81, 88, 76, 86][i % 6], pan: i % 2 ? 0.6 : -0.6 }],
        i % 4 === 0 && [t, 'sino', 0.11, { n: i % 8 ? 84 : 81, d: 1.8 }],
      ]),
    ]
  },
  formas: (q) => {
    const { D, k } = q
    return [
      [0, 'bumbo', 0.6],
      // as peças se encaixam; depois, as do meio saem
      ...cada(9, (i): Nota => [(0.05 + i * 0.06) * k, 'pop', 0.4 + 0.2 * acaso(i), { k: 0.75 + i * 0.07 }]),
      ...cada(6, (i): Nota => [(0.76 + i * 0.05) * k, 'aba', 0.4, { k: 1.1, pan: lado(i, 6) }]),
      [1.05 * k, 'bumbo', 0.9],
      [1.05 * k, 'golpe', 0.65, { ns: [43, 55, 59, 62, 67, 71], d: 1.8 }],
      ...naPalavra(q, 1.05, 0.07, 'nota', 0.42, [67, 71, 74, 79, 83, 86], { d: 0.24 }),
      ...ritmo(1.55 * k, D, 0.2, (i, t) => {
        const ns = [SOL, MI_M, DO, RE][Math.floor(i / 8) % 4]
        return [
          [t, 'nota', i % 8 === 0 ? 0.52 : 0.38, { n: ns[[2, 4, 3, 4, 2, 3, 4, 3][i % 8]] + 12, d: 0.17, claro: 3000, pan: i % 2 ? 0.45 : -0.45 }],
          i % 8 === 0 && [t, 'nota', 0.66, { n: ns[0], d: 0.45, claro: 1300 }],
          i % 4 === 0 && [t, 'bumbo', 0.55],
          i % 4 === 2 && [t, 'aba', 0.42, { k: 1.25 }],
        ]
      }),
    ]
  },
  bento: (q) => {
    const { D, k, m } = q
    return [
      // um cartão de cada vez
      ...[0, 0.14, 0.22, 0.3, 0.38].map((t, i): Nota => [t * k, 'pop', 0.75, { k: 0.8 + i * 0.14 }]),
      [0, 'bumbo', 0.75],
      [0, 'acorde', 0.28, { ns: LA_B, d: D, a: 0.6 * k, claro: 1700 }],
      [0.45 * k, 'golpe', 0.7, { ns: [44, 56, 60, 63, 67, 72], d: 2.2 }],
      [0.5 * k, 'sopro', 0.28, { d: k, de: 700, ate: 4400, k: 0.5 }],
      ...naPalavra(q, 0.45, 0.07, 'nota', 0.4, [68, 72, 75, 79, 80, 84], { d: 0.26 }),
      !!m.sub && [0.95 * k, 'sino', 0.2, { n: 91, d: 1.4 }],
      ...ritmo(0.9 * k, D, 0.23, (i, t) => {
        const ns = [LA_B, SI_B, DO_M, SI_B][Math.floor(i / 8) % 4]
        return [
          [t, 'nota', 0.27, { n: ns[[1, 3, 4, 2, 4, 3, 2, 3][i % 8]] + 12, d: 0.17, claro: 3600, pan: i % 2 ? 0.5 : -0.5 }],
          i % 4 === 0 && [t, 'bumbo', 0.6],
          i % 8 === 4 && [t, 'palma', 0.32],
          i % 2 === 1 && [t, 'chiado', 0.15],
        ]
      }),
    ]
  },
  minima: (q) => {
    const { D, k, m } = q
    // o ponto cai aos 0,85 e quica três vezes
    const quica = [0.364, 0.727, 0.909].map((x) => (0.85 + 0.85 * x) * k)
    return [
      [0, 'acorde', 0.15, { ns: [48, 55, 64, 67], d: D, a: 1.1 * k, claro: 1500 }],
      [0, 'piano', 0.6, { n: 48, d: 3 }],
      [0.35 * k, 'piano', 0.42, { n: 64, d: 2.4 }],
      ...quica.flatMap((t, i): Nota[] => [
        [t, 'piano', [0.62, 0.42, 0.3][i], { n: [72, 76, 79][i], d: 2 }],
        [t, 'baque', [0.4, 0.24, 0.14][i], { n: 57, d: 0.05, claro: 2400 }],
      ]),
      !!m.sub && [1.25 * k, 'piano', 0.26, { n: 67 }],
      ...ritmo(2.4 * k, D, 0.8, (i, t) => [
        [t, 'piano', 0.28, { n: [74, 71, 67, 72, 69, 67][i % 6], pan: i % 2 ? 0.25 : -0.25 }],
        i % 3 === 0 && [t, 'piano', 0.34, { n: [43, 45, 41, 48][Math.floor(i / 3) % 4], d: 2.8 }],
      ]),
    ]
  },
  // ---------- cinema ----------
  cinema: ({ D, k, m }) => [
    [0, 'acorde', 0.36, { ns: [26, 38, 45, 50], d: D, a: 1.4 * k, claro: 900 }],
    [0.2 * k, 'acorde', 0.2, { ns: [57, 62, 65, 69], d: D - 0.2 * k, a: 1.6 * k, claro: 2600 }],
    // a luz atravessa a lente
    [0.45 * k, 'sopro', 0.32, { d: 1.5 * k, de: 240, ate: 3400, k: 0.5, pan: -0.8, para: 0.8 }],
    [0.5 * k, 'boom', 0.7, { n: 26, d: 2.2 }],
    [1.2 * k, 'sino', 0.22, { n: 86, d: 2.4 }],
    !!m.sub && [1.5 * k, 'sino', 0.13, { n: 93, d: 2 }],
    ...ritmo(2.5 * k, D, 1.7, (i, t) => [
      [t, 'boom', 0.4, { n: 26, d: 1.6 }],
      [t, 'sino', 0.09, { n: [81, 77, 84][i % 3], d: 2.2, pan: i % 2 ? 0.4 : -0.4 }],
    ]),
  ],
  trailer: ({ D, k, m }) => {
    const bate = 0.5 * k
    return [
      [0, 'subida', 0.5, { d: bate, n: 38 }],
      [bate, 'boom', 1, { n: 24, d: 2.4 }],
      [bate, 'golpe', 1, { ns: [38, 45, 50, 53, 57, 62], d: 2.8, claro: 1600, metal: true }],
      [bate, 'palma', 0.5],
      [bate, 'acorde', 0.4, { ns: [38, 45, 50, 57], d: D - bate, a: 0.5 * k, claro: 1100 }],
      !!m.sub && [bate + 0.75 * k, 'sopro', 0.2, { d: 0.6 * k, de: 400, ate: 3000, k: 0.6 }],
      // o brilho corre pelo metal
      [D * 0.36, 'sopro', 0.28, { d: Math.min(1.1, D * 0.4), de: 600, ate: 6200, k: 0.5 }],
      [D * 0.36 + 0.3 * k, 'sino', 0.2, { n: 86, d: 2.2 }],
      ...ritmo(bate + 1.4 * k, D, 1.4, (i, t) => [
        [t, 'boom', 0.8, { n: i % 2 ? 24 : 22, d: 1.8 }],
        [t, 'golpe', 0.7, { ns: i % 2 ? [38, 45, 50, 57] : [34, 41, 46, 50, 58], d: Math.min(1.6, Math.max(0.3, D - t)), claro: 1300, metal: true }],
      ]),
    ]
  },
  super8: (q) => {
    const { D, k, m } = q
    const passo = 0.36
    return [
      [0, 'projetor', 0.5, { d: D }],
      [0, 'vinil', 0.7, { d: D }],
      [0.05 * k, 'acorde', 0.15, { ns: LA_M, d: D - 0.05 * k, a: k, claro: 1200 }],
      // a frase se escreve e ganha um risco embaixo
      [0.25 * k, 'raspa', 0.12, { d: 0.95 * k, claro: 3400, k: 1.4, pan: -0.4, para: 0.4 }],
      [1.27 * k, 'raspa', 0.24, { d: 0.36 * k, claro: 3000, k: 1.6, pan: -0.3, para: 0.3 }],
      !!m.sub && [1.5 * k, 'piano', 0.24, { n: 88 }],
      ...ritmo(0.25 * k, D, passo, (i, t) => {
        const ns = [LA_M, FA, DO, SOL][Math.floor(i / 6) % 4]
        return [
          i % 6 === 0 && [t, 'piano', 0.6, { n: ns[0], d: 2.4 }],
          [t, 'piano', i % 3 ? 0.3 : 0.44, { n: ns[[2, 3, 4, 3, 4, 2][i % 6]] + 12, d: 1.5, pan: i % 2 ? 0.25 : -0.25 }],
        ]
      }),
    ]
  },
  espaco: (q) => {
    const { D, k, m } = q
    return [
      [0, 'acorde', 0.34, { ns: [29, 41, 48, 55, 62], d: D, a: 1.6 * k, claro: 1400 }],
      // as estrelas passam
      [0, 'sopro', 0.55, { d: 1.5 * k, de: 1900, ate: 240, k: 0.75, pan: -0.2, para: 0.2 }],
      [0.6 * k, 'boom', 0.75, { n: 24, d: 2.6 }],
      ...naPalavra(q, 0.62, 0.13, 'sino', 0.2, [74, 77, 81, 84, 86, 89], { d: 2.4 }),
      // o sol nasce
      [k, 'acorde', 0.26, { ns: [65, 69, 72, 76], d: D - k, a: 1.3 * k, claro: 3400 }],
      !!m.sub && [1.5 * k, 'sino', 0.16, { n: 93, d: 2.4 }],
      ...ritmo(2.2 * k, D, 0.8, (i, t) => [[t, 'sino', 0.1, { n: [86, 81, 89, 84, 77][i % 5], d: 2, pan: i % 2 ? 0.6 : -0.6 }]]),
    ]
  },
  suspense: ({ D, k, m }) => {
    // a lanterna procura; aos 1,45 a luz falha e acende
    const acende = 1.45 * k
    const fica = 1.77 * k
    return [
      [0, 'acorde', 0.34, { ns: [26, 38, 45], d: D, a: 0.5 * k, claro: 700 }],
      [0.05 * k, 'acorde', 0.15, { ns: [74, 75], d: 1.7 * k, a: 1.3 * k, claro: 3800 }],
      ...ritmo(0, acende, 0.72 * k, (_, t) => [
        [t, 'boom', 0.75, { n: 26, d: 0.4 }],
        [t + 0.22 * k, 'boom', 0.5, { n: 26, d: 0.32 }],
      ]),
      [acende, 'faisca', 0.55],
      [acende, 'falha', 0.3, { d: 0.32 * k, n: 4 }],
      [fica, 'boom', 1, { n: 24, d: 2.2 }],
      [fica, 'golpe', 0.85, { ns: [38, 44, 50, 56, 62], d: 2.4, claro: 1400, metal: true }],
      [fica, 'zumbe', 0.06, { d: Math.max(0.3, D - fica) }],
      !!m.sub && [2 * k, 'sopro', 0.2, { d: 0.6 * k, de: 300, ate: 1800, k: 0.6 }],
      ...ritmo(3.1 * k, D, 0.95, (_, t) => [
        [t, 'boom', 0.55, { n: 26, d: 0.4 }],
        [t + 0.24, 'boom', 0.36, { n: 26, d: 0.32 }],
      ]),
    ]
  },
  streaming: (q) => {
    const { D, k, m } = q
    const abre = 0.72 * k
    return [
      [0, 'sopro', 0.4, { d: abre * 1.25, de: 200, ate: 2600, k: 0.78, pan: -0.2, para: 0.2 }],
      // as faixas de luz caem
      ...cada(10, (i): Nota => [(0.03 + 0.38 * acaso(i + 2)) * k, 'sino', 0.09, { n: [74, 78, 81, 85, 86][i % 5] + (i > 4 ? 12 : 0), d: 0.5, pan: lado(i, 10) }]),
      [abre, 'boom', 0.95, { n: 26, d: 2.4 }],
      [abre, 'golpe', 0.85, { ns: [38, 50, 57, 62, 66, 69], d: 2.8, claro: 3000 }],
      [abre, 'acorde', 0.4, { ns: [38, 50, 57, 62, 66], d: D - abre, a: 0.5 * k, claro: 2100 }],
      ...naPalavra(q, 0.78, 0.1, 'sino', 0.14, [81, 86, 90, 93], { d: 1.6 }),
      // o reflexo passa pelo título
      [1.5 * k, 'sopro', 0.22, { d: 1.1 * k, de: 900, ate: 6000, k: 0.5 }],
      [(m.sub ? 1.45 : 1.9) * k, 'sino', 0.18, { n: 93, d: 2.4 }],
      ...ritmo(2.6 * k, D, 0.7, (i, t) => [[t, 'sino', 0.13, { n: [81, 85, 78, 86][i % 4], d: 1.8, pan: i % 2 ? 0.5 : -0.5 }]]),
    ]
  },
  // ---------- letras ----------
  elastica: ({ D, k }) => {
    const { passo, fim } = tempoElastica(D)
    // a cada batida uma linha estica; na seguinte ao fim, todas se acertam
    const n = Math.ceil(fim / passo - 1e-6)
    const chega = n * passo
    return [
      ...cada(n, (i): (Nota | false)[] => [
        [i * passo, 'bumbo', 0.95],
        [i * passo, 'nota', 0.75, { n: [31, 38, 34, 41, 36][i % 5], d: 0.3, claro: 1500 }],
        [i * passo, 'golpe', 0.55, { ns: [[55, 58, 62], [57, 62, 65], [58, 62, 65], [60, 65, 69], [60, 63, 67]][i % 5], d: 0.26, claro: 2600 }],
        [i * passo + 0.03 * k, 'gota', 0.4, { n: 58 + i * 3, d: 0.2, pan: i % 2 ? 0.3 : -0.3 }],
        i % 2 === 1 && [i * passo, 'palma', 0.55],
      ]).flat(),
      [chega, 'boom', 0.95, { n: 31, d: 1.4 }],
      [chega, 'golpe', 0.85, { ns: [43, 55, 58, 62, 65, 70], d: 2 }],
      ...ritmo(chega + passo, D, passo / 2, (i, t) => {
        const ns = [[43, 55, 58, 62, 65], [39, 55, 58, 62, 67], [41, 53, 57, 60, 65], [38, 53, 57, 62, 65]][Math.floor(i / 8) % 4]
        return [
          i % 4 === 1 && [t, 'bumbo', 0.75],
          i % 4 === 3 && [t, 'palma', 0.5],
          [t, 'chiado', i % 2 ? 0.24 : 0.13],
          (i % 8 === 1 || i % 8 === 4 || i % 8 === 6) && [t, 'nota', 0.6, { n: ns[0], d: 0.24, claro: 1300 }],
          i % 8 === 3 && [t, 'golpe', 0.45, { ns: ns.slice(1), d: 0.24, claro: 2400 }],
        ]
      }),
    ]
  },
  eco: ({ D, k, m }) => {
    // os ecos vão e, aos 1,75, voltam para o lugar
    const volta = 1.75 * k
    return [
      [0, 'acorde', 0.17, { ns: [40, 47, 52, 59], d: D, a: 0.5 * k, claro: 1200 }],
      [0, 'bumbo', 0.9],
      [0, 'golpe', 0.85, { ns: MI_M, d: 1.4, claro: 3400 }],
      ...cada(8, (i): Nota => [(0.28 + i * 0.1) * k, 'golpe', 0.5 * 0.8 ** i, { ns: [64, 67, 71], d: 0.24, claro: 3200 - 300 * i }]),
      [1.02 * k, 'sopro', 0.42, { d: 0.75 * k, de: 300, ate: 4200, k: 0.93 }],
      [volta, 'boom', 0.9, { n: 28, d: 1.6 }],
      [volta, 'golpe', 0.75, { ns: [40, 52, 59, 64, 67, 71], d: 2.2 }],
      !!m.sub && [1.6 * k, 'sino', 0.16, { n: 88, d: 1.6 }],
      ...ritmo(2.1 * k, D, 0.15, (i, t) => {
        const ns = [MI_M, DO, LA_M, SOL][Math.floor(i / 16) % 4]
        // cada nota soa três vezes, cada vez mais longe
        const j = i % 4
        return [
          j < 3 && [t, 'nota', [0.42, 0.22, 0.11][j], { n: ns[2 + (Math.floor(i / 4) % 3)] + 12, d: 0.16, pan: [0, 0.6, -0.6][j] }],
          i % 8 === 0 && [t, 'bumbo', 0.6],
          i % 8 === 0 && [t, 'nota', 0.4, { n: ns[0], d: 0.7, claro: 900 }],
          i % 8 === 4 && [t, 'chiado', 0.2],
        ]
      }),
    ]
  },
  cartaz: (q) => {
    const { D, k, m } = q
    return [
      [0, 'acorde', 0.26, { ns: [45, 52, 59, 61], d: D, a: 0.4 * k, claro: 1700 }],
      // um arco de cada vez
      ...[0.1, 0.18, 0.24, 0.32, 0.4, 0.46].map((t, i): Nota => [t * k, 'nota', 0.45, { n: [45, 52, 57, 61, 64, 71][i], d: 0.42, claro: 3000, pan: lado(i, 6) }]),
      [0.1 * k, 'sopro', 0.3, { d: 1.15 * k, de: 300, ate: 2600, k: 0.5, pan: 0.6, para: 0.1 }],
      [0.45 * k, 'bumbo', 0.8],
      ...naPalavra(q, 0.45, 0.075, 'baque', 0.42, [45, 47, 49, 50, 52], { d: 0.08, claro: 2000 }),
      [1.25 * k, 'golpe', 0.65, { ns: [45, 57, 61, 64, 71], d: 2 }],
      !!m.sub && [0.9 * k, 'aba', 0.4, { k: 1.2, pan: -0.5 }],
      ...ritmo(1.6 * k, D, 0.2, (i, t) => {
        const ns = [[45, 57, 61, 64, 71], [42, 57, 61, 64, 69], [38, 57, 62, 66, 69], [40, 56, 59, 64, 71]][Math.floor(i / 8) % 4]
        return [
          i % 4 === 0 && [t, 'nota', 0.55, { n: ns[0] + (i % 8 ? 7 : 0), d: 0.34, claro: 1200 }],
          i % 2 === 1 && [t, 'nota', 0.3, { n: ns[1 + ((i >> 1) % 4)], d: 0.2, claro: 3400, pan: i % 4 === 1 ? -0.4 : 0.4 }],
          i % 8 === 0 && [t, 'bumbo', 0.55],
          i % 8 === 4 && [t, 'palma', 0.35],
          [t, 'chiado', i % 4 === 2 ? 0.24 : 0.1],
        ]
      }),
    ]
  },
  grifo: (q) => {
    const { D, k, m } = q
    const n = linhas(q)
    const passo = Math.min(0.3, 0.8 / n)
    return [
      [0, 'acorde', 0.13, { ns: SOL, d: D, a: 0.8 * k, claro: 1500 }],
      [0, 'raspa', 0.3, { d: 0.22 * k, claro: 2200, k: 0.5 }],
      // o marca-texto passa por cada linha
      ...cada(n, (i): Nota => [(0.55 + i * passo) * k, 'raspa', 0.46, { d: (passo + 0.12) * k, claro: 1700 + 120 * i, k: 2.4, pan: -0.5, para: 0.5 }]),
      // a caneta dá a volta na última palavra e escreve embaixo
      q.palavras > 1 && [1.27 * k, 'raspa', 0.34, { d: 0.5 * k, claro: 3600, k: 2, pan: 0.2, para: 0.45 }],
      ...(m.sub ? cada(9, (i): Nota => [(1.57 + i * 0.052) * k, 'raspa', 0.24, { d: 0.04, claro: 3900 + 700 * acaso(i), k: 1.8, pan: lado(i, 9) * 0.7 }]) : []),
      ...(m.sub ? [1.96, 2.16].map((t): Nota => [t * k, 'raspa', 0.26, { d: 0.12 * k, claro: 3800, k: 1.8, pan: -0.45 }]) : []),
      ...ritmo(0.05 * k, D, 0.25, (i, t) => {
        const ns = [SOL, MI_M, DO, RE][Math.floor(i / 8) % 4]
        return [
          i % 8 === 0 && [t, 'piano', 0.6, { n: ns[0], d: 2.2 }],
          [0, 3, 6].includes(i % 8) && [t, 'piano', 0.42, { n: ns[2 + (i % 3)] + 12, d: 1.2, pan: 0.2 }],
          [2, 5].includes(i % 8) && [t, 'piano', 0.3, { n: ns[2] + 12, d: 1, pan: -0.2 }],
          i % 8 === 0 && i > 0 && [t, 'bumbo', 0.42],
          i % 8 === 4 && [t, 'aba', 0.34, { k: 0.8 }],
        ]
      }),
    ]
  },
  painel: ({ D, k, m }) => {
    // as plaquinhas viram a cada 0,062 e param aos poucos, entre 0,6 e 1,7
    const passo = 0.062
    return [
      [0, 'acorde', 0.14, { ns: [41, 48, 57, 64], d: D, a: 0.6 * k, claro: 1300 }],
      ...cada(28, (i): (Nota | false)[] => {
        const t = i * passo
        const f = t < 0.62 ? 1 : Math.max(0.16, 1 - (t - 0.62) / 1.1)
        return [
          [t * k, 'aba', 0.62 * f, { k: 0.8 + 0.5 * acaso(i), pan: acaso(i + 3) * 1.4 - 0.7 }],
          f > 0.4 && [(t + 0.019) * k, 'aba', 0.44 * f, { k: 0.8 + 0.5 * acaso(i + 40), pan: acaso(i + 43) * 1.4 - 0.7 }],
          f > 0.7 && [(t + 0.041) * k, 'aba', 0.36 * f, { k: 0.8 + 0.5 * acaso(i + 80), pan: acaso(i + 83) * 1.4 - 0.7 }],
        ]
      }).flat(),
      !!m.sub && [0.95 * k, 'sopro', 0.22, { d: 0.5 * k, de: 300, ate: 1800, k: 0.5 }],
      // o aviso do saguão
      [1.75 * k, 'sino', 0.34, { n: 76, d: 1.9, pan: -0.15 }],
      [2.05 * k, 'sino', 0.34, { n: 72, d: 2.4, pan: 0.15 }],
      [1.75 * k, 'acorde', 0.16, { ns: [53, 60, 64, 69], d: D - 1.75 * k, a: 0.4 * k, claro: 2200 }],
      ...ritmo(3 * k, D, 0.6, (i, t) => [
        [t, 'nota', 0.26, { n: [65, 72, 69, 76][i % 4], d: 0.3, pan: i % 2 ? 0.4 : -0.4 }],
        i % 4 === 3 && [t + 0.1, 'aba', 0.3, { k: 1.1, pan: 0.5 }],
      ]),
    ]
  },
  // ---------- papel ----------
  rasgado: (q) => {
    const { D, k, m } = q
    const n = linhas(q, 4)
    const fim = (0.34 + n * 0.2) * k
    return [
      // os dois pedaços grandes e, depois, uma tira por linha
      [0, 'raspa', 0.5, { d: 0.3 * k, claro: 2200, k: 0.5, pan: -0.7, para: -0.2 }],
      [0.24 * k, 'baque', 0.7, { n: 34, pan: -0.3 }],
      [0.1 * k, 'raspa', 0.42, { d: 0.3 * k, claro: 2900, k: 0.5, pan: 0.7, para: 0.2 }],
      ...cada(n, (i): Nota[] => [
        [(0.34 + i * 0.2) * k, 'raspa', 0.36, { d: 0.17 * k, claro: 2700 + 250 * i, k: 0.6, pan: i % 2 ? 0.3 : -0.3 }],
        [(0.47 + i * 0.2) * k, 'baque', 0.9, { n: 38 + 2 * i, pan: i % 2 ? 0.2 : -0.2 }],
      ]).flat(),
      ...(m.sub ? ([[0.95 * k, 'raspa', 0.32, { d: 0.17 * k, claro: 3300 }], [1.1 * k, 'baque', 0.55, { n: 45 }]] as Nota[]) : []),
      ...ritmo(fim, D, 0.17, (i, t) => {
        const ns = [LA_M, LA_M, FA, SOL][Math.floor(i / 8) % 4]
        return [
          i % 8 === 0 && [t, 'bumbo', 0.85],
          i % 8 === 5 && [t, 'bumbo', 0.6],
          i % 8 === 4 && [t, 'palma', 0.7],
          [t, 'chiado', i % 2 ? 0.12 : 0.24],
          [0, 3, 5].includes(i % 8) && [t, 'nota', 0.62, { n: ns[0] - 12 + (i % 8 === 3 ? 12 : 0), d: 0.26, claro: 1100 }],
          (i % 8 === 2 || i % 8 === 7) && [t, 'golpe', 0.36, { ns: ns.slice(1), d: 0.16, claro: 2800 }],
        ]
      }),
    ]
  },
  recortes: (q) => {
    const { D, k, m } = q
    const n = letras(q)
    const passo = Math.min(0.04, 0.9 / Math.max(1, n))
    return [
      ...cada(4, (i): Nota => [i * 0.05 * k, 'raspa', 0.27, { d: 0.2 * k, claro: 2100 + 400 * i, k: 0.5, pan: i % 2 ? 0.6 : -0.6 }]),
      // cada letra é colada no lugar
      ...cada(Math.min(26, n), (i): Nota => [(0.2 + i * passo * Math.max(1, n / 26)) * k, 'baque', 0.4 + 0.2 * acaso(i), { n: 44 + Math.round(8 * acaso(i + 5)), d: 0.06, claro: 2600, pan: lado(i, Math.min(26, n)) }]),
      ...(m.sub ? ([[1.05 * k, 'raspa', 0.4, { d: 0.2 * k, claro: 2700, pan: -0.4, para: 0.4 }], [1.22 * k, 'baque', 0.6, { n: 40 }]] as Nota[]) : []),
      // um contrabaixo que anda na ponta dos pés
      ...ritmo(0.2 * k, D, 0.28, (i, t) => [
        [t, 'nota', 0.62, { n: [38, 41, 43, 44, 45, 48, 45, 41][i % 8], d: 0.3, claro: 900 }],
        i % 2 === 1 && [t, 'aba', 0.36, { k: 1.3, pan: 0.2 }],
        [t + 0.14, 'chiado', i % 2 ? 0.18 : 0.1],
        i % 8 === 6 && [t, 'golpe', 0.42, { ns: [62, 65, 68, 72], d: 0.2, claro: 3200 }],
        i % 8 === 2 && [t, 'golpe', 0.34, { ns: [60, 65, 69], d: 0.16, claro: 2800 }],
      ]),
    ]
  },
  camadas: (q) => {
    const { D, k, m } = q
    return [
      [0, 'acorde', 0.24, { ns: FA, d: D, a: 0.9 * k, claro: 1700 }],
      // uma folha recortada abre atrás da outra
      ...cada(6, (i): Nota => [(0.05 + i * 0.075) * k, 'raspa', 0.19, { d: 0.3 * k, claro: 1500 + 300 * i, k: 0.6, pan: i % 2 ? 0.45 : -0.45 }]),
      [0.6 * k, 'boom', 0.42, { n: 29, d: 1.4 }],
      ...naPalavra(q, 0.72, 0.08, 'piano', 0.5, [65, 69, 72, 76, 77, 81], { d: 1.8 }),
      !!m.sub && [1.4 * k, 'sino', 0.17, { n: 89, d: 1.8 }],
      ...ritmo(1.5 * k, D, 0.32, (i, t) => {
        const ns = [FA, RE_M, SI_B, DO][Math.floor(i / 6) % 4]
        return [
          i % 6 === 0 && [t, 'piano', 0.5, { n: ns[0], d: 2.4 }],
          [t, 'piano', i % 3 ? 0.26 : 0.36, { n: ns[[2, 3, 4, 3, 4, 2][i % 6]] + 12, d: 1.4, pan: i % 2 ? 0.3 : -0.3 }],
        ]
      }),
    ]
  },
  lousa: (q) => {
    const { D, k, m } = q
    const n = letras(q)
    const passo = Math.min(0.05, 1.05 / Math.max(1, n))
    return [
      // o giz: um toque e um risquinho por letra
      ...cada(n, (i): Nota[] => [
        [(0.12 + i * passo) * k, 'aba', 0.2 + 0.14 * acaso(i), { k: 1.2 + 0.4 * acaso(i + 8), pan: lado(i, n) * 0.7 }],
        [(0.125 + i * passo) * k, 'raspa', 0.22 + 0.12 * acaso(i + 3), { d: 0.045 + 0.03 * acaso(i), claro: 3300 + 1500 * acaso(i + 1), k: 1.5, pan: lado(i, n) * 0.7 }],
      ]).flat(),
      [1.2 * k, 'raspa', 0.34, { d: 0.42 * k, claro: 3000, k: 1.2, pan: -0.5, para: 0.5 }],
      [1.45 * k, 'raspa', 0.26, { d: 0.32 * k, claro: 3400, k: 1.2, pan: -0.3, para: 0.4 }],
      ...(m.sub ? cada(8, (i): Nota => [(1.5 + i * 0.062) * k, 'raspa', 0.15, { d: 0.045, claro: 4200, k: 1.5, pan: lado(i, 8) * 0.6 }]) : []),
      ...ritmo(0.12 * k, D, 0.22, (i, t) => {
        const ns = [DO, FA, SOL, DO][Math.floor(i / 8) % 4]
        return [
          i % 8 === 0 && [t, 'nota', 0.55, { n: ns[0] + 12, d: 0.55, claro: 1400 }],
          [t, 'nota', i % 4 ? 0.36 : 0.5, { n: ns[[2, 4, 3, 4, 2, 3, 4, 3][i % 8]] + 12, d: 0.26, claro: 3800, pan: i % 2 ? 0.35 : -0.35 }],
          i % 8 === 4 && [t, 'aba', 0.34, { k: 0.75 }],
        ]
      }),
    ]
  },
  grafite: ({ D, k, m }) => [
    // a lata balança, e o spray passa: o fundo, as três cores do título
    ...cada(3, (i): Nota => [i * 0.075 * k, 'aba', 0.5, { k: 1.7 + 0.25 * i, pan: -0.3 }]),
    [0.03 * k, 'jato', 0.24, { d: 0.62 * k, pan: -0.7, para: 0.6 }],
    ...[0.4, 0.55, 0.72].map((t, i): Nota => [(t + 0.03) * k, 'jato', 0.22 + 0.04 * i, { d: 0.5 * k, pan: i % 2 ? 0.6 : -0.6, para: i % 2 ? -0.4 : 0.6 }]),
    ...(m.sub ? ([[1.25 * k, 'raspa', 0.34, { d: 0.4 * k, claro: 2400, k: 0.7 }], [1.5 * k, 'jato', 0.24, { d: 0.24 * k }]] as Nota[]) : []),
    ...ritmo(0.4 * k, D, 0.165, (i, t) => {
      const ns = [DO_M, LA_B, [41, 53, 56, 60, 63], [43, 53, 55, 59, 62]][Math.floor(i / 16) % 4]
      return [
        [0, 3, 10].includes(i % 16) && [t, 'boom', 0.85, { n: ns[0] - 12 < 28 ? ns[0] : ns[0] - 12, d: 0.6 }],
        i % 8 === 4 && [t, 'palma', 0.85],
        [t, 'chiado', i % 2 ? 0.13 : 0.26, { pan: i % 4 ? 0.25 : -0.25 }],
        i % 16 === 14 && [t + 0.083, 'chiado', 0.2],
        i % 16 === 0 && [t, 'golpe', 0.5, { ns: ns.slice(1), d: 0.9, claro: 1900 }],
        i % 16 === 6 && [t, 'golpe', 0.34, { ns: ns.slice(1), d: 0.3, claro: 2200 }],
      ]
    }),
  ],
  zine: ({ D, k, m }) => {
    // cada tinta é uma batida da prensa: as bolinhas, as faixas, o título e a segunda cor dele
    const bate = 0.62 * k
    return [
      [0, 'raspa', 0.4, { d: 0.3 * k, claro: 900, k: 0.7, pan: -0.7, para: 0.5 }],
      ...[0.02, 0.18, 0.34].map((t, i): Nota => [t * k, 'baque', 0.75 + 0.08 * i, { n: 33 + 2 * i, d: 0.16, pan: [-0.4, 0.4, 0][i] }]),
      [bate, 'baque', 0.6, { n: 38, d: 0.16 }],
      [bate, 'golpe', 0.62, { ns: [40, 47, 52, 59, 64], d: 0.9, claro: 2600 }],
      ...(m.sub ? ([[k, 'raspa', 0.34, { d: 0.22 * k, claro: 1600 }], [1.2 * k, 'baque', 0.6, { n: 42 }]] as Nota[]) : []),
      ...ritmo(bate, D, 0.165, (i, t) => {
        const ns = [[40, 47, 52, 59], [43, 50, 55, 59], [45, 52, 57, 61], [38, 45, 50, 57]][Math.floor(i / 8) % 4]
        return [
          i % 4 === 0 && [t, 'bumbo', i ? 0.85 : 0.5],
          i % 4 === 2 && [t, 'palma', 0.75],
          [t, 'chiado', i % 2 ? 0.16 : 0.28],
          [0, 3, 6].includes(i % 8) && i > 2 && [t, 'golpe', 0.55, { ns, d: 0.22, claro: 2400 }],
          i % 2 === 0 && [t, 'nota', 0.55, { n: ns[0] - 12, d: 0.17, claro: 1500 }],
        ]
      }),
    ]
  },
  // ---------- retrô ----------
  vhs: ({ D, k }) => {
    const certa = 0.9 * k
    return [
      // a fita entra, e a imagem rola até se acertar
      [0, 'baque', 0.8, { n: 33, d: 0.16 }],
      [0.07 * k, 'clique', 0.7],
      [0.02 * k, 'raspa', 0.34, { d: 0.88 * k, claro: 5200, k: 0.35 }],
      [0.1 * k, 'falha', 0.26, { d: 0.65 * k, n: 6 }],
      [certa, 'boom', 0.45, { n: 33, d: 1.2 }],
      [certa, 'golpe', 0.65, { ns: [45, 57, 60, 64, 71], d: 2.2, claro: 2600 }],
      [certa, 'acorde', 0.38, { ns: LA_M, d: D - certa, a: 0.3 * k, claro: 1800 }],
      [certa, 'raspa', 0.035, { d: D - certa, claro: 6200, k: 0.3 }],
      // a cada 2,3 s a fita falha
      ...cada(D / 2.3, (i): (Nota | false)[] => {
        const t = (i + 1) * 2.3
        return t > 1.6 * k ? [[t, 'raspa', 0.26, { d: 0.17, claro: 5200, k: 0.35 }], [t, 'falha', 0.16, { d: 0.15, n: 20 + i }]] : []
      }).flat(),
      ...ritmo(certa, D, 0.19, (i, t) => {
        const ns = [LA_M, FA, DO, MI_M][Math.floor(i / 16) % 4]
        return [
          [t, 'nota', 0.42, { n: ns[[1, 3, 4, 2, 4, 3, 2, 4][i % 8]] + 12, d: 0.28, claro: 2600, pan: i % 2 ? 0.5 : -0.5 }],
          (i % 8 === 0 || i % 16 === 11) && [t, 'bumbo', i ? 0.75 : 0.45],
          i % 8 === 4 && [t, 'palma', 0.6],
          i % 8 === 0 && [t, 'nota', 0.55, { n: ns[0], d: 0.7, claro: 900 }],
          i % 2 === 0 && [t, 'chiado', 0.18],
        ]
      }),
    ]
  },
  anos80: ({ D, k, m }) => {
    // o sol sobe; aos 0,45 entra o título e, com ele, a bateria
    const ini = 0.45 * k
    return [
      [0, 'subida', 0.36, { d: ini, n: 45 }],
      [ini, 'boom', 0.9, { n: 33, d: 1.3 }],
      [ini, 'golpe', 0.75, { ns: [45, 57, 60, 64, 69], d: 1.8, claro: 4200 }],
      [1.15 * k, 'sino', 0.2, { n: 93, d: 1.8 }],
      !!m.sub && [1.2 * k, 'zumbe', 0.13, { d: Math.max(0.4, Math.min(1.2, D - 1.2 * k)) }],
      ...ritmo(ini, D, 0.145 * 16, (i, t) => [[t, 'acorde', 0.2, { ns: [LA_M, FA, SOL, MI_M][i % 4].slice(1), d: Math.min(0.145 * 17, Math.max(0.2, D - t)), a: 0.08, claro: 2200 }]]),
      ...ritmo(ini, D, 0.145, (i, t) => {
        const ns = [LA_M, FA, SOL, MI_M][Math.floor(i / 16) % 4]
        return [
          // o baixo corre em colcheias
          [t, 'nota', i % 4 ? 0.42 : 0.58, { n: ns[0] - 12, d: 0.13, claro: 1200 }],
          i % 4 === 0 && [t, 'bumbo', 0.85],
          i % 8 === 4 && [t, 'palma', 0.85],
          i % 4 === 2 && [t, 'chiado', 0.28],
          i % 2 === 0 && [t, 'nota', 0.26, { n: ns[[4, 3, 2, 3, 4, 2, 3, 4][(i / 2) % 8]] + 12, d: 0.24, claro: 5000, pan: i % 4 ? 0.55 : -0.55 }],
        ]
      }),
    ]
  },
  anos70: (q) => {
    const { D, k, m } = q
    const passo = 0.145
    return [
      [0, 'vinil', 0.9, { d: D }],
      // uma faixa de cor atrás da outra
      ...cada(5, (i): Nota => [i * 0.07 * k, 'nota', 0.42, { n: [41, 48, 53, 57, 60][i], d: 0.6, claro: 1700, pan: lado(i, 5) }]),
      [0, 'sopro', 0.28, { d: k, de: 260, ate: 1700, k: 0.6 }],
      ...naPalavra(q, 0.5, 0.1, 'golpe', 0.5, [65, 67, 69, 72, 74], { d: 0.3, claro: 2600 }).map(([t, s, v, j]): Nota => [t, s, v, { ...j, ns: [j!.n! - 12, j!.n! - 5, j!.n!] }]),
      // a sombra das letras sai para o lado
      [k, 'raspa', 0.24, { d: 0.5 * k, claro: 1400, k: 0.6, pan: -0.2, para: 0.5 }],
      !!m.sub && [1.25 * k, 'sino', 0.16, { n: 84, d: 1.4 }],
      ...ritmo(0.5 * k, D, passo, (i, t) => {
        const ns = [[41, 57, 60, 63, 67], [46, 58, 62, 65, 68]][Math.floor(i / 16) % 2]
        const j = i % 16
        return [
          [0, 3, 6, 10, 11].includes(j) && [t, 'nota', 0.66, { n: ns[0] + (j === 6 ? 12 : j === 11 ? 10 : 0), d: 0.2, claro: 1100 }],
          [0, 7, 10].includes(j) && [t, 'bumbo', 0.8],
          j % 8 === 4 && [t, 'palma', 0.7],
          [t, 'chiado', j % 4 === 2 ? 0.28 : 0.12],
          // a guitarra abafada
          [2, 5, 9, 14].includes(j) && [t, 'golpe', 0.4, { ns: ns.slice(1), d: 0.12, claro: j % 4 === 1 ? 4600 : 2000 }],
        ]
      }),
    ]
  },
  cromado: (q) => {
    const { D, k, m } = q
    const n = Math.min(14, letras(q))
    const total = Math.min(0.045 * letras(q), 0.75)
    return [
      [0, 'acorde', 0.24, { ns: [40, 52, 59, 63, 66], d: D, a: 0.8 * k, claro: 2800 }],
      [0, 'sopro', 0.32, { d: k, de: 500, ate: 6200, k: 0.6 }],
      // as formas de metal
      ...cada(3, (i): Nota => [(0.15 + i * 0.12) * k, 'gota', 0.42, { n: 57 + i * 7, d: 0.3, pan: lado(i, 3) }]),
      [0.3 * k, 'boom', 0.75, { n: 28, d: 1.4 }],
      ...cada(n, (i): Nota => [(0.32 + (i / Math.max(1, n)) * total) * k, 'sino', 0.13, { n: [76, 80, 83, 87, 88, 92, 95][i % 7], d: 0.8, pan: lado(i, n) }]),
      // os brilhos
      ...brilhos(k, 0.7 * k, 7, 0.15, [92, 95, 99, 100]),
      !!m.sub && [1.3 * k, 'sino', 0.16, { n: 95, d: 1.6 }],
      ...ritmo(1.2 * k, D, 0.115, (i, t) => {
        const ns = [[40, 59, 63, 66, 71], [44, 59, 63, 66, 71], [45, 61, 64, 68, 71], [47, 59, 63, 66, 69]][Math.floor(i / 16) % 4]
        const j = i % 16
        return [
          (j === 0 || j === 10) && [t, 'bumbo', 0.85],
          (j === 4 || j === 12) && [t, 'palma', 0.7],
          [t, 'chiado', j % 4 === 2 ? 0.26 : j % 2 ? 0.08 : 0.16],
          [0, 6, 10].includes(j) && [t, 'nota', 0.6, { n: ns[0], d: 0.26, claro: 1100 }],
          [0, 3, 6, 9, 12, 14].includes(j) && [t, 'nota', 0.3, { n: ns[1 + ((i * 3) % 4)] + 12, d: 0.18, claro: 5600, pan: i % 2 ? 0.5 : -0.5 }],
        ]
      }),
    ]
  },
  pixel: (q) => {
    const { D, k, m } = q
    const n = letras(q)
    const passo = Math.min(0.05, 0.85 / Math.max(1, n))
    const nota = [72, 74, 76, 79, 81]
    return [
      // as letras caem, uma nota cada
      ...cada(Math.min(18, n), (i): Nota => [(0.36 + i * passo * Math.max(1, n / 18)) * k, 'chip', 0.55, { n: nota[i % 5] + 12 * (Math.floor(i / 5) % 2), d: 0.05, pan: lado(i, Math.min(18, n)) * 0.6 }]),
      ...cada(3, (i): Nota => [(0.15 + i * 0.12) * k, 'chip', 0.4, { n: [60, 64, 67][i], d: 0.06, pan: -0.5 }]),
      // o texto menor pisca antes de ficar
      ...(m.sub ? cada(3, (i): Nota => [(1.33 + i * 0.222) * k, 'chip', 0.5, { n: 91, d: 0.06, pan: 0.2 }]) : []),
      // cada moeda, na hora em que o corredor pega
      ...cada((D - MOEDAS.ini) / MOEDAS.cada + 1, (i): Nota[] => {
        const t = MOEDAS.ini + i * MOEDAS.cada
        return [[t, 'chip', 0.85, { n: 83, d: 0.06, pan: -0.4 }], [t + 0.06, 'chip', 0.85, { n: 88, d: 0.26, pan: -0.4 }]]
      }).flat(),
      ...ritmo(1.2 * k, D, 0.12, (i, t) => {
        const [baixo, a] = [[45, 4], [41, 2], [48, 3], [43, 1]][Math.floor(i / 16) % 4]
        const j = [0, 2, 1, 3, 2, 4, 3, 1, 0, 1, 2, 4, 3, 2, 1, 2][i % 16]
        return [
          i % 2 === 0 && [t, 'chip', 0.75, { n: baixo + (i % 4 ? 12 : 0), d: 0.1 }],
          [t, 'chip', 0.36, { n: nota[(j + a) % 5], d: 0.08, pan: i % 2 ? 0.35 : -0.35 }],
          i % 4 === 0 && [t, 'bumbo', 0.5, { d: 0.12 }],
          i % 4 === 2 && [t, 'chiado', 0.42, { d: 0.035, pan: 0 }],
        ]
      }),
    ]
  },
  gibi: (q) => {
    const { D, k, m } = q
    const passo = Math.min(0.17, 0.8 / Math.max(1, q.palavras))
    return [
      [0, 'sopro', 0.6, { d: 0.2 * k, de: 400, ate: 3400, k: 0.7, pan: -0.5, para: 0 }],
      // a explosão
      [0.14 * k, 'boom', 0.8, { n: 31, d: 1 }],
      [0.14 * k, 'palma', 0.7],
      [0.14 * k, 'golpe', 0.75, { ns: [46, 53, 58, 62, 65, 70], d: 0.6, claro: 3000, metal: true }],
      // uma pancada por palavra
      ...cada(q.palavras, (i): Nota[] => [
        [(0.42 + i * passo) * k, 'baque', 1, { n: 41 + (i % 3) * 2, d: 0.14, claro: 2200, pan: i % 2 ? 0.25 : -0.25 }],
        [(0.42 + i * passo) * k, 'golpe', 0.55, { ns: [[58, 62, 65], [60, 63, 67], [62, 65, 70]][i % 3], d: 0.2, claro: 3400, metal: true }],
      ]).flat(),
      !!m.sub && [1.18 * k, 'pop', 0.85, { k: 0.9 }],
      ...ritmo(1.35 * k, D, 0.21, (i, t) => {
        const j = i % 16
        return [
          // o baixo anda, e os metais respondem
          i % 2 === 0 && [t, 'nota', 0.66, { n: [34, 38, 41, 43, 44, 43, 41, 38][(i / 2) % 8], d: 0.32, claro: 1100 }],
          i % 4 === 0 && [t, 'bumbo', 0.7],
          i % 4 === 2 && [t, 'palma', 0.55],
          [t + (i % 2 ? 0.05 : 0), 'chiado', i % 2 ? 0.14 : 0.26],
          [3, 6, 14].includes(j) && [t, 'golpe', 0.6, { ns: j === 14 ? [58, 63, 67, 70] : [58, 62, 65, 68], d: 0.2, claro: 2800, metal: true }],
        ]
      }),
    ]
  },
  // ---------- tech ----------
  hud: ({ D, k, m }) => {
    const pronto = 1.6 * k
    return [
      [0, 'acorde', 0.28, { ns: [38, 45, 52], d: D, a: 0.4 * k, claro: 900 }],
      [0.05 * k, 'traco', 0.26, { d: 0.9 * k }],
      [0.25 * k, 'sopro', 0.24, { d: 0.6 * k, de: 2600, ate: 700, k: 0.4, pan: 0.6, para: 0 }],
      // as letras se decifram, e a barra enche
      ...cada(16, (i): Nota => [(0.35 + i * 0.076) * k, 'tique', 0.34, { k: 1.1 + 0.7 * acaso(i) }]),
      [0.35 * k, 'falha', 0.12, { d: 0.7 * k, n: 8 }],
      [pronto, 'boom', 0.8, { n: 26, d: 1.6 }],
      [pronto, 'golpe', 0.5, { ns: [50, 57, 62, 64, 69], d: 1.8 }],
      [pronto, 'sino', 0.24, { n: 86, d: 1.2 }],
      [pronto + 0.09, 'sino', 0.24, { n: 93, d: 1.6 }],
      !!m.sub && [1.12 * k, 'falha', 0.14, { d: 0.35 * k, n: 3 }],
      ...ritmo(pronto + 0.3 * k, D, 0.18, (i, t) => [
        [t, 'nota', 0.42, { n: [38, 50, 45, 50, 40, 52, 45, 52][i % 8], d: 0.18, claro: 1900, pan: i % 2 ? 0.4 : -0.4 }],
        i % 8 === 0 && [t, 'bumbo', 0.6],
        i % 4 === 3 && [t, 'tique', 0.24, { k: 1.4 }],
        i % 16 === 8 && [t, 'sino', 0.13, { n: 81, d: 1.6, pan: 0.5 }],
      ]),
    ]
  },
  codigo: (q) => {
    const { D, k, m } = q
    const n = letras(q)
    const passo = Math.min(0.055, 1.05 / Math.max(1, n))
    const foi = (0.35 + n * passo) * k
    return [
      [0, 'acorde', 0.16, { ns: MI_M, d: D, a: 0.8 * k, claro: 1500 }],
      [0, 'sopro', 0.22, { d: 0.5 * k, de: 300, ate: 2600, k: 0.5 }],
      [0.05 * k, 'pop', 0.55, { k: 0.8 }],
      ...cada(n, (i): Nota => [(0.35 + (i + 1) * passo) * k, 'tecla', 0.75, { n: i }]),
      // enter: o programa roda
      [foi + 0.12 * k, 'tecla', 1, { n: 7 }],
      [foi + 0.14 * k, 'boom', 0.6, { n: 28, d: 1.2 }],
      [foi + 0.14 * k, 'golpe', 0.55, { ns: [52, 59, 62, 67, 71], d: 1.8 }],
      [foi + 0.2 * k, 'sino', 0.22, { n: 83, d: 1.4 }],
      ...(m.sub ? cada(8, (i): Nota => [(1.45 + i * 0.06) * k, 'tecla', 0.42, { n: i + 5 }]) : []),
      ...ritmo(foi + 0.3 * k, D, 0.16, (i, t) => {
        const ns = [MI_M, DO, SOL, RE_M][Math.floor(i / 16) % 4]
        return [
          [t, 'nota', 0.32, { n: ns[[1, 3, 2, 4, 3, 4, 2, 3][i % 8]] + 12, d: 0.17, claro: 3000, pan: i % 2 ? 0.5 : -0.5 }],
          i % 8 === 0 && [t, 'bumbo', 0.65],
          i % 8 === 4 && [t, 'palma', 0.36],
          i % 2 === 1 && [t, 'chiado', 0.13],
          i % 16 === 0 && [t, 'nota', 0.45, { n: ns[0], d: 1, claro: 800 }],
        ]
      }),
    ]
  },
  rede: (q) => {
    const { D, k, m } = q
    const notas = [65, 69, 72, 76, 79, 81, 84, 88]
    return [
      [0, 'acorde', 0.28, { ns: [41, 53, 60, 64, 67], d: D, a: k, claro: 1900 }],
      // os pontos nascem do meio para as pontas
      ...cada(14, (i): Nota => [i * 0.075 * k, 'nota', 0.2 + 0.1 * acaso(i), { n: notas[Math.floor(8 * acaso(i + 2))], d: 0.14, claro: 5200, pan: (i % 2 ? 1 : -1) * (i / 14) }]),
      [0.45 * k, 'boom', 0.6, { n: 29, d: 1.5 }],
      ...naPalavra(q, 0.45, 0.09, 'sino', 0.22, [77, 81, 84, 88, 89, 93], { d: 1.6 }),
      !!m.sub && [1.15 * k, 'sino', 0.16, { n: 96, d: 1.4 }],
      ...ritmo(1.2 * k, D, 0.17, (i, t) => {
        const ns = [FA, LA_M, DO, SOL][Math.floor(i / 16) % 4]
        return [
          [t, 'nota', i % 4 ? 0.32 : 0.46, { n: ns[[4, 2, 3, 1][i % 4]] + 12 + (i % 8 > 3 ? 12 : 0), d: 0.14, claro: 4800, pan: Math.sin(i * 0.8) * 0.7 }],
          i % 8 === 0 && [t, 'bumbo', 0.62],
          i % 8 === 0 && [t, 'nota', 0.5, { n: ns[0], d: 1, claro: 800 }],
          i % 8 === 4 && [t, 'chiado', 0.2],
        ]
      }),
    ]
  },
  arena: ({ D, k, m }) => {
    const bate = 0.62 * k
    return [
      // os cortes entram dos dois lados, o escudo cai e o nome bate
      [0, 'sopro', 0.75, { d: 0.5 * k, de: 300, ate: 4200, k: 0.6, pan: -0.9, para: 0 }],
      [0.06 * k, 'sopro', 0.65, { d: 0.5 * k, de: 380, ate: 5000, k: 0.6, pan: 0.9, para: 0 }],
      [0.28 * k, 'baque', 1, { n: 36, d: 0.2 }],
      [bate, 'boom', 1, { n: 28, d: 1.7 }],
      [bate, 'golpe', 1, { ns: [40, 47, 52, 55, 59, 64], d: 1.4, claro: 2200, metal: true }],
      [bate, 'palma', 0.8],
      [bate * 0.8, 'torcida', 0.26, { d: Math.max(0.6, D - bate * 0.8), a: 0.35 * k }],
      !!m.sub && [0.95 * k, 'sopro', 0.3, { d: 0.35 * k, de: 900, ate: 5200, k: 0.5 }],
      ...ritmo(bate + 0.6 * k, D, 0.15, (i, t) => {
        const j = i % 16
        return [
          [0, 3, 6, 8, 11].includes(j) && [t, 'bumbo', j % 8 ? 0.8 : 1, { n: j === 6 || j === 11 ? 36 : 31, d: 0.34 }],
          [4, 12, 14].includes(j) && [t, 'palma', j === 14 ? 0.5 : 0.9],
          [t, 'chiado', j % 2 ? 0.1 : 0.2],
          [0, 6, 12].includes(j) && [t, 'golpe', 0.7, { ns: [[40, 47, 52, 59], [43, 50, 55, 59], [45, 52, 57, 64]][[0, 6, 12].indexOf(j)], d: 0.42, claro: 2000, metal: true }],
        ]
      }),
    ]
  },
  // ---------- temas ----------
  podcast: (q) => {
    const { D, k, m } = q
    const passo = 0.17
    return [
      [0, 'pop', 0.6, { k: 0.75 }],
      // o microfone chega e liga
      [0.24 * k, 'baque', 0.75, { n: 41, d: 0.12 }],
      [0.3 * k, 'clique', 0.55],
      ...naPalavra(q, 0.42, 0.08, 'nota', 0.4, [67, 71, 74, 78, 79, 83], { d: 0.3 }),
      // a onda da voz corre
      ...cada(10, (i): Nota => [(0.82 + i * 0.045) * k, 'tique', 0.2, { k: 1 + i * 0.05 }]),
      !!m.sub && [1.18 * k, 'sino', 0.18, { n: 90, d: 1.4 }],
      ...ritmo(0.42 * k, D, passo * 8, (i, t) => {
        const ns = [[43, 59, 62, 66, 69], [40, 59, 62, 66, 67], [45, 60, 64, 67, 71], [38, 60, 64, 66, 69]][i % 4]
        return [
          [t, 'golpe', 0.55, { ns: ns.slice(1), d: 1.5, claro: 1800 }],
          [t, 'nota', 0.62, { n: ns[0], d: 0.6, claro: 900 }],
          [t + passo * 5, 'nota', 0.5, { n: ns[0] + 7, d: 0.3, claro: 900 }],
        ]
      }),
      ...ritmo(0.42 * k, D, passo, (i, t) => [
        (i % 8 === 0 || i % 16 === 7 || i % 16 === 10) && [t, 'bumbo', 0.75],
        i % 8 === 4 && [t, 'palma', 0.55],
        [t + (i % 2 ? 0.035 : 0), 'chiado', i % 2 ? 0.1 : 0.2],
      ]),
    ]
  },
  noticia: (q) => {
    const { D, k, m } = q
    const n = linhas(q)
    const manchete = 0.3 * k
    return [
      [0, 'golpe', 0.75, { ns: [43, 50, 55, 62], d: 0.5, claro: 2200, metal: true }],
      [0, 'bumbo', 0.9],
      [0.02 * k, 'subida', 0.3, { d: 0.28 * k, n: 55 }],
      // cada linha da manchete é uma pancada
      ...cada(n, (i): Nota[] => [
        [manchete + i * 0.13 * k, 'golpe', 0.8, { ns: [[43, 55, 62, 67, 71], [48, 55, 64, 67, 72], [50, 57, 62, 66, 74]][i % 3], d: i === n - 1 ? 1.6 : 0.3, claro: 2600, metal: true }],
        [manchete + i * 0.13 * k, 'bumbo', 0.9],
      ]).flat(),
      [0.55 * k, 'sopro', 0.26, { d: 0.6 * k, de: 400, ate: 3000, k: 0.6, pan: 0.7, para: -0.6 }],
      !!m.sub && [0.97 * k, 'golpe', 0.55, { ns: [50, 57, 62, 66], d: 0.5, claro: 2400, metal: true }],
      [0, 'acorde', 0.2, { ns: [43, 55, 62, 67], d: D, a: 0.8 * k, claro: 2400 }],
      // a pressa da redação
      ...ritmo(0, D, 0.12, (i, t) => [
        [t, 'tique', i % 4 === 0 ? 0.4 : i % 2 ? 0.14 : 0.24, { k: i % 4 ? 1.15 : 0.9 }],
        i % 8 === 0 && i > 8 && [t, 'bumbo', 0.7],
        i % 8 === 4 && i > 8 && [t, 'palma', 0.34],
        i > 12 && i % 2 === 0 && [t, 'nota', 0.3, { n: [55, 62, 67, 62, 60, 64, 67, 66][(i / 2) % 8], d: 0.16, claro: 3000, pan: i % 4 ? 0.4 : -0.4 }],
      ]),
    ]
  },
  viagem: (q) => {
    const { D, k, m } = q
    return [
      [0, 'raspa', 0.4, { d: 0.32 * k, claro: 1700, k: 0.5, pan: -0.5, para: 0.4 }],
      [0.14 * k, 'pop', 0.6, { k: 0.9 }],
      // o avião cruza o mapa
      [0.2 * k, 'sopro', 0.46, { d: 1.35 * k, de: 240, ate: 1500, k: 0.5, pan: -0.9, para: 0.7 }],
      ...cada(9, (i): Nota => [(0.27 + i * 0.14) * k, 'tique', 0.2, { k: 0.9 + 0.05 * i }]),
      // o carimbo do passaporte e, no fim da rota, o alfinete
      [0.62 * k, 'baque', 1, { n: 35, d: 0.17 }],
      [1.46 * k, 'sopro', 0.24, { d: 0.36 * k, de: 2600, ate: 600, k: 0.8, pan: 0.5, para: 0.5 }],
      [1.82 * k, 'baque', 0.8, { n: 42, d: 0.1, claro: 2200, pan: 0.3 }],
      [1.84 * k, 'sino', 0.26, { n: 86, d: 1.6, pan: 0.3 }],
      !!m.sub && [1.15 * k, 'sino', 0.14, { n: 79, d: 1.4 }],
      ...ritmo(0.4 * k, D, 0.19, (i, t) => {
        const ns = [SOL, RE, MI_M, DO][Math.floor(i / 8) % 4]
        return [
          // o violão
          i % 8 === 0 && [t, 'nota', 0.5, { n: ns[0], d: 0.7, claro: 1600 }],
          [t, 'nota', [0.3, 0.2, 0.32, 0.22, 0.3, 0.2, 0.32, 0.24][i % 8], { n: ns[[2, 3, 4, 3, 2, 4, 3, 4][i % 8]] + 12, d: 0.32, claro: 4400, pan: i % 2 ? 0.35 : -0.35 }],
          i % 4 === 0 && [t, 'bumbo', 0.55],
          i % 4 === 2 && [t, 'palma', 0.42],
          i % 2 === 1 && [t, 'chiado', 0.16],
        ]
      }),
    ]
  },
  negocios: (q) => {
    const { D, k, m } = q
    return [
      // as barras do gráfico sobem uma escala
      ...cada(7, (i): Nota => [(0.18 + i * 0.075) * k, 'nota', 0.42, { n: [60, 62, 64, 67, 69, 72, 76][i], d: 0.3, claro: 3400, pan: lado(i, 7) }]),
      [0.3 * k, 'bumbo', 0.7],
      // a linha corre por cima delas, e os cartões aparecem
      [0.7 * k, 'sopro', 0.24, { d: 0.95 * k, de: 500, ate: 4200, k: 0.85, pan: -0.5, para: 0.5 }],
      [0.98 * k, 'pop', 0.62, { k: 1 }],
      ...cada(9, (i): Nota => [(1.12 + i * 0.085) * k, 'tique', 0.2, { k: 1 + i * 0.04 }]),
      [1.18 * k, 'pop', 0.62, { k: 1.25 }],
      [1.65 * k, 'golpe', 0.65, { ns: [48, 60, 64, 67, 71, 76], d: 2 }],
      [1.65 * k, 'sino', 0.28, { n: 91, d: 1.8 }],
      !!m.sub && [0.97 * k, 'sino', 0.12, { n: 84, d: 1.2 }],
      ...cama(0.3 * k, D, [DO, LA_M, FA, SOL], 0.25),
    ]
  },
  adesivos: (q) => {
    const { D, k, m } = q
    const passo = Math.min(0.16, 1 / Math.max(1, q.palavras))
    return [
      // as palavras são coladas, e depois os adesivos dos cantos
      ...cada(q.palavras, (i): Nota[] => [
        [(0.2 + i * passo) * k, 'pop', 0.85, { k: 0.8 + 0.09 * (i % 7) }],
        [(0.2 + i * passo) * k, 'baque', 0.55, { n: 45 + (i % 5) * 2, d: 0.08, claro: 2000 }],
      ]).flat(),
      ...[0.6, 0.8, 1, 1.15].map((t, i): Nota => [t * k, 'gota', 0.4, { n: [76, 79, 83, 88][i], pan: i % 2 ? 0.6 : -0.6 }]),
      !!m.sub && [1.26 * k, 'pop', 0.8, { k: 1.4 }],
      ...ritmo(0.2 * k, D, 0.125, (i, t) => {
        const ns = [DO, SOL, LA_M, FA][Math.floor(i / 16) % 4]
        return [
          i % 4 === 0 && [t, 'bumbo', 0.8],
          i % 8 === 4 && [t, 'palma', 0.65],
          i % 4 === 2 && [t, 'chiado', 0.3],
          i % 4 === 2 && [t, 'nota', 0.56, { n: ns[0] + (ns[0] < 40 ? 12 : 0), d: 0.2, claro: 1300 }],
          [0, 3, 6, 11, 14].includes(i % 16) && [t, 'golpe', 0.42, { ns: ns.slice(2).map((x) => x + 12), d: 0.18, claro: 4200 }],
          i % 16 === 8 && [t, 'gota', 0.3, { n: 88, pan: 0.5 }],
        ]
      }),
    ]
  },
}
