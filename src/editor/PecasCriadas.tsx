// O lado das janelas do que a Zivo IA criou (os templates, em JanelaCriacoes.tsx, e as aberturas feitas da arte, em JanelaArtes.tsx): o nome, o que se
// faz com ele e o pedido de variações.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { FichaKit } from '../core/kits'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import type { Quantos } from './criacaoKit'
import { CustoEstimado } from './CustoEstimado'
import { somar, type Parte } from './estimativaIA'
import { IC_CERTO } from './iconesEdicao'
import { CoresEmLinha, Quantidade } from './PecasCriar'
import './escolhasEdicao.css'
import './criarTemplate.css'

const IC_LIXO = 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 11v5M13.5 11v5'
export const IC_LAPIS = 'M4.5 19.5l.9-4L15.9 5a1.9 1.9 0 0 1 2.7 0l.4.4a1.9 1.9 0 0 1 0 2.7L8.5 18.6zM14.2 6.7l3.1 3.1'

interface PropsFicha {
  k: FichaKit
  rotulo: string
  /** O que o botão principal diz. */
  usar: string
  aoUsar: () => void
  nomear: (n: string) => void
  excluir: () => void
  /** Por que ele não pode sair agora. */
  preso?: string
  /** Ao lado do "Excluir". */
  children?: ReactNode
}
/** O nome (que se muda ali mesmo), a descrição, as cores e o que fazer com ele. */
export function Ficha({ k, rotulo, usar, aoUsar, nomear, excluir, preso, children }: PropsFicha) {
  const [n, setN] = useState(k.n)
  const [certeza, setCerteza] = useState(false)
  useEffect(() => {
    if (!certeza) return
    const t = setTimeout(() => setCerteza(false), 4000)
    return () => clearTimeout(t)
  }, [certeza])
  const pronto = (escrito: string) => {
    const v = escrito.trim()
    if (v && v !== k.n) nomear(v)
    setN(v || k.n)
  }
  const { fundo, tinta, destaque, destaque2, extra } = k.cores
  return (
    <section className="cwficha" aria-label={rotulo}>
      <label className="cwnome" title="Mudar o nome">
        <input type="text" maxLength={28} aria-label="Nome" value={n} onChange={(e) => setN(e.target.value)} onBlur={(e) => pronto(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        <Traco d={IC_LAPIS} />
      </label>
      {k.desc && <p>{k.desc}</p>}
      <div className="cwde">
        <CoresEmLinha cores={[fundo, tinta, destaque, destaque2, extra]} />
        {k.de && <small title={'Criado a partir de ' + k.de}>de {k.de}</small>}
      </div>
      <button type="button" className="vzgrad local" onClick={aoUsar}>
        <Traco d={IC_CERTO} />
        <span>{usar}</span>
      </button>
      <div className="cwbts">
        {children}
        <button type="button" className={'mebt apaga' + (certeza ? ' certeza' : '')} disabled={!!preso} title={preso} onClick={() => (certeza ? excluir() : setCerteza(true))}>
          <Traco d={IC_LIXO} />
          {certeza ? 'Clique de novo' : 'Excluir'}
        </button>
      </div>
    </section>
  )
}

export interface PedidoVariar<M extends string> {
  mudar: M[]
  livre: string
  quantos: Quantos
}
interface PropsVariar<M extends string> {
  mudancas: readonly { id: M; n: string }[]
  custo: (v: PedidoVariar<M>) => Parte
  criar: (v: PedidoVariar<M>) => void
  erro: string
  /** O andamento do pedido (0 a 1); null = parado. */
  pct: number | null
  parado: boolean
}
/** Outros a partir deste: o que mudar e quantos. */
export function Variar<M extends string>({ mudancas, custo, criar, erro, pct, parado }: PropsVariar<M>) {
  const [v, setV] = useState<PedidoVariar<M>>({ mudar: [], livre: '', quantos: 2 })
  const est = useMemo(() => somar(custo(v)), [custo, v])
  const { mudar, livre, quantos } = v
  return (
    <section className="cwvaria" aria-label="Criar variações">
      <h3>Criar variações</h3>
      <div className="cwmuda" role="group" aria-label="O que mudar">
        {mudancas.map((m) => (
          <button key={m.id} type="button" className="espil" aria-pressed={mudar.includes(m.id)} disabled={parado} onClick={() => setV({ ...v, mudar: mudar.includes(m.id) ? mudar.filter((x) => x !== m.id) : [...mudar, m.id] })}>
            {m.n}
          </button>
        ))}
      </div>
      <label className="espede">
        <Traco d={IC_LAPIS} />
        <input type="text" maxLength={300} aria-label="O que mais mudar" placeholder="Ou conte o que mudar" disabled={parado} value={livre} onChange={(e) => setV({ ...v, livre: e.target.value })} />
      </label>
      <Quantidade nome="Quantas" rotulo="Quantas variações" n={quantos} mudar={(q) => setV({ ...v, quantos: q })} parado={parado} />
      <div className="vzacao">
        {erro && (
          <p className="vzerro" role="alert">
            {erro}
          </p>
        )}
        <BotaoIA pct={pct} off={parado} aoClicar={() => criar(v)}>
          {pct != null ? 'Criando… ' + Math.round(pct * 100) + '%' : 'Criar ' + (quantos === 1 ? 'uma variação' : quantos + ' variações')}
        </BotaoIA>
        {pct == null && <CustoEstimado est={est} rotulo="Custo estimado" />}
      </div>
    </section>
  )
}
