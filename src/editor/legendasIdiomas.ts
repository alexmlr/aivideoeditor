// As legendas em outros idiomas. A tradução fica presa ao texto original e aos segundos da gravação (a parte do vídeo e o tempo dentro
// dela): acompanha os cortes e a ordem das partes, e quando a fala muda só o que mudou precisa ser traduzido de novo. As palavras do
// outro idioma dividem o tempo da legenda original e passam pelo mesmo desenho dela (estilo, espaço e linhas).
// Quem traduz é editor/legendasIA.ts.
import { create } from 'zustand'
import { tirarDestaques, tirarQuebras } from '../core/legendasIA'
import { fonteDe } from '../core/partes'
import type { Fala, Fonte, ItemRoteiro } from '../core/tipos'
import { blocosLegenda, esticar, type BlocoLeg, type CfgLeg, type PalLeg } from './legendas'

export interface Idioma {
  /** O código dele, que também vai no nome do arquivo (legendas_en.srt). */
  id: string
  n: string
  /** Como ele vai no pedido, quando o nome não basta. */
  para?: string
  /** 'letras' = escrito sem espaço entre as palavras; 'direita' = lido da direita para a esquerda (só em arquivo). */
  tipo?: 'letras' | 'direita'
}
/** Os mais pedidos primeiro; depois dos oito, ficam em "Mais idiomas". */
export const IDIOMAS: Idioma[] = [
  { id: 'en', n: 'Inglês', para: 'inglês (Estados Unidos)' },
  { id: 'es', n: 'Espanhol', para: 'espanhol neutro (América Latina)' },
  { id: 'fr', n: 'Francês' },
  { id: 'de', n: 'Alemão' },
  { id: 'it', n: 'Italiano' },
  { id: 'ja', n: 'Japonês', tipo: 'letras' },
  { id: 'zh', n: 'Chinês', para: 'chinês simplificado (mandarim)', tipo: 'letras' },
  { id: 'ko', n: 'Coreano' },
  { id: 'pt-BR', n: 'Português (BR)', para: 'português do Brasil' },
  { id: 'pt-PT', n: 'Português (PT)', para: 'português de Portugal' },
  { id: 'nl', n: 'Holandês' },
  { id: 'ru', n: 'Russo' },
  { id: 'uk', n: 'Ucraniano' },
  { id: 'pl', n: 'Polonês' },
  { id: 'tr', n: 'Turco' },
  { id: 'ar', n: 'Árabe', para: 'árabe moderno padrão', tipo: 'direita' },
  { id: 'he', n: 'Hebraico', tipo: 'direita' },
  { id: 'hi', n: 'Híndi' },
  { id: 'id', n: 'Indonésio' },
  { id: 'vi', n: 'Vietnamita' },
  { id: 'th', n: 'Tailandês', tipo: 'letras' },
  { id: 'sv', n: 'Sueco' },
  { id: 'no', n: 'Norueguês' },
  { id: 'da', n: 'Dinamarquês' },
  { id: 'fi', n: 'Finlandês' },
  { id: 'ro', n: 'Romeno' },
  { id: 'cs', n: 'Tcheco' },
  { id: 'hu', n: 'Húngaro' },
  { id: 'el', n: 'Grego' },
]
export const IDIOMAS_FRENTE = 8
export const idiomaDe = (id: string): Idioma => IDIOMAS.find((x) => x.id === id) ?? { id, n: id }

/** A legenda do vídeo é desenhada da esquerda para a direita: nos idiomas lidos ao contrário, ela sai só em arquivo. */
export const soEmArquivo = (id?: string | null) => !!id && idiomaDe(id).tipo === 'direita'

