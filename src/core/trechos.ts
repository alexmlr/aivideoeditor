import { fonteDe, limitesParte } from './partes'
import type { Fala, Fonte, Grupo, Intervalo, ItemRoteiro } from './tipos'

// ---------- a configuração dos cortes ----------
/**
 * Respiro padrão (em quadros) antes da primeira palavra mantida de toda fala, para o corte não ficar seco.
 * O ajuste de frames do começo de cada fala (padIniF) soma a partir daqui.
 */
export const RESPIRO_BASE_INI_F = 3
/**
 * Respiro padrão (em quadros) depois da última palavra, antes de um corte, também para ele não ficar seco (o protótipo não
 * tinha). Só entra onde há silêncio: para no começo da palavra ou da fala seguinte, mesmo cortada.
 */
export const RESPIRO_BASE_FIM_F = 2
/** Margem fixa de cada pedaço mantido (s). Encostado numa palavra cortada, ela é menor. */
const MARGEM = { ini: 0.05, fim: 0.12, iniPalavra: 0.02, fimPalavra: 0.04 }
/** Sobrando menos que isto entre dois pedaços (s, já com as margens), a pausa fica inteira: não há corte ali. */
const PAUSA_CURTA = 0.35
export const FPS_PADRAO = 29.97

/** Pedaços mantidos de uma fala, considerando as palavras cortadas. */
export function keptGroups(it: Fala, fontes: Fonte[], fps: number = FPS_PADRAO): Grupo[] {
  if (it.cut || it.start == null) return []
  const fr = 1 / (fps || FPS_PADRAO)
  if (!it.words || !it.words.length) {
    const L = limitesParte(it, fontes)
    return [{
      s: Math.max(L[0], it.start - (RESPIRO_BASE_INI_F + (it.padIniF || 0)) * fr),
      e: Math.min(L[1], it.end + (it.padFimF || 0) * fr),
      hs: !!it.padIniF,
      he: !!it.padFimF,
    }]
  }
  const words = it.words
  const g: Grupo[] = []
  let cur: Grupo | null = null
  words.forEach((w, i) => {
    if (w.cut) {
      if (cur) {
        cur.he = true
        g.push(cur)
        cur = null
      }
      return
    }
    if (!cur) cur = { s: w.s, e: w.e, hs: i > 0 && words[i - 1].cut, he: false }
    else cur.e = w.e
  })
  if (cur) g.push(cur)
  if (g.length) {
    const L = limitesParte(it, fontes)
    const ult = g[g.length - 1]
    g[0].s = Math.max(L[0], g[0].s - (RESPIRO_BASE_INI_F + (it.padIniF || 0)) * fr)
    ult.e = Math.min(L[1], ult.e + (it.padFimF || 0) * fr)
    if (it.padIniF) g[0].hs = true
    if (it.padFimF) ult.he = true
  }
  return g
}

export function rowKeepDur(it: Fala, fontes: Fonte[], fps?: number): number {
  return keptGroups(it, fontes, fps).reduce((a, g) => a + (g.e - g.s), 0)
}

/** Um pedaço mantido no vídeo editado (tempo T), já com as margens, o respiro e o ajuste de frames da fala. */
export interface Pedaco {
  it: Fala
  s: number
  e: number
  he: boolean
  /** Sem corte entre ele e o de cima: os dois tocam como um trecho só. */
  junto: boolean
  /** Onde ele começaria e acabaria se estivesse sozinho: emendado no vizinho, a divisa entre os dois fica no meio da pausa. */
  ini: number
  fim: number
}

/** Um pedaço antes de olhar para os vizinhos. */
interface Solto {
  it: Fala
  s: number
  e: number
  hs: boolean
  he: boolean
  quebra: boolean
  /** Começo da 1ª palavra e fim da última. */
  w0: number
  w1: number
  /** Até onde o respiro do fim pode ir. */
  teto: number
  /** O arquivo dele: nada passa daí. */
  L: [number, number]
  /** O ajuste de frames da fala (s): no começo do 1º pedaço e no fim do último. */
  a0: number
  a1: number
}

