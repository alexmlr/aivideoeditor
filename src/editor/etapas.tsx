// As etapas do editor: o nome, o ícone de linha (24 × 24, no traço dos do Tratamento de áudio) e onde fica cada uma.
import type { ReactNode } from 'react'

export type Etapa = 'up' | 'cut' | 'au' | 'ed' | 'mo' | 'ex'

export const ETAPAS: { id: Etapa; nome: string; rota: string; ico: ReactNode }[] = [
  {
    id: 'up', nome: 'Upload do vídeo', rota: '/editor',
    ico: <path d="M12 15.5V4.4M7.7 8.6L12 4.3l4.3 4.3M4.5 14.6v3a2.4 2.4 0 0 0 2.4 2.4h10.2a2.4 2.4 0 0 0 2.4-2.4v-3" />,
  },
  {
    id: 'cut', nome: 'Decupagem', rota: '/cortes',
    ico: <path d="M6.6 14.9a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4zM17.4 14.9a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4zM8.3 15.5L16.9 3.9M15.7 15.5L7.1 3.9" />,
  },
  { id: 'au', nome: 'Tratamento de Áudio', rota: '/audio', ico: <path d="M4 10.2v3.6M8 6.8v10.4M12 3.8v16.4M16 7.8v8.4M20 10.2v3.6" /> },
  {
    id: 'ed', nome: 'Mídias e Motion Graphics', rota: '/inserts',
    // uma imagem com o brilho do motion
    ico: <path d="M13 5H6.4A2.4 2.4 0 0 0 4 7.4v9.2A2.4 2.4 0 0 0 6.4 19h10.2a2.4 2.4 0 0 0 2.4-2.4V12M4.4 16.6l4-3.9 5.2 6.2M12.4 15.6l2-1.9 4.4 4M18.3 3l1 2.7 2.7 1-2.7 1-1 2.7-1-2.7-2.7-1 2.7-1z" />,
  },
  // o vídeo que sai pronto
  { id: 'ex', nome: 'Finalização', rota: '/exportacao', ico: <path d="M14 4.3h5.7V10M19.3 4.7l-7.6 7.6M17.6 13.6v3.6a2.4 2.4 0 0 1-2.4 2.4H6.9a2.4 2.4 0 0 1-2.4-2.4V8.9a2.4 2.4 0 0 1 2.4-2.4h3.6" /> },
]
export const CHECK = 'M5.5 12.6l4.3 4.2L18.6 7.6'
