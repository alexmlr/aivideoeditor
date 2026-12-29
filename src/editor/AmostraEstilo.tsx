// A mesma paisagem desenhada em cada estilo do "Gerar mídias com Zivo IA": mostra o resultado de cada um sem precisar ler.
import type { ReactNode } from 'react'

/** Os estilos das imagens e dos vídeos criados com IA (o pedido de cada um está nas funções do servidor). */
export const ESTILOS_MIDIA = [
  { id: 'realista', n: 'Realista', nome: 'Foto realista' },
  { id: 'cinematografico', n: 'Cinema', nome: 'Cinematográfico' },
  { id: 'ilustracao', n: 'Ilustração', nome: 'Ilustração' },
  { id: '3d', n: '3D', nome: '3D' },
  { id: 'minimalista', n: 'Minimalista', nome: 'Minimalista' },
  { id: 'aquarela', n: 'Aquarela', nome: 'Aquarela' },
]

const DESENHOS: Record<string, ReactNode> = {
  realista: (
    <>
      <linearGradient id="ge-r1" x2="0" y2="1">
        <stop stopColor="#6ea6da" />
        <stop offset=".6" stopColor="#f4cda6" />
        <stop offset="1" stopColor="#f8e6cf" />
      </linearGradient>
      <radialGradient id="ge-r2">
        <stop stopColor="#fffaf0" />
        <stop offset=".22" stopColor="#ffe9b8" />
        <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="ge-r3" x2="0" y2="1">
        <stop stopColor="#6d7f9f" />
        <stop offset="1" stopColor="#c3b6b9" />
      </linearGradient>
      <linearGradient id="ge-r4" x2="0" y2="1">
        <stop stopColor="#4c6b57" />
        <stop offset="1" stopColor="#18271f" />
      </linearGradient>
      <path d="M0 0h160v90H0z" fill="url(#ge-r1)" />
      <circle cx="112" cy="33" r="34" fill="url(#ge-r2)" />
      <path d="M0 60l26-23 13 10 25-27 23 25 16-12 27 24 30-13v46H0z" fill="url(#ge-r3)" />
      <path d="M64 20l23 25-9 3-8-9-7 6-9-5z" fill="#fff" opacity=".55" />
      <path d="M0 70c22-13 44-13 66-4s58 9 94-9v33H0z" fill="url(#ge-r4)" />
    </>
  ),
  cinematografico: (
    <>
      <linearGradient id="ge-c1" x2="0" y2="1">
        <stop stopColor="#062531" />
        <stop offset=".5" stopColor="#1c6a72" />
        <stop offset="1" stopColor="#f08536" />
      </linearGradient>
      <radialGradient id="ge-c2">
        <stop stopColor="#fff0cf" />
        <stop offset=".35" stopColor="#ffb765" />
        <stop offset="1" stopColor="#ff8a3c" stopOpacity="0" />
      </radialGradient>
      <path d="M0 0h160v90H0z" fill="url(#ge-c1)" />
      <circle cx="80" cy="60" r="34" fill="url(#ge-c2)" />
      <path d="M0 62l30-16 20 11 22-9 28 14 26-15 34 17v26H0z" fill="#07202a" />
      <path d="M76 66v-9l2-2v-4a2.5 2.5 0 1 1 4 0v4l2 2v9z" fill="#02090d" />
      <path d="M0 0h160v12H0zM0 78h160v12H0z" fill="#030509" />
    </>
  ),
  ilustracao: (
    <g stroke="#1d1b45" strokeWidth="2.6" strokeLinejoin="round">
      <path d="M-4-4h168v98H-4z" fill="#ffd7a1" />
      <circle cx="114" cy="30" r="15" fill="#ff6a4d" />
      <path d="M-4 70l34-34 15 15 27-33 30 34 14-12 48 34v24H-4z" fill="#4a69e8" />
      <path d="M72 18l15 17-8 4-7-6-8 7-7-4z" fill="#fff" />
      <path d="M-4 76c28-14 52-12 76-5s58 7 92-8v31H-4z" fill="#2bb58c" />
    </g>
  ),
  '3d': (
    <>
      <linearGradient id="ge-t1" x2="0" y2="1">
        <stop stopColor="#d9cfff" />
        <stop offset="1" stopColor="#8d7af2" />
      </linearGradient>
      <radialGradient id="ge-t2" cx=".35" cy=".3" r=".8">
        <stop stopColor="#fff6e0" />
        <stop offset=".35" stopColor="#ffb25e" />
        <stop offset="1" stopColor="#d9486f" />
      </radialGradient>
      <linearGradient id="ge-t3" x1="0" x2="1" y2="1">
        <stop stopColor="#7fd8ff" />
        <stop offset="1" stopColor="#2f86ea" />
      </linearGradient>
      <path d="M0 0h160v90H0z" fill="url(#ge-t1)" />
      <ellipse cx="60" cy="74" rx="32" ry="6" fill="#4a37b0" opacity=".45" />
      <ellipse cx="114" cy="74" rx="24" ry="5" fill="#4a37b0" opacity=".4" />
      <path d="M60 18l28 15v26L60 74 32 59V33z" fill="#1f5fc4" />
      <path d="M60 18l28 15-28 15-28-15z" fill="#a9e6ff" />
      <path d="M32 33l28 15v26L32 59z" fill="url(#ge-t3)" />
      <circle cx="114" cy="53" r="20" fill="url(#ge-t2)" />
    </>
  ),
  minimalista: (
    <>
      <path d="M0 0h160v90H0z" fill="#f2efe8" />
      <circle cx="106" cy="34" r="12" fill="#ef6f51" />
      <path d="M20 66h120M40 66l26-30 26 30" fill="none" stroke="#24222f" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  aquarela: (
    <>
      <filter id="ge-a1" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="3" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="11" />
        <feGaussianBlur stdDeviation=".7" />
      </filter>
      <path d="M0 0h160v90H0z" fill="#fbf6ec" />
      <g filter="url(#ge-a1)" style={{ mixBlendMode: 'multiply' }}>
        <path d="M8 6h140v34c-40 12-92 10-140-2z" fill="#9ed3ee" opacity=".6" />
        <circle cx="112" cy="30" r="15" fill="#ffb25c" opacity=".85" />
        <path d="M6 64l34-30 16 12 24-26 32 32 16-9 26 21z" fill="#7d8fd0" opacity=".7" />
        <path d="M4 70c36-13 104-13 152-4l-2 16H8z" fill="#5fb58a" opacity=".75" />
        <path d="M20 74c26-5 70-6 112 0l-6 8H28z" fill="#2f8a6a" opacity=".5" />
      </g>
    </>
  ),
}

export function AmostraEstilo({ id }: { id: string }) {
  return (
    <svg className="geamostra" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {DESENHOS[id]}
    </svg>
  )
}
