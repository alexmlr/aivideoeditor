// Mídia do pool solta no roteiro (entra no começo da fala, como o "+") ou na linha do tempo (entra no ponto solto).
// O insert continua guardado numa fala (it.v, ou it.v1/it.v2 nas camadas de cima), com o trecho em ini/fim (tempo T):
// na linha do tempo ele vai para a fala sob o ponto; se ela já tiver insert naquela camada, para a fala livre mais perto,
// e só se não houver nenhuma o insert dela é trocado.
import { create } from 'zustand'
import { CAMADAS_MAX, insDe, insFaixas, insRange, limitesInsert, INSERT_MIN } from '../core/inserts'
import { ed2src, keptGroups, src2ed } from '../core/trechos'
import type { Fala, ItemRoteiro } from '../core/tipos'
import { trechosAgora } from './agora'
import { enviarArquivo, removerInsert, verInsert } from './buscaInserts'
import { duracaoInsert, midiaPorId, type MidiaPool } from './pool'
import { previaAtual } from './previa'
import { useEditor } from './store'

const pronta = (m: MidiaPool) => ({ pool: m.id, video: m.video, thumb: m.thumb, dur: m.dur, w: m.w, h: m.h })

// ---------- camadas ----------

/**
 * Camadas abertas na linha do tempo (1 a 10). Uma camada com mídia continua aberta.
 * ini: a primeira camada à vista quando há mais que CAMADAS_VISIVEIS (pode ser fracionária: a rolagem da linha do
 * tempo e as barras do roteiro andam juntas por ela).
 */
export const useCamadas = create<{ n: number; ini: number }>(() => ({ n: 1, ini: 0 }))
export const CAMADAS_VISIVEIS = 3

/** Muda a primeira camada à vista (limitada ao que existe). */
export function rolarCamadas(ini: number, n: number) {
  const max = Math.max(0, n - CAMADAS_VISIVEIS)
  let v = Math.max(0, Math.min(max, ini))
  if (Math.abs(v - Math.round(v)) < 0.03) v = Math.round(v) // meio pixel de rolagem não deixa a camada pela metade
  if (Math.abs(v - useCamadas.getState().ini) > 1e-3) useCamadas.setState({ ini: v })
}

/** A primeira camada à vista, já limitada pelo número de camadas. */
export function useIniCamadas(n: number): number {
  const ini = useCamadas((s) => s.ini)
  return Math.max(0, Math.min(Math.max(0, n - CAMADAS_VISIVEIS), ini))
}

/** A camada mais alta que tem mídia (−1: nenhuma). */
export function camadaMaisAlta(items: ItemRoteiro[]): number {
  let alta = -1
  for (const it of items) {
    if (it.type !== 'row') continue
    for (let c = CAMADAS_MAX - 1; c > alta; c--) {
      const v = insDe(it, c)
      if (v && v.kind !== 'ap') alta = c
    }
  }
  return alta
}

/** Quantas camadas a linha do tempo mostra. */
export function useNumCamadas(): number {
  const n = useCamadas((s) => s.n)
  const items = useEditor((s) => s.items)
  return Math.min(CAMADAS_MAX, Math.max(n, camadaMaisAlta(items) + 1, 1))
}

export function adicionarCamada() {
  const n = Math.max(useCamadas.getState().n, camadaMaisAlta(useEditor.getState().items) + 1)
  const nv = Math.min(CAMADAS_MAX, n + 1)
  // a camada nova (a de cima) fica à vista
  useCamadas.setState({ n: nv, ini: Math.max(0, nv - CAMADAS_VISIVEIS) })
}

/** Tira a camada de cima (com as mídias dela). */
export function removerCamada(camada: number) {
  for (const it of useEditor.getState().items) {
    if (it.type === 'row' && it.uid != null && insDe(it, camada)) removerInsert(it.uid, camada)
  }
  useCamadas.setState({ n: Math.max(1, camada) })
}

// ---------- soltar e inserir ----------

/** Solta outra mídia do pool em cima de um insert: troca a mídia e mantém o trecho. */
export async function trocarMidia(uid: number, midiaId: string, camada = 0) {
  const m = midiaPorId(midiaId)
  if (!m) return
  const { items, fontes, fps } = trechosAgora()
  const it = items.find((x) => x.uid === uid) as Fala | undefined
  const rg = it ? insRange(it, fontes, fps, camada) : null
  await enviarArquivo(uid, m.arquivo, rg ? { ini: rg[0], fim: rg[1] } : null, pronta(m), camada)
  verInsert(uid, camada)
}

