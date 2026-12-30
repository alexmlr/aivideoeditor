import { Fragment } from 'react'
import { blocos } from '../lib/textoLegal'

/** **negrito** dentro de uma linha. */
const linha = (t: string) => t.split('**').map((p, i) => (i % 2 ? <b key={i}>{p}</b> : <Fragment key={i}>{p}</Fragment>))

export function TextoLegal({ texto }: { texto: string }) {
  return (
    <div className="legal-texto">
      {blocos(texto).map((b, i) => (b.t === 'ul' ? <ul key={i}>{b.itens.map((x, j) => <li key={j}>{linha(x)}</li>)}</ul> : <b.t key={i}>{linha(b.texto)}</b.t>))}
    </div>
  )
}
