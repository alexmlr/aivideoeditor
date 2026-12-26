// O botão que leva à próxima etapa: o mesmo em todas (embaixo do roteiro).
export function BotaoProxima({ id, off, aoClicar, children }: { id: string; off?: boolean; aoClicar: () => void; children: string }) {
  return (
    <button type="button" className="export" id={id} disabled={off} onClick={aoClicar}>
      {children}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12h13.5M13 6.5l5.5 5.5-5.5 5.5" />
      </svg>
    </button>
  )
}
