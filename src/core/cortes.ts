// Edições da etapa Cortes sobre o roteiro: cortar palavras, quebrar e juntar falas, blocos, ordem das partes.
// Mesma lógica do protótipo (setWord, quebrarFala, juntarFalas, aplicarOrdem, removidoEntre, inicioFala),
// mas sem alterar a lista recebida: cada função devolve uma lista nova.
import { esvaziarVao, foraDeOrdem, semMontagem } from './montagem'
import { fimTotal, gapsEntre, recalcOffsets } from './partes'
import { fimEd, gravados, keptGroups, montados, src2ed } from './trechos'
import type { Banda, Fala, Fonte, Intervalo, ItemRoteiro, PalavraFala } from './tipos'

/** Texto de uma lista de palavras, sem espaço antes da pontuação. */
export function textoDe(ws: PalavraFala[]): string {
  return ws
    .map((w) => w.t)
    .join(' ')
    .replace(/\s+([,.;:?!…])/g, '$1')
}

function trocar(items: ItemRoteiro[], i: number, novo: ItemRoteiro): ItemRoteiro[] {
  const out = items.slice()
  out[i] = novo
  return out
}

/** Corta (v = true) ou devolve uma palavra. Se todas ficarem cortadas, a fala inteira vira cortada (palavras limpas). */
export function setWord(items: ItemRoteiro[], i: number, wi: number, v: boolean): ItemRoteiro[] {
  const it = items[i] as Fala
  if (!it.words || !it.words[wi] || it.words[wi].cut === v) return items
  const words = it.words.map((w, k) => (k === wi ? { ...w, cut: v } : w))
  if (words.every((w) => w.cut)) return trocar(items, i, { ...it, words: words.map((w) => ({ ...w, cut: false })), cut: true })
  return trocar(items, i, { ...it, words })
}

/** Corta ou devolve a fala inteira. */
export function alternarCorte(items: ItemRoteiro[], i: number): ItemRoteiro[] {
  const it = items[i] as Fala
  return trocar(items, i, { ...it, cut: !it.cut })
}

/** Respiro antes (padIniF) ou depois (padFimF) de uma fala, em quadros (o ajuste fica em respiro.ts). */
export const RESPIRO_MIN = -15
export const RESPIRO_MAX = 90

/** Começo, fim, texto e duração da fala pelas palavras dela. */
export function refazTempos(r: Fala): Fala {
  const ws = r.words!
  const start = ws[0].s
  const end = ws[ws.length - 1].e
  return { ...r, start, end, t: textoDe(ws), d: Math.max(0.1, end - start) }
}

/**
 * Quebra manual: a palavra `wi` começa uma fala nova logo abaixo (sem separador de bloco), marcada com `quebra`
 * (vira um ponto de corte no XML). A 2ª metade perde a etiqueta da IA, o respiro antes e o insert.
 */
export function quebrarFala(items: ItemRoteiro[], i: number, wi: number): ItemRoteiro[] {
  const it = items[i] as Fala
  if (!it.words || wi <= 0 || wi >= it.words.length) return items
  const { tag: _tag, vao: _vao, ...semTag } = it
  const novo = refazTempos({ ...semTag, words: it.words.slice(wi), quebra: true, padIniF: 0, v: { kind: 'ap' } })
  const a = refazTempos({ ...it, words: it.words.slice(0, wi), padFimF: 0 })
  const out = items.slice()
  out.splice(i, 1, a, novo)
  return out
}

/** Junta a fala `ib` ao fim da fala `ia` (desfaz uma quebra). O lugar no vídeo, a velocidade e os efeitos são os da primeira. */
export function juntarFalas(items: ItemRoteiro[], ia: number, ib: number): ItemRoteiro[] {
  const a = items[ia] as Fala
  const b = items[ib] as Fala
  const words = a.words!.concat(b.words!)
  const out = trocar(items, ia, { ...a, words, end: b.end, t: textoDe(words), d: Math.max(0.1, b.end - a.start!), padFimF: b.padFimF || 0 })
  out.splice(ib, 1)
  // (o que estava no espaço em branco antes da segunda entra na emenda das duas)
  return b.vao && b.uid != null ? esvaziarVao(out, b.uid, b.start!) : out
}

/** Fala de cima (a outra metade de uma quebra), ou -1. */
export function falaAcima(items: ItemRoteiro[], i: number): number {
  for (let j = i - 1; j >= 0; j--) if (items[j].type === 'row') return j
  return -1
}

