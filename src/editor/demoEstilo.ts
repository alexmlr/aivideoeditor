// A demonstração do estilo (PreviaEstilo.tsx): um vídeo de uns 12 segundos com a pessoa falando, montado com o que foi escolhido. Cada cena
// tem uma frase, e as cenas são só dela, dela com um motion ou de uma imagem. O ritmo diz quantas são e quanto cada uma dura.
import type { Desenhavel } from './motionDesenho'
import { nasCores, type Visual } from './escolhasIA'
import { blocosLegenda, larguraLetra, limitesLegenda, type BlocoLeg } from './legendas'

/** r = a pessoa; m = a pessoa e um motion; i = uma imagem (ou um vídeo) por cima dela. */
export type TipoCena = 'r' | 'm' | 'i'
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
/** Quanto dura cada cena (s). */
const PASSO: Record<Visual['ritmo'], number> = { poucos: 4.2, medida: 3.3, muitos: 2.5 }
const INICIO = 'O seu vídeo vai ficar assim'
const FRASES: Record<TipoCena, string[]> = {
  m: ['Os motions destacam o que importa', 'E cada ideia ganha a tela'],
  i: ['As imagens mostram o que você fala', 'Tudo no tempo certo da sua fala'],
  r: ['A sua voz sempre em primeiro lugar', 'Sem erros e sem silêncios'],
}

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
  let nm = 0
  const cenas = ORDEM[v.ritmo].map((quer, n): CenaDemo => {
    const k = (quer === 'm' && !kit) || (quer === 'i' && !v.midia) ? 'r' : quer
    const cena: CenaDemo = { k, ini: n * passo, fim: (n + 1) * passo }
    if (k !== 'm' || !kit) return cena
    const [tpl, campos] = v.motions[nm++ % v.motions.length]
    return { ...cena, motion: { tpl, campos, dur: passo - 0.15, kit } }
  })
  const usadas: Record<TipoCena, number> = { r: 0, m: 0, i: 0 }
  const falas = cenas.map(({ k, ini, fim }, n) => ({ type: 'row' as const, cut: false, start: ini, end: fim, words: palavras(n ? FRASES[k][usadas[k]++ % 2] : INICIO, ini, fim) }))
  return { cenas, dur: cenas.length * passo, blocos: v.legenda ? blocosLegenda(falas, v.legenda.linhas, limitesLegenda(v.legenda, vertical, larguraLetra(v.legenda)).bloco) : [] }
}
/** Onde começa a primeira cena deste tipo (0 se não há nenhuma). */
export const inicioDe = (d: Demo, k: TipoCena) => d.cenas.find((c) => c.k === k)?.ini ?? 0
