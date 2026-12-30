// Os efeitos do vídeo base nos cortes do plano, só a conta: onde a câmera fica em cada quadro, quais blocos saem num MP4 já com o efeito e como esses
// clipes acompanham os momentos de impacto. Quem grava os arquivos é o efeitosXml.ts.
import { doCanto, momentoFx, poseDosEfeitos, temCamera, temPintura, type PecaFx, type PoseCamera } from '../core/efeitosVideo'
import { FPS, type Corte, type Tratado } from '../xml/gerarXml'
import { roundEven } from '../xml/numeros'
import { animarCortes, type CenaNoXml } from './cenasXml'

const q = (s: number) => roundEven(s * FPS)

/** Um corte do plano na conta dos efeitos. */
export const pecaDoCorte = (c: Corte): PecaFx => ({ ini: c.seqInicio, fim: c.seqFim, fx: c.fx, em: c.fxEm })

/** Onde os efeitos do corte n põem a câmera em cada instante do vídeo (px do quadro W×H, contada do canto). null = ela não se mexe nele. */
export const cameraDosCortes = (cortes: Corte[], W: number, H: number) => (n: number): ((x: number) => PoseCamera) | null => {
  if (!temCamera(cortes[n].fx)) return null
  return (x) => {
    const m = momentoFx(cortes, n, x, pecaDoCorte)!
    return doCanto(poseDosEfeitos(m.fx, m.t, m.dur)!, W, H)
  }
}

/** Os blocos com efeitos que mudam ou cobrem a imagem: do corte a até o corte b (inclusive) de cada um. */
export function blocosTratados(cortes: Corte[]): [number, number][] {
  const l: [number, number][] = []
  cortes.forEach((c, i) => {
    if (!temPintura(c.fx)) return
    const u = l[l.length - 1]
    // (os pedaços de uma fala com um corte no meio são um bloco só)
    if (u && u[1] === i - 1 && (c.fxEm?.[0] ?? 0) > 1e-6 && q(cortes[i - 1].seqFim) === q(c.seqInicio)) u[1] = i
    else l.push([i, i])
  })
  return l
}
/** Quanto do vídeo eles cobrem (s). */
export const duracaoTratada = (cortes: Corte[]) => blocosTratados(cortes).reduce((a, [i, j]) => a + cortes[j].seqFim - cortes[i].seqInicio, 0)

/** Os cortes em quadros inteiros, como o XML os põe na linha do tempo: o clipe com o efeito mostra os mesmos quadros do que está embaixo dele. */
export const emQuadros = (cortes: Corte[], comeco: number): Corte[] =>
  cortes.map((c) => ({ ...c, seqInicio: q(comeco + c.seqInicio) / FPS, seqFim: q(comeco + c.seqFim) / FPS, origemInicio: (q(c.origemInicio / (c.vel ?? 1)) * (c.vel ?? 1)) / FPS }))

/** Nos momentos de impacto, o clipe com o efeito vai para a moldura junto com o da câmera. (O movimento da câmera já está desenhado nele.) */
export const animarTratados = (l: Tratado[], cenas: CenaNoXml[], k: number, comeco: number): Tratado[] => {
  const postos = animarCortes(l.map((x) => ({ seqInicio: x.seqInicio, seqFim: x.seqFim, origemInicio: 0 })), cenas, k, comeco)
  return l.map((x, i) => (postos[i].anima ? { ...x, anima: postos[i].anima } : x))
}
