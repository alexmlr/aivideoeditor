// Cartão de uma função (com IA ou grátis, no navegador) nas abas da coluna do meio: ícone, nome, selo, o que faz e os
// botões. Sem ação, fica "Em breve". O mesmo visual dos cartões do Motion com IA.
import type { ReactNode } from 'react'

export interface AcaoCartao {
  rotulo: string
  fazer?: () => void
  ok?: boolean
}

export const icone = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {d}
  </svg>
)

export function CartaoIA({ ico, nome, desc, tipo, api, acoes, dica }: { ico: ReactNode; nome: string; desc: string; tipo: 'ia' | 'local'; api?: string; acoes?: AcaoCartao[]; dica?: string }) {
  const breve = !acoes?.length
  return (
    <div className={'moiac ' + tipo + (breve ? ' breve' : '')}>
      <span className="moiaico">{ico}</span>
      <div className="moiatx">
        <div className="moiatit">
          <b>{nome}</b>
          <span className={'moiaselo ' + tipo}>{tipo === 'local' ? 'Grátis' : 'IA'}</span>
        </div>
        <p>{desc}</p>
        <div className="moiape">
          <small>{dica ?? (breve ? (api ? 'Usa ' + api + ' · em breve' : 'Roda no navegador · em breve') : api ? 'Usa ' + api : 'Roda no navegador')}</small>
          <span className="moiabts">
            {breve ? (
              <button type="button" className="moiabt" disabled>
                Em breve
              </button>
            ) : (
              acoes!.map((a) => (
                <button key={a.rotulo} type="button" className="moiabt" disabled={a.ok === false} onClick={a.fazer}>
                  {a.rotulo}
                </button>
              ))
            )}
          </span>
        </div>
      </div>
    </div>
  )
}
