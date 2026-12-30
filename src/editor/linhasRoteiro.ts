// Onde cada fala fica na lista do roteiro e a conta entre a altura (px) e o tempo do vídeo editado: é o que faz a coluna ao lado do texto ser uma
// linha do tempo em pé (ColunaMotion.tsx).
import { useLayoutEffect, useState } from 'react'
import { src2ed } from '../core/trechos'
import { useTrechos } from './agora'
import { falasMantidas } from './cobertura'

/** Uma fala mantida: [a, b] em tempo editado e a faixa vertical [top, bot] da linha dela (px no conteúdo do roteiro). Com `vao` (o uid do bloco
 *  de depois), é um espaço em branco: i = -1, e o uid é só dele. */
export type Linha = { i: number; uid: number; a: number; b: number; top: number; bot: number; vao?: number }

/** Altura (px) do instante t (tempo editado). Entre duas falas (trecho cortado), fica no topo da próxima. */
export function yDoTempo(g: Linha[], t: number): number {
  for (const f of g) {
    if (t < f.a) return f.top
    if (t <= f.b) return f.top + ((t - f.a) / Math.max(0.001, f.b - f.a)) * (f.bot - f.top)
  }
  return g.length ? g[g.length - 1].bot : 0
}

/** O inverso: o instante (tempo editado) na altura y. */
export function tempoDoY(g: Linha[], y: number): number {
  for (const f of g) {
    if (y < f.top) return f.a
    if (y <= f.bot) return f.a + ((y - f.top) / Math.max(1, f.bot - f.top)) * (f.b - f.a)
  }
  return g.length ? g[g.length - 1].b : 0
}

/** Onde fica cada fala mantida na lista do roteiro (e a área das caixas ao lado do texto), medido de novo quando o
 *  roteiro ou a lista mudam de tamanho. ref = um elemento dentro da lista (.rot). */
export function useLinhasRoteiro(ref: React.RefObject<HTMLElement | null>) {
  const { items, fontes, fps, ranges, edDur } = useTrechos()
  const [geo, setGeo] = useState<{ linhas: Linha[]; x: number; w: number } | null>(null)
  // mede onde fica cada fala na lista (de novo quando o roteiro muda ou a lista muda de tamanho)
  useLayoutEffect(() => {
    const rot = ref.current?.closest<HTMLElement>('.rot')
    if (!rot) return
    let raf = 0
    let tentativas = 0
    const mede = () => {
      const r0 = rot.getBoundingClientRect()
      const base = rot.scrollTop - r0.top
      let x = 0
      let w = 0
      const linhas: Linha[] = []
      // as falas na ordem do vídeo e, entre elas, os espaços em branco
      const falas: Omit<Linha, 'top' | 'bot'>[] = falasMantidas(items, fontes, fps).map((f) => ({ ...f, a: src2ed(ranges, edDur, f.a), b: src2ed(ranges, edDur, f.b) }))
      const vaos = ranges.filter((r) => r.vazio === 'vao').map((r) => ({ i: -1, uid: r.s, vao: r.uid, a: r.acc, b: r.acc + r.e - r.s }))
      for (const f of vaos.length ? [...falas, ...vaos].sort((p, q) => p.a - q.a || p.b - q.b) : falas) {
        const vc = rot.querySelector<HTMLElement>(f.vao != null ? '.row[data-vao="' + f.vao + '"] > .vc' : '.row[data-i="' + f.i + '"] > .vc')
        if (!vc || !vc.offsetParent) continue
        const r = vc.getBoundingClientRect()
        if (!x) {
          x = Math.round(r.left - r0.left + 7)
          w = Math.round(r.width - 15)
        }
        linhas.push({ ...f, top: Math.round(r.top + base), bot: Math.round(r.bottom + base) })
      }
      const novo = { linhas, x, w }
      setGeo((g) => (g && JSON.stringify(g) === JSON.stringify(novo) ? g : novo))
      // a lista ainda não está na tela (a etapa acabou de abrir): mede de novo no próximo quadro
      if (!linhas.length && tentativas++ < 120) raf = requestAnimationFrame(mede)
    }
    mede()
    const ro = new ResizeObserver(() => mede())
    ro.observe(rot)
    rot.querySelectorAll('.row').forEach((r) => ro.observe(r))
    // (a coluna das caixas também pode mudar de largura com a linha do mesmo tamanho)
    const col = rot.querySelector('.row > .vc')
    if (col) ro.observe(col)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [items, fontes, fps, ranges, edDur])
  return geo
}
