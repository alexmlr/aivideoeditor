// As cenas das funções de IA das legendas (LegendasComIA.tsx): à esquerda, o que elas recebem; à direita, o que devolvem. A moldura e as cores são
// as de CenaIA (painelVoz.css); os dois lados vão de 14 a 134 e de 226 a 346.
import type { ReactNode } from 'react'
import { circulo } from './desenhosVoz'

const cx = (x: number, y: number, w: number, h: number, r: number, cls = 'f') => <rect className={cls} x={x} y={y} width={w} height={h} rx={r} />
/** Palavras de uma legenda, lado a lado. As acesas (cor de destaque) são maiores. */
const palavras = (x: number, y: number, larg: number[], acesas: number[] = [], cls = 'pal') => {
  let em = x
  return larg.map((w, i) => {
    const a = acesas.includes(i)
    const r = <rect key={i} className={a ? 'cheio' : cls} x={em} y={y - (a ? 6 : 4)} width={w} height={a ? 12 : 8} rx={a ? 5 : 4} />
    em += w + 6
    return r
  })
}
const SETA = <path className="fluxo" d="M202 52h14" />

const pilula = (x: number, y: number, w: number, t: string, on?: boolean) => (
  <>
    {cx(x, y, w, 28, 14, on ? 'cheio' : 'f')}
    <text className={on ? 'on' : undefined} x={x + w / 2} y={y + 19} style={{ fontSize: 14 }}>
      {t}
    </text>
  </>
)

export const CENAS_LEGENDA: Record<string, ReactNode> = {
  // a legenda toda igual → as palavras fortes acesas
  chave: (
    <>
      {cx(14, 12, 120, 80, 14)}
      {palavras(27, 56, [24, 40, 18])}
      {palavras(35, 74, [42, 30])}
      {SETA}
      {cx(226, 12, 120, 80, 14)}
      {palavras(239, 56, [24, 40, 18], [1])}
      {palavras(247, 74, [42, 30], [0])}
      <path className="p" d="M300 21v9M284 26l4 6M316 26l-4 6" />
    </>
  ),
  // a frase → a frase com o emoji que combina
  emojis: (
    <>
      {cx(14, 12, 120, 80, 14)}
      {palavras(29, 74, [34, 26, 18])}
      {SETA}
      {cx(226, 12, 120, 80, 14)}
      {palavras(241, 74, [34, 26, 18])}
      <path className="cheio semtraco" d={circulo(286, 40, 17)} />
      <path className="ia2" d="M280 36h.1M292 36h.1M278.5 43c2 3.4 4.4 5 7.5 5s5.5-1.6 7.5-5" />
    </>
  ),
  // o nome errado → o nome certo
  revisar: (
    <>
      {pilula(14, 24, 120, 'joao silva')}
      <path className="e" d="M36 64q4-5 8 0t8 0 8 0 8 0 8 0 8 0 8 0 8 0 8 0" />
      {palavras(34, 82, [30, 44], [], 'pal fraca')}
      {SETA}
      {pilula(226, 24, 120, 'João Silva', true)}
      {palavras(246, 82, [30, 44], [], 'pal fraca')}
      <path className="p" d="M279 63l5 5 9-10" />
    </>
  ),
  // uma legenda → a mesma em outros idiomas
  idiomas: (
    <>
      {pilula(14, 38, 120, 'Olá, tudo bem?')}
      <path className="fluxo" d="M200 52C212 52 204 18 217 18M202 52h14M200 52C212 52 204 86 217 86" />
      {pilula(226, 4, 120, 'Hi, how are you?', true)}
      {pilula(226, 38, 120, 'Hola, ¿qué tal?', true)}
      {pilula(226, 72, 120, 'Salut, ça va ?', true)}
    </>
  ),
}
