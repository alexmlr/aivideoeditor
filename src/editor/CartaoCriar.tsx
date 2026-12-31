// O cartão "Criar com Zivo IA", o destaque das abas Aberturas e Motion Graphics: uma arte (nossa, de exemplo) e, atrás dela, o que nasce dos
// mesmos elementos, em ação. A cada volta, outra arte.
import { memo, useEffect, useState, type ComponentType } from 'react'
import type { ArteAbertura } from '../core/arteAbertura'
import { ARTES_EXEMPLO } from '../core/artesExemplo'
import type { FormaKit } from '../core/formasKit'
import type { IdDica } from './dicas'
import { IconeIA } from './IconeIA'
import { semMovimento } from './preferencias'
import './cartaoCriar.css'

/** Onde cada elemento fica na arte (x, y, tamanho, giro), num papel de 120 × 150. */
const LUGARES: [number, number, number, number][] = [
  [24, 16, 0.72, 0],
  [-20, 82, 0.62, -12],
  [82, -14, 0.52, 14],
  [80, 74, 0.5, 10],
]
const Forma = ({ f, cor, em: [x, y, k, g] }: { f: FormaKit; cor: string; em: [number, number, number, number] }) => (
  <path d={f.d} transform={`translate(${x} ${y}) rotate(${g} ${50 * k} ${50 * k}) scale(${k})`} {...(f.tipo === 'linha' ? { fill: 'none', stroke: cor, strokeWidth: 10, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const } : { fill: cor, fillRule: 'evenodd' as const })} />
)
const Papel = ({ a }: { a: ArteAbertura }) => {
  const c = a.kit.cores
  return (
    <svg viewBox="0 0 120 150">
      <path d="M0 0H120V150H0Z" fill={c.fundo} />
      {LUGARES.map((em, i) => {
        const f = a.kit.formas?.[i]
        return f && <Forma key={i} f={f} cor={c[f.cor]} em={em} />
      })}
      <path d="M16 116H78M16 131H54" stroke={c.tinta} strokeWidth="8" strokeLinecap="round" />
    </svg>
  )
}

/** O que nasce da arte, em ação. parado = a pessoa pediu menos movimento. */
export interface TelaCriar {
  a: ArteAbertura
  parado: boolean
}
const Desenho = memo(function Desenho({ Tela, vez }: { Tela: ComponentType<TelaCriar>; vez: number }) {
  const [i, setI] = useState(0)
  const [parado] = useState(semMovimento)
  useEffect(() => {
    if (parado) return
    const t = setInterval(() => document.hidden || setI((x) => (x + 1) % ARTES_EXEMPLO.length), vez * 1000)
    return () => clearInterval(t)
  }, [parado, vez])
  const a = ARTES_EXEMPLO[i]
  return (
    <i className="abarte" aria-hidden="true">
      <span className="abtela" key={'t' + i}>
        <Tela a={a} parado={parado} />
      </span>
      <span className="abpapel" key={'p' + i}>
        <Papel a={a} />
      </span>
      <IconeIA />
    </i>
  )
})

/** Tela = o que nasce da arte; vez = quanto cada arte fica (s); children = o que ela vira. */
export function CartaoCriar({ Tela, vez, zivo, children, aoClicar }: { Tela: ComponentType<TelaCriar>; vez: number; zivo: IdDica; children: string; aoClicar: () => void }) {
  return (
    <button type="button" className="abia pr-api" data-zivo={zivo} onClick={aoClicar}>
      <span className="abdentro">
        <Desenho Tela={Tela} vez={vez} />
        <span>
          <b>Criar com Zivo IA</b>
          <small>{children}</small>
        </span>
      </span>
    </button>
  )
}
