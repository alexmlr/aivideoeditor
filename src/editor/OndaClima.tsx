// A onda de um clima da trilha: barras nas cores dele, que sobem e descem no andamento da música (escolhasIA.ts).
import type { CSSProperties } from 'react'
import { caraClima } from './escolhasIA'
import './ondaClima.css'

/** n = quantas barras. Ela se mexe dentro de um .toca. */
export function OndaClima({ clima, n = 14 }: { clima: string; n?: number }) {
  const c = caraClima(clima)
  if (!c) return null
  return (
    <span className="cronda" style={{ '--c1': c.cores[0], '--c2': c.cores[1], '--v': c.v + 's' } as CSSProperties} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ '--h': c.onda[Math.floor((i * c.onda.length) / n)], '--a': ((i * 0.37) % 1).toFixed(2) } as CSSProperties} />
      ))}
    </span>
  )
}
