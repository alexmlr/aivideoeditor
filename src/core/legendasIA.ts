// As legendas com a IA, sem rede nem tela: o texto que vai em cada pedido e como a resposta volta para as palavras do roteiro. O que a
// IA decide fica em cada palavra (a quebra, o destaque e o emoji), então acompanha os cortes, as falas quebradas e a ordem das partes, e
// entra no desfazer. Quem pede é editor/legendasIA.ts; quem monta os blocos é editor/legendas.ts.
import { refazTempos } from './cortes'
import { remarcar } from './regravar'
import type { Fala, ItemRoteiro, PalavraFala } from './tipos'

/** Uma fala como vai para a IA: numerada, só com o que ficou no vídeo. */
export interface FalaTexto {
  n: number
  /** Onde ela está no roteiro, e o número dela (o roteiro pode mudar enquanto a IA responde). */
  i: number
  uid?: number
  /** As palavras dela (posições em `words`), na ordem do texto, e quantas ela tem ao todo. */
  ks: number[]
  tem: number
  t: string
}

/** As falas que ficaram no vídeo, só com as palavras mantidas. pausas = com as pausas de quem fala (para as quebras). */
export function falasTexto(items: ItemRoteiro[], pausas = false): FalaTexto[] {
  const out: FalaTexto[] = []
  items.forEach((it, i) => {
    if (it.type !== 'row' || it.cut || it.start == null || !it.words) return
    const ks = it.words.flatMap((w, k) => (w.cut || !w.t.trim() ? [] : [k]))
    if (!ks.length) return
    const ws = it.words
    const t = pausas ? comPausas(it, ks) : ks.map((k) => ws[k].t.trim()).join(' ')
    out.push({ n: out.length + 1, i, uid: it.uid, ks, tem: ws.length, t })
  })
  return out
}
/** A fala, no roteiro de agora (null = ela saiu, foi quebrada ou mudou de palavras depois do pedido). */
function acharFala(items: ItemRoteiro[], f: FalaTexto): { i: number; it: Fala & { words: PalavraFala[] } } | null {
  const i = f.uid == null ? f.i : items.findIndex((x) => x.uid === f.uid)
  const it = items[i]
  return it?.type === 'row' && it.words?.length === f.tem ? { i, it: it as Fala & { words: PalavraFala[] } } : null
}

/** Divide em pedidos de até `max` letras (uma fala nunca é partida): a resposta de cada um chega logo, e o andamento é de verdade. */
export function emLotes<T extends { t: string }>(lista: T[], max = 6000): T[][] {
  const out: T[][] = []
  let atual: T[] = []
  let soma = 0
  for (const x of lista) {
    if (atual.length && soma + x.t.length > max) {
      out.push(atual)
      atual = []
      soma = 0
    }
    atual.push(x)
    soma += x.t.length
  }
  if (atual.length) out.push(atual)
  return out
}

/** Só as letras e os números, sem acento nem maiúscula: para reconhecer a palavra. */
const nua = (t: string) =>
  t
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
const partes = (t: string) => t.trim().split(/\s+/).filter(Boolean)

/**
 * Onde estas palavras seguidas estão na fala (posições em `words`), sem ligar para acento, maiúscula e pontuação: entre as que ficaram ou, com
 * `cortadas`, entre as que saíram. vez = qual delas, quando se repetem (1 = a primeira). null = não estão.
 */
export function acharPalavras(it: Fala, txt: string, cortadas = false, vez = 1): number[] | null {
  const alvo = partes(txt).map(nua).filter(Boolean)
  const ws = (it.words ?? []).flatMap((w, k) => (w.cut === cortadas && nua(w.t) ? [{ k, n: nua(w.t) }] : []))
  for (let a = 0; alvo.length && a + alvo.length <= ws.length; a++) {
    if (!alvo.every((x, j) => ws[a + j].n === x) || --vez > 0) continue
    const [de, ate] = [ws[a].k, ws[a + alvo.length - 1].k]
    return it.words!.flatMap((w, k) => (k >= de && k <= ate && w.cut === cortadas ? [k] : []))
  }
  return null
}