/** "Juntar com a fala de cima": só quando a de cima veio do mesmo trecho da transcrição. */
export function juntarComAcima(items: ItemRoteiro[], i: number): { items: ItemRoteiro[]; i: number } | null {
  const j = falaAcima(items, i)
  if (j < 0 || (items[j] as Fala).sid !== (items[i] as Fala).sid) return null
  return { items: juntarFalas(items, j, i), i: j }
}

/**
 * "Juntar com a fala de baixo": a fala logo abaixo (sem nada entre as duas) entra no fim desta. Só entre falas não
 * cortadas, com palavras e da mesma parte do vídeo; um trecho cortado no meio (uma pausa) voltaria ao juntar. Sem como: null.
 */
export function juntarComAbaixo(items: ItemRoteiro[], i: number): ItemRoteiro[] | null {
  const a = items[i]
  const b = items[i + 1]
  if (!a || !b || a.type !== 'row' || b.type !== 'row') return null
  if (a.cut || b.cut || a.start == null || b.start == null || !a.words?.length || !b.words?.length) return null
  if ((a.parte ?? null) !== (b.parte ?? null)) return null
  return juntarFalas(items, i, i + 1)
}

export function novoBloco(items: ItemRoteiro[], i: number): ItemRoteiro[] {
  const out = items.slice()
  out.splice(i, 0, { type: 'band', name: 'Novo bloco', alvo: null })
  return out
}

export function removerBloco(items: ItemRoteiro[], i: number): ItemRoteiro[] {
  const out = items.slice()
  out.splice(i, 1)
  return out
}

export function renomearBloco(items: ItemRoteiro[], i: number, name: string): ItemRoteiro[] {
  return trocar(items, i, { ...(items[i] as Banda), name })
}

/** O que foi removido entre a e b (tempo T): palavras cortadas e falas cortadas sem palavras; pausas não entram. */
export function removidoEntre(items: ItemRoteiro[], a: number, b: number): string {
  const partes: string[] = []
  for (const it of items) {
    if (it.type !== 'row' || it.start == null || it.end < a || it.start > b) continue
    if (it.silencio) continue
    if (it.words && it.words.length) it.words.forEach((w) => w.s >= a - 0.05 && w.e <= b + 0.05 && partes.push(w.t))
    else if (it.cut) partes.push(it.t!)
  }
  const s = partes.join(' ')
  return s.length > 90 ? s.slice(0, 90) + '…' : s
}

export interface Marca {
  /** Posição no tempo editado. */
  x: number
  /** Quanto foi removido ali (sem contar o intervalo entre partes). */
  dur: number
  txt: string
}

/** Marcas da linha do tempo: um ponto em cada lugar onde algo foi removido (começo, entre trechos e fim). */
export function marcasRemovidas(items: ItemRoteiro[], fontes: Fonte[], ranges: Intervalo[], edDur: number, durVideo = 0): Marca[] {
  const fimV = fimTotal(fontes, durVideo)
  const mk: { x: number; a: number; b: number }[] = []
  // (na ordem da gravação: com blocos fora do lugar, o que saiu fica marcado no fim do trecho de antes)
  const rg = gravados(ranges).slice().sort((p, q) => p.s - q.s)
  if (rg.length && rg[0].s > 0.3) mk.push({ x: rg[0].acc, a: 0, b: rg[0].s })
  for (let i = 1; i < rg.length; i++) mk.push({ x: rg[i].acc > rg[i - 1].acc ? rg[i].acc : fimEd(rg[i - 1]), a: rg[i - 1].e, b: rg[i].s })
  const ult = rg[rg.length - 1]
  if (ult && fimV && fimV - ult.e > 0.3) mk.push({ x: src2ed(ranges, edDur, ult.e), a: ult.e, b: fimV })
  const out: Marca[] = []
  for (const m of mk) {
    const dur = Math.max(0, m.b - m.a - gapsEntre(fontes, m.a, m.b))
    if (dur < 0.05) continue
    out.push({ x: m.x, dur, txt: removidoEntre(items, m.a, m.b) })
  }
  return out
}

