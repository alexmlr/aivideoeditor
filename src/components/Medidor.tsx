// Mostrador em arco aberto (270°, aberto embaixo) da porcentagem de créditos restantes.
import { useId } from 'react'

const R = 9
const CIRC = 2 * Math.PI * R
const ARCO = CIRC * 0.75

export function Medidor({ pct, tam = 36, comTexto = true, className = '' }: {
  /** 0 a 100, ou null quando ainda não há saldo. */
  pct: number | null
  tam?: number
  comTexto?: boolean
  className?: string
}) {
  const id = useId().replace(/:/g, '')
  const cheio = pct == null ? 0 : (ARCO * pct) / 100
  return (
    <span className={'medidor ' + className} style={{ width: tam, height: tam }}>
      <svg viewBox="0 0 24 24" width={tam} height={tam} aria-hidden="true">
        <defs>
          <linearGradient id={'g' + id} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#8c6cf0" />
            <stop offset=".6" stopColor="#6fb3f0" />
            <stop offset="1" stopColor="#e98bbe" />
          </linearGradient>
        </defs>
        <circle cx="12" cy="12" r={R} fill="none" stroke="var(--trilha)" strokeWidth="2.4" strokeLinecap="round"
          strokeDasharray={`${ARCO} ${CIRC}`} transform="rotate(135 12 12)" />
        {cheio > 0 && (
          <circle cx="12" cy="12" r={R} fill="none" stroke={`url(#g${id})`} strokeWidth="2.4" strokeLinecap="round"
            strokeDasharray={`${cheio} ${CIRC}`} transform="rotate(135 12 12)" />
        )}
      </svg>
      {comTexto && <b>{pct == null ? '–' : pct + '%'}</b>}
    </span>
  )
}