// ---------- revisar ----------

export type TipoCorrecao = 'nome' | 'termo' | 'pontuacao'
/** O que a IA propõe: numa fala, estas palavras viram estas. */
export interface Correcao {
  fala: number
  de: string
  para: string
  tipo: TipoCorrecao
}
/** Uma correção já achada no roteiro. */
export interface Proposta {
  id: string
  /** O número da fala e as palavras dela que mudam. */
  uid: number | undefined
  ks: number[]
  de: string
  para: string
  tipo: TipoCorrecao
}

/** Quantas palavras iguais há no começo e no fim dos dois textos (sempre sobra ao menos uma de cada). */
function pontasIguais(de: string[], para: string[]): [number, number] {
  const teto = Math.min(de.length, para.length) - 1
  let a = 0
  while (a < teto && de[a] === para[a]) a++
  let b = 0
  while (b < teto - a && de[de.length - 1 - b] === para[para.length - 1 - b]) b++
  return [a, b]
}
/**
 * Acha no roteiro o que a IA quer mudar (falas = as do pedido). Sai fora o que ela não copiou certo, o que não muda nada e o que cai em
 * cima de outra. Das palavras vizinhas que ela mandou junto fica só o que muda (na pontuação, uma de cada lado, para dar para entender).
 */
export function acharCorrecoes(items: ItemRoteiro[], pedidas: FalaTexto[], lista: Correcao[]): Proposta[] {
  const falas = new Map(pedidas.map((f) => [f.n, f]))
  const usadas = new Map<number, Set<number>>()
  const out: Proposta[] = []
  for (const c of lista) {
    const f = falas.get(c.fala)
    const alvo = partes(c.de ?? '').map(nua)
    const escrita = partes(c.para ?? '')
    const it = f && acharFala(items, f)?.it
    if (!f || !it || !alvo.length || !escrita.length || !alvo.some(Boolean)) continue
    const tipo = c.tipo === 'nome' || c.tipo === 'termo' ? c.tipo : 'pontuacao'
    const ws = it.words
    const ja = usadas.get(f.n) ?? usadas.set(f.n, new Set()).get(f.n)!
    const palavras = f.ks.map((k) => nua(ws[k].t))
    let onde = -1
    // (a mesma expressão pode aparecer mais de uma vez na fala: vale a primeira que sobrou)
    for (let j = 0; j + alvo.length <= palavras.length && onde < 0; j++) if (alvo.every((x, k) => palavras[j + k] === x && !ja.has(f.ks[j + k]))) onde = j
    if (onde < 0) continue
    const todas = f.ks.slice(onde, onde + alvo.length)
    const velhas = todas.map((k) => ws[k].t.trim())
    if (velhas.join(' ') === escrita.join(' ')) continue
    const [a, b] = pontasIguais(velhas, escrita).map((x) => Math.max(0, x - (tipo === 'pontuacao' ? 1 : 0)))
    const ks = todas.slice(a, todas.length - b)
    const novas = escrita.slice(a, escrita.length - b)
    // com outra conta de palavras, elas precisam estar juntas (sem nada cortado no meio)
    if (novas.length !== ks.length && ks[ks.length - 1] - ks[0] !== ks.length - 1) continue
    for (const k of ks) ja.add(k)
    const para = novas.join(' ')
    out.push({ id: f.n + ':' + ks[0] + ':' + para, uid: it.uid, ks, de: velhas.slice(a, velhas.length - b).join(' '), para, tipo })
  }
  return out
}

