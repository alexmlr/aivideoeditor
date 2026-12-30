// Onde a Zivo IA criaria um vídeo: o motor de vídeo ainda não existe (motoresIA.ts), e é isto que a pessoa lê no lugar.
import type { ReactNode } from 'react'
import { Traco } from './ControleVoz'
import { VIDEO_EM_BREVE } from './motoresIA'
import './videoEmBreve.css'

const IC_VIDEO = 'M5.5 6h8A2.5 2.5 0 0 1 16 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 3 15.5v-7A2.5 2.5 0 0 1 5.5 6zM16 10.5l5-3v9l-5-3z'

/** `children` diz o que dá para fazer agora; `aoImagem` leva até lá. */
export function VideoEmBreve({ children, aoImagem }: { children: ReactNode; aoImagem?: () => void }) {
  return (
    <div className="embreve pr-api" role="status">
      <span className="blic" aria-hidden="true">
        <Traco d={IC_VIDEO} />
      </span>
      <b>{VIDEO_EM_BREVE}</b>
      <p>{children}</p>
      {aoImagem && (
        <button type="button" className="mebt" onClick={aoImagem}>
          Criar uma imagem
        </button>
      )}
    </div>
  )
}
