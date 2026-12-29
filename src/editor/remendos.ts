// As palavras regravadas ("Corrigir palavra"). O som de cada versão fica na memória, e quem diz quais valem é o roteiro: a
// palavra corrigida leva `r` = correção + '.' + versão. Assim o desfazer, os cortes e a ordem das partes valem para elas
// também, e a prévia, o volume, o MP4 e o WAV do XML perguntam sempre aqui.
import type { Remendo } from '../core/audio/ia'
import { correcaoDe } from '../core/regravar'
import type { ItemRoteiro, PalavraFala } from '../core/tipos'
import { useEditor, type FonteVideo } from './store'

export interface SomNovo {
  x: Float32Array
  fundo: Float32Array
}
export interface VersaoPalavra {
  /** As palavras do trecho mexido, com o tempo contado do começo da parte. */
  palavras: PalavraFala[]
  /** Onde o som novo começa, contado do começo da parte (s). */
  s: number
  /** Em 48 kHz (prévia e exportação) e em 16 kHz (conta do volume). */
  som: Record<48000 | 16000, SomNovo>
  entra: number
  sai: number
  l: number
  r: number
  ref: Float32Array
  refS: number
  /** Menos que 1: a palavra ficou mais rápida do que o natural para caber. */
  estica: number
}
export interface Correcao {
  id: string
  /** Ordem em que foi feita: a mais nova vale por cima. */
  n: number
  /** A parte (arquivo) em que está. */
  fonte: number
  errada: string
  certa: string
  /** As palavras do mesmo trecho como eram, e quais delas saíram (posições). */
  antes: PalavraFala[]
  de: number
  ate: number
  versoes: VersaoPalavra[]
}

const guardadas = new Map<string, Correcao>()
let ordem = 0
export const correcao = (id: string) => guardadas.get(id)
export function guardarCorrecao(c: Omit<Correcao, 'n'>): Correcao {
  const nova = { ...c, n: ++ordem }
  guardadas.set(c.id, nova)
  return nova
}
/** Todas, da mais antiga à mais nova (as que saíram do roteiro também: o desfazer as traz de volta). */
export const todasCorrecoes = () => [...guardadas.values()].sort((a, b) => a.n - b.n)
/** De volta de um projeto salvo. */
export function porCorrecoes(cs: Correcao[]) {
  for (const c of cs) guardadas.set(c.id, c)
  ordem = Math.max(ordem, ...cs.map((c) => c.n))
  ult = null
}
// outro vídeo: as de antes não valem
let token = useEditor.getState().token
const semEd = useEditor.subscribe((s) => {
  if (s.token === token) return
  token = s.token
  guardadas.clear()
})
import.meta.hot?.dispose(semEd)

interface Ativa {
  c: Correcao
  v: VersaoPalavra
  /** Correção + versão. */
  r: string
  off: number
}
interface Estado {
  items: ItemRoteiro[]
  fontes: FonteVideo[]
}
function procurar({ items, fontes }: Estado): Ativa[] {
  if (!guardadas.size) return []
  const rs = new Set<string>()
  for (const it of items) if (it.type === 'row' && it.words) for (const w of it.words) if (w.r) rs.add(w.r)
  return [...rs]
    .flatMap((r) => {
      const c = guardadas.get(correcaoDe({ r }))
      const v = c?.versoes[+r.slice(r.lastIndexOf('.') + 1)]
      const f = c && fontes.find((x) => x.id === c.fonte)
      return c && v && f ? [{ c, v, r, off: f.off }] : []
    })
    .sort((a, b) => a.c.n - b.c.n)
}
let ult: (Estado & { ativas: Ativa[]; chave: string }) | null = null
function agora(s: Estado) {
  if (ult?.items !== s.items || ult.fontes !== s.fontes) {
    const ativas = procurar(s)
    ult = { items: s.items, fontes: s.fontes, ativas, chave: ativas.map((a) => a.r + '@' + a.off).join() }
  }
  return ult
}
/** Muda quando mudam as palavras regravadas que valem ('' = nenhuma). */
export const chaveRemendos = (s: Estado = useEditor.getState()) => agora(s).chave
/** As correções que estão no roteiro, da mais antiga à mais nova. */
export const correcoesAtivas = (s: Estado = useEditor.getState()) => agora(s).ativas.map((a) => a.c)

/** O som das palavras regravadas de um roteiro (tempo T). */
export function remendosDe(s: Estado, sr: 48000 | 16000): Remendo[] {
  return (ult?.items === s.items ? agora(s).ativas : procurar(s)).map(({ v, r, off }) => ({ id: r, s: off + v.s, ...v.som[sr], entra: v.entra, sai: v.sai, l: v.l, r: v.r, ...(sr === 48000 ? { ref: v.ref, refS: off + v.refS } : {}) }))
}
