// As etapas do editor: o nome, o ícone de vidro da lateral (IconesVidro.tsx), o de traço, para os lugares pequenos (24 × 24, em dois tons da
// mesma cor), e onde fica cada uma.
import type { ReactNode } from 'react'
import type { IdVidro } from './IconesVidro'

export type Etapa = 'up' | 'cut' | 'au' | 'ed' | 'mo' | 'ex'

/** O segundo tom do ícone. */
const luz = { fill: 'currentColor', fillOpacity: 0.24, stroke: 'none' } as const
const cheio = { fill: 'currentColor', stroke: 'none' } as const
const QUADRO = 'M3.4 8.4a3 3 0 0 1 3-3h11.2a3 3 0 0 1 3 3v7.2a3 3 0 0 1-3 3H6.4a3 3 0 0 1-3-3z'

export const ETAPAS: { id: Etapa; nome: string; rota: string; k: IdVidro; ico: ReactNode }[] = [
  {
    // o vídeo que entra
    id: 'up', nome: 'Upload do vídeo', rota: '/editor', k: 'etUpload',
    ico: (
      <>
        <path d={QUADRO} {...luz} />
        <path d={QUADRO} />
        <path d="M12 15.2V9.1M9.1 11.7L12 8.8l2.9 2.9" />
      </>
    ),
  },
  {
    id: 'cut', nome: 'Decupagem', rota: '/cortes', k: 'etCortes',
    ico: (
      <>
        <path d="M6.3 4.2a2.9 2.9 0 1 1 0 5.8 2.9 2.9 0 0 1 0-5.8zM6.3 14a2.9 2.9 0 1 1 0 5.8 2.9 2.9 0 0 1 0-5.8z" {...luz} />
        <path d="M6.3 4.2a2.9 2.9 0 1 1 0 5.8 2.9 2.9 0 0 1 0-5.8zM6.3 14a2.9 2.9 0 1 1 0 5.8 2.9 2.9 0 0 1 0-5.8zM8.7 8.8L20.4 17M8.7 15.2L20.4 7" />
      </>
    ),
  },
  {
    id: 'au', nome: 'Tratamento da Voz', rota: '/audio', k: 'etAudio',
    // um microfone de podcast
    ico: (
      <>
        <path d="M12 2.8a3.3 3.3 0 0 1 3.3 3.3v4.6a3.3 3.3 0 0 1-6.6 0V6.1A3.3 3.3 0 0 1 12 2.8z" {...luz} />
        <path d="M12 2.8a3.3 3.3 0 0 1 3.3 3.3v4.6a3.3 3.3 0 0 1-6.6 0V6.1A3.3 3.3 0 0 1 12 2.8zM5.7 10.6a6.3 6.3 0 0 0 12.6 0M12 16.9v4M8.4 20.9h7.2" />
        <path d="M2.6 7.2v3.6M21.4 7.2v3.6" opacity=".5" />
      </>
    ),
  },
  {
    // uma imagem com o brilho do motion
    id: 'ed', nome: 'Mídias, Trilha Sonora, Efeitos e Motion', rota: '/inserts', k: 'etMidias',
    ico: (
      <>
        <path d="M11.6 5.4H6.4a3 3 0 0 0-3 3v8.2a3 3 0 0 0 3 3h10.4a3 3 0 0 0 3-3v-4a7.6 7.6 0 0 1-8.2-7.2z" {...luz} />
        <path d="M11.6 5.4H6.4a3 3 0 0 0-3 3v8.2a3 3 0 0 0 3 3h10.4a3 3 0 0 0 3-3v-4M3.8 16.4l3.7-3.7a2 2 0 0 1 2.8 0l6.4 6.4" />
        <path d="M17.8 2.4c.5 2.9 1.5 3.9 4.4 4.4-2.9.5-3.9 1.5-4.4 4.4-.5-2.9-1.5-3.9-4.4-4.4 2.9-.5 3.9-1.5 4.4-4.4z" {...cheio} />
      </>
    ),
  },
  {
    // o vídeo que sai pronto
    id: 'ex', nome: 'Finalização', rota: '/exportacao', k: 'etFinal',
    ico: (
      <>
        <path d="M12 3.4a8.6 8.6 0 1 1 0 17.2 8.6 8.6 0 0 1 0-17.2z" {...luz} />
        <path d="M20.5 10.7A8.6 8.6 0 1 0 12 20.6" />
        <path d="M10 8.9v6.2a.5.5 0 0 0 .8.4l4.5-3.1a.5.5 0 0 0 0-.8l-4.5-3.1a.5.5 0 0 0-.8.4z" {...cheio} />
        <path d="M15.4 18.2l2.1 2.1 3.9-4.3" />
      </>
    ),
  },
]
export const CHECK = 'M5.5 12.6l4.3 4.2L18.6 7.6'