/** Num nome, a vírgula ou o ponto que vem colado e não muda fica de fora: "naike," → "Nike," é a mesma correção que "naike" → "Nike". */
function semSinais({ de, para, tipo }: Proposta): [string, string] {
  if (tipo === 'pontuacao') return [de, para]
  let a = 0
  let b = 0
  const sinal = (x: string, y: string) => x === y && !!x && !/[\p{L}\p{N}]/u.test(x)
  while (sinal(de[a], para[a])) a++
  while (sinal(de[de.length - 1 - b], para[para.length - 1 - b])) b++
  return a + b < Math.min(de.length, para.length) ? [de.slice(a, de.length - b), para.slice(a, para.length - b)] : [de, para]
}
/** As correções iguais numa linha só ("rochin canri" → "Hoshin Kanri", 3 vezes), na ordem em que aparecem. */
export function agruparPropostas(ps: Proposta[]): { de: string; para: string; tipo: TipoCorrecao; ids: string[] }[] {
  const grupos = new Map<string, { de: string; para: string; tipo: TipoCorrecao; ids: string[] }>()
  for (const p of ps) {
    const [de, para] = semSinais(p)
    const chave = p.tipo + '|' + de.toLowerCase() + '|' + para
    const g = grupos.get(chave)
    if (g) g.ids.push(p.id)
    else grupos.set(chave, { de, para, tipo: p.tipo, ids: [p.id] })
  }
  return [...grupos.values()]
}

/** O que mudou na conta de palavras de uma fala (para quem guarda posições dela). */
export interface MudouPalavras {
  uid: number | undefined
  de: number
  ate: number
  novas: number
}
/**
 * Escreve as correções no roteiro. O tempo de cada palavra é o que já era; com mais ou menos palavras, o tempo do trecho é dividido pelo
 * tamanho delas, e as quebras e o emoji continuam no mesmo ponto da frase. O som não muda: só o texto (do roteiro, da legenda e do que
 * vier depois).
 */
export function aplicarCorrecoes(items: ItemRoteiro[], ps: Proposta[]): { items: ItemRoteiro[]; mudou: MudouPalavras[] } {
  const porFala = new Map<number | undefined, Proposta[]>()
  for (const p of ps) porFala.set(p.uid, [...(porFala.get(p.uid) ?? []), p])
  const mudou: MudouPalavras[] = []
  const novos = items.map((it) => {
    const dela = it.type === 'row' && it.words ? porFala.get(it.uid) : undefined
    if (!dela) return it
    let words = (it as Fala).words!.slice()
    let sel = (it as Fala).sel
    // de trás para a frente: as posições das outras continuam valendo
    for (const p of [...dela].sort((a, b) => b.ks[0] - a.ks[0])) {
      const novas = partes(p.para)
      const velhas = p.ks.map((k) => words[k])
      // (a fala mudou desde a revisão: esta fica como está)
      if (velhas.some((w) => !w) || velhas.map((w) => w.t.trim()).join(' ') !== p.de) continue
      if (novas.length === velhas.length) {
        p.ks.forEach((k, j) => (words[k] = { ...words[k], t: novas[j] }))
        continue
      }
      const s = velhas[0].s
      const e = velhas[velhas.length - 1].e
      const letras = novas.reduce((a, t) => a + t.length, 0) || 1
      // (uma palavra sem marca faria a fala inteira voltar para a quebra automática)
      const marcada = velhas.every((w) => w.q != null)
      const emoji = velhas.findLast((w) => w.em)?.em
      let em = 0
      const postas = novas.map((t, j): PalavraFala => {
        const { q: _q, em: _em, ...base } = velhas[Math.min(velhas.length - 1, Math.floor((j * velhas.length) / novas.length))]
        const q = Math.max(0, ...velhas.map((w, i) => (Math.floor(((i + 1) * novas.length) / velhas.length) - 1 === j ? (w.q ?? 0) : 0))) as Quebra
        const w = { ...base, t, s: s + ((e - s) * em) / letras, e: s + ((e - s) * (em + t.length)) / letras, ...(marcada && { q }), ...(emoji && j === novas.length - 1 && { em: emoji }) }
        em += t.length
        return w
      })
      words = [...words.slice(0, p.ks[0]), ...postas, ...words.slice(p.ks[p.ks.length - 1] + 1)]
      const c = { de: p.ks[0], ate: p.ks[p.ks.length - 1], novas: novas.length }
      if (sel) sel = remarcar(sel, c.de, c.ate, c.novas)
      mudou.push({ uid: it.uid, ...c })
    }
    return refazTempos({ ...(it as Fala), words, ...(sel && { sel }) })
  })
  return { items: novos, mudou }
}

