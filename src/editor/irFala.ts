// Clicar numa fala (na Decupagem e na Inserção de Mídias): leva a agulha ao começo dela.
import { inicioFala } from '../core/cortes'
import { src2ed } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { create } from 'zustand'
import { trechosAgora } from './agora'
import { previaAtual } from './previa'
import { pontoPerto, useSnap } from './snap'

/** Começo da fala i na versão cortada. */
function comecoFala(i: number) {
  const { items, fontes, fps, ranges } = trechosAgora()
  const it = items[i] as Fala | undefined
  return !it || it.start == null ? null : (inicioFala(it, fontes, ranges, fps) ?? it.start)
}

/**
 * O começo de cada fala mantida no tempo editado (o mesmo ponto onde o clique na fala leva a agulha): o ímã da agulha
 * e das mídias na linha do tempo. Guardado enquanto o roteiro e os trechos forem os mesmos.
 */
let inicios: { items: unknown; ranges: unknown; t: number[]; i: number[] } | null = null
function calcInicios() {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  if (inicios && inicios.items === items && inicios.ranges === ranges) return inicios
  const l = items.flatMap((it, i) => {
    if (it.type !== 'row' || it.cut || it.start == null) return []
    const s = inicioFala(it as Fala, fontes, ranges, fps)
    return s == null ? [] : [{ i, x: src2ed(ranges, edDur, s) }]
  })
  // (na montagem, a ordem das falas no vídeo pode ser outra)
  l.sort((a, b) => a.x - b.x)
  inicios = { items, ranges, t: l.map((f) => f.x), i: l.map((f) => f.i) }
  return inicios
}
export const iniciosFalas = (): number[] => calcInicios().t

/** A fala que começa exatamente no instante t (tempo editado), ou null. */
function falaDoInicio(t: number | null): number | null {
  if (t == null) return null
  const c = calcInicios()
  const k = c.t.findIndex((x) => Math.abs(x - t) < 1e-4)
  return k < 0 ? null : c.i[k]
}

/**
 * A fala em cujo começo o ímã grudou, para o roteiro mostrar o mesmo ponto: ag = a agulha; mid = uma mídia (o ímã das
 * mídias já guarda o instante em useSnap).
 */
export const useImaFala = create<{ ag: number | null; mid: number | null; mo: number | null }>(() => ({ ag: null, mid: null, mo: null }))
export function marcarImaAgulha(t: number | null) {
  const ag = falaDoInicio(t)
  if (useImaFala.getState().ag !== ag) useImaFala.setState({ ag })
}
/**
 * Ímã dos motions (faixa da linha do tempo e coluna do roteiro): o instante t (tempo editado) gruda no começo da fala
 * mais perto, a até tol segundos (com Alt, solto). Marca onde grudou (linha azul nas duas vistas e a fala no roteiro).
 */
export const useImaMotion = create<{ t: number | null }>(() => ({ t: null }))
export function imaMotion(t: number, tol: number, solto = false): number {
  const p = solto ? null : pontoPerto(t, iniciosFalas(), tol)
  if (useImaMotion.getState().t !== p) useImaMotion.setState({ t: p })
  const mo = falaDoInicio(p)
  if (useImaFala.getState().mo !== mo) useImaFala.setState({ mo })
  return p ?? t
}
export function largarImaMotion() {
  if (useImaMotion.getState().t != null) useImaMotion.setState({ t: null })
  if (useImaFala.getState().mo != null) useImaFala.setState({ mo: null })
}
useSnap.subscribe((s) => {
  const mid = falaDoInicio(s ? s.t : null)
  if (useImaFala.getState().mid !== mid) useImaFala.setState({ mid })
})

/** Leva a agulha ao começo da fala i (versão cortada), sem começar a tocar. */
export function irParaFala(i: number) {
  const s = comecoFala(i)
  if (s != null) previaAtual.p?.irPara(s)
}

// ponteiro parado um instante sobre uma fala: a prévia já busca o quadro dela, e o clique responde na hora
let mira = 0
let mirada = -1
export function mirarFala(i: number) {
  if (mirada === i) return
  clearTimeout(mira)
  mirada = i
  const p = previaAtual.p
  mira = window.setTimeout(() => {
    const s = comecoFala(i)
    if (s != null) previaAtual.p?.mirar(s)
  }, p && !p.paused ? 140 : 60)
}
export const largarMira = () => {
  clearTimeout(mira)
  mirada = -1
}
