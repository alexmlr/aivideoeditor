// Mudar a trilha de lugar no vídeo: o que arrastar o bloco dela, ou uma das pontas, faz com o começo, o fim e o pedaço da música que
// toca. Numa ponta que volta para onde ela ficaria sozinha, a escolha some: a trilha segue de novo o vídeo e a troca com a abertura.
import { naVolta, TRILHA_MIN, type Mistura, type SomExtra } from './sons'

export type TrilhaNoVideo = Pick<NonNullable<Mistura['trilha']>, 'desde' | 'ate' | 'zero' | 'volta' | 'livre'>
export type Lugar = Pick<SomExtra, 'ini' | 'fim' | 'pula'>
/** Perto assim da ponta de sempre, é a mesma (s). */
const IGUAL = 0.03
/** Música que começa a menos disto da primeira nota começa nela (s). */
const NOTA = 0.02

const entre = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const ponta = (x: number, deSempre: number) => (Math.abs(x - deSempre) < IGUAL ? undefined : x)

/** O bloco inteiro anda até começar em x. aoFim = ele segue até o fim do vídeo; senão, o fim anda junto. */
export function levarTrilha(t: TrilhaNoVideo, x: number, dur: number, aoFim: boolean): Lugar {
  const len = t.ate - t.desde
  const ini = entre(x, 0, Math.max(0, aoFim ? t.ate - TRILHA_MIN : dur - len))
  return { ini: ponta(ini, t.livre[0]), fim: aoFim ? undefined : ponta(ini + len, t.livre[1]) }
}

/** A ponta do começo vai para x: a música fica onde está, e só o que se ouve dela muda. Antes da primeira nota, a música vem junto. */
export function cortarComeco(t: TrilhaNoVideo, x: number, sr: number): Lugar {
  const ini = entre(x, 0, t.ate - TRILHA_MIN)
  const nota = ini - t.zero
  const pula = nota <= NOTA ? 0 : t.volta ? naVolta(t.volta, Math.round(nota * sr)) / sr : nota
  return { ini: ponta(ini, t.livre[0]), pula: pula || undefined }
}

/** A ponta do fim vai para x. */
export const cortarFim = (t: TrilhaNoVideo, x: number, dur: number): Lugar => ({ fim: ponta(entre(x, t.desde + TRILHA_MIN, dur), t.livre[1]) })
