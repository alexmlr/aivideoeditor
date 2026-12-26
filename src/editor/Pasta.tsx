// O desenho das pastas de Minhas mídias: o corpo no azul da logo (roxo na "Geradas com IA") e, saindo dele, as miniaturas do que
// tem dentro. Ela se abre quando o mouse passa por cima e quando algo é arrastado para ela (pool.css).
import { IconeIA } from './IconeIA'

export function Pasta({ fotos = [], n = 0, ia }: { fotos?: string[]; n?: number; ia?: boolean }) {
  return (
    <span className={'pasta' + (ia ? ' ia' : '')} aria-hidden="true">
      <svg viewBox="0 0 100 68" preserveAspectRatio="none">
        <path d="M0 9.5C0 4.5 3.2 2 8 2h22c3.4 0 5.6 1 7.7 3.3L41 8.8c1 1 2 1.4 3.6 1.4H92c5 0 8 3 8 8V60c0 5-3 8-8 8H8c-5 0-8-3-8-8z" />
      </svg>
      {fotos.map((f, i) => (
        <img key={i} src={f} alt="" draggable={false} decoding="async" />
      ))}
      <span>
        {ia && <IconeIA />}
        {n > 0 && <b>{n}</b>}
      </span>
    </span>
  )
}