/** Uma legenda traduzida: a parte do vídeo (o número dela), os segundos dentro dela, o texto original e o traduzido. */
export interface LinhaTrad {
  f: number
  s: number
  e: number
  o: string
  t: string
}
export interface Traducao {
  id: string
  l: LinhaTrad[]
  /** A legenda de uma dublagem já vem montada, no tempo da voz (dubEstado.ts). */
  blocos?: (linhas: 1 | 2, lin?: number) => BlocoLeg[]
}
interface Estado {
  lista: Traducao[]
  /** O idioma da legenda que aparece no vídeo (null = o falado). */
  noVideo: string | null
}
export const useTraducoes = create<Estado>(() => ({ lista: [], noVideo: null }))
/** A tradução que aparece no vídeo. */
export const traducaoDoVideo = ({ lista, noVideo }: Estado = useTraducoes.getState()) => (noVideo ? lista.find((x) => x.id === noVideo) : undefined)
export function porTraducao(t: Traducao) {
  useTraducoes.setState(({ lista }) => ({ lista: lista.some((x) => x.id === t.id) ? lista.map((x) => (x.id === t.id ? t : x)) : [...lista, t] }))
}
export function tirarTraducao(id: string) {
  useTraducoes.setState(({ lista, noVideo }) => ({ lista: lista.filter((x) => x.id !== id), noVideo: noVideo === id ? null : noVideo }))
}

type Parte = Fonte & { id: number }
/** Uma legenda para traduzir, como ela sai no tamanho de sempre (até 2 linhas de 42 letras). `off` = onde a parte dela começa. */
export interface BaseTrad {
  f: number
  off: number
  s: number
  e: number
  o: string
}
/**
 * As legendas que vão para a tradução. Não seguem o estilo nem o que a IA mudou nelas (quebras, destaques, emojis): trocar isso depois não
 * pede outra tradução.
 */
export function baseDaTraducao(items: ItemRoteiro[], fontes: Parte[]): BaseTrad[] {
  return blocosLegenda(tirarQuebras(tirarDestaques(items)), 2).map((b) => {
    const ws = b.l.flat()
    const s = ws[0].s
    const f = fontes[fonteDe(fontes, s)]
    const off = f?.off ?? 0
    return { f: f?.id ?? 0, off, s: s - off, e: ws[ws.length - 1].e - off, o: ws.map((w) => w.t).join(' ') }
  })
}

export interface Casada {
  b: BaseTrad
  /** O texto traduzido ('' = não tem). */
  t: string
  /** O original mudou desde a tradução (o texto é o do trecho mais parecido no tempo) ou ainda não foi traduzido. */
  velha: boolean
}
/** Cada legenda de agora com a tradução dela. */
export function casar(base: BaseTrad[], trad: Traducao): Casada[] {
  const porTexto = new Map<string, LinhaTrad[]>()
  for (const l of trad.l) {
    const k = l.f + '|' + l.o
    const ls = porTexto.get(k)
    if (ls) ls.push(l)
    else porTexto.set(k, [l])
  }
  const usadas = new Set<LinhaTrad>()
  const out = base.map((b): Casada => {
    const ls = porTexto.get(b.f + '|' + b.o)
    if (!ls) return { b, t: '', velha: true }
    const l = ls.reduce((x, y) => (Math.abs(y.s - b.s) < Math.abs(x.s - b.s) ? y : x))
    usadas.add(l)
    return { b, t: l.t, velha: false }
  })
  for (const c of out) {
    if (!c.velha) continue
    let melhor: LinhaTrad | null = null
    let maior = 0
    for (const l of trad.l) {
      if (l.f !== c.b.f || usadas.has(l)) continue
      const junto = Math.min(l.e, c.b.e) - Math.max(l.s, c.b.s)
      if (junto > maior && junto >= 0.5 * Math.min(l.e - l.s, c.b.e - c.b.s)) {
        melhor = l
        maior = junto
      }
    }
    if (!melhor) continue
    usadas.add(melhor)
    c.t = melhor.t
  }
  return out
}
/** Quantas legendas mudaram desde a tradução. */
export const quantasVelhas = (base: BaseTrad[], trad: Traducao) => casar(base, trad).filter((c) => c.velha).length