function soltos(items: ItemRoteiro[], fontes: Fonte[], fps: number, prototipo: boolean): Solto[] {
  const rows = items
    .filter((i): i is Fala => i.type === 'row' && i.start != null)
    .sort((a, b) => a.start! - b.start!)
  // onde começa o som seguinte a cada fala, mesmo cortado (pausa não é som)
  const som: number[] = []
  for (let k = rows.length - 1, s = Infinity; k >= 0; k--) {
    som[k] = s
    if (!rows[k].silencio) s = rows[k].words?.[0]?.s ?? rows[k].start!
  }
  return rows.flatMap((it, k) => {
    const ajuste = !prototipo && (it.padIniF || it.padFimF)
    const g = keptGroups(ajuste ? { ...it, padIniF: 0, padFimF: 0 } : it, fontes, fps)
    if (!g.length) return []
    const L = limitesParte(prototipo || it.parte != null || !fontes.length ? it : { parte: fonteDe(fontes, it.start!) }, fontes)
    // a 1ª e a última palavra de cada pedaço
    const ws = it.words ?? []
    const pals: [number, number][] = []
    ws.forEach((w, n) => {
      if (w.cut) return
      if (n && !ws[n - 1].cut) pals[pals.length - 1][1] = n
      else pals.push([n, n])
    })
    return g.map((x, n): Solto => {
      const [p0, p1] = pals[n] ?? [-1, -1]
      return {
        it,
        s: Math.max(prototipo ? 0 : L[0], x.s - (x.hs ? MARGEM.iniPalavra : MARGEM.ini)),
        e: Math.min(prototipo ? Infinity : L[1], x.e + (x.he ? MARGEM.fimPalavra : MARGEM.fim)),
        hs: x.hs,
        he: x.he,
        quebra: n === 0 && !!it.quebra,
        w0: ws[p0]?.s ?? it.start!,
        w1: ws[p1]?.e ?? it.end,
        teto: Math.min(L[1], (p1 >= 0 && ws[p1 + 1]?.s) || som[k]),
        L,
        a0: ajuste && n === 0 ? (it.padIniF || 0) / fps : 0,
        a1: ajuste && n === g.length - 1 ? (it.padFimF || 0) / fps : 0,
      }
    })
  })
}

/**
 * Os pedaços mantidos, na ordem do tempo. Cada um ganha uma margem dos dois lados e o respiro do fim. Entre dois pedaços com
 * uma pausa curta, sem palavra cortada no meio, não há corte: eles se encostam. O ajuste de frames da fala vale por cima
 * disso, na conta exata (+3 frames são 3 frames), até encostar no vizinho ou no fim do arquivo.
 *
 * `prototipo` = sem o respiro do fim e com o ajuste do jeito antigo, em que ele também trocava a margem (+3 frames no fim viravam
 * menos de 1). Só os testes usam, para comparar o resto da conta com os gabaritos.
 */
export function pedacos(items: ItemRoteiro[], fontes: Fonte[], fps?: number, prototipo = false): Pedaco[] {
  const q = fps || FPS_PADRAO
  const l = soltos(items, fontes, q, prototipo)
  const respiro = prototipo ? 0 : RESPIRO_BASE_FIM_F / q
  const out: Pedaco[] = []
  // onde acaba, sem o respiro, o trecho em andamento (o maior fim: uma fala pode acabar dentro da outra)
  let fim = 0
  for (let n = 0; n <= l.length; n++) {
    const a = l[n - 1]
    const b = l[n]
    let ini = b ? b.s : Infinity
    let junto = false
    if (a) {
      const p = out[n - 1]
      p.fim = Math.max(fim, Math.min(fim + respiro, a.teto))
      let e = p.fim
      const perto = !!b && ini - fim < PAUSA_CURTA && !a.he && !b.hs && !(prototipo && b.quebra)
      if (b && (perto || ini <= e)) {
        // sem corte entre os dois: a divisa fica na pausa, sem entrar na palavra do de baixo
        e = Math.max(fim, ini)
        if (!prototipo) e = Math.min(e, Math.max(a.w1, b.w0))
        ini = e
      }
      p.e = Math.min(e + a.a1, ini, a.a1 > 0 ? Math.max(e, a.L[1]) : Infinity)
      // um ajuste nunca come o pedaço inteiro
      if (!prototipo) p.e = Math.max(p.e, p.s + 1 / q)
      junto = perto && !b.quebra
    }
    if (!b) break
    const s = Math.max(ini - b.a0, a ? out[n - 1].e : 0, b.a0 > 0 ? Math.min(ini, b.L[0]) : 0)
    out.push({ it: b.it, s, e: b.e, he: b.he, junto, ini: b.s, fim: b.e })
    fim = junto ? Math.max(fim, b.e) : b.e
  }
  return out
}

