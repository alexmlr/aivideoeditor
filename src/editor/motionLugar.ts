// Onde um motion pode ficar sem cobrir o rosto de quem fala. São só contas: a prévia, o editor e a exportação chegam ao mesmo lugar.
import type { Xf } from '../core/motion'

export interface Caixa {
  x0: number
  y0: number
  x1: number
  y1: number
}
/** Até onde ele pode ir, em cada borda do quadro (px). Se não couber, em cima e embaixo ele pode passar um pouco disso. */
export interface Margens {
  lado: number
  topo: number
  base: number
  aperto: { topo: number; base: number }
}

/** O que a rede acha é só o rosto: o cabelo, as orelhas e a barba passam disto (em partes do tamanho dele). */
const ALEM = { cima: 0.38, lado: 0.22, baixo: 0.1 }
export function cabecaToda({ x0, y0, x1, y1 }: Caixa): Caixa {
  const [w, h] = [x1 - x0, y1 - y0]
  return { x0: x0 - w * ALEM.lado, y0: y0 - h * ALEM.cima, x1: x1 + w * ALEM.lado, y1: y1 + h * ALEM.baixo }
}
const toca = (a: Caixa, b: Caixa) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
/** As caixas que se tocam viram uma só: por onde a mesma cabeça passou. */
export function juntarCaixas(cs: Caixa[]): Caixa[] {
  const out: Caixa[] = []
  for (let c of cs) {
    for (let i = 0; i < out.length; ) {
      const o = out[i]
      if (toca(c, o)) {
        c = { x0: Math.min(c.x0, o.x0), y0: Math.min(c.y0, o.y0), x1: Math.max(c.x1, o.x1), y1: Math.max(c.y1, o.y1) }
        out.splice(i, 1)
        i = 0
      } else i++
    }
    out.push(c)
  }
  return out
}
/** Quanto desta caixa fica por cima dos rostos (px²). */
export const porCima = (a: Caixa, rostos: Caixa[]) =>
  rostos.reduce((s, r) => s + Math.max(0, Math.min(a.x1, r.x1) - Math.max(a.x0, r.x0)) * Math.max(0, Math.min(a.y1, r.y1) - Math.max(a.y0, r.y0)), 0)

/** Entre o motion e o rosto (px): quando ele para encostado nele e, num dos nove lugares de sempre, o mínimo. */
const RESPIRO = 28
const RENTE = 6
/** Os tamanhos que ele tenta, a partir do dele. */
const TAMANHOS = [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55]
/** Quanto custa diminuir: um pouco, quase nada; muito, mais do que mudar de lugar. */
const encolher = (f: number) => 0.25 * (1 - f) + 3.4 * (1 - f) ** 2
/** Quanto custa passar das margens de cima e de baixo. */
const APERTADO = 0.12
/** Quanto custa cobrir um rosto, nem que seja um pedacinho, e o rosto inteiro: qualquer lugar livre sai mais barato. */
const COBRIR = { pouco: 3, tudo: 8 }
/** Quanto custa parar no meio do quadro, encostado no rosto, em vez de num dos nove lugares de sempre. */
const SOLTO = { x: 0.03, y: 0.15 }

/**
 * O lugar mais perto do dele (`de`), com o maior tamanho, em que ele não cobre nenhum rosto. Sem lugar livre, o que cobre menos.
 * w e h = o tamanho do desenho na escala 1.
 */
export function longeDosRostos(w: number, h: number, de: Xf, rostos: Caixa[], Q: { w: number; h: number }, g: Margens): Xf {
  const caixa = (x: number, y: number, s: number): Caixa => ({ x0: x, y0: y, x1: x + w * s, y1: y + h * s })
  if (!porCima(caixa(de.x, de.y, de.s), rostos)) return de
  const perto = rostos.map((r) => ({ x0: r.x0 - RENTE, y0: r.y0 - RENTE, x1: r.x1 + RENTE, y1: r.y1 + RENTE }))
  const tudo = rostos.reduce((s, r) => s + (r.x1 - r.x0) * (r.y1 - r.y0), 0)
  const [cx, cy] = [de.x + (w * de.s) / 2, de.y + (h * de.s) / 2]
  let melhor = de
  let menor = Infinity
  for (const f of TAMANHOS) {
    const s = Math.round(de.s * f * 1000) / 1000
    const [a, b] = [w * s, h * s]
    const fundo = Q.h - g.base
    const xs = [g.lado, (Q.w - a) / 2, Q.w - g.lado - a].map((x) => [x, 0])
    const ys = [g.topo, (g.topo + fundo - b) / 2, fundo - b].map((y) => [y, 0])
    for (const r of rostos) {
      xs.push([r.x0 - RESPIRO - a, SOLTO.x], [r.x1 + RESPIRO, SOLTO.x])
      ys.push([r.y0 - RESPIRO - b, SOLTO.y], [r.y1 + RESPIRO, SOLTO.y])
    }
    for (const [x, px] of xs) {
      if (x < g.lado - 1 || x + a > Q.w - g.lado + 1) continue
      for (const [y, py] of ys) {
        if (y < g.aperto.topo || y + b > Q.h - g.aperto.base) continue
        const cobre = porCima(caixa(x, y, s), perto)
        const custo =
          (cobre && COBRIR.pouco + (cobre / tudo) * COBRIR.tudo) +
          Math.abs(x + a / 2 - cx) / Q.w +
          (0.8 * Math.abs(y + b / 2 - cy)) / Q.h +
          encolher(f) + px + py +
          (y < g.topo - 1 || y + b > fundo + 1 ? APERTADO : 0)
        if (custo < menor - 1e-9) {
          menor = custo
          melhor = { x: Math.round(x), y: Math.round(y), s }
        }
      }
    }
  }
  return melhor
}
