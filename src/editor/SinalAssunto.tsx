// A bolinha de cada assunto no parecer do roteiro: cheia = falado; metade = só citado; vazia = faltou.
import type { ParecerTopico } from '../core/roteiroTopicos'
import './parecerRoteiro.css'

export function Sinal({ st }: { st: ParecerTopico['st'] }) {
  return (
    <svg className={'psinal ' + st} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="8.200" />
      {st === 'falou' && <path className="v" d="M6.200 10.300l2.700 2.700 5-5.600" />}
      {st === 'parte' && <path className="m" d="M10 4.400a5.600 5.600 0 0 0 0 11.200z" />}
    </svg>
  )
}
