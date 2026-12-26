// As ilustrações dos estilos da voz (EstilosVoz): um objeto que todo mundo reconhece e o som dele. São quatro partes, com a
// cor no CSS (painelVoz.css): o corpo cheio (f), o traço do objeto (a), o som (b) e os detalhes cheios (c).
import type { AjustesAudio, EstiloPronto } from '../core/audio/ajustes'
import { barra, circulo, estrela } from './desenhosVoz'

export type Ilustra = EstiloPronto | 'auto' | 'meu' | 'guardar' | 'nada'
interface Partes {
  f?: string
  a?: string
  b?: string
  c?: string
}

const voz = (alturas: number[], x: number, passo: number, y: number) => alturas.map((h, i) => barra(x + i * passo, h, y)).join('')

const BALAO = 'M26 9h44a16 16 0 0 1 16 16v18a16 16 0 0 1-16 16H46L30 74V59h-4a16 16 0 0 1-16-16V25A16 16 0 0 1 26 9z'
const CAPSULA = 'M34 22a14 14 0 0 1 28 0v17a14 14 0 0 1-28 0z'
const CORNETA = 'M15 35.5a6 6 0 0 1 6-6h13l28-16v57l-28-16H21a6 6 0 0 1-6-6z'
const FOLHA = 'M27 64C12 39 30 13 79 11 82 55 57 81 27 64z'
const PREDIOS = 'M13 75V45h18v30zM31 75V25l11-9 11 9v50zM53 75V51h19v24z'

const ILUSTRAS: Record<Exclude<Ilustra, 'meu'>, Partes> = {
  // a voz com um toque de mágica
  auto: { a: voz([5, 13, 23, 15, 27, 18, 11, 15, 6], 12, 9, 48), c: estrela(73, 17, 12) + estrela(88, 34, 5) },
  natural: { f: FOLHA, a: FOLHA, b: 'M14 78C24 62 39 47 62 29M35.5 53.5l-2.5-17M35.5 53.5l19 1.5M48.5 40.5l-1-14M48.5 40.5l16 1' },
  clara: { f: BALAO, a: BALAO, b: voz([4, 10, 15, 8, 13, 9, 4], 27, 7, 34) },
  podcast: { f: CAPSULA, a: CAPSULA + 'M23 36v3a25 25 0 0 0 50 0v-3M48 64v12M34 76h28', b: 'M43 21h10M43 30h10M43 39h10M12 20a32 32 0 0 0 0 34M84 20a32 32 0 0 1 0 34' },
  radio: { f: CORNETA, a: CORNETA + 'M34 29.5v25M26 54.5l4.5 18h9.5l-4.2-15', b: 'M71 32q7 10 0 20M80 24q12 18 0 36' },
  externa: { f: PREDIOS, a: PREDIOS + 'M6 75h82', b: 'M62 23h15.5a6 6 0 1 0-6-6M62 35h24a5.5 5.5 0 1 1-5.5 5.5', c: 'M38 35h8M38 46h8M38 57h8M20 55h4M20 64h4M61 61h4' },
  // ainda não há nada para guardar
  guardar: { a: 'M48 30v24M36 42h24', b: 'M35 10h26a15 15 0 0 1 15 15v34a15 15 0 0 1-15 15H35a15 15 0 0 1-15-15V25a15 15 0 0 1 15-15z' },
  // o botão de gravar
  nada: { a: circulo(48, 42, 29), c: circulo(48, 42, 12) },
}

/** O meu estilo: os quatro ganhos do timbre como numa mesa de som. */
function mesa(eq: AjustesAudio['eq']): Partes {
  const y = eq.map((p) => 42 - Math.max(-1, Math.min(1, p.g / 7)) * 24)
  return {
    f: y.map((k, i) => circulo(15 + i * 22, k, 7)).join(''),
    a: y.map((k, i) => circulo(15 + i * 22, k, 7)).join(''),
    b: y.map((k, i) => `M${15 + i * 22} 10V${k - 7}M${15 + i * 22} ${k + 7}V74`).join(''),
  }
}

export function IlustraEstilo({ k, eq }: { k: Ilustra; eq?: AjustesAudio['eq'] }) {
  const p = k === 'meu' ? mesa(eq!) : ILUSTRAS[k]
  const cor = 'vzilu-' + k
  return (
    <svg className={'vzilu i-' + k} viewBox="0 0 96 84" aria-hidden="true">
      <linearGradient id={cor} gradientUnits="userSpaceOnUse" x1="14" y1="8" x2="78" y2="78">
        <stop />
        <stop offset="1" />
      </linearGradient>
      {p.f && <path className="f" d={p.f} />}
      {p.b && <path className="b" d={p.b} />}
      {p.a && <path className="a" d={p.a} stroke={`url(#${cor})`} />}
      {p.c && <path className="c" d={p.c} />}
    </svg>
  )
}
