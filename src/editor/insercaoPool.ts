// Mídia do pool solta no roteiro (entra no começo da fala, como o "+") ou na linha do tempo (entra no ponto solto).
// O insert continua guardado numa fala (it.v, ou it.v1/it.v2 nas camadas de cima), com o trecho em ini/fim (tempo T):
// na linha do tempo ele vai para a fala sob o ponto; se ela já tiver insert naquela camada, para a fala livre mais perto.
// Soltar em cima de uma mídia não troca a mídia: a nova vai para a camada de cima livre ali (ou para uma camada nova).
import { create } from 'zustand'
import type { Peca } from '../core/cobrir'
import { cortesEditados, IMAGEM_MIN, longeDosCortes } from '../core/cortesIA'
import { CAMADAS_MAX, insDe, insFaixas, insRange, limitesInsert, INSERT_MIN, TRANSICAO_PADRAO, type Transicao } from '../core/inserts'
import { ed2src, ed2srcIni, keptGroups, src2ed } from '../core/trechos'
import type { Fala, ItemRoteiro } from '../core/tipos'
import { foraDaVinheta, tomados } from '../core/vinheta'
import { trechosAgora } from './agora'
import { copiarInsert, definirTrecho, dividirInsert, enviarArquivo, estiloDaIA, insertDeMidia, moverInsert, porInserts, removerInsert, verInsert, type Insert } from './buscaInserts'
import { duracaoInsert, midiaPorId, type MidiaPool } from './pool'
import { previaAtual } from './previa'
import { marcarSnap, pontosSnap, useSnap } from './snap'
import { iniciosFalas } from './irFala'
import { useEditor } from './store'

/** O ponto x está em cima da mídia [a, b)? Encostar no fim dela (com a folga do arredondamento) não conta. */
const sobre = (x: number, f: { a: number; b: number }) => x >= f.a && x < f.b - 0.001

const pronta = (m: MidiaPool) => ({ pool: m.id, video: m.video, thumb: m.thumb, dur: m.dur, w: m.w, h: m.h })

// ---------- camadas ----------

/**
 * Camadas abertas na linha do tempo. Uma camada com mídia continua aberta.
 * vis: quantas cabem à vista sem rolar, pela altura da linha do tempo (quem diz é a PainelPrevia).
 * ini: a primeira à vista quando há mais que isso (fracionária enquanto rola).
 */
export const useCamadas = create<{ n: number; ini: number; vis: number }>(() => ({ n: 1, ini: 0, vis: 3 }))

