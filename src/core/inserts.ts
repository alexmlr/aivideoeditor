// Etapa Inserts: onde cada insert entra, as palavras selecionadas para a busca, a busca no Pixabay (tentativas e
// filtro pelas tags), a faixa dos inserts na linha do tempo (mover e puxar as pontas) e os tempos do YouTube.
// Port de selRange, insRange, selTexto, termoBusca, textoMantido, insFaixas, insArrasta e pixHits (index.html) e
// ytDurSeg, ytFmt e ytLerTempo (youtube.js) do protótipo.
import { keptGroups, src2ed } from './trechos'
import type { Fala, Fonte, Intervalo, ItemRoteiro } from './tipos'

/** Vídeo do Pixabay (o que a função "inserts" devolve). */
export interface HitPixabay {
  id: number
  tags: string
  duration: number
  tiny?: string
  small?: string
  large?: string
}

/** Vídeo do YouTube, só Creative Commons (licença conferida vídeo a vídeo). */
export interface HitYoutube {
  id: string
  titulo: string
  canal: string
  canalId: string
  thumb: string
  dur: number
}

/** Trecho (tempo T) das palavras selecionadas que não estão cortadas: [início da 1ª, fim da última]. */
export function selRange(it: Fala): [number, number] | null {
  if (!it.sel || !it.sel.length || !it.words) return null
  const ws = it.words
  const ix = [...new Set(it.sel)].filter((i) => ws[i] && !ws[i].cut).sort((a, b) => a - b)
  return ix.length ? [ws[ix[0]].s, ws[ix[ix.length - 1]].e] : null
}

/** Camadas de inserts: a 0 (it.v) embaixo; da 1 (it.v1) à 14 (it.v14) por cima, na frente. */
export const CAMADAS_MAX = 15
export type CampoCamada = 'v' | 'v1' | 'v2' | 'v3' | 'v4' | 'v5' | 'v6' | 'v7' | 'v8' | 'v9' | 'v10' | 'v11' | 'v12' | 'v13' | 'v14'
export const campoCamada = (camada: number) => (camada > 0 ? 'v' + camada : 'v') as CampoCamada
export const insDe = (it: Fala, camada = 0) => it[campoCamada(camada)]

/**
 * Onde o insert entra (tempo T): o trecho gravado nele (das palavras selecionadas, ou arrastado na linha do tempo);
 * sem trecho, de 3 a 4 s a partir do início do que foi mantido da fala. Sem insert ou fala cortada: null.
 */
export function insRange(it: Fala, fontes: Fonte[], fps?: number, camada = 0): [number, number] | null {
  const v = insDe(it, camada)
  if (!v || v.kind === 'ap' || it.cut) return null
  if (v.ini != null) return [v.ini, v.fim as number]
  const g = keptGroups(it, fontes, fps)
  if (!g.length) return null
  const s = g[0].s
  const e = g[g.length - 1].e
  return [s, s + Math.min(4, Math.max(3, e - s))]
}

