// A mesma capa desenhada em cada estilo da "Miniatura do vídeo": uma pessoa e duas linhas de texto. Mostra o jeito de cada um
// sem precisar ler.
import type { ReactNode } from 'react'
import type { EstiloMini } from './miniatura'

const CORPO = 'M82 92c1-23 14-35 34-35s33 12 34 35z'
const CABELO = 'M100 40c-2-13 5-22 16-22s18 9 16 22c-3-7-8-10-16-10s-13 3-16 10z'

const pessoa = (pele: string, cabelo: string, roupa: string) => (
  <>
    <path d={CORPO} fill={roupa} />
    <circle cx="116" cy="40" r="15" fill={pele} />
    <path d={CABELO} fill={cabelo} />
  </>
)

const DESENHOS: Record<EstiloMini, ReactNode> = {
  impacto: (
    <>
      <linearGradient id="cp-i" x2="1" y2="1">
        <stop stopColor="#ff2f43" />
        <stop offset="1" stopColor="#ffa01e" />
      </linearGradient>
      <path d="M0 0h160v90H0z" fill="url(#cp-i)" />
      <path d="M116 45L-10-14v26zM116 45L30-20h34zM116 45L112-20h32zM116 45L180-12v30zM116 45L180 60v34zM116 45L-10 44v30zM116 45L20 104h44z" fill="#fff" opacity=".17" />
      <g stroke="#fff" strokeWidth="7" strokeLinejoin="round">
        {pessoa('#fff', '#fff', '#fff')}
      </g>
      {pessoa('#f0b58c', '#2b1a30', '#1f2f8c')}
      <g transform="rotate(-5 40 45)" fill="#ffe24a" stroke="#160b12" strokeWidth="3.4" strokeLinejoin="round">
        <rect x="7" y="22" width="67" height="19" rx="3" />
        <rect x="7" y="47" width="52" height="19" rx="3" />
      </g>
    </>
  ),
  limpo: (
    <>
      <path d="M0 0h160v90H0z" fill="#e9eef7" />
      <circle cx="116" cy="50" r="42" fill="#fff" />
      {pessoa('#e6b592', '#453730', '#2d63e2')}
      <g fill="#18233d">
        <rect x="14" y="29" width="54" height="8" rx="4" />
        <rect x="14" y="43" width="40" height="8" rx="4" />
      </g>
      <rect x="14" y="60" width="26" height="4" rx="2" fill="#2d63e2" />
    </>
  ),
  dramatico: (
    <>
      <radialGradient id="cp-d1" cx=".84" cy=".26" r=".7">
        <stop stopColor="#e8792c" />
        <stop offset=".45" stopColor="#5b2413" />
        <stop offset="1" stopColor="#09080f" />
      </radialGradient>
      <linearGradient id="cp-d2">
        <stop stopColor="#1a1119" />
        <stop offset=".62" stopColor="#7a4632" />
        <stop offset="1" stopColor="#ffc793" />
      </linearGradient>
      <linearGradient id="cp-d3">
        <stop stopColor="#0c0a12" />
        <stop offset=".75" stopColor="#17121c" />
        <stop offset="1" stopColor="#b5602f" />
      </linearGradient>
      <path d="M0 0h160v90H0z" fill="url(#cp-d1)" />
      {pessoa('url(#cp-d2)', '#08070c', 'url(#cp-d3)')}
      <g fill="#fff">
        <rect x="13" y="27" width="52" height="13" rx="1.5" />
        <rect x="13" y="45" width="38" height="13" rx="1.5" />
      </g>
      <rect x="13" y="66" width="22" height="3" rx="1.5" fill="#ff6a34" />
    </>
  ),
  vibrante: (
    <>
      <linearGradient id="cp-v" x2="1" y2="1">
        <stop stopColor="#6d2bff" />
        <stop offset=".55" stopColor="#ff3fa4" />
        <stop offset="1" stopColor="#ffb22e" />
      </linearGradient>
      <path d="M0 0h160v90H0z" fill="url(#cp-v)" />
      <circle cx="22" cy="10" r="19" fill="#2fe0ff" />
      <circle cx="150" cy="16" r="9" fill="#ffe24a" />
      <path d="M2 78l9-8 9 8 9-8 9 8 9-8 9 8" fill="none" stroke="#ffe24a" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="116" cy="50" r="37" fill="#4a16c9" />
      {pessoa('#ffc79d', '#2a0a4a', '#2fe0ff')}
      <rect x="12" y="27" width="60" height="17" rx="8.5" fill="#fff" />
      <rect x="12" y="48" width="42" height="15" rx="7.5" fill="#ffe24a" />
    </>
  ),
  minimal: (
    <>
      <path d="M0 0h160v90H0z" fill="#efe8dd" />
      <path d={CORPO} fill="#d8694a" />
      <circle cx="116" cy="40" r="15" fill="#d8694a" />
      <rect x="18" y="42" width="44" height="5" rx="2.5" fill="#2a2833" />
    </>
  ),
}

export function AmostraCapa({ id }: { id: EstiloMini }) {
  return (
    <svg className="geamostra" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {DESENHOS[id]}
    </svg>
  )
}
