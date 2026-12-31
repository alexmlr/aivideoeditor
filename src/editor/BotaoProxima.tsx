// O botão que leva à próxima etapa: o mesmo em todas (embaixo do roteiro). zivo = a etapa aonde ele leva, com a mesma dica que ela tem na lateral.
import type { IdDica } from './dicas'

export function BotaoProxima({ id, zivo, off, aoClicar, children }: { id: string; zivo: IdDica; off?: boolean; aoClicar: () => void; children: string }) {
  return (
    <button type="button" className="export" id={id} data-zivo={zivo} disabled={off} onClick={aoClicar}>
      {children}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12h13.5M13 6.5l5.5 5.5-5.5 5.5" />
      </svg>
    </button>
  )
}
