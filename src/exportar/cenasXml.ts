// Os momentos de impacto no projeto do Premiere e do DaVinci: o .mov da cena tem um buraco no lugar da imagem de quem fala, e quem encolhe até
// ele é o próprio clipe da câmera, na faixa de baixo, por quadros-chave de Escala e Posição. Assim a gravação continua editável.
import type { Pose } from '../editor/motionCenas'
import { FPS, type Corte, type PontoCamera } from '../xml/gerarXml'
import { roundEven } from '../xml/numeros'

/** Uma cena no vídeo: quando começa (s), quantos quadros tem e onde a imagem está em cada um (null = no lugar). */
export interface CenaNoXml {
  inicio: number
  n: number
  pose: (i: number) => Pose | null
}
/** A diferença que ninguém vê: em px do quadro e, na escala, a que dá esses px na beirada dele. */
const ERRO = 0.35
const ERRO_ESCALA = ERRO / 1920

/** Só os pontos de que a linha precisa: entre um e outro, a reta passa por todos os que saíram. */
export function enxugar(ps: PontoCamera[]): PontoCamera[] {
  const reta = (a: PontoCamera, b: PontoCamera, de: number, ate: number) => {
    for (let i = de; i < ate; i++) {
      const p = ps[i]
      const u = (p.q - a.q) / (b.q - a.q)
      if (Math.abs(a.s + (b.s - a.s) * u - p.s) > ERRO_ESCALA) return false
      if (Math.abs(a.x + (b.x - a.x) * u - p.x) > ERRO || Math.abs(a.y + (b.y - a.y) * u - p.y) > ERRO) return false
    }
    return true
  }
  const out = ps.slice(0, 1)
  for (let i = 0; i < ps.length - 1; ) {
    let j = i + 1
    while (j + 1 < ps.length && reta(ps[i], ps[j + 1], i + 1, j + 1)) j++
    out.push(ps[j])
    i = j
  }
  return out
}

/** Os cortes do plano com o movimento da câmera nas cenas. k = o tamanho do quadro do XML para cada px do quadro dos motions. */
export function animarCortes(cortes: Corte[], cenas: CenaNoXml[], k = 1, comeco = 0): Corte[] {
  const Q = (s: number) => roundEven(s * FPS)
  const daqui = cenas.map((c) => ({ ...c, de: Q(comeco + c.inicio) })).sort((a, b) => a.de - b.de)
  return cortes.map((c) => {
    const [st, en] = [Q(comeco + c.seqInicio), Q(comeco + c.seqFim)]
    const anima = daqui.flatMap(({ de, n, pose }) => {
      const ps: PontoCamera[] = []
      for (let f = Math.max(st, de); f < Math.min(en, de + n); f++) {
        const p = pose(f - de) ?? { s: 1, x: 0, y: 0 }
        ps.push({ q: f - st, s: p.s, x: p.x * k, y: p.y * k })
      }
      // (acabou no meio do corte: a imagem está de volta)
      if (ps.length && de + n < en) ps.push({ q: de + n - st, s: 1, x: 0, y: 0 })
      return ps.length > 1 ? enxugar(ps) : ps
    })
    return anima.length ? { ...c, anima } : c
  })
}