/** Trechos que tocam no vídeo editado: os pedaços mantidos, com os que não têm corte entre si já unidos. */
export function calcRanges(items: ItemRoteiro[], fontes: Fonte[], fps?: number, prototipo = false): { ranges: Intervalo[]; edDur: number } {
  const out: Omit<Intervalo, 'acc'>[] = []
  for (const p of pedacos(items, fontes, fps, prototipo)) {
    const l = out[out.length - 1]
    if (l && p.junto && p.s <= l.e) {
      l.e = p.e
      l.he = p.he
    } else out.push({ s: p.s, e: p.e, he: p.he })
  }
  let acc = 0
  const ranges = out.map((r) => {
    const comAcc = { ...r, acc }
    acc += r.e - r.s
    return comAcc
  })
  return { ranges, edDur: acc }
}

/** Onde a abertura e o encerramento ficam em T, bem antes da gravação (core/vinheta.ts). */
export const ZONA_VINHETA = { abre: -7200, fecha: -3600 }
/** T dentro de uma vinheta, e não na gravação. */
export const ehVinheta = (t: number) => t < -1000
/** Só os trechos da gravação. */
export const gravados = (ranges: Intervalo[]) => (ranges.some((r) => r.vazio) ? ranges.filter((r) => !r.vazio) : ranges)

export function emRange(ranges: Intervalo[], t: number): Intervalo | undefined {
  return ranges.find((r) => t >= r.s + (r.pre ?? 0) - 0.03 && t < r.e - (r.pos ?? 0))
}

/** Tempo do original (T) → tempo no vídeo editado. */
export function src2ed(ranges: Intervalo[], edDur: number, t: number): number {
  if (ehVinheta(t)) {
    const lado = t < ZONA_VINHETA.fecha - 0.5 ? 'abre' : 'fecha'
    const v = ranges.find((r) => r.vazio === lado)
    // (sem ela: a abertura que saiu era o começo, e o encerramento, o fim)
    return v ? v.acc + Math.max(0, Math.min(v.e - v.s, t - v.s)) : lado === 'abre' ? 0 : edDur
  }
  let fim = edDur
  for (const r of ranges) {
    if (r.vazio) continue
    if (t < r.s) return r.acc
    fim = r.acc + (r.e - r.s)
    if (t <= r.e) return r.acc + (t - r.s)
  }
  return fim
}

/** O arquivo de vídeo e o tempo dentro dele de um instante do vídeo editado. */
export function quadroNoTempo(fontes: Fonte[], ranges: Intervalo[], x: number): { k: number; t: number } {
  const T = ed2src(ranges, x)
  const k = fonteDe(fontes, T)
  const f = fontes[k]
  return { k, t: Math.max(0, Math.min((f?.dur || 0) - 0.05, T - (f?.off || 0))) }
}

/** Tempo no vídeo editado → tempo do original (T). */
export function ed2src(ranges: Intervalo[], x: number): number {
  for (const r of ranges) {
    const fim = r.acc + (r.e - r.s)
    if (r.vazio ? x < fim - (r.pos ?? 0) : x <= fim) return r.s + (x - r.acc)
  }
  return ranges.length ? ranges[ranges.length - 1].e : 0
}
