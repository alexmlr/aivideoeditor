// Peças das abas de "Prepare a publicação" (JanelaPublicar.tsx).
import type { ReactNode } from 'react'
import { temPastas } from '../exportar/pasta'
import { temDownloads } from '../exportar/saida'
import { destinoAgora, irParaDownloads, trocarPasta, useDestino, useOnde } from './ondeSalvar'
import './publicacao.css'

/** As escolhas de uma aba, com o que faz acontecer preso embaixo. */
export function Escolhas({ className = '', children, pe }: { className?: string; children: ReactNode; pe: ReactNode }) {
  return (
    <section className={'bloco jplado ' + className}>
      <div className="jprol">{children}</div>
      <footer className="vzacao">{pe}</footer>
    </section>
  )
}
/** Um grupo de escolhas, com o nome em cima. */
export function Grupo({ nome, nota, children }: { nome: string; nota?: ReactNode; children: ReactNode }) {
  return (
    <div className="jpgr" role="group" aria-label={nome}>
      <h3>
        {nome}
        {nota && <small>{nota}</small>}
      </h3>
      {children}
    </div>
  )
}
/** Para onde vão os arquivos, com a troca do lado: os Downloads ou a pasta do projeto. */
export function OndeVai() {
  const destino = useDestino()
  const { pasta, erro } = useOnde()
  return (
    <p className="jpnota">
      {erro || (
        <>
          Salvar em <b title={destino?.name}>{destino ? destino.name : 'Downloads'}</b>
        </>
      )}
      {destino && temDownloads() ? (
        <button type="button" className="vzlink" onClick={() => irParaDownloads(true)}>
          Usar os Downloads
        </button>
      ) : (
        temPastas() && (
          <button type="button" className="vzlink" onClick={() => (pasta ? irParaDownloads(false) : void trocarPasta())}>
            {pasta ? 'Usar a pasta ' + pasta.name : 'Trocar'}
          </button>
        )
      )}
    </p>
  )
}
OndeVai.agora = destinoAgora