/** Início (tempo T) da primeira parte mantida da fala, já com respiro e folga do corte; null se a fala está toda cortada. */
export function inicioFala(it: Fala, fontes: Fonte[], ranges: Intervalo[], fps?: number): number | null {
  const g = keptGroups(it, fontes, fps)
  if (!g.length) return null
  const s = g[0].s
  const rg = gravados(ranges)
  if (montados(ranges)) {
    // (na montagem, o vizinho da gravação pode estar longe: vale o trecho em que ela está mesmo)
    const meio = (s + g[0].e) / 2
    const r = rg.find((x) => meio >= x.s && meio <= x.e)
    return r ? Math.max(r.s, s - 0.05) : s
  }
  const n = rg.findIndex((r) => s >= r.s - 0.2 && s <= r.e)
  const prox = rg[n + 1]
  // com frames cortados do começo dela, rente à fala de cima: o trecho dela é o seguinte
  const r = n >= 0 && prox && prox.s > rg[n].e && g[0].e > prox.s ? prox : rg[n]
  return r ? Math.max(r.s, s - 0.05) : s
}

/** Fim da parte mantida da fala (último trecho mantido, com o respiro), ou null se ela foi cortada inteira. */
export function fimFala(it: Fala, fontes: Fonte[], fps?: number): number | null {
  const g = keptGroups(it, fontes, fps)
  return g.length ? g[g.length - 1].e : null
}

/** Resumo dos cortes: falas cortadas, pausas cortadas e palavras cortadas em falas mantidas. */
export function resumoCortes(items: ItemRoteiro[]) {
  const rws = items.filter((i): i is Fala => i.type === 'row')
  return {
    falas: rws.filter((i) => i.cut && !i.silencio).length,
    pausas: rws.filter((i) => i.cut && i.silencio).length,
    palavras: rws.reduce((a, i) => a + (!i.cut && i.words ? i.words.filter((w) => w.cut).length : 0), 0),
  }
}

/**
 * Nova ordem das partes: recalcula os offsets, desloca os tempos das falas de cada parte e reordena o roteiro
 * (cada bloco acompanha a parte da fala logo depois dele; o 1º bloco continua no topo). Os lugares da montagem são da ordem antiga: as falas
 * voltam para o da gravação.
 */
export function aplicarOrdem<F extends Fonte>(fontes: F[], items: ItemRoteiro[], ordem: number[]): { fontes: F[]; items: ItemRoteiro[] } {
  const novas = recalcOffsets(fontes, ordem)
  const d = novas.map((f, i) => f.off - fontes[i].off)
  let deAntes = items
  if (foraDeOrdem(items)) {
    for (const it of items) if (it.type === 'row' && it.vao && it.uid != null) deAntes = esvaziarVao(deAntes, it.uid, it.start!)
    deAntes = semMontagem(deAntes, false)
  }
  const movidos: ItemRoteiro[] = deAntes.map((it) => {
    if (it.type !== 'row' || it.parte == null) return it
    const dd = d[it.parte]
    if (!dd) return it
    const n: Fala = { ...it, start: it.start! + dd, end: it.end + dd }
    if (it.words) n.words = it.words.map((w) => ({ ...w, s: w.s + dd, e: w.e + dd }))
    if (it.v && it.v.ini != null) n.v = { ...it.v, ini: it.v.ini + dd, fim: (it.v.fim as number) + dd }
    for (const k of ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v10', 'v11', 'v12', 'v13', 'v14'] as const) {
      const v = it[k]
      if (v && v.ini != null) n[k] = { ...v, ini: v.ini + dd, fim: (v.fim as number) + dd }
    }
    return n
  })
  const chave = new Array<number>(movidos.length)
  let prox: number | null = null
  for (let k = movidos.length - 1; k >= 0; k--) {
    const it = movidos[k]
    if (it.type === 'row' && it.parte != null) prox = it.parte
    chave[k] = it.type === 'row' && it.parte != null ? it.parte : prox != null ? prox : ordem[0]
  }
  const pos = new Map(ordem.map((p, i) => [p, i]))
  const lista = movidos
    .map((it, k) => ({ it, k, p: pos.has(chave[k]) ? pos.get(chave[k])! : 0 }))
    .sort((a, b) => a.p - b.p || a.k - b.k)
    .map((x) => x.it)
  const primeiroBloco = movidos.find((x) => x.type === 'band')
  if (lista.length && lista[0].type !== 'band') {
    if (primeiroBloco) {
      lista.splice(lista.indexOf(primeiroBloco), 1)
      lista.unshift(primeiroBloco)
    } else lista.unshift({ type: 'band', name: 'Início', alvo: null })
  }
  return { fontes: novas, items: lista }
}
