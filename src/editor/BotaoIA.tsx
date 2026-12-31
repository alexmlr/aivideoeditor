// O botão principal de uma tarefa: enquanto ela corre, ele se enche com o andamento e a luz dá a volta nele. Roxo com a estrelinha
// (BotaoIA) = chama a IA; azul (BotaoLocal) = roda no computador do usuário.
import type { ReactNode } from 'react'
import { Traco } from './ControleVoz'
import type { IdDica } from './dicas'
import { IconeIA } from './IconeIA'

interface Props {
  /** O andamento (0 a 1); null = parado. */
  pct: number | null
  off?: boolean
  aoClicar: () => void
  id?: string
  /** A explicação do Zivo, com o mouse parado. */
  zivo?: IdDica
  children: ReactNode
}

function Botao({ pct, off, aoClicar, id, zivo, children, icone, local }: Props & { icone: ReactNode; local?: boolean }) {
  const indo = pct != null
  return (
    <button type="button" id={id} data-zivo={zivo} className={'vzgrad' + (local ? ' local' : '') + (indo ? ' indo anelvivo ' + (local ? 'pr-local' : 'pr-api') : '')} disabled={off || indo} aria-busy={indo} onClick={aoClicar}>
      {indo && <i style={{ width: pct * 100 + '%' }} aria-hidden="true" />}
      {icone}
      <span>{children}</span>
    </button>
  )
}

export const BotaoIA = (p: Props) => <Botao {...p} icone={<IconeIA />} />
export const BotaoLocal = ({ d, ...p }: Props & { d: string }) => <Botao {...p} icone={<Traco d={d} />} local />
