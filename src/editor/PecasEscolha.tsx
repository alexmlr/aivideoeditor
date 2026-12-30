// Peças das galerias de "Editar o vídeo todo com Zivo IA": o selo do cartão marcado e um campo da barra de baixo.
import type { ReactNode } from 'react'
import { Traco } from './ControleVoz'
import { IconeIA } from './IconeIA'
import { IC_CERTO } from './iconesEdicao'

export interface Cartoes {
  atual: string
  escolher: (v: string) => void
  /** O que a IA tinha escolhido. */
  daIA?: string
}
/** O canto do cartão: marcado, ou o que a IA tinha escolhido. */
export const Selo = ({ v, daIA }: { v: string; daIA?: string }) =>
  v === daIA ? (
    <em className="esselo ia" title="A escolha da Zivo IA">
      <IconeIA />
    </em>
  ) : (
    <em className="esselo">
      <Traco d={IC_CERTO} />
    </em>
  )
export const Campo = ({ nome, children }: { nome: string; children: ReactNode }) => (
  <div className="escampo">
    <span>{nome}</span>
    {children}
  </div>
)
