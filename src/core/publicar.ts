// O que acompanha o vídeo na hora de publicar, sem rede nem tela: a fala com os tempos do vídeo editado (é o que a IA lê para escrever os
// títulos, achar os melhores momentos e dublar), os capítulos presos à gravação e o texto do YouTube. Quem pede é editor/publicar.ts.
import { falasTexto } from './legendasIA'
import { fonteDe } from './partes'
import { montagem } from './montagem'
import { montados, pedacos, src2ed } from './trechos'
import type { Fala, Fonte, Intervalo, ItemRoteiro } from './tipos'

export type Parte = Fonte & { id: number }
/** Um ponto da gravação: a parte do vídeo (o número dela) e os segundos dentro dela. Acompanha os cortes e a ordem das partes. */
export interface Ponto {
  f: number
  s: number
}
export function pontoDe(fontes: Parte[], T: number): Ponto {
  const f = fontes[fonteDe(fontes, T)]
  return { f: f?.id ?? 0, s: T - (f?.off ?? 0) }
}
/** Onde o ponto está agora no tempo T (null = a parte dele saiu do vídeo). */
export function tempoDe(fontes: Parte[], p: Ponto): number | null {
  const f = fontes.find((x) => x.id === p.f)
  return f ? f.off + p.s : null
}

/** Uma fala que ficou no vídeo, com o lugar dela na gravação (T) e no vídeo editado (s). */
export interface FalaComTempo {
  n: number
  uid?: number
  spk: string | null
  t: string
  /** O pedaço do vídeo que é dela, com as margens do corte. */
  ini: number
  fim: number
  /** Da primeira à última palavra. */
  w0: number
  w1: number
  /** Os mesmos dois pares, na gravação. */
  T: [number, number]
  W: [number, number]
}
export function falasComTempo(items: ItemRoteiro[], fontes: Parte[], fps: number, ranges: Intervalo[], edDur: number): FalaComTempo[] {
  const deQuem = new Map<Fala, [number, number]>()
  // (na montagem, cada fala vai de uma ponta à outra do bloco dela, e a lista segue a ordem do vídeo)
  const montado = montados(ranges)
  if (montado) for (const b of montagem(items, fontes, fps).blocos) deQuem.set(b.it, [b.s, b.e])
  else
    for (const p of pedacos(items, fontes, fps)) {
      const x = deQuem.get(p.it)
      if (x) x[1] = p.e
      else deQuem.set(p.it, [p.s, p.e])
    }
  const em = (T: number) => src2ed(ranges, edDur, T)
  const out: FalaComTempo[] = []
  for (const { i, ks, t } of falasTexto(items)) {
    const it = items[i] as Fala
    const T = deQuem.get(it)
    if (!T || it.silencio) continue
    const ws = it.words!
    const W: [number, number] = [ws[ks[0]].s, ws[ks[ks.length - 1]].e]
    const [ini, fim, w0, w1] = [em(T[0]), em(T[1]), em(W[0]), em(W[1])]
    if (fim - ini < 0.05) continue
    out.push({ n: out.length + 1, uid: it.uid, spk: it.spk ?? null, t, ini, fim, w0, w1, T, W })
  }
  if (montado) out.sort((a, b) => a.ini - b.ini).forEach((f, k) => (f.n = k + 1))
  return out
}

// ---------- os capítulos ----------

/** Um capítulo começa num ponto da gravação: cortar ou mover as partes do vídeo muda a hora dele, não o assunto. */
export interface Capitulo extends Ponto {
  titulo: string
}
/** As regras do YouTube: o primeiro em 0:00, pelo menos três, e nenhum com menos de 10 segundos. */
export const CAPITULO = { min: 3, dur: 10 }
/** Os capítulos no vídeo editado (i = qual deles é). Vazio = o vídeo é curto demais para ter capítulos. */
export function capitulosNoVideo(caps: Capitulo[], fontes: Parte[], ranges: Intervalo[], edDur: number): { i: number; x: number; titulo: string }[] {
  const todos = caps.flatMap((c, i) => {
    const T = tempoDe(fontes, c)
    return T == null || !c.titulo.trim() ? [] : [{ i, x: Math.floor(src2ed(ranges, edDur, T)), titulo: c.titulo.trim() }]
  })
  todos.sort((a, b) => a.x - b.x)
  const out: typeof todos = []
  for (const c of todos) {
    if (!out.length) out.push({ ...c, x: 0 })
    else if (c.x - out[out.length - 1].x >= CAPITULO.dur && edDur - c.x >= CAPITULO.dur) out.push(c)
  }
  return out.length >= CAPITULO.min ? out : []
}
/** 0:00, 12:05 ou 1:02:03. */
export function tempoCapitulo(x: number): string {
  const s = Math.max(0, Math.floor(x))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const dois = (n: number) => String(n).padStart(2, '0')
  return h ? h + ':' + dois(m) + ':' + dois(s % 60) : m + ':' + dois(s % 60)
}

// ---------- o texto do YouTube ----------

/** Os limites do YouTube, em letras. */
export const LIMITE = { titulo: 100, descricao: 5000, tags: 500 }
export const hashtag = (h: string) => '#' + h.replace(/^#+/, '').replace(/[^\p{L}\p{N}_]+/gu, '')
/** A descrição inteira, pronta para colar: o texto, os capítulos e as hashtags. */
export function descricaoYoutube(d: { descricao: string; capitulos: { x: number; titulo: string }[]; hashtags: string[] }): string {
  const caps = d.capitulos.map((c) => tempoCapitulo(c.x) + ' ' + c.titulo).join('\n')
  const tags = d.hashtags.map(hashtag).filter((h) => h.length > 1).join(' ')
  return [d.descricao.trim(), caps && 'Capítulos\n' + caps, tags].filter(Boolean).join('\n\n')
}
/** As tags que cabem no campo do YouTube, separadas por vírgula. */
export function tagsYoutube(tags: string[]): string {
  let out = ''
  for (const t of new Set(tags.map((x) => x.replace(/[,<>]/g, ' ').trim()).filter(Boolean))) {
    const y = out ? out + ', ' + t : t
    if (y.length > LIMITE.tags) break
    out = y
  }
  return out
}
