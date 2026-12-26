// "Corrigir palavra": a frase que a IA fala de novo e a troca das palavras no roteiro. Só contas (o som é encaixado em
// core/audio/palavra.ts, e quem pede e guarda é editor/palavraIA.ts).
import { refazTempos } from './cortes'
import type { Fala, ItemRoteiro, PalavraFala } from './tipos'

/** Maior frase mandada (letras): é o que se paga. */
export const MAX_FRASE = 170
/** Frase curta demais sai sem jeito: a fala vizinha entra junto até aqui. */
const BOA_FRASE = 45
/** Fala vizinha mais longe que isto (s) não entra na frase. */
const LONGE = 2.5

export interface Frase {
  /** O que a IA vai falar, já com a palavra certa. */
  texto: string
  /** O que vem antes e depois no vídeo: não é falado, só ajuda na entonação. */
  antes: string
  depois: string
  /** Cada palavra da frase no roteiro (fala e posição nela), como ela está hoje. */
  pals: { i: number; k: number }[]
  /** As que dão lugar às novas (posições em `pals`). */
  de: number
  ate: number
  novas: string[]
  /** Até onde a troca pode crescer: vizinhas da mesma fala, sem corte no meio e que não foram regravadas. */
  min: number
  max: number
}

const limpa = (t: string) => t.replace(/\s+/g, '')
const PONTO = /[.!?…]["”'’)\]]*$/
const PAUSA = /[.!?…,;:]["”'’)\]]*$/

/** As palavras novas com a pontuação e a maiúscula que as antigas tinham. */
export function vestir(antigas: string[], certa: string, comeca: boolean): string[] {
  const ws = certa.trim().split(/\s+/).filter(Boolean)
  if (!ws.length || !antigas.length) return ws
  const abre = /^["“'‘([¿¡]+/.exec(antigas[0])?.[0]
  const fecha = /[.,;:!?…"”'’)\]]+$/.exec(antigas[antigas.length - 1])?.[0]
  const letra = (t: string) => /\p{L}/u.exec(t)
  const a = letra(antigas[0])
  const b = letra(ws[0])
  // (no meio da frase, a maiúscula é de um nome: vale o que a pessoa escreveu)
  if (comeca && a && b && a[0] !== a[0].toLowerCase()) ws[0] = ws[0].slice(0, b.index) + b[0].toUpperCase() + ws[0].slice(b.index + b[0].length)
  const u = ws.length - 1
  if (fecha && !/[.,;:!?…"”'’)\]]$/.test(ws[u])) ws[u] += fecha
  if (abre && !/^["“'‘([¿¡]/.test(ws[0])) ws[0] = abre + ws[0]
  return ws
}

/**
 * A frase para regravar as palavras [de, ate] da fala i. Fala comprida entra só em parte (de uma pausa a outra); curta, leva
 * a vizinha junto. `junto(a, b)`: as duas falas são da mesma parte e da mesma pessoa.
 */
export function montarFrase(items: ItemRoteiro[], i: number, de: number, ate: number, certa: string, junto: (a: Fala, b: Fala) => boolean): Frase | null {
  const it = items[i] as Fala
  if (it?.type !== 'row' || !it.words) return null
  interface Pal {
    i: number
    k: number
    w: PalavraFala
  }
  const vivas = (n: number): Pal[] => {
    const f = items[n] as Fala
    return (f.words ?? []).flatMap((w, k) => (w.cut || !limpa(w.t) ? [] : [{ i: n, k, w }]))
  }
  const minhas = vivas(i)
  const a = minhas.findIndex((p) => p.k >= de)
  const b = minhas.findLastIndex((p) => p.k <= ate)
  // (com um corte no meio delas, o som novo cairia em cima do salto)
  if (a < 0 || b < a || minhas[b].k - minhas[a].k !== b - a) return null
  const novas = vestir(minhas.slice(a, b + 1).map((p) => limpa(p.w.t)), certa, !a || PONTO.test(minhas[a - 1].w.t.trim()))
  if (!novas.length) return null
  const letras = (ps: Pal[]) => ps.reduce((n, p) => n + limpa(p.w.t).length + 1, 0)
  const nova = novas.join(' ').length + 1
  /** O tamanho da frase com as palavras x..y da fala. */
  const tam = (x: number, y: number) => letras(minhas.slice(x, a)) + nova + letras(minhas.slice(b + 1, y + 1))
  let x0 = 0
  let y0 = minhas.length - 1
  if (tam(x0, y0) > MAX_FRASE) {
    // de uma pausa a outra: o maior pedaço que couber; sem nenhum, palavra por palavra para os dois lados
    let melhor = -1
    for (let x = 0; x <= a; x++) {
      if (x && !PAUSA.test(minhas[x - 1].w.t.trim())) continue
      for (let y = b; y < minhas.length; y++) {
        if (y < minhas.length - 1 && !PAUSA.test(minhas[y].w.t.trim())) continue
        // (com vizinhas dos dois lados, a emenda tem onde cair)
        if ((a && a - x < 2) || (b < minhas.length - 1 && y - b < 2)) continue
        const n = tam(x, y)
        if (n <= MAX_FRASE && n > melhor) {
          melhor = n
          x0 = x
          y0 = y
        }
      }
    }
    if (melhor < 0) {
      x0 = a
      y0 = b
      for (let vez = 0; vez < 2 * minhas.length; vez++) {
        const x = vez % 2 ? x0 : Math.max(0, x0 - 1)
        const y = vez % 2 ? Math.min(minhas.length - 1, y0 + 1) : y0
        if (tam(x, y) > MAX_FRASE) break
        x0 = x
        y0 = y
      }
    }
  }
  let ps = minhas.slice(x0, y0 + 1)
  /** A fala que fica no vídeo antes (−1) ou depois (1) da fala n, se dá para falar junto. */
  const vizinha = (n: number, d: -1 | 1): number => {
    for (let k = n + d; items[k]; k += d) {
      const f = items[k]
      if (f.type !== 'row' || f.silencio || f.cut || !vivas(k).length) continue
      return junto(items[n] as Fala, f) ? k : -1
    }
    return -1
  }
  const perto = (p: Pal, q: Pal) => q.w.s - p.w.e < LONGE && q.w.s >= p.w.e - 0.3
  const ant = vizinha(i, -1)
  const prox = vizinha(i, 1)
  if (letras(ps) - 1 < BOA_FRASE && x0 === 0 && y0 === minhas.length - 1) {
    const cabe = (qs: Pal[]) => letras(ps) + letras(qs) + nova <= MAX_FRASE
    const v = ant >= 0 ? vivas(ant) : []
    if (v.length && perto(v[v.length - 1], ps[0]) && cabe(v)) ps = [...v, ...ps]
    const z = prox >= 0 ? vivas(prox) : []
    if (letras(ps) - 1 < BOA_FRASE && z.length && perto(ps[ps.length - 1], z[0]) && cabe(z)) ps = [...ps, ...z]
  }
  const p0 = ps.indexOf(minhas[a])
  const p1 = ps.indexOf(minhas[b])
  const livre = (p: Pal, q: Pal) => q.i === i && p.i === i && Math.abs(q.k - p.k) === 1 && !q.w.r
  let min = p0
  while (min > 0 && livre(ps[min], ps[min - 1])) min--
  let max = p1
  while (max < ps.length - 1 && livre(ps[max], ps[max + 1])) max++
  const fala = (qs: Pal[]) => qs.map((p) => limpa(p.w.t)).join(' ')
  const primeira = ps[0]
  const ultima = ps[ps.length - 1]
  const atras = vizinha(primeira.i, -1)
  const frente = vizinha(ultima.i, 1)
  return {
    texto: [fala(ps.slice(0, p0)), novas.join(' '), fala(ps.slice(p1 + 1))].filter(Boolean).join(' '),
    antes: ((atras >= 0 ? fala(vivas(atras)) + ' ' : '') + fala(vivas(primeira.i).filter((p) => p.k < primeira.k))).trim().slice(-300),
    depois: (fala(vivas(ultima.i).filter((p) => p.k > ultima.k)) + (frente >= 0 ? ' ' + fala(vivas(frente)) : '')).trim().slice(0, 300),
    pals: ps.map(({ i, k }) => ({ i, k })),
    de: p0,
    ate: p1,
    novas,
    min,
    max,
  }
}

/** Em que correção esta palavra está ('' = é a da gravação). `r` = correção + '.' + versão. */
export const correcaoDe = (w: Pick<PalavraFala, 'r'>) => (w.r ? w.r.slice(0, w.r.lastIndexOf('.')) : '')

/**
 * Troca no roteiro as palavras de uma correção (as marcadas com ela) pelas de outra versão, ou pelas da gravação. Vale mesmo
 * se a fala foi quebrada no meio delas, e o que foi cortado continua cortado. `de` = onde as palavras estão, quando ainda não
 * há nenhuma marcada (a primeira vez).
 */
export function trocarPalavras(items: ItemRoteiro[], id: string, novas: PalavraFala[], de?: { i: number; k0: number; k1: number }): { items: ItemRoteiro[]; mudou: { uid: number | undefined; de: number; ate: number; novas: number }[] } {
  const onde = items.flatMap((it, i) => {
    if (it.type !== 'row' || !it.words) return []
    if (de) return de.i === i ? [{ i, k0: de.k0, k1: de.k1 }] : []
    const k0 = it.words.findIndex((w) => correcaoDe(w) === id)
    return k0 < 0 ? [] : [{ i, k0, k1: it.words.findLastIndex((w) => correcaoDe(w) === id) }]
  })
  if (!onde.length || !novas.length) return { items, mudou: [] }
  const antigas = onde.flatMap((o) => (items[o.i] as Fala).words!.slice(o.k0, o.k1 + 1))
  // as mesmas palavras nas pontas; no meio, as que mudaram
  const n = Math.min(antigas.length, novas.length)
  let ini = 0
  while (ini < n && antigas[ini].t === novas[ini].t && !antigas[ini].nova && !novas[ini].nova) ini++
  let fim = 0
  while (fim < n - ini && antigas[antigas.length - 1 - fim].t === novas[novas.length - 1 - fim].t && !antigas[antigas.length - 1 - fim].nova && !novas[novas.length - 1 - fim].nova) fim++
  const meio = antigas.slice(ini, antigas.length - fim)
  const cortado = meio.length > 0 && meio.every((w) => w.cut)
  const postas = novas.map((w, j) => {
    const velha = antigas.length === novas.length ? antigas[j] : j < ini ? antigas[j] : j >= novas.length - fim ? antigas[antigas.length - novas.length + j] : null
    return { ...w, cut: velha ? velha.cut : cortado }
  })
  const out = items.slice()
  const mudou: { uid: number | undefined; de: number; ate: number; novas: number }[] = []
  const vazias: number[] = []
  onde.forEach((o, j) => {
    const it = items[o.i] as Fala
    const ws = it.words!
    // (numa fala só, dá para saber quais palavras mudaram; quebrada, conta o trecho inteiro dela)
    const uma = onde.length === 1
    // com a fala quebrada no meio, cada palavra vai para a fala onde ela começa
    const t0 = j ? ws[o.k0].s - 0.02 : -Infinity
    const t1 = j < onde.length - 1 ? (items[onde[j + 1].i] as Fala).words![onde[j + 1].k0].s - 0.02 : Infinity
    const dela = postas.filter((w) => (w.s + w.e) / 2 >= t0 && (w.s + w.e) / 2 < t1)
    const words = [...ws.slice(0, o.k0), ...dela, ...ws.slice(o.k1 + 1)]
    const c = uma ? { de: o.k0 + ini, ate: o.k1 - fim, novas: dela.length - ini - fim } : { de: o.k0, ate: o.k1, novas: dela.length }
    if (!words.length) vazias.push(o.i)
    else out[o.i] = refazTempos({ ...it, words, ...(it.sel ? { sel: remarcar(it.sel, c.de, c.ate, c.novas) } : {}) })
    if (dela.length !== o.k1 - o.k0 + 1) mudou.push({ uid: it.uid, ...c })
  })
  return { items: vazias.length ? out.filter((_, i) => !vazias.includes(i)) : out, mudou }
}

/** As palavras escolhidas (posições) depois que [de, ate] viraram `n` palavras. */
export function remarcar(sel: number[], de: number, ate: number, n: number): number[] {
  const d = n - (ate - de + 1)
  if (!d) return sel
  const out = new Set<number>()
  for (const k of sel) {
    if (k < de) out.add(k)
    else if (k > ate) out.add(k + d)
    // dentro do que mudou: a mesma altura do trecho, até a ponta
    else for (let j = Math.floor(((k - de) * n) / (ate - de + 1)); j < Math.max(1, Math.ceil(((k - de + 1) * n) / (ate - de + 1))) && j < n; j++) out.add(de + j)
  }
  return [...out].sort((a, b) => a - b)
}
