// Upload: alguns quadros ao longo de um vídeo enviado, para ver se o enquadramento serve do começo ao fim. Lidos no próprio computador e
// guardados pelo arquivo: voltar para a tela não lê de novo.
import { useEffect, useState } from 'react'
import { medidasDe, quadrosEm } from '../media/ler'
import type { FonteVideo } from './store'

export interface QuadroFonte {
  /** Tempo no arquivo (s). */
  t: number
  src: string
}
/** Quantos quadros, espalhados por igual. */
export const N_QUADROS = 6
export const temposDosQuadros = (dur: number) => Array.from({ length: N_QUADROS }, (_, i) => ((i + 0.5) / N_QUADROS) * dur)
/** O lado menor de cada quadro (px): o dobro do que aparece na tela. */
const LADO = 300

interface Leitura {
  qs: QuadroFonte[]
  /** Quem quer saber de cada quadro que chega. */
  avisar: Set<() => void>
}
const lidos = new WeakMap<File, Leitura>()

async function ler(f: FonteVideo, x: Leitura) {
  const tempos = temposDosQuadros(f.dur!)
  const largura = f.w && f.h && f.w > f.h ? Math.round((LADO * f.w) / f.h) : LADO
  let i = 0
  for await (const q of quadrosEm({ file: f.file, url: f.url, toca: !!(f.ok || f.proxy) }, tempos, largura)) {
    const t = tempos[i++]
    if (!q) continue
    const [w, h] = medidasDe(q)
    const cv = document.createElement('canvas')
    cv.width = Math.min(largura, w)
    cv.height = Math.round((cv.width * h) / w)
    cv.getContext('2d')!.drawImage(q, 0, 0, cv.width, cv.height)
    x.qs = [...x.qs, { t, src: cv.toDataURL('image/jpeg', 0.8) }]
    for (const a of x.avisar) a()
  }
}

/** Os quadros deste vídeo; eles chegam um a um. */
export function useQuadrosDaFonte(f: FonteVideo | undefined): QuadroFonte[] {
  const [, mudou] = useState(0)
  const file = f?.file
  const abre = !!f?.dur && !!(f.ok || f.proxy)
  useEffect(() => {
    if (!f || !file || !abre) return
    const avisa = () => mudou((n) => n + 1)
    let x = lidos.get(file)
    if (!x) {
      const novo: Leitura = { qs: [], avisar: new Set() }
      lidos.set(file, (x = novo))
      // (não deu para ler: a tira fica com os que vieram)
      ler(f, novo).catch((e) => console.warn('Não deu para ler os quadros de ' + f.name, e))
    }
    x.avisar.add(avisa)
    avisa()
    return () => void x.avisar.delete(avisa)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, abre])
  return (file && lidos.get(file)?.qs) || []
}
