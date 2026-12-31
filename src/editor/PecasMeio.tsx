// Peças das abas da coluna do meio e do editor do motion: a escolha que desliza, o interruptor, a régua (o cartão inteiro é o
// controle, como no Tratamento da Voz), as cores e a lupa da busca.
import { useRef, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react'
import type { IdDica } from './dicas'
import { Traco } from './ControleVoz'
import { IconeIA } from './IconeIA'
import { comMarca, useMarca } from './marca'
import './abasMeio.css'

export interface OpcaoEscolha<T extends string> {
  id: T
  n: ReactNode
  /** Usa a IA: ganha a estrelinha (ou o ícone de d) e acende em roxo. */
  ia?: boolean
  /** O desenho do ícone. */
  d?: string
  /** Um ponto aceso ao lado do nome. */
  acesa?: boolean
  /** A largura dela perto das outras (1), para um nome bem maior ou bem menor caber sem apertar o resto. */
  peso?: number
  dica?: string
  /** A explicação do Zivo, com o mouse parado (no lugar da dica). */
  zivo?: IdDica
}

/** Opções lado a lado, com a pílula que desliza até a escolhida. */
export function Escolha<T extends string>({ opcoes, atual, escolher, rotulo }: { opcoes: OpcaoEscolha<T>[]; atual: T; escolher: (id: T) => void; rotulo: string }) {
  const i = Math.max(0, opcoes.findIndex((o) => o.id === atual))
  const pesos = opcoes.map((o) => o.peso ?? 1)
  const n = pesos.reduce((a, p) => a + p, 0)
  const medida = opcoes.some((o) => o.peso) && { '--c': pesos.map((p) => `minmax(0,${p}fr)`).join(' '), '--e': pesos.slice(0, i).reduce((a, p) => a + p, 0) / n, '--w': pesos[i] / n }
  return (
    <div className={'meseg' + (opcoes[i].ia ? ' ia' : '') + (medida ? ' medida' : '')} role="radiogroup" aria-label={rotulo} style={{ '--n': n, '--i': i, ...medida } as CSSProperties}>
      {opcoes.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === atual} title={o.zivo ? undefined : o.dica} data-zivo={o.zivo} onClick={() => escolher(o.id)}>
          {o.d ? <Traco d={o.d} /> : o.ia && <IconeIA />}
          <span>{o.n}</span>
          {o.acesa && <i />}
        </button>
      ))}
    </div>
  )
}

/** O título de um passo: o número, o nome e, na ponta, uma nota. */
export const Passo = ({ n, children, nota }: { n?: number; children: ReactNode; nota?: ReactNode }) => (
  <h3 className="miapasso">
    {n && <i aria-hidden="true">{n}</i>}
    {children}
    {nota && <small>{nota}</small>}
  </h3>
)

export function Chave({ on, mudar, rotulo, children }: { on: boolean; mudar: (on: boolean) => void; rotulo: string; children?: ReactNode }) {
  return (
    <button type="button" className={'mechave' + (on ? ' on' : '')} role="switch" aria-checked={on} aria-label={rotulo} title={rotulo} onClick={() => mudar(!on)}>
      {children && <span>{children}</span>}
      <i className="vzchave" aria-hidden="true" />
    </button>
  )
}

/** A busca: uma lupa que se abre na caixinha de texto. Esc apaga o que foi escrito e fecha. */
export function Lupa({ rotulo, valor, mudar }: { rotulo: string; valor: string; mudar: (v: string) => void }) {
  const [aberta, setAberta] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  const on = aberta || !!valor
  return (
    <div className={'poollupa' + (on ? ' aberta' : '')}>
      <button type="button" className="poollupabt" aria-label={rotulo} title="Buscar" aria-expanded={on} tabIndex={on ? -1 : 0} onClick={() => (setAberta(true), requestAnimationFrame(() => campo.current?.focus()))}>
        <Traco d="M17.5 11a6.5 6.5 0 1 1-13 0a6.5 6.5 0 0 1 13 0zM16 16l4 4" />
      </button>
      <input
        ref={campo}
        className="poolbusca"
        type="search"
        placeholder="Buscar…"
        aria-label={rotulo}
        tabIndex={on ? 0 : -1}
        value={valor}
        onChange={(e) => mudar(e.target.value)}
        onBlur={(e) => !e.currentTarget.value && setAberta(false)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          e.preventDefault()
          e.stopPropagation()
          mudar('')
          setAberta(false)
          e.currentTarget.blur()
        }}
      />
    </div>
  )
}

interface PropsRegua extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  /** O desenho do ícone. */
  d: string
  nome: ReactNode
  nota?: string
  txt: string
  v: number
  min: number
  max: number
  /** quente = enche em laranja (a temperatura da cor). */
  tom?: 'quente'
  mudar: (v: number) => void
}

/** Um valor numa faixa: arrastar em qualquer ponto do cartão muda. Com o mínimo negativo, enche do zero até o valor. */
export function Regua({ d, nome, nota, txt, v, min, max, tom, mudar, disabled, title, onPointerEnter, onPointerLeave, ...resto }: PropsRegua) {
  return (
    <label className={'meregua' + (min < 0 ? ' centro' : '') + (min < 0 && v < 0 ? ' menos' : '') + (tom ? ' ' + tom : '') + (disabled ? ' parada' : '')} style={{ '--n': Math.min(1, Math.max(0, (v - min) / (max - min))), ...(min < 0 && { '--z': -min / (max - min) }) } as CSSProperties} title={title} {...({ onPointerEnter, onPointerLeave } as object)}>
      <Traco d={d} />
      <span>
        {nome}
        {nota && <small>{nota}</small>}
      </span>
      <output>{txt}</output>
      <input type="range" min={min} max={max} value={v} disabled={disabled} aria-valuetext={txt} onChange={(e) => mudar(+e.target.value)} {...resto} />
    </label>
  )
}

export interface Amostra {
  c: string
  dica: string
  /** pad = a cor do estilo (metade cheia); nada = sem cor. */
  tipo?: 'pad' | 'nada'
}

/** As cores prontas e, no fim, a escolha livre. atual = a cor, ou 'pad' para a do estilo. */
export function Cores({ nome, amostras: prontas, atual, escolher, livre }: { nome: string; amostras: Amostra[]; atual: string; escolher: (a: Amostra) => void; livre: (c: string) => void }) {
  // (as da marca da pessoa vêm na frente)
  const marca = useMarca((s) => s.cores)
  const amostras: Amostra[] = comMarca(prontas, marca)
  return (
    <div className="mecor">
      <span>{nome}</span>
      <div role="radiogroup" aria-label={'Cor: ' + nome}>
        {amostras.map((a) => (
          <button key={a.tipo || a.c} type="button" role="radio" aria-checked={atual === (a.tipo === 'pad' ? 'pad' : a.c)} className={a.tipo} title={a.dica} aria-label={a.dica} style={{ '--c': a.c } as CSSProperties} onClick={() => escolher(a)} />
        ))}
        <label title="Outra cor" className={atual === 'pad' || amostras.some((a) => a.c === atual) ? undefined : 'on'}>
          <input type="color" aria-label={nome + ': outra cor'} value={/^#[0-9a-f]{6}$/i.test(atual) ? atual : '#ffffff'} onChange={(e) => livre(e.target.value)} />
        </label>
      </div>
    </div>
  )
}
