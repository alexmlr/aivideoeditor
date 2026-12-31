// As cenas que explicam uma tela: um editor pequeno, com um ponteiro que faz o que a pessoa faria. Cada cena é só dados: as peças, onde cada uma
// está em cada quadro (o que não muda vale do quadro anterior) e o caminho do ponteiro. Quem desenha é o Cena.tsx; os textos e as cenas estão
// no cenas.ts. As medidas são em % da cena, que é sempre 16:9. Quem fala no vídeo e as imagens dele: uma pessoa qualquer (ImagensSem.tsx) ou, se a pessoa preferir, o Zivo (MundosZivo.tsx).
import type { IdVidro } from './IconesVidro'
import type { Mundo } from './MundosZivo'

export interface Pose {
  x: number
  y: number
  w: number
  h: number
  /** Opacidade (sem ela, 1). */
  o?: number
  /** Escala do que está dentro (o zoom de uma imagem). */
  s?: number
  /** Aceso: escolhido, ligado, cortado (numa fala). */
  on?: boolean
  /** O giro do que está dentro e o da peça inteira, em graus, e a troca de cor da imagem (hue-rotate). */
  r?: number
  r2?: number
  tom?: number
  /** De 0 a 100: o botão de uma régua ou o quanto já foi. */
  v?: number
  cl?: string
  /** O texto e a imagem também podem mudar de um quadro para o outro. */
  txt?: string
  mundo?: Mundo
}
/** pessoa = o Zivo falando para a câmera; foto = ele numa imagem ou num vídeo; balao = o que ele diz; rotulo = um texto solto; sinal = um botão
 *  redondo com um desenho (SINAIS, no Cena.tsx); trocar = a marca de uma transição; janela e pasta = o computador da pessoa; vaga = um lugar vazio;
 *  quadro = as alças do enquadramento; grade = as linhas de alinhar; chat = uma mensagem (on = a da pessoa). */
export type TipoPeca =
  | 'painel' | 'solta' | 'barra' | 'pessoa' | 'foto' | 'fala' | 'marca' | 'anel' | 'onda' | 'botao' | 'regua' | 'chave' | 'titulo' | 'palavra' | 'arquivo' | 'enche'
  | 'balao' | 'rotulo' | 'sinal' | 'icone' | 'trocar' | 'janela' | 'pasta' | 'vaga'
export type Sinal = 'toca' | 'corta' | 'lapis' | 'nota' | 'certo'
export interface Peca {
  t: TipoPeca
  txt?: string
  sinal?: Sinal
  ico?: IdVidro
  /** Nesta peça, a moldura é a de um celular. */
  pe?: boolean
  /** O que usa a IA é roxo; o que é feito no computador, azul. */
  ia?: boolean
  de: Pose
  em?: Record<number, Partial<Pose>>
}
/** clica = o que muda neste quadro espera o clique. */
export interface Ponteiro {
  x: number
  y: number
  clica?: boolean
}
export interface CenaDados {
  pecas: Peca[]
  mouse?: Record<number, Ponteiro>
  /** Em cada quadro, qual dos textos ao lado está aceso. */
  quadros: number[]
}

export function poseEm(p: Peca, q: number): Pose {
  const out = { ...p.de }
  for (let k = 0; k <= q; k++) Object.assign(out, p.em?.[k])
  return out
}
/** O ponteiro fica onde parou; o clique vale só no quadro dele. */
export function mouseEm(c: CenaDados, q: number): Ponteiro | null {
  for (let k = q; k >= 0; k--) {
    const m = c.mouse?.[k]
    if (m) return k === q ? m : { x: m.x, y: m.y }
  }
  return null
}
/** O primeiro quadro de um dos textos: um clique nele leva até ali. */
export const quadroDo = (c: CenaDados, passo: number) => Math.max(0, c.quadros.indexOf(passo))
/** O último quadro dele: sem movimento, a cena mostra como ficou. */
export const fimDo = (c: CenaDados, passo: number) => Math.max(0, c.quadros.lastIndexOf(passo))
