// Os enquadramentos prontos do vídeo principal: aberto, médio e close. Os dois mais fechados ficam em volta do rosto de quem fala, achado no
// próprio computador (rostos.ts). Sem rosto, em volta de onde ele costuma estar.
import { enqIgual, enqLimpa, enqPadrao, quadroFinal } from './enquadramento'
import type { Caixa } from './motionLugar'
import type { Enquadramento } from './store'

export type IdPronto = 'aberto' | 'medio' | 'close'
export const PRONTOS: { id: IdPronto; n: string; dica: string }[] = [
  { id: 'aberto', n: 'Aberto', dica: 'O vídeo como foi gravado, em 100%' },
  { id: 'medio', n: 'Médio', dica: 'Um pouco mais perto de quem fala' },
  { id: 'close', n: 'Close', dica: 'Bem perto do rosto de quem fala' },
]

/** Quanto o rosto ocupa da altura do quadro, e o zoom que dá para usar para chegar lá. */
const ALVO = {
  deitado: { medio: { rosto: 0.27, z: [1.15, 1.6] }, close: { rosto: 0.4, z: [1.4, 2.2] } },
  pe: { medio: { rosto: 0.2, z: [1.12, 1.5] }, close: { rosto: 0.29, z: [1.35, 2] } },
} as const
/** A altura do quadro em que o meio do rosto fica. */
const ALTURA = { deitado: 0.42, pe: 0.38 }
/** Sem rosto à vista: onde ele costuma estar no vídeo, e o zoom. */
const SEM_ROSTO = { x: 0.5, y: 0.42, medio: 1.25, close: 1.6 }

/** Quantas vezes a mídia, em 100%, é maior que o quadro (ela sempre cobre o quadro todo). */
function sobra(w: number | undefined, h: number | undefined, vertical: boolean) {
  const Q = quadroFinal(vertical)
  const ar = (w || Q.w) / (h || Q.h)
  const qa = Q.w / Q.h
  return { x: Math.max(1, ar / qa), y: Math.max(1, qa / ar) }
}

/** O enquadramento pronto desta parte. rosto: a caixa dele no arquivo (0 a 1), se foi achado. */
export function enqPronto(id: IdPronto, rosto: Caixa | null, w: number | undefined, h: number | undefined, vertical: boolean): Enquadramento {
  if (id === 'aberto') return enqPadrao()
  const s = sobra(w, h, vertical)
  const lado = vertical ? 'pe' : 'deitado'
  const alvo = ALVO[lado][id]
  const x = rosto ? (rosto.x0 + rosto.x1) / 2 : SEM_ROSTO.x
  const y = rosto ? (rosto.y0 + rosto.y1) / 2 : SEM_ROSTO.y
  const alto = rosto ? (rosto.y1 - rosto.y0) * s.y : 0
  const z = Math.round((alto > 0 ? Math.min(alvo.z[1], Math.max(alvo.z[0], alvo.rosto / alto)) : SEM_ROSTO[id]) * 100) / 100
  return enqLimpa({ z, ox: (0.5 - x) * z * s.x, oy: ALTURA[lado] - 0.5 - (y - 0.5) * z * s.y }, w, h, vertical)
}

/** Qual dos prontos é este (null = a pessoa ajustou por conta própria). */
export const qualPronto = (e: Enquadramento, rosto: Caixa | null, w: number | undefined, h: number | undefined, vertical: boolean): IdPronto | null =>
  PRONTOS.find((p) => enqIgual(e, enqPronto(p.id, rosto, w, h, vertical)))?.id ?? null

/** O rosto de quem fala a partir do maior rosto de cada quadro olhado: o do meio, para um quadro fora do comum não puxar. */
export function rostoDoMeio(quadros: Caixa[][]): Caixa | null {
  const alto = (c: Caixa) => c.y1 - c.y0
  const maiores = quadros.flatMap((cs) => (cs.length ? [cs.reduce((a, b) => (alto(b) > alto(a) ? b : a))] : []))
  if (!maiores.length) return null
  const meio = (k: keyof Caixa) => {
    const xs = maiores.map((c) => c[k]).sort((a, b) => a - b)
    const m = xs.length >> 1
    return xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2
  }
  return { x0: meio('x0'), y0: meio('y0'), x1: meio('x1'), y1: meio('y1') }
}

/** Até que zoom a imagem continua nítida: enquanto o vídeo tem mais pontos do que o quadro final mostra. */
export function nitidoAte(w: number | undefined, h: number | undefined, vertical: boolean): number {
  if (!w || !h) return 1
  const s = sobra(w, h, vertical)
  const Q = quadroFinal(vertical)
  return Math.min(w / (s.x * Q.w), h / (s.y * Q.h))
}