/** As palavras selecionadas (não cortadas), em ordem, sem pontuação. */
export function selTexto(it: Fala): string {
  if (!it.sel || !it.sel.length) return ''
  const ws = it.words || []
  return [...new Set(it.sel)]
    .filter((i) => ws[i] && !ws[i].cut)
    .sort((a, b) => a - b)
    .map((i) => ws[i].t)
    .join(' ')
    .replace(/[.,;:!?…"“”()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export const STOP_PT = new Set(
  'a o e é de da do das dos em no na nos nas um uma uns umas que para pra por pelo pela com sem se ao aos à às ou mas como mais muito já só também isso isto esse essa este esta você vocês eles elas ele ela nós eu me te lhe seu sua seus suas meu minha nosso nossa vai foi ser são está estão tem têm né então tipo aí quando onde qual quem até entre depois antes sobre'.split(' '),
)

/** Termo para o banco: as palavras escolhidas sem as de ligação, até 6 (o Pixabay busca com todas juntas). */
export function termoBusca(txt: string): string {
  const ws = txt.toLowerCase().split(' ').filter((w) => w && !STOP_PT.has(w))
  return (ws.length ? ws : txt.toLowerCase().split(' ')).slice(0, 6).join(' ')
}

/** Texto da fala só com as palavras mantidas. */
export function textoMantido(it: Fala): string {
  return it.words && it.words.length
    ? it.words.filter((w) => !w.cut).map((w) => w.t).join(' ').replace(/\s+([,.;:?!…])/g, '$1')
    : (it.t as string)
}

// ---------- Pixabay ----------

/** Buscas a tentar, em ordem: o termo, as alternativas da IA e, na busca em português, as palavras mais longas. */
export function tentativasPixabay(v: { q: string; alts?: string[] | null; pt?: boolean }): string[] {
  const t = [v.q, ...(v.alts || [])]
  if (v.pt) {
    const ws = v.q.split(' ').filter(Boolean)
    if (ws.length > 2) t.push([...ws].sort((a, b) => b.length - a.length).slice(0, 2).join(' '))
    if (ws.length > 1) t.push([...ws].sort((a, b) => b.length - a.length)[0])
  }
  return t
}

/**
 * O Pixabay também devolve vídeos que batem com uma palavra só (ex.: "running"): ficam os que têm nas tags pelo
 * menos 2 palavras da busca (ou todas, se ela tiver 1 ou 2), os mais parecidos primeiro.
 */
export function filtrarPixabay<H extends { tags: string }>(q: string, hits: H[]): H[] {
  const ws = q.toLowerCase().split(/\s+/).filter((w) => w.length > 2)
  const min = Math.min(2, ws.length)
  const nota = (h: H) => {
    const tags = String(h.tags || '').toLowerCase().split(/\s*,\s*/)
    const tk = new Set(tags.join(' ').split(/\s+/))
    return ws.filter((w) => tk.has(w) || tk.has(w.replace(/s$/, '')) || tk.has(w + 's')).length + (tags.includes(q.toLowerCase()) ? 2 : 0)
  }
  return hits
    .map((h) => ({ h, n: nota(h) }))
    .filter((x) => x.n >= min)
    .sort((a, b) => b.n - a.n)
    .map((x) => x.h)
}

/** Tenta cada busca até uma trazer vídeos que passam no filtro. `qUsada` = a busca que achou, se não foi a 1ª. */
export async function buscarPixabay<H extends { tags: string }>(
  v: { q: string; alts?: string[] | null; pt?: boolean },
  buscar: (q: string) => Promise<H[]>,
): Promise<{ hits: H[]; qUsada: string | null }> {
  for (const q of tentativasPixabay(v)) {
    const bons = filtrarPixabay(q, await buscar(q))
    if (bons.length) return { hits: bons, qUsada: q !== v.q ? q : null }
  }
  return { hits: [], qUsada: null }
}

// ---------- faixa dos inserts na linha do tempo ----------

export interface FaixaInsert {
  /** Índice da fala em items. */
  i: number
  /** Começo e fim no tempo editado. */
  a: number
  b: number
}

export function insFaixas(items: ItemRoteiro[], fontes: Fonte[], ranges: Intervalo[], edDur: number, fps?: number, camada = 0): FaixaInsert[] {
  const out: FaixaInsert[] = []
  items.forEach((it, i) => {
    if (it.type !== 'row') return
    const rg = insRange(it, fontes, fps, camada)
    if (!rg) return
    const a = src2ed(ranges, edDur, rg[0])
    const b = src2ed(ranges, edDur, rg[1])
    if (b > a) out.push({ i, a, b })
  })
  return out
}

/** Limites do arraste: o fim do insert anterior e o começo do próximo (um insert não passa por cima do vizinho). */
export function limitesInsert(faixas: FaixaInsert[], i: number, a0: number, b0: number, edDur: number): [number, number] {
  let lo = 0
  let hi = edDur
  for (const f of faixas) {
    if (f.i === i) continue
    if (f.b <= a0 + 0.001) lo = Math.max(lo, f.b)
    else if (f.a >= b0 - 0.001) hi = Math.min(hi, f.a)
  }
  return [lo, hi]
}

export const INSERT_MIN = 0.5

/** Transições de um insert (por enquanto só a Dissolução Cruzada, o "Cross Dissolve" do Premiere). */
export type TipoTransicao = 'dissolve' | 'slide'

/**
 * Slide para a direita: quanto a mídia anda (em frações da largura do quadro) para ficar toda fora, à esquerda (entrada:
 * a borda direita do que aparece vai até 0) ou à direita (saída: a borda esquerda vai até 1).
 * cx = centro da mídia no quadro (0,5 + ox); lw = largura da mídia em frações do quadro (com o zoom); c = recorte.
 */
export function slideFora(lado: 'e' | 'd', cx: number, lw: number, c?: number[]): number {
  if (lado === 'e') return -(cx + lw * (0.5 - (c ? c[2] : 0)))
  return 1 - (cx - lw * (0.5 - (c ? c[0] : 0)))
}

/** Deslocamento do slide: pE/pD = quanto da transição de entrada/saída já passou (0 a 1; null = sem slide naquela ponta). */
export function slideDx(pE: number | null, pD: number | null, foraE: number, foraD: number): number {
  const f = (p: number) => 1 - Math.max(0, Math.min(1, p))
  return (pE == null ? 0 : foraE * f(pE)) + (pD == null ? 0 : foraD * f(pD))
}
/** Transição de uma ponta do insert, com a duração em quadros da sequência (29,97 fps): a mesma no XML, no MP4 e na prévia. */
export interface Transicao {
  tipo: TipoTransicao
  quadros: number
}
/** Durações oferecidas: curta (a padrão), média e longa. */
export const TRANSICAO_DURACOES = [6, 12, 24]
export const TRANSICAO_PADRAO = 6
export const quadrosEmS = (q: number) => (q * 1001) / 30000

/** Efeito da mídia durante todo o tempo dela: zoom lento para dentro (zoomIn) ou para fora (zoomOut). */
export type Efeito = 'zoomIn' | 'zoomOut'
/** Quanto o zoom lento cresce do começo ao fim da mídia (12%), em linha reta: igual na prévia, no MP4 e no XML. */
export const ZOOM_EFEITO = 0.12
/** Multiplica o zoom do enquadramento; p = quanto da mídia já passou (0 a 1). */
export function zoomEfeito(ef: Efeito | undefined, p: number): number {
  if (!ef) return 1
  const q = Math.max(0, Math.min(1, p))
  return 1 + ZOOM_EFEITO * (ef === 'zoomIn' ? q : 1 - q)
}

/**
 * Novo começo e fim (tempo editado) do insert [a0, b0] arrastado de t0 até t: 'm' move inteiro, 'e' puxa o começo,
 * 'd' puxa o fim (no mínimo 0,5 s), sempre entre lo e hi.
 */
export function arrastarInsert(lado: 'm' | 'e' | 'd', a0: number, b0: number, t0: number, t: number, lo: number, hi: number): { s: number; e: number } {
  if (lado === 'm') {
    const d = b0 - a0
    const s = Math.max(lo, Math.min(hi - d, a0 + (t - t0)))
    return { s, e: s + d }
  }
  if (lado === 'e') return { s: Math.max(lo, Math.min(b0 - INSERT_MIN, t)), e: b0 }
  return { s: a0, e: Math.min(hi, Math.max(a0 + INSERT_MIN, t)) }
}

// ---------- YouTube ----------

/** Duração ISO 8601 da API ("PT1M30S") em segundos. */
export function ytDurSeg(iso: string | null | undefined): number {
  const m = String(iso || '').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!m) return 0
  return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0)
}

/** 75 → "1:15"; 3725 → "1:02:05". */
export function ytFmt(s: number | null | undefined): string {
  s = Math.max(0, Math.round(s || 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const x = s % 60
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0')
}

/** "1:30" → 90; "1:02:03" → 3723; texto inválido → null. */
export function ytLerTempo(t: string | null | undefined): number | null {
  const p = String(t || '').trim().split(':').map((x) => parseFloat(x.replace(',', '.')))
  if (p.some((x) => !isFinite(x))) return null
  return p.reduce((a, x) => a * 60 + x, 0)
}
