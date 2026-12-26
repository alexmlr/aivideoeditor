// O timbre da voz num quadro só: para os lados, da encorpada à brilhante; para cima e para baixo, da presente à suave.
// Cada direção mexe junto nos quatro ganhos do equalizador, e o que foi ajustado à mão fora delas fica onde está.
import { EQ_MAX, type AjustesAudio } from './ajustes'

type Eq = AjustesAudio['eq']
/** Ganhos (dB) de graves, corpo, presença e brilho na ponta de cada direção: toda brilhante e toda presente. */
const BRILHANTE = [-3.5, -1.75, 1.25, 3]
const PRESENTE = [0, -1.75, 4.25, 1.5]

const vezes = (a: number[], b: number[]) => a.reduce((t, v, i) => t + v * b[i], 0)
const bb = vezes(BRILHANTE, BRILHANTE)
const pp = vezes(PRESENTE, PRESENTE)
const bp = vezes(BRILHANTE, PRESENTE)
const det = bb * pp - bp * bp
const limite = (v: number) => Math.max(-1, Math.min(1, v))

/** O ponto (sem limite) que mais se parece com os ganhos de agora. */
function projetar(eq: Eq): [number, number] {
  const g = eq.map((p) => p.g)
  const gb = vezes(g, BRILHANTE)
  const gp = vezes(g, PRESENTE)
  return [(gb * pp - gp * bp) / det, (gp * bb - gb * bp) / det]
}

/** Onde o timbre de agora fica no quadro (−1 a 1): `x` = encorpada → brilhante, `y` = suave → presente. */
export function posTimbre(eq: Eq): { x: number; y: number } {
  const [x, y] = projetar(eq)
  return { x: limite(x), y: limite(y) }
}

/** Leva o timbre para um ponto do quadro. */
export function moverTimbre(eq: Eq, x: number, y: number): Eq {
  const [x0, y0] = projetar(eq)
  const dx = limite(x) - x0
  const dy = limite(y) - y0
  return eq.map((p, i) => {
    const g = Math.max(-EQ_MAX, Math.min(EQ_MAX, p.g + dx * BRILHANTE[i] + dy * PRESENTE[i]))
    return { f: p.f, g: Math.round(g * 10) / 10 || 0 }
  }) as Eq
}

/** O timbre em palavras ("encorpada e presente"; vazio = como foi gravada). */
export function nomeTimbre(x: number, y: number): string {
  const lados = [Math.abs(x) < 0.12 ? '' : x > 0 ? 'brilhante' : 'encorpada', Math.abs(y) < 0.12 ? '' : y > 0 ? 'presente' : 'suave'].filter(Boolean)
  return lados.join(' e ')
}
