// O botão principal de uma tarefa: enquanto ela corre, ele se enche com o andamento e a luz dá a volta nele. Roxo com a estrelinha
// (BotaoIA) = chama a IA, com o preço dela dentro do botão; azul (BotaoLocal) = roda no computador do usuário.
import type { ReactNode } from 'react'
import { Traco } from './ControleVoz'
import { FaltaCredito, Preco } from './Creditos'
import type { IdDica } from './dicas'
import type { Estimativa } from './estimativaIA'
import { IconeIA } from './IconeIA'

interface Props {
  /** O andamento (0 a 1); null = parado. */
  pct: number | null
  off?: boolean
  aoClicar: () => void
  id?: string
  /** A explicação do Zivo, com o mouse parado. */
  zivo?: IdDica
  /** É o próximo passo: o botão pulsa devagar. */
  chama?: boolean
  children: ReactNode
}

function Botao({ pct, off, aoClicar, id, zivo, chama, children, icone, local, est }: Props & { icone: ReactNode; local?: boolean; est?: Estimativa | null }) {
  const indo = pct != null
  return (
    <button type="button" id={id} data-zivo={zivo} className={'vzgrad' + (local ? ' local' : '') + (indo ? ' indo anelvivo ' + (local ? 'pr-local' : 'pr-api') : chama ? ' proxpasso' : '')} disabled={off || indo} aria-busy={indo} onClick={aoClicar}>
      {indo && <i style={{ width: pct * 100 + '%' }} aria-hidden="true" />}
      {icone}
      <span>{children}</span>
      {/* (já começou: o preço sai, e fica o andamento) */}
      {!indo && <Preco est={est} quieto={!!zivo} />}
    </button>
  )
}

/** est = o que a ação deve custar (null = nada, ou ainda não se sabe). */
export const BotaoIA = (p: Props & { est: Estimativa | null | undefined }) => (
  <>
    <Botao {...p} icone={<IconeIA />} />
    {p.pct == null && <FaltaCredito est={p.est} />}
  </>
)
export const BotaoLocal = ({ d, ...p }: Props & { d: string }) => <Botao {...p} icone={<Traco d={d} />} local />