// ---------- quebra de linha ----------

/** Depois de cada palavra: 0 = continua, 1 = outra linha, 2 = outra legenda. */
export type Quebra = 0 | 1 | 2
/** As quebras de uma fala, como a IA devolve: as mesmas palavras, com " / " onde começa outra linha e " | " onde começa outra legenda. */
export interface QuebrasIA {
  n: number
  t: string
}
/** O texto do pedido, com as pausas da fala em segundos: "Olá, pessoal. ‹0,8› Hoje". */
export function comPausas(it: Fala, ks: number[]): string {
  const ws = it.words!
  return ks
    .map((k, j) => {
      const p = j < ks.length - 1 ? ws[ks[j + 1]].s - ws[k].e : 0
      return ws[k].t.trim() + (p >= 0.3 ? ' ‹' + p.toFixed(1).replace('.', ',') + '›' : '')
    })
    .join(' ')
}
/**
 * As quebras em cada palavra da fala (ela sempre termina fechando a legenda). Com a mesma conta de palavras vale a posição; se a IA juntou ou
 * pulou alguma, cada marca fica depois da última que dá para reconhecer. null = o que voltou não é esta fala.
 */
export function lerQuebras(palavras: string[], t: string): Quebra[] | null {
  const ditas: { t: string; q: Quebra }[] = []
  const marcar = (m: string) => {
    const u = ditas[ditas.length - 1]
    if (u && m) u.q = Math.max(u.q, m.includes('|') ? 2 : 1) as Quebra
  }
  for (const x of String(t ?? '').split(/\s+/)) {
    // (a marca pode vir colada na palavra, e a barra de "24/7" não é marca; a pausa não é palavra)
    const [, antes, palavra, depois] = /^([|/]*)(.*?)([|/]*)$/.exec(x)!
    marcar(antes)
    if (palavra && !/^‹.*›$/.test(palavra)) ditas.push({ t: nua(palavra), q: 0 })
    marcar(depois)
  }
  const nuas = palavras.map(nua)
  const out = nuas.map((): Quebra => 0)
  if (ditas.length === nuas.length && ditas.filter((d, i) => d.t === nuas[i]).length * 2 >= nuas.length) ditas.forEach((d, i) => (out[i] = d.q))
  else {
    let i = -1
    let certas = 0
    for (const d of ditas) {
      const j = nuas.indexOf(d.t, i + 1)
      if (j >= 0 && j - i <= 6) {
        i = j
        certas++
      }
      if (i >= 0) out[i] = Math.max(out[i], d.q) as Quebra
    }
    if (certas < nuas.length * 0.7) return null
  }
  if (out.length) out[out.length - 1] = 2
  return out
}

/** Guarda as quebras nas palavras das falas do pedido (as de antes saem). Diz em quantas falas elas ficaram; as outras quebram sozinhas. */
export function aplicarQuebras(items: ItemRoteiro[], pedidas: FalaTexto[], lista: QuebrasIA[]): { items: ItemRoteiro[]; n: number } {
  const novos = tirarQuebras(items).slice()
  const falas = new Map(pedidas.map((f) => [f.n, f]))
  let n = 0
  for (const r of lista) {
    const f = falas.get(r.n)
    const a = f && acharFala(novos, f)
    const qs = f && a && lerQuebras(f.ks.map((k) => a.it.words[k].t), r.t)
    if (!f || !a || !qs) continue
    n++
    novos[a.i] = { ...a.it, words: a.it.words.map((w, k) => (f.ks.includes(k) ? { ...w, q: qs[f.ks.indexOf(k)] } : w)) }
  }
  return { items: novos, n }
}

