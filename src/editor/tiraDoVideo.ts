// Quadros espalhados pelo vídeo já cortado, um do lado do outro: a pessoa arrasta por cima deles até o momento que quer. Lidos no computador
// dela, uma vez por edição, e guardados: trocar de aba não lê de novo.
import { useEffect, useState } from 'react'
import { quadroNoTempo } from '../core/trechos'
import { medidasDe, quadrosEm } from '../media/ler'
import { trechosDaGravacao, useTrechos } from './agora'
import { ehVertical } from './store'

/** A altura de cada quadro (px): o dobro do que aparece na tela. */
const ALTO = 128

interface Tira {
  /** De que edição ela é. */
  de: unknown[]
  /** Os tempos dos quadros no vídeo sem a abertura (s), e os quadros. */
  xs: number[]
  qs: (string | undefined)[]
  avisar: Set<() => void>
}
let ultima: Tira | null = null

async function ler(x: Tira) {
  const { fontes, ranges } = trechosDaGravacao()
  const onde = x.xs.map((em, i) => ({ i, ...quadroNoTempo(fontes, ranges, em) }))
  for (const k of new Set(onde.map((o) => o.k))) {
    const f = fontes[k]
    if (!f) continue
    const dele = onde.filter((o) => o.k === k).sort((a, b) => a.t - b.t)
    const largura = Math.round((ALTO * (f.w || 16)) / (f.h || 9))
    let j = 0
    for await (const q of quadrosEm({ file: f.file, url: f.url, toca: !!(f.ok || f.proxy) }, dele.map((o) => o.t), largura)) {
      const o = dele[j++]
      if (ultima !== x) return
      if (!q || !o) continue
      const [w, h] = medidasDe(q)
      const cv = document.createElement('canvas')
      cv.height = Math.min(ALTO, h)
      cv.width = Math.round((cv.height * w) / h)
      cv.getContext('2d')!.drawImage(q, 0, 0, cv.width, cv.height)
      x.qs = x.qs.with(o.i, cv.toDataURL('image/jpeg', 0.78))
      for (const a of x.avisar) a()
    }
  }
}

/** A tira do vídeo de agora; os quadros chegam um a um. */
export function useTiraDoVideo(): Pick<Tira, 'xs' | 'qs'> {
  const [, mudou] = useState(0)
  const { fontes, items } = useTrechos()
  const { ranges, edDur } = trechosDaGravacao()
  useEffect(() => {
    if (!edDur) return
    const de = [ranges, fontes]
    if (!ultima || !ultima.de.every((x, i) => x === de[i])) {
      const n = ehVertical(fontes) ? 16 : 11
      const nova: Tira = { de, xs: Array.from({ length: n }, (_, i) => ((i + 0.5) / n) * edDur), qs: Array(n).fill(undefined), avisar: new Set() }
      ultima = nova
      // (não deu para ler: a tira fica com os que vieram)
      ler(nova).catch((e) => console.warn('Não deu para ler os quadros do vídeo', e))
    }
    const x = ultima
    const avisa = () => mudou((v) => v + 1)
    x.avisar.add(avisa)
    avisa()
    return () => void x.avisar.delete(avisa)
  }, [ranges, fontes, edDur, items])
  return ultima && ultima.de[0] === ranges ? ultima : { xs: [], qs: [] }
}
