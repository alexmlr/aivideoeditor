// Etapa Validação: o que a IA apontou ao comparar o roteiro planejado com a gravação, e o que ainda está pendente
// depois dos cortes. Também a legenda do preview (texto do roteiro, da Validação em diante).
// Port de normTok, acharTrecho e avaliarComparacao (index.html) e moLegLinhas/moLegMontar (motion.js) do protótipo.
import type { Fala, ItemRoteiro } from './tipos'

/** Um ponto da comparação, como a IA devolve (lista "comparacao" da decupagem). */
export interface PontoComparacao {
  tipo: 'faltou' | 'diverge' | 'a_mais'
  /** Nº do trecho da transcrição (sid da fala); em "faltou", o trecho logo antes de onde a fala entraria (-1 = antes do 1º). */
  trecho: number
  roteiro: string
  gravado: string
  explicacao: string
}

export interface PontoAvaliado {
  c: PontoComparacao
  /** Índice da fala (1ª com o mesmo sid) em items, ou -1 se não há. */
  fala: number
  st: 'pendente' | 'resolvida'
  /** Palavras da fala que divergem (só nos pendentes com fala, fora "faltou"); null = não achou. */
  idx?: number[] | null
}

/** Palavra normalizada para comparar: minúsculas, sem acento, só letras e números. */
export function normTok(s: string): string {
  return String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '')
}

/** Acha, nas palavras da fala, o trecho "gravado" que a IA apontou: exato; se não, a janela mais parecida (≥ 60%). */
export function acharTrecho(it: Fala, txt: string): number[] | null {
  const alvo = String(txt || '').split(/\s+/).map(normTok).filter(Boolean)
  if (!alvo.length || !it.words || !it.words.length) return null
  const ws = it.words.map((w) => normTok(w.t))
  const L = alvo.length
  for (let i = 0; i + L <= ws.length; i++) {
    let ok = true
    for (let j = 0; j < L; j++) {
      if (ws[i + j] !== alvo[j]) {
        ok = false
        break
      }
    }
    if (ok) return Array.from({ length: L }, (_, j) => i + j)
  }
  let best: number[] | null = null
  let bs = 0
  const setA = new Set(alvo)
  for (let i = 0; i < ws.length; i++) {
    const win = ws.slice(i, i + L)
    const m = win.filter((x) => setA.has(x)).length
    if (m > bs) {
      bs = m
      best = win.map((_, j) => i + j)
    }
  }
  return bs / L >= 0.6 ? best : null
}

/**
 * Pendências = o que a IA apontou e o editor ainda não resolveu nos cortes. Some o apontamento cuja fala foi cortada
 * ou cujas palavras divergentes foram todas cortadas. "Faltou" sempre fica.
 */
export function avaliarComparacao(comparacao: PontoComparacao[] | null, items: ItemRoteiro[]): PontoAvaliado[] {
  return (comparacao || []).map((c) => {
    const fala = items.findIndex((r) => r.type === 'row' && r.sid === c.trecho)
    const row = fala >= 0 ? (items[fala] as Fala) : null
    if (c.tipo === 'faltou') return { c, fala, st: 'pendente' }
    if (!row) return { c, fala, st: 'pendente' }
    if (row.cut) return { c, fala, st: 'resolvida' }
    const idx = acharTrecho(row, c.gravado)
    if (idx && idx.every((i) => row.words![i].cut)) return { c, fala, st: 'resolvida' }
    return { c, fala, st: 'pendente', idx }
  })
}

// ---------- legenda do preview ----------

/** Caracteres por linha da legenda (padrão do YouTube). */
export const LEG_LIN = 42

/** Um bloco da legenda: até 2 linhas, mostrado de s a e (tempo T). */
export interface BlocoLegenda {
  s: number
  e: number
  l: string[]
}

/** Quebra o texto em 1 linha, ou em 2 o mais equilibradas possível. */
export function linhasLegenda(ws: string[]): string[] {
  const t = ws.join(' ')
  if (t.length <= LEG_LIN) return [t]
  let best: { d: number; l: string[] } | null = null
  for (let i = 1; i < ws.length; i++) {
    const a = ws.slice(0, i).join(' ')
    const b = ws.slice(i).join(' ')
    const d = Math.max(a.length, b.length)
    if (!best || d < best.d) best = { d, l: [a, b] }
  }
  return best!.l
}

/**
 * Blocos da legenda com as palavras mantidas de cada fala: fecha um bloco no fim da frase (se já tem mais de 24
 * caracteres), ao passar de 2 linhas, e no fim de cada fala. Cada bloco fica até 0,7 s depois da última palavra.
 */
export function legendaBlocos(items: ItemRoteiro[]): BlocoLegenda[] {
  const out: BlocoLegenda[] = []
  for (const it of items) {
    if (it.type !== 'row' || it.cut || it.start == null || !it.words) continue
    let cur: { t: string; s: number; e: number }[] = []
    const fecha = () => {
      if (!cur.length) return
      out.push({ s: cur[0].s, e: cur[cur.length - 1].e, l: linhasLegenda(cur.map((w) => w.t)) })
      cur = []
    }
    for (const w of it.words) {
      if (w.cut) continue
      const len = cur.reduce((a, x) => a + x.t.length + 1, 0) + w.t.length
      if (cur.length && len > LEG_LIN * 2) fecha()
      cur.push(w)
      const tl = cur.reduce((a, x) => a + x.t.length + 1, 0)
      if (/[.?!…]$/.test(w.t) && tl > 24) fecha()
    }
    fecha()
  }
  out.sort((a, b) => a.s - b.s)
  for (let i = 0; i < out.length; i++) {
    const nx = out[i + 1]
    out[i].e = Math.min(nx ? nx.s : Infinity, out[i].e + 0.7)
  }
  return out
}