const semCampo = (items: ItemRoteiro[], ...campos: ('q' | 'f' | 'em')[]) =>
  items.map((it) => {
    if (it.type !== 'row' || !it.words?.some((w) => campos.some((c) => w[c] != null))) return it
    return {
      ...it,
      words: it.words.map((w) => {
        const x = { ...w }
        for (const c of campos) delete x[c]
        return x
      }),
    }
  })
export const tirarQuebras = (items: ItemRoteiro[]) => semCampo(items, 'q')
export const tirarDestaques = (items: ItemRoteiro[]) => semCampo(items, 'f', 'em')
const algumaCom = (items: ItemRoteiro[], campo: 'q' | 'f' | 'em') => items.some((it) => it.type === 'row' && !it.cut && it.words?.some((w) => !w.cut && w[campo] != null))
export const temQuebras = (items: ItemRoteiro[]) => algumaCom(items, 'q')
export const temDestaques = (items: ItemRoteiro[]) => algumaCom(items, 'f') || algumaCom(items, 'em')

// ---------- palavras-chave e emojis ----------

export interface Destaque {
  fala: number
  /** As palavras que valem a pena acender, copiadas da fala. */
  palavras: string[]
  /** Um emoji e a palavra depois da qual ele entra ('' = sem emoji). */
  emoji: string
  depois: string
}
/** Um emoji só, de um desenho (sem bandeiras nem os que são formados por vários), sempre o colorido: sem a marca, "⚠" sai como uma letra. */
const EMOJI = /\p{Extended_Pictographic}/u
export function umEmoji(t: string): string {
  const e = EMOJI.exec(t ?? '')?.[0] ?? ''
  return e && !/\p{Emoji_Presentation}/u.test(e) ? e + '\uFE0F' : e
}

/** Põe os destaques nas palavras das falas do pedido (os de antes saem). Diz quantas palavras acenderam e quantos emojis entraram. */
export function aplicarDestaques(items: ItemRoteiro[], pedidas: FalaTexto[], lista: Destaque[], o: { chave: boolean; emojis: boolean }): { items: ItemRoteiro[]; n: number; emojis: number } {
  const novos = semCampo(items, 'f', 'em').slice()
  const falas = new Map(pedidas.map((f) => [f.n, f]))
  let n = 0
  let emojis = 0
  for (const d of lista) {
    const f = falas.get(d.fala)
    const a = f && acharFala(novos, f)
    if (!f || !a) continue
    const { it } = a
    const words = it.words.slice()
    const nuas = f.ks.map((k) => nua(words[k].t))
    if (o.chave)
      for (const p of d.palavras ?? []) {
        const alvo = partes(p).map(nua).filter(Boolean)
        if (!alvo.length) continue
        for (let j = 0; j + alvo.length <= nuas.length; j++) {
          if (!alvo.every((x, k) => nuas[j + k] === x) || words[f.ks[j]].f) continue
          for (let k = 0; k < alvo.length; k++) words[f.ks[j + k]] = { ...words[f.ks[j + k]], f: true }
          n++
          break
        }
      }
    const emoji = o.emojis ? umEmoji(d.emoji) : ''
    if (emoji) {
      const alvo = partes(d.depois ?? '').map(nua).filter(Boolean)
      const j = alvo.length ? nuas.findLastIndex((x) => x === alvo[alvo.length - 1]) : -1
      const k = f.ks[j < 0 ? f.ks.length - 1 : j]
      if (!words[k].em) emojis++
      words[k] = { ...words[k], em: emoji }
    }
    novos[a.i] = { ...it, words }
  }
  return { items: novos, n, emojis }
}

// ---------- o texto mudou? ----------

/** Uma marca curta do texto (para saber se ele mudou desde então). */
export function marcaTexto(t: string): string {
  let h = 5381
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0
  return h.toString(36)
}
