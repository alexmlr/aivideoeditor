// Os quadros do vídeo base na faixa aberta da linha do tempo (FaixaVideo.tsx). São lidos no computador da pessoa, só os que estão à vista, um
// arquivo por vez, e ficam guardados: mudar o zoom ou mexer nos blocos aproveita os que já vieram. Enquanto um não chega, aparece o mais perto dele.
import { create } from 'zustand'
import { medidasDe, quadrosEm } from '../media/ler'
import type { FonteVideo } from './store'

/** A altura de cada quadro (px): o dobro da faixa aberta. */
const ALTO = 124
/** Quantos quadros de um arquivo ficam na memória (uns 5 KB cada um). */
const GUARDA = 900

interface Fita {
  q: Map<number, string>
  /** Os tempos já lidos, em ordem. */
  ts: number[]
  /** Não deu para ler este arquivo: não tenta de novo. */
  ruim?: boolean
}
const fitas = new WeakMap<File, Fita>()
const fitaDe = (f: FonteVideo): Fita => {
  let x = fitas.get(f.file)
  if (!x) fitas.set(f.file, (x = { q: new Map(), ts: [] }))
  return x
}

/** Sobe a cada leva de quadros que chega. */
export const useQuadrosDoVideo = create<{ n: number }>(() => ({ n: 0 }))
let aviso = 0
const avisar = () => {
  aviso ||= requestAnimationFrame(() => {
    aviso = 0
    useQuadrosDoVideo.setState((s) => ({ n: s.n + 1 }))
  })
}

/** O quadro de t (s dentro do arquivo) ou, se ele ainda não veio, o mais perto dele, até `longe` segundos. */
export function quadroGuardado(f: FonteVideo, t: number, longe: number): string | undefined {
  const x = fitaDe(f)
  const certo = x.q.get(t)
  if (certo || !x.ts.length) return certo
  let a = 0
  let b = x.ts.length - 1
  while (b - a > 1) {
    const m = (a + b) >> 1
    if (x.ts[m] <= t) a = m
    else b = m
  }
  const perto = Math.abs(x.ts[a] - t) <= Math.abs(x.ts[b] - t) ? x.ts[a] : x.ts[b]
  return Math.abs(perto - t) <= longe ? x.q.get(perto) : undefined
}

function guardar(x: Fita, t: number, url: string) {
  x.q.set(t, url)
  if (x.q.size > GUARDA) x.q.delete(x.q.keys().next().value!)
  x.ts = [...x.q.keys()].sort((a, b) => a - b)
}

export interface QuadroPedido {
  f: FonteVideo
  t: number
}
let querem: QuadroPedido[] = []
let lendo = false
/** Os quadros à vista agora (o pedido anterior deixa de valer). */
export function pedirQuadros(l: QuadroPedido[]) {
  querem = l
  if (!lendo && l.length) void ler()
}

async function ler() {
  lendo = true
  try {
    for (;;) {
      const falta = querem.filter(({ f, t }) => !fitaDe(f).ruim && !fitaDe(f).q.has(t))
      if (!falta.length) return
      const { f } = falta[0]
      const x = fitaDe(f)
      const ts = [...new Set(falta.filter((p) => p.f.file === f.file).map((p) => p.t))].sort((a, b) => a - b)
      const pedido = querem
      let j = 0
      try {
        for await (const q of quadrosEm({ file: f.file, url: f.url, toca: !!(f.ok || f.proxy) }, ts, Math.round((ALTO * (f.w || 16)) / (f.h || 9)))) {
          const t = ts[j++]
          if (t == null) break
          // (sem quadro neste ponto: não pede de novo, e o vizinho aparece no lugar)
          if (q) {
            const [w, h] = medidasDe(q)
            const cv = document.createElement('canvas')
            cv.height = Math.min(ALTO, h)
            cv.width = Math.max(1, Math.round((cv.height * w) / h))
            cv.getContext('2d')!.drawImage(q, 0, 0, cv.width, cv.height)
            guardar(x, t, cv.toDataURL('image/jpeg', 0.72))
          } else if (x.ts.length) guardar(x, t, quadroGuardado(f, t, Infinity)!)
          avisar()
          // a pessoa rolou a linha ou mudou o zoom: recomeça pelo que está à vista agora
          if (querem !== pedido && !querem.some((p) => p.f.file === f.file && p.t === ts[j])) break
        }
      } catch (e) {
        console.warn('Não deu para ler os quadros do vídeo', e)
        x.ruim = true
      }
      if (!j) x.ruim = true
    }
  } finally {
    lendo = false
  }
}
