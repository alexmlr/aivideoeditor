// O que está tocando agora na prévia: a fala (índice no roteiro) e a palavra sob a agulha.
// Fica num estado separado para só a fala que muda ser redesenhada.
import { useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { create } from 'zustand'
import type { ItemRoteiro } from '../core/tipos'
import { calcRanges, FPS_PADRAO, pedacos } from '../core/trechos'
import { chaveTempo, comVinhetas, type Trechos, type Vinheta } from '../core/vinheta'
import { useEditor, type FonteVideo } from './store'

export const useAgora = create<{ fala: number; palavra: number }>(() => ({ fala: -1, palavra: -1 }))

/** As etapas em que o vídeo já tem a abertura e o encerramento. Nas de antes só existe a gravação. */
const COM_VINHETAS = /^\/(inserts|motion|exportacao)(\/|$)/
const SEM: Vinheta[] = []
const daEtapa = (vs: Vinheta[], rota: string) => (vs.length && COM_VINHETAS.test(rota) ? vs : SEM)
const rotaAgora = () => (typeof location === 'undefined' ? '' : location.pathname)

/** Onde acaba (T) o último pedaço mantido de uma fala (null = ela saiu do vídeo). */
export function fimDaFala(items: ItemRoteiro[], fontes: FonteVideo[], fps: number, uid: number): number | null {
  const ps = pedacos(items, fontes, fps).filter((p) => p.it.uid === uid)
  return ps.length ? ps[ps.length - 1].e : null
}

// o roteiro e as partes são imutáveis: enquanto forem os mesmos, os trechos também são (todas as telas usam a mesma conta)
let ult: { items: unknown; fontes: unknown; base: Trechos; chave: string; com: Trechos } | null = null
function trechosDe(items: ItemRoteiro[], fontes: FonteVideo[], fps: number, vs: Vinheta[]): Trechos {
  if (!ult || ult.items !== items || ult.fontes !== fontes) {
    const base = calcRanges(items, fontes, fps)
    ult = { items, fontes, base, chave: '', com: base }
  }
  if (!vs.length) return ult.base
  const chave = chaveTempo(vs)
  if (ult.chave !== chave) {
    ult.chave = chave
    ult.com = comVinhetas(ult.base, vs, (uid) => fimDaFala(items, fontes, fps, uid))
  }
  return ult.com
}

/** Roteiro, partes e os trechos mantidos (recalculados a cada edição). */
export function useTrechos() {
  const items = useEditor((s) => s.items)
  const fontes = useEditor((s) => s.fontes)
  const vinhetas = useEditor((s) => s.vinhetas)
  const { pathname } = useLocation()
  const fps = fontes[0]?.fps || FPS_PADRAO
  const { ranges, edDur } = trechosDe(items, fontes, fps, daEtapa(vinhetas, pathname))
  return useMemo(() => ({ items, fontes, fps, ranges, edDur }), [items, fontes, fps, ranges, edDur])
}

/** Os mesmos dados, fora do React (handlers que rodam depois de uma edição e o laço do Motion, a cada quadro). */
export function trechosAgora() {
  const { items, fontes, vinhetas } = useEditor.getState()
  const fps = fontes[0]?.fps || FPS_PADRAO
  return { items, fontes, fps, ...trechosDe(items, fontes, fps, daEtapa(vinhetas, rotaAgora())) }
}
/** O vídeo como ele sai, com a abertura e o encerramento, em qualquer etapa (dá para mudar de etapa no meio da exportação). */
export function trechosDoVideo() {
  const { items, fontes, vinhetas } = useEditor.getState()
  const fps = fontes[0]?.fps || FPS_PADRAO
  return { items, fontes, fps, ...trechosDe(items, fontes, fps, vinhetas) }
}
/** Só a gravação, em qualquer etapa: a medida da voz, a miniatura, o começo da fala. */
export function trechosDaGravacao() {
  const { items, fontes } = useEditor.getState()
  const fps = fontes[0]?.fps || FPS_PADRAO
  return { items, fontes, fps, ...trechosDe(items, fontes, fps, SEM) }
}