/** Muda a primeira camada à vista (limitada ao que existe). */
export function rolarCamadas(ini: number, n: number) {
  const max = Math.max(0, n - useCamadas.getState().vis)
  let v = Math.max(0, Math.min(max, ini))
  if (Math.abs(v - Math.round(v)) < 0.03) v = Math.round(v) // meio pixel de rolagem não deixa a camada pela metade
  if (Math.abs(v - useCamadas.getState().ini) > 1e-3) useCamadas.setState({ ini: v })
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
  useCamadas.setState((s) => ({ n: nv, ini: Math.max(0, nv - s.vis) }))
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
export function previaSoltura(x0: number, m: Pick<MidiaPool, 'video' | 'dur'>, camada = 0): { a: number; b: number; uid: number } | null {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  // em cima da abertura ou do encerramento: vai para o ponto da fala mais perto
  const x = foraDaVinheta(ranges, x0)
  const alvo = escolherFala(x, camada)
  if (!alvo) return null
  const faixas = insFaixas(items, fontes, ranges, edDur, fps, camada)
  const i = items.findIndex((it) => it.uid === alvo.uid)
  // em cima de um insert: troca a mídia dele, no mesmo trecho
  const sob = faixas.find((f) => sobre(x, f))
  if (sob && sob.i === i) return { a: sob.a, b: sob.b, uid: alvo.uid }
  const outras = faixas.filter((f) => f.i !== i)
  const [lo, hi] = limitesInsert([...outras, ...tomados(ranges)], -1, x, x, edDur)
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
 * Botão "Inserir" da mídia no pool: entra onde a agulha da prévia está, na camada mais baixa que está livre ali. Com
 * todas ocupadas, cria uma camada nova por cima (nunca troca uma mídia); só no limite de camadas troca a de cima.
 */
export function inserirNaAgulha(midiaId: string) {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const t = previaAtual.p?.currentTime ?? 0
  const x = foraDaVinheta(ranges, Math.min(Math.max(0, src2ed(ranges, edDur, t)), Math.max(0, edDur - INSERT_MIN)))
  const n = Math.min(CAMADAS_MAX, Math.max(useCamadas.getState().n, camadaMaisAlta(items) + 1, 1))
  let camada = -1
  for (let c = 0; c < n; c++) {
    if (!insFaixas(items, fontes, ranges, edDur, fps, c).some((f) => sobre(x, f))) {
      camada = c
      break
    }
  }
  if (camada < 0) {
    if (n < CAMADAS_MAX) {
      adicionarCamada()
      camada = n
    } else camada = n - 1
  }
  return soltarNoTempo(x, midiaId, camada)
}

/**
 * Para onde vai a mídia solta no ponto x da camada: a própria camada, se o ponto está livre; se já tem mídia ali, a
 * primeira camada de cima livre naquele ponto; sem nenhuma, uma camada nova (nova = ainda não existe).
 */
export function destinoSoltura(x0: number, m: Pick<MidiaPool, 'video' | 'dur'>, camada = 0): { camada: number; a: number; b: number; uid: number; nova: boolean } | null {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const x = foraDaVinheta(ranges, x0)
  const ocupado = (c: number) => insFaixas(items, fontes, ranges, edDur, fps, c).some((f) => sobre(x, f))
  if (!ocupado(camada)) {
    const p = previaSoltura(x, m, camada)
    return p ? { ...p, camada, nova: false } : null
  }
  const n = numCamadas(items)
  for (let c = camada + 1; c < n; c++) {
    if (ocupado(c)) continue
    const p = previaSoltura(x, m, c)
    if (p) return { ...p, camada: c, nova: false }
  }
  if (n < CAMADAS_MAX) {
    const p = previaSoltura(x, m, n)
    if (p) return { ...p, camada: n, nova: true }
  }
  return null
}

const numCamadas = (items: ItemRoteiro[]) => Math.min(CAMADAS_MAX, Math.max(useCamadas.getState().n, camadaMaisAlta(items) + 1, 1))

/** Solta na linha do tempo, no ponto x (tempo editado) da camada (em cima de outra mídia: na camada de cima). Devolve onde ela entrou. */
export async function soltarNoTempo(x: number, midiaId: string, camada = 0): Promise<{ uid: number; camada: number } | null> {
  const m = midiaPorId(midiaId)
  if (!m) return null
  const d = destinoSoltura(x, m, camada)
  if (!d) return null
  if (d.nova) adicionarCamada()
  const { ranges } = trechosAgora()
  await enviarArquivo(d.uid, m.arquivo, { ini: ed2srcIni(ranges, d.a), fim: ed2src(ranges, d.b) }, pronta(m), d.camada)
  previaAtual.p?.irPara(ed2src(ranges, d.a + 0.02), true)
  return { uid: d.uid, camada: d.camada }
}

/** A fala que está tocando no ponto x (tempo editado): o trecho dela no vídeo editado. */
function falaEm(x: number): { a: number; b: number } | null {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  let achou: { a: number; b: number } | null = null
  for (const it of items) {
    if (it.type !== 'row' || it.cut || it.start == null) continue
    const g = keptGroups(it as Fala, fontes, fps)
    if (!g.length) continue
    const a = src2ed(ranges, edDur, g[0].s)
    const b = src2ed(ranges, edDur, g[g.length - 1].e)
    // a fala que começa ali ganha da anterior, que pode terminar no mesmo ponto
    if (x >= a - 0.05 && x < b && (!achou || a > achou.a)) achou = { a, b }
  }
  return achou
}

/**
 * Onde entra uma mídia posta pela IA a partir do ponto x (o começo da fala escolhida):
 * - a imagem cobre a fala inteira (não tem duração própria); o vídeo fica com a duração dele;
 * - nem a entrada nem a saída ficam coladas num corte do vídeo (ver longeDosCortes).
 */
export function ondeDaIA(x0: number, m: Pick<MidiaPool, 'video' | 'dur'>, camada = 0): { camada: number; a: number; b: number; uid: number; nova: boolean } | null {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const x = foraDaVinheta(ranges, x0)
  const cortes = cortesEditados(ranges, fontes.map((f) => f.off))
  const fala = falaEm(x)
  // a entrada primeiro (ela decide a fala dona e a camada)
  const a0 = longeDosCortes(x, x + duracaoInsert(m), { hi: edDur, cortes, desloca: true }).a
  const d = destinoSoltura(a0, m, camada)
  if (!d) return null
  const it = items.findIndex((f) => f.uid === d.uid)
  const outras = d.nova ? [] : insFaixas(items, fontes, ranges, edDur, fps, d.camada).filter((f) => f.i !== it)
  const hi = limitesInsert([...outras, ...tomados(ranges)], -1, d.a, d.a, edDur)[1]
  const video = !!m.video
  const max = video && m.dur && m.dur > 0 ? m.dur : Infinity
  const b0 = video ? d.a + duracaoInsert(m) : Math.max(fala && fala.b > d.a ? fala.b : d.a + duracaoInsert(m), d.a + IMAGEM_MIN)
  const p = longeDosCortes(d.a, b0, { hi, cortes, max, desloca: video })
  if (p.b - p.a < 0.1) return null
  return { ...d, a: p.a, b: p.b }
}

/**
 * Mídia posta pela IA (planejamento ou Minhas mídias com IA): entra com a dissolução e, se for imagem, o zoom in lento.
 * op: um vídeo mudo (o som dele por cima da fala atrapalha) e de onde ele começa a tocar.
 */
export async function soltarDaIA(x: number, midiaId: string, camada = 0, op: { mudo?: boolean; mi?: number } = {}): Promise<{ uid: number; camada: number } | null> {
  const m = midiaPorId(midiaId)
  if (!m) return null
  const d = ondeDaIA(x, m, camada)
  if (!d) return null
  if (d.nova) adicionarCamada()
  const { ranges } = trechosAgora()
  await enviarArquivo(d.uid, m.arquivo, { ini: ed2srcIni(ranges, d.a), fim: ed2src(ranges, d.b) }, pronta(m), d.camada, op)
  estiloDaIA(d.uid, d.camada)
  return { uid: d.uid, camada: d.camada }
}

/** As mídias que cobrem a fala (core/cobrir.ts), cada pedaço guardado numa fala só dele, sem o som delas. Devolve quantas mídias entraram. */
export function porCobertura(pecas: Peca[]): number {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  // as falas livres, com o trecho de cada uma
  const livres = items.flatMap((it) => {
    if (it.type !== 'row' || it.cut || it.start == null || it.uid == null) return []
    const v = insDe(it)
    const g = keptGroups(it as Fala, fontes, fps)
    return (v && v.kind !== 'ap') || !g.length ? [] : [{ uid: it.uid, a: src2ed(ranges, edDur, g[0].s), b: src2ed(ranges, edDur, g[g.length - 1].e) }]
  })
  const dis: Transicao = { tipo: 'dissolve', quadros: TRANSICAO_PADRAO }
  const urls = new Map<string, string>()
  const novos = new Map<number, Insert>()
  const entraram = new Set<string>()
  for (const p of pecas) {
    const m = midiaPorId(p.id)
    // (a que está sob o pedaço; se já tem um, a mais perto)
    const longe = (f: { a: number; b: number }) => Math.max(f.a - p.a - 0.01, p.a + 0.01 - f.b, 0)
    const dona = livres.reduce<(typeof livres)[number] | null>((x, f) => (novos.has(f.uid) || (x && longe(x) <= longe(f)) ? x : f), null)
    if (!m || !dona) continue
    if (!urls.has(m.id)) urls.set(m.id, URL.createObjectURL(m.arquivo))
    const tr = { ...(p.entra ? { e: dis } : {}), ...(p.sai ? { d: dis } : {}) }
    novos.set(dona.uid, {
      ...insertDeMidia(m.arquivo, pronta(m), { ini: ed2srcIni(ranges, p.a), fim: ed2src(ranges, p.b) }, urls.get(m.id)),
      ...(p.entra || p.sai ? { tr } : {}),
      ...(m.video ? (p.mi > 0.01 ? { mi: p.mi } : {}) : { ef: 'zoomIn' as const }),
    })
    entraram.add(m.id)
  }
  if (novos.size) porInserts(novos)
  return entraram.size
}

/** Várias mídias soltas no ponto x: entram coladas uma depois da outra, na ordem (cada uma como se fosse solta ali). */
export async function soltarVarias(x: number, ids: string[], camada = 0) {
  let t = x
  for (const id of ids) {
    const m = midiaPorId(id)
    if (!m) continue
    const d = destinoSoltura(t, m, camada)
    if (!d) break
    await soltarNoTempo(t, id, camada)
    t = d.b
  }
}

/** "Inserir na Linha do Tempo" (sem IA): as mídias escolhidas entram onde a agulha está, coladas uma depois da outra. */
export async function inserirVariasNaAgulha(ids: string[]) {
  if (ids.length === 1) return void (await inserirNaAgulha(ids[0]))
  const { ranges, edDur } = trechosAgora()
  const t = previaAtual.p?.currentTime ?? 0
  const x = foraDaVinheta(ranges, Math.min(Math.max(0, src2ed(ranges, edDur, t)), Math.max(0, edDur - INSERT_MIN)))
  await soltarVarias(x, ids, 0)
}

/** Solta o que veio do pool: uma mídia ou a seleção inteira. */
export function soltarDoPool(x: number, ids: string[], camada = 0) {
  if (ids.length > 1) return soltarVarias(x, ids, camada)
  if (ids[0]) return soltarNoTempo(x, ids[0], camada)
}

// ---------- arrastando de Minhas mídias: fantasma e ímã ----------

/**
 * Mídia de Minhas mídias passando por cima da linha do tempo ou do roteiro: onde ela entraria (as duas vistas mostram
 * o mesmo fantasma). sob = a camada sob o ponteiro; camada = para onde ela vai (nova = uma camada que ainda não existe).
 */
export type FantPool = { a: number; b: number; camada: number; sob: number; nova: boolean }
export const useFantPool = create<{ f: FantPool | null }>(() => ({ f: null }))
const marcarFantPool = (f: FantPool | null) => {
  const a = useFantPool.getState().f
  if (a === f || (a && f && a.a === f.a && a.b === f.b && a.camada === f.camada && a.sob === f.sob && a.nova === f.nova)) return
  useFantPool.setState({ f })
}

/**
 * Ímã do arraste vindo de Minhas mídias: o ponto x (tempo editado) ajustado para o começo ou o fim da mídia grudar na
 * borda de outra mídia (de qualquer camada) ou no começo do vídeo, a até tol segundos. A camada de destino não muda.
 */
export function soltarComIma(x: number, m: Pick<MidiaPool, 'video' | 'dur'>, camada: number, tol: number) {
  const d0 = destinoSoltura(x, m, camada)
  if (!d0 || tol <= 0) return { x, d: d0 }
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const n = numCamadas(items)
  const pontos = [...pontosSnap(Array.from({ length: n }, (_, c) => insFaixas(items, fontes, ranges, edDur, fps, c)), -1, -1), ...iniciosFalas()]
  const cands: { x: number; lado: 's' | 'e'; t: number; dist: number }[] = []
  // o fim pela duração inteira da mídia (perto da próxima, ela anda para trás em vez de encolher)
  const fim = d0.a + duracaoInsert(m)
  for (const p of pontos) {
    // o começo: x = a borda exata (soltar no fim de uma mídia da mesma camada não conta como em cima dela)
    if (Math.abs(p - d0.a) <= tol) cands.push({ x: Math.abs(x - d0.a) < 1e-9 ? p : x + (p - d0.a), lado: 's', t: p, dist: Math.abs(p - d0.a) })
    if (Math.abs(p - fim) <= tol) cands.push({ x: x + (p - fim), lado: 'e', t: p, dist: Math.abs(p - fim) })
  }
  cands.sort((p, q) => p.dist - q.dist)
  for (const c of cands) {
    if (c.x < 0 || c.x > edDur) continue
    const d = destinoSoltura(c.x, m, camada)
    if (!d || d.camada !== d0.camada || d.nova !== d0.nova) continue
    if (Math.abs((c.lado === 's' ? d.a : d.b) - c.t) > 1e-3) continue
    return { x: c.x, d, lado: c.lado, t: c.t }
  }
  return { x, d: d0 }
}

/** A mídia do pool passa pelo ponto x da camada: mostra o fantasma e o ímã; devolve o ponto onde ela entra ao soltar. */
export function passarPool(x: number, m: Pick<MidiaPool, 'video' | 'dur'>, camada: number, tol: number): number | null {
  const s = soltarComIma(x, m, camada, tol)
  marcarFantPool(s.d ? { a: s.d.a, b: s.d.b, camada: s.d.camada, sob: camada, nova: s.d.nova } : null)
  marcarSnap(-1, -1, s.d ? s.lado : undefined, s.t)
  return s.d ? s.x : null
}

/** O arraste vindo do pool acabou (soltou, cancelou ou saiu): some o fantasma e a linha do ímã. */
export function limparPool() {
  marcarFantPool(null)
  const s = useSnap.getState()
  if (s && s.uid === -1) marcarSnap(-1, -1, undefined)
}

/**
 * Em que camada o fantasma aparece (o destino) e o aviso dele. Uma camada nova aparece sugerida por cima das outras (a
 * faixa tracejada na linha do tempo e a coluna no roteiro), com o fantasma dentro dela.
 */
export const fantVista = (f: FantPool) => ({
  camada: f.camada,
  rot: f.nova ? 'solte para criar a Camada ' + (f.camada + 1) : f.camada === f.sob ? null : 'vai para a Camada ' + (f.camada + 1),
})
/** Uma mídia arrastada (de Minhas mídias ou de outra camada) pede uma camada nova por cima das n que existem. */
export const pedeCamadaNova = (n: number, f: FantPool | null, mov: MovCamada | null) => (!!mov?.nova && mov.camada === n) || (!!f?.nova && f.camada === n)

// ---------- mudar de camada (arrastando na linha do tempo ou no roteiro) ----------

/** Mídia arrastada para outra camada: onde ela entraria e se cabe ali (as duas vistas mostram o mesmo fantasma). */
export type MovCamada = { uid: number; de: number; camada: number; a: number; b: number; ok: boolean; /** camada nova (sugerida ao arrastar acima da de cima) */ nova?: boolean }
export const useMovCamada = create<{ alvo: MovCamada | null }>(() => ({ alvo: null }))
export const marcarMovCamada = (alvo: MovCamada | null) => {
  const a = useMovCamada.getState().alvo
  if (a === alvo || (a && alvo && a.camada === alvo.camada && a.a === alvo.a && a.b === alvo.b && a.ok === alvo.ok && a.uid === alvo.uid && a.nova === alvo.nova)) return
  useMovCamada.setState({ alvo })
}

/** Nenhuma mídia da camada encosta no trecho [a, b] (tempo editado)? */
export function camadaLivre(faixas: { a: number; b: number }[], a: number, b: number): boolean {
  return !faixas.some((f) => f.a < b - 1e-6 && f.b > a + 1e-6)
}

/** Leva a mídia para outra camada, no trecho [a, b] (tempo editado). Não deixa sobrepor outra mídia. */
export function moverParaCamada(uid: number, de: number, para: number, a: number, b: number): boolean {
  if (de === para) return false
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  if (!camadaLivre([...insFaixas(items, fontes, ranges, edDur, fps, para), ...tomados(ranges)], a, b)) return false
  const u = falaLivre(para, a)
  if (u == null) return false
  if (!moverInsert(uid, de, { uid: u, camada: para }, ed2srcIni(ranges, a), ed2src(ranges, b))) return false
  selecionarMidia({ uid: u, camada: para })
  const p = previaAtual.p
  if (p && p.paused) p.irPara(ed2src(ranges, a + 0.02), true)
  return true
}

/** A agulha está dentro da mídia (com folga nas pontas)? É quando dá para cortar o clipe. */
export function agulhaDentro(uid: number, camada: number): number | null {
  const t = previaAtual.p?.currentTime
  if (t == null) return null
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const it = items.find((x) => x.uid === uid) as Fala | undefined
  const v = it ? insDe(it, camada) : undefined
  const rg = it && v?.kind === 'up' ? insRange(it, fontes, fps, camada) : null
  if (!rg) return null
  const [x, a, b] = [t, ...rg].map((y) => src2ed(ranges, edDur, y))
  return x > a + 0.05 && x < b - 0.05 ? t : null
}

/**
 * "Cortar clipe" no menu da mídia: divide a mídia em duas onde a agulha está. A 2ª parte fica numa fala livre da mesma
 * camada (a mais perto); sem nenhuma, numa camada livre naquele trecho (cria uma, se precisar).
 */
export function cortarClipe(uid: number, camada: number): boolean {
  const t = agulhaDentro(uid, camada)
  if (t == null) return false
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const it = items.find((x) => x.uid === uid) as Fala
  const rg = insRange(it, fontes, fps, camada)!
  const a = src2ed(ranges, edDur, t)
  const b = src2ed(ranges, edDur, rg[1])
  const destino = destinoLivre(camada, a, b, true)
  if (!destino || !dividirInsert(uid, camada, t, destino, a - src2ed(ranges, edDur, rg[0]))) return false
  const p = previaAtual.p
  if (p && p.paused) p.irPara(p.currentTime, true)
  return true
}

/** A fala sem mídia na camada c mais perto do instante x (tempo editado): é ela que guarda uma mídia nova ali. */
function falaLivre(c: number, x: number): number | null {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  let melhor: { uid: number; d: number } | null = null
  for (const f of items) {
    if (f.type !== 'row' || f.cut || f.start == null || f.uid == null) continue
    const v = insDe(f, c)
    if (v && v.kind !== 'ap') continue
    const g = keptGroups(f as Fala, fontes, fps)
    if (!g.length) continue
    const fa = src2ed(ranges, edDur, g[0].s)
    const fb = src2ed(ranges, edDur, g[g.length - 1].e)
    const d = x < fa ? fa - x : x > fb ? x - fb : 0
    if (!melhor || d < melhor.d) melhor = { uid: f.uid, d }
  }
  return melhor ? melhor.uid : null
}

/**
 * Onde pôr uma mídia no trecho [a, b] (tempo editado): a camada dada primeiro (se `propria`: ela já está livre ali),
 * depois uma camada livre naquele trecho; sem nenhuma, cria uma camada.
 */
function destinoLivre(camada: number, a: number, b: number, propria: boolean): { uid: number; camada: number } | null {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const n = Math.min(CAMADAS_MAX, Math.max(useCamadas.getState().n, camadaMaisAlta(items) + 1, 1))
  const ordem = [...(propria ? [camada] : []), ...Array.from({ length: n }, (_, k) => k).filter((k) => k !== camada)]
  for (const c of ordem) {
    if (!(propria && c === camada) && insFaixas(items, fontes, ranges, edDur, fps, c).some((f) => f.a < b - 1e-6 && f.b > a + 1e-6)) continue
    const u = falaLivre(c, a)
    if (u != null) return { uid: u, camada: c }
  }
  if (n < CAMADAS_MAX) {
    const u = falaLivre(n, a)
    if (u != null) {
      adicionarCamada()
      return { uid: u, camada: n }
    }
  }
  return null
}

/** Onde a mídia está no vídeo editado (s) e até onde ela pode ir: a mídia seguinte da camada ou, num vídeo, o fim dele. */
export function trechoDaMidia({ uid, camada }: RefMidia): { a: number; b: number; ate: number } | null {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const faixas = insFaixas(items, fontes, ranges, edDur, fps, camada)
  const f = faixas.find((x) => items[x.i].uid === uid)
  if (!f) return null
  const v = insDe(items[f.i] as Fala, camada) as Insert
  const [, hi] = limitesInsert([...faixas, ...tomados(ranges)], f.i, f.a, f.b, edDur)
  return { a: f.a, b: f.b, ate: Math.max(f.b, v.isVideo && v.dur ? Math.min(hi, f.a + v.dur - (v.mi || 0)) : hi) }
}
/** A mídia passa a durar s segundos, a partir de onde ela já começa. */
export function durarMidia(r: RefMidia, s: number) {
  const t = trechoDaMidia(r)
  if (!t) return
  const { ranges } = trechosAgora()
  definirTrecho(r.uid, ed2srcIni(ranges, t.a), ed2src(ranges, Math.min(t.ate, t.a + Math.max(INSERT_MIN, s))), r.camada)
}

/**
 * "Duplicar": a cópia entra no mesmo trecho, na camada de cima (a primeira livre ali acima da mídia; cria uma, se
 * precisar). A cópia fica selecionada.
 */
export function duplicarClipe(uid: number, camada: number): boolean {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const it = items.find((x) => x.uid === uid) as Fala | undefined
  const v = it ? insDe(it, camada) : undefined
  const rg = it && v?.kind === 'up' ? insRange(it, fontes, fps, camada) : null
  if (!rg) return false
  const a = src2ed(ranges, edDur, rg[0])
  const b = src2ed(ranges, edDur, rg[1])
  const n = Math.min(CAMADAS_MAX, Math.max(useCamadas.getState().n, camadaMaisAlta(items) + 1, 1))
  let alvo: { uid: number; camada: number } | null = null
  for (let c = camada + 1; c < n && !alvo; c++) {
    if (insFaixas(items, fontes, ranges, edDur, fps, c).some((f) => f.a < b - 1e-6 && f.b > a + 1e-6)) continue
    const u = falaLivre(c, a)
    if (u != null) alvo = { uid: u, camada: c }
  }
  if (!alvo && n < CAMADAS_MAX) {
    const u = falaLivre(n, a)
    if (u != null) {
      adicionarCamada()
      alvo = { uid: u, camada: n }
    }
  }
  // sem camada livre acima: qualquer camada livre naquele trecho
  if (!alvo) alvo = destinoLivre(camada, a, b, false)
  if (!alvo || !copiarInsert(uid, camada, alvo, rg[0], rg[1])) return false
  selecionarMidia({ uid: alvo.uid, camada: alvo.camada })
  const p = previaAtual.p
  if (p && p.paused) p.irPara(p.currentTime, true)
  return true
}

/**
 * A fala que recebe o insert solto em x: a que está sob o ponto (sem insert na camada, ou com o insert ali mesmo); se
 * ela já tem insert em outro lugar, a fala livre mais perto; sem nenhuma livre, a do ponto (o insert dela é trocado).
 */
function escolherFala(x: number, camada: number): { uid: number } | null {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const faixas = insFaixas(items, fontes, ranges, edDur, fps, camada)
  const sob = faixas.find((f) => sobre(x, f))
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
/** Mídia selecionada na prévia (moldura e botão de enquadramento embaixo da prévia). */
export const useSelMidia = create<{ sel: { uid: number; camada: number } | null }>(() => ({ sel: null }))
export const selecionarMidia = (sel: { uid: number; camada: number } | null) => {
  // selecionar uma mídia fora da seleção de várias desfaz a de várias
  const varias = useSelVarias.getState().sel
  if (varias.length && (!sel || !naSelVarias(varias, sel))) useSelVarias.setState({ sel: [] })
  const a = useSelMidia.getState().sel
  if (a === sel || (a && sel && a.uid === sel.uid && a.camada === sel.camada)) return
  useSelMidia.setState({ sel })
}

/** Uma mídia da linha do tempo: a fala dona e a camada. */
export type RefMidia = { uid: number; camada: number }
const mesmaMidia = (a: RefMidia, b: RefMidia) => a.uid === b.uid && a.camada === b.camada
/**
 * Várias mídias selecionadas na linha do tempo (caixa de seleção ou Ctrl + clique). Arrastar uma delas move todas;
 * Delete tira todas. A seleção de uma só (alças, moldura na prévia) continua em useSelMidia.
 */
export const useSelVarias = create<{ sel: RefMidia[] }>(() => ({ sel: [] }))
export const naSelVarias = (sel: RefMidia[], r: RefMidia) => sel.some((x) => mesmaMidia(x, r))
export function definirSelVarias(sel: RefMidia[]) {
  const a = useSelVarias.getState().sel
  if (a.length === sel.length && a.every((x, k) => mesmaMidia(x, sel[k]))) return
  useSelVarias.setState({ sel })
}
/** Ctrl + clique: põe ou tira a mídia da seleção (a que estava selecionada sozinha entra junto). */
export function alternarSelVarias(r: RefMidia) {
  let sel = useSelVarias.getState().sel
  const uma = useSelMidia.getState().sel
  if (!sel.length && uma && !mesmaMidia(uma, r)) sel = [uma]
  const tem = naSelVarias(sel, r)
  const nova = tem ? sel.filter((x) => !mesmaMidia(x, r)) : [...sel, r]
  definirSelVarias(nova)
  selecionarMidia(tem ? (nova[nova.length - 1] ?? null) : r)
}
/** Tira da linha do tempo todas as mídias selecionadas (Delete). */
export function removerSelVarias() {
  const sel = useSelVarias.getState().sel
  definirSelVarias([])
  selecionarMidia(null)
  for (const r of sel) removerInsert(r.uid, r.camada)
  const p = previaAtual.p
  if (p && p.paused) p.irPara(p.currentTime, true)
}

export const useEnqInsert = create<{ uid: number | null; camada: number }>(() => ({ uid: null, camada: 0 }))
export const abrirEnqInsert = (uid: number, camada = 0) => {
  previaAtual.p?.pause()
  useEnqInsert.setState({ uid, camada })
}
