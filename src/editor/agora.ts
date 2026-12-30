// O que está tocando agora na prévia: a fala (índice no roteiro) e a palavra sob a agulha.
// Fica num estado separado para só a fala que muda ser redesenhada.
// Daqui saem também os trechos do vídeo. Na Decupagem e no Tratamento da Voz são os da gravação; da etapa de Mídias em diante, os da
// montagem (core/montagem.ts), com a abertura e o encerramento.
import { useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { create } from 'zustand'
import { montagem, temMontagem, type Bloco, type Montagem } from '../core/montagem'
import type { ItemRoteiro } from '../core/tipos'
import { calcRanges, FPS_PADRAO, pedacos } from '../core/trechos'
import { chaveTempo, comVinhetas, type Trechos, type Vinheta } from '../core/vinheta'
import { useEditor, type FonteVideo } from './store'

/** vao = o bloco dono do espaço em branco em que a agulha está (null = fora de um). */
export const useAgora = create<{ fala: number; palavra: number; vao: number | null }>(() => ({ fala: -1, palavra: -1, vao: null }))

/** As etapas em que o vídeo já tem a abertura, o encerramento e a trilha. Nas de antes só existe a gravação. */
const MONTAGEM = /^\/(inserts|motion|exportacao)(\/|$)/
const SEM: Vinheta[] = []
const daEtapa = (vs: Vinheta[], rota: string) => (vs.length && MONTAGEM.test(rota) ? vs : SEM)
const rotaAgora = () => (typeof location === 'undefined' ? '' : location.pathname)
export const naMontagem = () => MONTAGEM.test(rotaAgora())

/** Onde acaba (T) o último pedaço mantido de uma fala (null = ela saiu do vídeo). */
export function fimDaFala(items: ItemRoteiro[], fontes: FonteVideo[], fps: number, uid: number): number | null {
  if (temMontagem(items)) return blocosDe(items, fontes, fps).find((b) => b.uid === uid)?.e ?? null
  const ps = pedacos(items, fontes, fps).filter((p) => p.it.uid === uid)
  return ps.length ? ps[ps.length - 1].e : null
}

// o roteiro e as partes são imutáveis: enquanto forem os mesmos, os trechos também são (todas as telas usam a mesma conta)
let ult: { items: unknown; fontes: unknown; base: Trechos; mont: Montagem | null; chave: string; com: Trechos | null } | null = null
function contas(items: ItemRoteiro[], fontes: FonteVideo[], fps: number) {
  if (!ult || ult.items !== items || ult.fontes !== fontes) ult = { items, fontes, base: calcRanges(items, fontes, fps), mont: null, chave: '', com: null }
  return ult
}
function trechosDe(items: ItemRoteiro[], fontes: FonteVideo[], fps: number, vs: Vinheta[], montado: boolean): Trechos {
  const c = contas(items, fontes, fps)
  if (!montado) return c.base
  const chave = chaveTempo(vs)
  if (!c.com || c.chave !== chave) {
    const video = temMontagem(items) ? (c.mont ??= montagem(items, fontes, fps)) : c.base
    c.chave = chave
    c.com = comVinhetas(video, vs, (uid) => fimDaFala(items, fontes, fps, uid))
  }
  return c.com
}
/** Os blocos do vídeo base (uma fala mantida cada um), no tempo da montagem: sem contar a abertura e o encerramento. */
export function blocosDe(items: ItemRoteiro[], fontes: FonteVideo[], fps: number): Bloco[] {
  const c = contas(items, fontes, fps)
  c.mont ??= montagem(items, fontes, fps)
  return c.mont.blocos
}

/** Roteiro, partes e os trechos mantidos (recalculados a cada edição). */
export function useTrechos() {
  const items = useEditor((s) => s.items)
  const fontes = useEditor((s) => s.fontes)
  const vinhetas = useEditor((s) => s.vinhetas)
  const { pathname } = useLocation()
  const fps = fontes[0]?.fps || FPS_PADRAO
  const { ranges, edDur } = trechosDe(items, fontes, fps, daEtapa(vinhetas, pathname), MONTAGEM.test(pathname))
  return useMemo(() => ({ items, fontes, fps, ranges, edDur }), [items, fontes, fps, ranges, edDur])
}

/** Os mesmos dados, fora do React (handlers que rodam depois de uma edição e o laço do Motion, a cada quadro). */
export function trechosAgora() {
  const { items, fontes, vinhetas } = useEditor.getState()
  const fps = fontes[0]?.fps || FPS_PADRAO
  return { items, fontes, fps, ...trechosDe(items, fontes, fps, daEtapa(vinhetas, rotaAgora()), naMontagem()) }
}
/** O vídeo como ele sai, com a abertura e o encerramento, em qualquer etapa (dá para mudar de etapa no meio da exportação). */
export function trechosDoVideo() {
  const { items, fontes, vinhetas } = useEditor.getState()
  const fps = fontes[0]?.fps || FPS_PADRAO
  return { items, fontes, fps, ...trechosDe(items, fontes, fps, vinhetas, true) }
}
/** O vídeo montado, em qualquer etapa, ainda sem a abertura e o encerramento. */
export function trechosDaMontagem() {
  const { items, fontes } = useEditor.getState()
  const fps = fontes[0]?.fps || FPS_PADRAO
  return { items, fontes, fps, ...trechosDe(items, fontes, fps, SEM, true) }
}
/** Só a gravação, em qualquer etapa: a medida da voz, a miniatura, o começo da fala. */
export function trechosDaGravacao() {
  const { items, fontes } = useEditor.getState()
  const fps = fontes[0]?.fps || FPS_PADRAO
  return { items, fontes, fps, ...trechosDe(items, fontes, fps, SEM, false) }
}
