// A dublagem do vídeo, sem rede nem tela: quanto cabe no tempo de cada fala, onde cada fala dublada entra no vídeo e em que velocidade, e o
// tempo das palavras dela (é dele que sai a legenda). A fala dublada nunca passa por cima da seguinte. Quem pede é editor/dublagem.ts.
import type { Letras } from './audio/palavra'
import type { FalaComTempo, Parte } from './publicar'
import { pontoDe } from './publicar'

/** Letras (com os espaços) que se fala por segundo, com calma, em cada idioma. */
const LETRAS_SEG: Record<string, number> = { en: 15, es: 16, fr: 15.5, de: 15, it: 15.5, pt: 14.5, nl: 15, id: 15, ro: 14.5, el: 14.5, hi: 13, th: 13, ar: 12, he: 11.5, ko: 7, ja: 7.5, zh: 4.8 }
const letrasSeg = (id: string) => LETRAS_SEG[id.slice(0, 2)] ?? 14

/** Uma fala a dublar: o lugar dela na gravação (para achar a dublagem de novo depois de um corte) e o tempo que ela tem no vídeo editado. */
export interface AlvoDub {
  n: number
  /** A parte do vídeo e os segundos dentro dela. */
  f: number
  s: number
  e: number
  /** O texto falado. */
  o: string
  spk: string | null
  ini: number
  fim: number
  /** Até onde a dublagem pode ir: a pausa depois da fala também serve. */
  ate: number
}
/** Quanto da pausa seguinte a fala dublada pode usar (s) e a folga antes da próxima. */
const PAUSA = 0.8
const FOLGA = 0.06
export function alvosDub(falas: FalaComTempo[], fontes: Parte[], edDur: number): AlvoDub[] {
  return falas.map((a, k) => {
    const p = pontoDe(fontes, a.W[0])
    const prox = falas[k + 1]
    return {
      n: a.n, f: p.f, s: p.s, e: p.s + (a.W[1] - a.W[0]), o: a.t, spk: a.spk,
      ini: a.w0, fim: a.w1,
      ate: Math.max(a.w1, Math.min(prox ? prox.w0 - FOLGA : edDur, a.w1 + PAUSA)),
    }
  })
}
/** Quantas letras cabem no tempo da fala. */
export const cabemLetras = (a: Pick<AlvoDub, 'ini' | 'ate'>, id: string) => Math.max(4, Math.round((a.ate - a.ini) * letrasSeg(id) * 1.05))

/** Até quanto a fala é apressada ou alongada sem soar estranha; no fim do vídeo, não há para onde empurrar. */
const VELOC = { min: 0.94, max: 1.25, ultima: 1.6 }
/** Onde cada fala dublada (dur = a duração dela, s) entra no vídeo editado e em que velocidade ela toca (1.1 = 10% mais depressa). */
export function encaixarDub(falas: { ini: number; fim: number; ate: number; dur: number }[], edDur: number): { t: number; v: number }[] {
  let livre = 0
  return falas.map((a, k) => {
    // (a de antes passou um pouco do tempo dela: esta começa logo depois e recupera o atraso)
    const t = Math.max(a.ini, livre)
    const ultima = k === falas.length - 1
    const cabe = Math.max(0.2, (ultima ? Math.max(a.ate, Math.min(edDur, a.fim + PAUSA)) : a.ate) - t)
    const v = a.dur > cabe ? Math.min(ultima ? VELOC.ultima : VELOC.max, a.dur / cabe) : Math.min(1, Math.max(VELOC.min, a.dur / Math.max(0.2, a.fim - t)))
    livre = t + a.dur / v + FOLGA
    return { t, v }
  })
}

/** Sem o tempo das letras: elas dividem o som por igual, de `de` até `ate` (s). */
export function letrasIguais(t: string, de: number, ate: number): Letras {
  const c = [...t]
  const passo = (ate - de) / Math.max(1, c.length)
  return { c, s: c.map((_, i) => de + i * passo), e: c.map((_, i) => de + (i + 1) * passo) }
}
export interface PalavraDub {
  t: string
  s: number
  e: number
}
/**
 * As palavras de uma fala dublada, com o tempo de cada uma dentro do som dela. A pontuação vai junto da palavra e não conta no tempo.
 * semEspaco = o idioma é escrito sem espaço entre as palavras (o navegador é quem sabe onde uma acaba).
 */
export function palavrasDub(l: Letras, id: string, semEspaco: boolean): PalavraDub[] {
  const texto = l.c.join('')
  // onde cada letra da resposta começa no texto (uma "letra" pode ter mais de um caractere)
  const onde: number[] = []
  let p = 0
  for (const c of l.c) {
    onde.push(p)
    p += c.length
  }
  const pedacos: [number, number][] = []
  if (semEspaco) for (const x of new Intl.Segmenter(id, { granularity: 'word' }).segment(texto)) pedacos.push([x.index, x.index + x.segment.length])
  else for (const m of texto.matchAll(/\S+/g)) pedacos.push([m.index, m.index + m[0].length])
  const out: PalavraDub[] = []
  let k = 0
  for (const [a, b] of pedacos) {
    const t = texto.slice(a, b)
    let s = -1
    let e = 0
    while (k < onde.length && onde[k] < a) k++
    for (; k < onde.length && onde[k] < b; k++) {
      if (!/[\p{L}\p{N}]/u.test(l.c[k])) continue
      if (s < 0) s = l.s[k]
      e = l.e[k]
    }
    const u = out[out.length - 1]
    if (s >= 0) out.push({ t, s, e: Math.max(e, s + 0.02) })
    // um sinal sozinho (um travessão, a pontuação do japonês) fica com a palavra de antes
    else if (t.trim() && u) u.t += (semEspaco ? '' : ' ') + t
  }
  return out
}
