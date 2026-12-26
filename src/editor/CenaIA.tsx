// As cenas das funções de IA: à esquerda, o que ela recebe; no meio, a IA; à direita, o que ela devolve. As da tela "Melhorar
// com IA" (VozComIA) ficam aqui; as do Motion com IA, em MotionComIA. As cores ficam no CSS (painelVoz.css). Enquanto a IA
// trabalha (indo), as linhas do meio correm.
import type { ReactNode } from 'react'
import { barra, circulo, estrela, fala, graos, linha } from './desenhosVoz'
import type { OpcaoIA } from './painelVoz'

const MEIO = 52
/** Onde começa cada lado. */
const ESQ = 14
const DIR = 226
const PASSO = 6.6
const VOZ = fala([[0, 4, 0.72], [6, 12, 1], [14, 18, 0.8]])
const voz = (x: number, y: number, alto: number, h: (i: number) => number = VOZ) => Array.from({ length: 19 }, (_, i) => (h(i) ? barra(x + i * PASSO, h(i) * alto, y) : '')).join('')
const sujeira = (d: string, x: number) => <path className="n" d={d} transform={`translate(${x} 0)`} />

/** A voz sem a segunda palavra (o lugar do som que a IA tira) e só com ela. */
const SEM_MEIO = (i: number) => (i > 12 || i < 6 ? VOZ(i) : 0)
const SO_MEIO = (i: number) => VOZ(i) - SEM_MEIO(i)
const LATIDO = 'M57 52l4-10 4 20 4.5-31 4.5 41 4.5-44 4.5 37 4-22 4 13 4-7'
const CONTROLES = [0.3, 0.72, 0.46, 0.84]

/** Uma palavra na pílula, no centro x: diminui para caber e, comprida demais, termina em reticências. */
function Palavra({ x, t, certa }: { x: number; t: string; certa?: boolean }) {
  const s = t.length > 17 ? t.slice(0, 16).trimEnd() + '…' : t
  const px = Math.min(15, 190 / s.length)
  const larg = s.length * px * 0.56 + 6
  return (
    <>
      <rect className={certa ? 'cheio' : 'f'} x={x - 60} y={12} width={120} height={32} rx={16} />
      <text className={certa ? 'on' : undefined} x={x} y={28 + px / 3} style={{ fontSize: px }}>
        {s}
      </text>
      {!certa && t !== '…' && <path className="e" d={`M${x - larg / 2} 28.5h${larg}`} />}
    </>
  )
}

const CENAS: Record<Exclude<OpcaoIA, 'palavra' | 'trilha'>, React.ReactNode> = {
  // tudo misturado → a voz de um lado, o resto do outro
  separar: (
    <>
      <path className="v" d={voz(ESQ, MEIO, 34)} />
      <path className="n" d={linha((x) => MEIO + 15 * Math.sin(x / 9), 2, ESQ - 2, ESQ + 122)} />
      {sujeira(graos(70, 3, 122, MEIO, 44), ESQ - 1)}
      <path className="fluxo" d="M200 52C214 52 206 27 218 27M200 52C214 52 206 81 218 81" />
      <path className="p" d={voz(DIR, 27, 23)} />
      <g className="some">
        <path className="n" d={linha((x) => 81 + 9 * Math.sin(x / 9), 2, DIR - 2, DIR + 122)} />
        {sujeira(graos(54, 3, 122, 81, 22), DIR - 1)}
      </g>
    </>
  ),
  // o pedido escrito → os controles no lugar
  pedir: (
    <>
      <path className="f" d="M28 16h92a14 14 0 0 1 14 14v32a14 14 0 0 1-14 14H54L38 91V76H28a14 14 0 0 1-14-14V30a14 14 0 0 1 14-14z" />
      <path className="v" d="M32 34h74M32 46h84M32 58h48" />
      <path className="fluxo" d="M202 52h14" />
      <path className="v" d={CONTROLES.map((v, i) => `M${238 + i * 32} 14V${83 - v * 62}`).join('')} />
      <path className="p" d={CONTROLES.map((v, i) => `M${238 + i * 32} 90V${97 - v * 62}`).join('')} />
      <path className="bola" d={CONTROLES.map((v, i) => circulo(238 + i * 32, 90 - v * 62, 7)).join('')} />
    </>
  ),
  // um barulho no meio da fala → só ele sai
  som: (
    <>
      <path className="v" d={voz(ESQ, MEIO, 34, SEM_MEIO)} />
      <path className="e" d={LATIDO} />
      <path className="roda e" d={circulo(76, MEIO, 29)} />
      <path className="fluxo" d="M202 52h14" />
      <path className="p" d={voz(DIR, MEIO, 34, SEM_MEIO)} />
      <path className="roda" d={circulo(288, MEIO, 29)} />
    </>
  ),
  // voz distante e embaçada → cheia e nítida
  estudio: (
    <>
      <g className="longe">
        <path className="v" d={voz(ESQ, MEIO, 21)} />
        {sujeira(graos(60, 9, 122, MEIO, 34), ESQ - 1)}
      </g>
      <path className="fluxo" d="M202 52h14" />
      <path className="p" d={voz(DIR, MEIO, 42)} />
    </>
  ),
}

/** A palavra errada → a certa, na mesma voz: a frase é igual dos dois lados, e só ela muda. Sem nada digitado, um exemplo. */
function TrocaPalavra({ de, para }: { de: string; para: string }) {
  const vazia = de || para ? '…' : ''
  return (
    <>
      <Palavra x={74} t={de || vazia || 'terça'} />
      <path className="v" d={voz(ESQ, 74, 22, SEM_MEIO)} />
      <path className="e" d={voz(ESQ, 74, 22, SO_MEIO)} />
      <path className="fluxo" d="M202 52h14" />
      <Palavra x={286} t={para || vazia || 'quinta'} certa />
      <path className="v" d={voz(DIR, 74, 22, SEM_MEIO)} />
      <path className="p" d={voz(DIR, 74, 22, SO_MEIO)} />
    </>
  )
}

export function CenaIA({ k, indo, de = '', para = '' }: { k: Exclude<OpcaoIA, 'trilha'>; indo?: boolean; de?: string; para?: string }) {
  return (
    <Cena k={k} indo={indo}>
      {k === 'palavra' ? <TrocaPalavra de={de} para={para} /> : CENAS[k]}
    </Cena>
  )
}

/** A moldura de uma cena: a IA no meio (local = o próprio computador: uma seta no lugar da estrela). Os dois lados ocupam de 14 a
 *  134 e de 226 a 346, com 104 de altura. */
export function Cena({ k, indo, local, children }: { k: string; indo?: boolean; local?: boolean; children: ReactNode }) {
  return (
    <div className={'vzcena c-' + k + (indo ? ' indo' : '')} aria-hidden="true">
      <svg viewBox="0 0 360 104">
        <linearGradient id="vzcena-cor" gradientUnits="userSpaceOnUse" x1="160" y1="8" x2="350" y2="96">
          <stop />
          <stop offset="1" />
        </linearGradient>
        <radialGradient id="vzcena-luz">
          <stop />
          <stop offset="1" stopOpacity="0" />
        </radialGradient>
        <circle className="halo" cx="180" cy={MEIO} r="42" />
        <path className="fluxo" d="M144 52h14" />
        {children}
        <circle className="no" cx="180" cy={MEIO} r="18" />
        {local ? <path className="ia2" d="M176.5 45l7 7-7 7" /> : <path className="ia" d={estrela(178, 50, 11) + estrela(188.5, 61, 4)} />}
      </svg>
    </div>
  )
}