/** Onde a mídia entraria se fosse solta no ponto x (tempo editado) da camada: [a, b] em tempo editado, ou null. */
export function previaSoltura(x: number, m: Pick<MidiaPool, 'video' | 'dur'>, camada = 0): { a: number; b: number; uid: number } | null {
  const alvo = escolherFala(x, camada)
  if (!alvo) return null
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const faixas = insFaixas(items, fontes, ranges, edDur, fps, camada)
  const i = items.findIndex((it) => it.uid === alvo.uid)
  // em cima de um insert: troca a mídia dele, no mesmo trecho
  const sob = faixas.find((f) => x >= f.a && x < f.b)
  if (sob && sob.i === i) return { a: sob.a, b: sob.b, uid: alvo.uid }
  const outras = faixas.filter((f) => f.i !== i)
  const [lo, hi] = limitesInsert(outras, -1, x, x, edDur)
  let a = Math.max(lo, Math.min(x, edDur - INSERT_MIN))
  let b = Math.min(hi, a + duracaoInsert(m))
  if (b - a < INSERT_MIN) {
    // sem espaço depois do ponto: encosta no próximo insert
    a = Math.max(lo, b - INSERT_MIN)
    b = Math.min(hi, a + INSERT_MIN)
  }
  if (b - a < 0.1) return null
  return { a, b, uid: alvo.uid }
}

/**
 * Botão "Inserir" da mídia no pool: entra onde a agulha da prévia está, na camada mais baixa que está livre ali
 * (com todas ocupadas, troca a da camada de baixo).
 */
export function inserirNaAgulha(midiaId: string) {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const t = previaAtual.p?.currentTime ?? 0
  const x = Math.min(Math.max(0, src2ed(ranges, edDur, t)), Math.max(0, edDur - INSERT_MIN))
  const n = Math.min(CAMADAS_MAX, Math.max(useCamadas.getState().n, camadaMaisAlta(items) + 1, 1))
  let camada = 0
  for (let c = 0; c < n; c++) {
    if (!insFaixas(items, fontes, ranges, edDur, fps, c).some((f) => x >= f.a && x < f.b)) {
      camada = c
      break
    }
  }
  return soltarNoTempo(x, midiaId, camada)
}

/** Solta na linha do tempo, no ponto x (tempo editado) da camada. */
export async function soltarNoTempo(x: number, midiaId: string, camada = 0) {
  const m = midiaPorId(midiaId)
  if (!m) return
  const p = previaSoltura(x, m, camada)
  if (!p) return
  const { ranges } = trechosAgora()
  await enviarArquivo(p.uid, m.arquivo, { ini: ed2src(ranges, p.a), fim: ed2src(ranges, p.b) }, pronta(m), camada)
  previaAtual.p?.irPara(ed2src(ranges, p.a + 0.02), true)
}

/**
 * A fala que recebe o insert solto em x: a que está sob o ponto (sem insert na camada, ou com o insert ali mesmo); se
 * ela já tem insert em outro lugar, a fala livre mais perto; sem nenhuma livre, a do ponto (o insert dela é trocado).
 */
function escolherFala(x: number, camada: number): { uid: number } | null {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const faixas = insFaixas(items, fontes, ranges, edDur, fps, camada)
  const sob = faixas.find((f) => x >= f.a && x < f.b)
  if (sob) return { uid: items[sob.i].uid! }
  let melhor: { uid: number; d: number; livre: boolean } | null = null
  let doPonto: { uid: number } | null = null
  for (const it of items) {
    if (it.type !== 'row' || it.cut || it.start == null || it.uid == null) continue
    const g = keptGroups(it as Fala, fontes, fps)
    if (!g.length) continue
    const a = src2ed(ranges, edDur, g[0].s)
    const b = src2ed(ranges, edDur, g[g.length - 1].e)
    const d = x < a ? a - x : x > b ? x - b : 0
    const v = insDe(it, camada)
    const livre = !v || v.kind === 'ap'
    if (d === 0 && !doPonto) doPonto = { uid: it.uid }
    if (livre && (!melhor || d < melhor.d)) melhor = { uid: it.uid, d, livre }
  }
  return melhor ? { uid: melhor.uid } : doPonto
}

/** Janela de enquadramento da mídia de um insert (uid da fala dona e camada), aberta pela caixa do roteiro ou pelo bloco. */
export const useEnqInsert = create<{ uid: number | null; camada: number }>(() => ({ uid: null, camada: 0 }))
export const abrirEnqInsert = (uid: number, camada = 0) => {
  previaAtual.p?.pause()
  useEnqInsert.setState({ uid, camada })
}
