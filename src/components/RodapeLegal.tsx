import { Link } from 'react-router-dom'
import { DOCUMENTOS } from '../lib/legal'

/** Os links dos textos legais, no pé das telas sem login. */
export function RodapeLegal() {
  return (
    <nav className="rodape-legal" aria-label="Textos legais">
      {DOCUMENTOS.map((d) => <Link key={d.tipo} to={d.rota}>{d.nome}</Link>)}
    </nav>
  )
}