/** A tradução com as legendas novas no lugar das que mudaram. As de trechos cortados ficam guardadas: descortou, elas voltam. */
export function juntarTraducao(trad: Traducao | undefined, id: string, base: BaseTrad[], novas: Map<BaseTrad, string>): Traducao {
  const antes = casar(base, trad ?? { id, l: [] })
  const agora = antes.flatMap((c): LinhaTrad[] => {
    const t = novas.get(c.b) ?? (c.velha ? '' : c.t)
    return t ? [{ f: c.b.f, s: c.b.s, e: c.b.e, o: c.b.o, t }] : []
  })
  const fora = (trad?.l ?? []).filter((l) => !base.some((b) => b.f === l.f && Math.min(b.e, l.e) - Math.max(b.s, l.s) > 0))
  return { id, l: [...agora, ...fora].sort((a, b) => a.f - b.f || a.s - b.s) }
}

/** As palavras dividindo o tempo da legenda original, cada uma pelo tamanho dela. */
export function noTempo(ws: string[], s: number, e: number): PalLeg[] {
  const total = ws.reduce((a, w) => a + w.length + 1, 0) || 1
  let em = 0
  return ws.map((t) => {
    const a = em / total
    em += t.length + 1
    return { t, s: s + (e - s) * a, e: s + (e - s) * (em / total) }
  })
}

/** Letras (que ocupam o quadro inteiro delas) por linha, nos idiomas escritos sem espaço: na mesma largura cabe perto da metade. */
export const letrasCheias = (lin: number) => Math.max(6, Math.floor(lin * 0.55))
const SO_SINAL = /^[\p{P}\p{S}\s]+$/u
/** Um texto sem espaços em linhas, sem partir uma palavra nem começar a linha com pontuação. */
export function linhasSemEspaco(t: string, id: string, max: number): string[] {
  const pedacos = [...new Intl.Segmenter(id, { granularity: 'word' }).segment(t)].map((x) => x.segment)
  const out: string[] = []
  let ln = ''
  for (const p of pedacos) {
    if (ln && [...ln].length + [...p].length > max && !SO_SINAL.test(p)) {
      out.push(ln.trim())
      ln = ''
    }
    ln += p
  }
  if (ln.trim()) out.push(ln.trim())
  return out
}

/** Os blocos da legenda traduzida, no tempo do roteiro. */
export function blocosTraduzidos(items: ItemRoteiro[], fontes: Parte[], trad: Traducao, linhas: 1 | 2, lin?: number): BlocoLeg[] {
  if (trad.blocos) return trad.blocos(linhas, lin)
  const letras = idiomaDe(trad.id).tipo === 'letras'
  const cs = casar(baseDaTraducao(items, fontes), trad).filter((c) => c.t)
  if (!letras) {
    const falas = cs.map(({ b, t }): Fala => ({ type: 'row', cut: false, start: b.off + b.s, end: b.off + b.e, words: noTempo(t.split(/\s+/).filter(Boolean), b.off + b.s, b.off + b.e).map((w) => ({ ...w, cut: false })) }))
    return blocosLegenda(falas, linhas, lin)
  }
  const max = letrasCheias(lin ?? (linhas === 1 ? 32 : 42))
  const out: BlocoLeg[] = []
  for (const { b, t } of cs) {
    // (sem espaço entre as palavras, cada linha anda inteira)
    const ls = noTempo(linhasSemEspaco(t, trad.id, max), b.off + b.s, b.off + b.e)
    for (let i = 0; i < ls.length; i += linhas) out.push({ s: ls[i].s, e: ls[Math.min(ls.length, i + linhas) - 1].e, l: ls.slice(i, i + linhas).map((w) => [w]) })
  }
  return esticar(out)
}

/** Os blocos da legenda que aparece no vídeo: a do idioma falado ou a tradução escolhida. */
export const blocosDoVideo = (items: ItemRoteiro[], fontes: Parte[], cfg: Pick<CfgLeg, 'linhas'>, lin: number, trad: Traducao | undefined): BlocoLeg[] =>
  trad ? blocosTraduzidos(items, fontes, trad, cfg.linhas, lin) : blocosLegenda(items, cfg.linhas, lin)
