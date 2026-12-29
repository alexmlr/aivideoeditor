// A demonstração do estilo (PreviaEstilo.tsx): um vídeo de uns 12 segundos com a pessoa falando, montado com o que foi escolhido. Cada cena
// tem uma frase, e as cenas são só dela, dela com um motion ou de uma mídia. O ritmo diz quantas são e quanto cada uma dura. Com os momentos de
// impacto, a última é um deles.
import type { Campos, TplId } from '../core/motion'
import type { Desenhavel } from './motionDesenho'
import { nasCores, type Visual } from './escolhasIA'
import { blocosLegenda, larguraLetra, limitesLegenda, type BlocoLeg } from './legendas'

/** r = a pessoa; m = a pessoa e um motion; i = uma mídia por cima dela; c = uma mídia e, por cima, um motion; x = um momento de impacto. */
export type TipoCena = 'r' | 'm' | 'i' | 'c' | 'x'
export interface CenaDemo {
  k: TipoCena
  ini: number
  fim: number
  motion?: Desenhavel
}
export interface Demo {
  cenas: CenaDemo[]
  blocos: BlocoLeg[]
  dur: number
}

const ORDEM: Record<Visual['ritmo'], TipoCena[]> = { poucos: ['r', 'i', 'm'], medida: ['m', 'i', 'r', 'm'], muitos: ['m', 'i', 'm', 'i', 'm'] }
/** Com as gravações cobrindo o vídeo: a pessoa abre, e elas ficam até o fim. */
const COBRE: Record<Visual['ritmo'], TipoCena[]> = { poucos: ['r', 'i', 'c'], medida: ['r', 'i', 'c', 'i'], muitos: ['r', 'i', 'c', 'i', 'c'] }
/** Quanto dura cada cena (s). */
const PASSO: Record<Visual['ritmo'], number> = { poucos: 4.2, medida: 3.3, muitos: 2.5 }
/** O momento de impacto leva mais tempo para se formar. */
const PASSO_X = 3.6
const IMPACTO: [TplId, Campos] = ['xq', { rotulo: 'Ponto alto', titulo: 'A parte que *ninguém* esquece', texto: '' }]
const INICIO = 'O seu vídeo vai ficar assim'
const FRASES: Record<TipoCena, string[]> = {
  m: ['Os motions destacam o que importa', 'E cada ideia ganha a tela'],
  i: ['As imagens mostram o que você fala', 'Tudo no tempo certo da sua fala'],
  c: ['Os motions entram por cima dela', 'E cada ideia ganha a tela'],
  r: ['A sua voz sempre em primeiro lugar', 'Sem erros e sem silêncios'],
  x: ['E o ponto alto vira uma cena', 'E o ponto alto vira uma cena'],
}

const FRASES_COBRE = ['A sua gravação ocupa a tela toda', 'E a sua voz conduz tudo']

/** As palavras da frase, espalhadas pelo tempo da cena. */
function palavras(frase: string, ini: number, fim: number) {
  const ws = frase.split(' ')
  const letras = ws.reduce((a, w) => a + w.length + 1, 0)
  let t = ini + 0.12
  const passo = (fim - 0.3 - t) / letras
  return ws.map((w) => {
    const s = t
    t += (w.length + 1) * passo
    return { t: w, s, e: t - passo * 0.4, cut: false }
  })
}

export function montarDemo(v: Visual, vertical: boolean): Demo {
  const passo = PASSO[v.ritmo]
  const kit = v.kit && nasCores(v.kit, v.cores)
  const comMidia = !!(v.midia || v.minhas.length || v.cena)
  const ordem = (v.cobre ? COBRE : ORDEM)[v.ritmo]
  let nm = 0
  let t = 0
  const cenas = ordem.map((quer, n): CenaDemo => {
    // (sem motions ou sem mídias, a cena fica com o que sobra)
    const [m, i] = [kit && (quer === 'm' || quer === 'c'), comMidia && (quer === 'i' || quer === 'c')]
    const k = v.impacto && kit && n === ordem.length - 1 ? 'x' : m && i ? 'c' : m ? 'm' : i ? 'i' : 'r'
    const cena: CenaDemo = { k, ini: t, fim: t + (k === 'x' ? Math.max(passo, PASSO_X) : passo) }
    t = cena.fim
    if (k === 'r' || k === 'i' || !kit) return cena
    const [tpl, campos] = k === 'x' ? IMPACTO : v.motions[nm++ % v.motions.length]
    return { ...cena, motion: { tpl, campos, dur: cena.fim - cena.ini - 0.15, kit } }
  })
  const usadas: Record<TipoCena, number> = { r: 0, m: 0, i: 0, c: 0, x: 0 }
  const frase = (k: TipoCena) => (k === 'i' && v.cobre ? FRASES_COBRE : FRASES[k])[usadas[k]++ % 2]
  const falas = cenas.map(({ k, ini, fim }, n) => ({ type: 'row' as const, cut: false, start: ini, end: fim, words: palavras(n ? frase(k) : INICIO, ini, fim) }))
  return { cenas, dur: t, blocos: v.legenda ? blocosLegenda(falas, v.legenda.linhas, limitesLegenda(v.legenda, vertical, larguraLetra(v.legenda)).bloco) : [] }
}
/** A cena tem uma mídia por cima da pessoa. */
export const temMidia = (c?: CenaDemo) => c?.k === 'i' || c?.k === 'c'
/** Onde começa a primeira cena com um motion, com uma mídia ou o momento de impacto (0 se não há nenhuma). */
export const inicioDe = (d: Demo, oque: 'motion' | 'midia' | 'impacto') => d.cenas.find((c) => (oque === 'motion' ? c.motion : oque === 'midia' ? temMidia(c) : c.k === 'x'))?.ini ?? 0
