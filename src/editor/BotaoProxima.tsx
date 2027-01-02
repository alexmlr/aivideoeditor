// O botão que leva à próxima etapa: o mesmo em todas (embaixo do roteiro), no verde que só ele usa (--grad-avanca) e sempre "Ir para …". zivo = a etapa
// aonde ele leva, com a mesma dica que ela tem na lateral. chama = é o próximo passo: ele pulsa devagar.
import type { IdDica } from './dicas'

interface Props {
  id?: string
  zivo: IdDica
  off?: boolean
  chama?: boolean
  aoClicar: () => void
  children: string
}

export function BotaoProxima({ id, zivo, off, chama, aoClicar, children }: Props) {
  return (
    <button type="button" className={'export' + (chama ? ' proxpasso' : '')} id={id} data-zivo={zivo} disabled={off} onClick={aoClicar}>
      {children}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12h13.5M13 6.5l5.5 5.5-5.5 5.5" />
      </svg>
    </button>
  )
}
