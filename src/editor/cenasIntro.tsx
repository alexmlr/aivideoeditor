// Cenas prontas para a abertura feita com IA (aba Abertura › Com IA): o desenho de cada uma, o texto que a pessoa vê (e pode mudar) e o
// mesmo pedido em inglês, que os motores entendem melhor. Sem gente em destaque: o filtro de segurança deles costuma barrar.
import type { ReactNode } from 'react'

export interface CenaIntro {
  id: string
  n: string
  pt: string
  en: string
  arte: ReactNode
}

const FUNDO = 'M0 0h160v90H0z'
/** Bolinhas de luz: x, y, raio e quanto brilham. */
const bolas = (cor: string, lista: [number, number, number, number][]) => lista.map(([x, y, r, o]) => <circle key={x + '-' + y} cx={x} cy={y} r={r} fill={cor} opacity={o} />)
/** As janelas acesas de um prédio. */
const janelas = (x: number, y: number, cols: number, lins: number, apagadas: number[]) =>
  Array.from({ length: cols * lins }, (_, i) => (apagadas.includes(i) ? '' : `M${x + (i % cols) * 5} ${y + Math.floor(i / cols) * 7}h2.4v3h-2.4z`)).join('')

export const CENAS_PRONTAS: CenaIntro[] = [
  {
    id: 'luzes',
    n: 'Luzes',
    pt: 'Partículas de luz dourada flutuando no escuro, com um brilho suave',
    en: 'Golden light particles and soft round bokeh drifting slowly in the dark, gentle glow, shallow depth of field.',
    arte: (
      <>
        <radialGradient id="ci-l" cx=".5" cy=".55" r=".75">
          <stop stopColor="#6b3d12" />
          <stop offset=".55" stopColor="#2a1608" />
          <stop offset="1" stopColor="#0d0704" />
        </radialGradient>
        <path d={FUNDO} fill="url(#ci-l)" />
        {bolas('#ffb84d', [[34, 30, 13, 0.24], [58, 62, 17, 0.2], [92, 28, 11, 0.34], [122, 52, 19, 0.2], [146, 22, 9, 0.28], [14, 68, 11, 0.22]])}
        {bolas('#ffe2a3', [[74, 44, 6, 0.75], [104, 66, 4.5, 0.6], [48, 42, 3.4, 0.8], [128, 34, 3, 0.85], [88, 74, 2.4, 0.8], [66, 22, 2.2, 0.8], [26, 50, 2.6, 0.7], [112, 16, 2, 0.8], [140, 70, 2.4, 0.7]])}
      </>
    ),
  },
  {
    id: 'cidade',
    n: 'Cidade',
    pt: 'Cidade à noite vista do alto, com as luzes dos prédios e dos carros',
    en: 'Aerial night view of a modern city, glowing buildings and long light trails of cars on the avenues.',
    arte: (
      <>
        <linearGradient id="ci-c" x2="0" y2="1">
          <stop stopColor="#0c1238" />
          <stop offset=".62" stopColor="#4a2c74" />
          <stop offset="1" stopColor="#d0607a" />
        </linearGradient>
        <path d={FUNDO} fill="url(#ci-c)" />
        <path d="M0 44h14v-12h16v18h10V38h14v52H0zM106 90V40h12v-9h15v14h11V35h16v55z" fill="#1d1a4a" />
        <path d="M30 90V52h20v38zM54 90V16h22v74zM80 90V34h20v56zM104 90V56h22v34z" fill="#0b0a26" />
        <path d={janelas(57.5, 21, 4, 8, [1, 6, 11, 12, 19, 22, 29]) + janelas(83, 39, 3, 6, [2, 4, 9, 14]) + janelas(33, 57, 3, 3, [1, 5]) + janelas(107, 61, 4, 3, [0, 6, 9])} fill="#ffd98a" />
        <path d="M0 84c50-7 108-7 160 1" fill="none" stroke="#ff7a59" strokeWidth="2.4" opacity=".9" />
        <path d="M0 88c52-7 110-7 160 0" fill="none" stroke="#fff3d6" strokeWidth="1.6" opacity=".85" />
      </>
    ),
  },
  {
    id: 'neon',
    n: 'Neon',
    pt: 'Corredor com luzes de neon azuis e roxas refletindo no chão molhado',
    en: 'A dark corridor lit by blue and purple neon tubes, reflections on the wet floor, light haze in the air.',
    arte: (
      <>
        <path d={FUNDO} fill="#0a0618" />
        <path d="M0 90L62 54h36l62 36z" fill="#1b0f3d" />
        <path d="M66 34h28v20H66z" fill="#d9ccff" opacity=".9" />
        <g fill="none" strokeLinecap="round">
          <path d="M8 0L60 32v24L8 90" stroke="#ff3df0" strokeWidth="6" opacity=".22" />
          <path d="M8 0L60 32v24L8 90" stroke="#ff7df5" strokeWidth="2" />
          <path d="M152 0l-52 32v24l52 34" stroke="#22b8ff" strokeWidth="6" opacity=".24" />
          <path d="M152 0l-52 32v24l52 34" stroke="#7fdcff" strokeWidth="2" />
          <path d="M34 0l34 27h24l34-27" stroke="#8b6cff" strokeWidth="1.6" opacity=".8" />
        </g>
        <path d="M70 58h20l14 28H56z" fill="#b79bff" opacity=".28" />
      </>
    ),
  },
  {
    id: 'tinta',
    n: 'Tinta',
    pt: 'Tinta colorida se espalhando na água em câmera lenta',
    en: 'Colorful ink clouds spreading in clear water in slow motion, dark clean background.',
    arte: (
      <>
        <filter id="ci-t" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency=".034" numOctaves="3" seed="11" />
          <feDisplacementMap in="SourceGraphic" scale="34" />
          <feGaussianBlur stdDeviation="1.1" />
        </filter>
        <path d={FUNDO} fill="#07101f" />
        <g filter="url(#ci-t)">
          <circle cx="70" cy="42" r="26" fill="#ff3f7f" opacity=".85" />
          <circle cx="98" cy="54" r="24" fill="#ff9d2e" opacity=".85" />
          <circle cx="94" cy="30" r="17" fill="#23c8ff" opacity=".8" />
          <circle cx="58" cy="62" r="13" fill="#8a4dff" opacity=".85" />
        </g>
      </>
    ),
  },
  {
    id: 'montanha',
    n: 'Montanhas',
    pt: 'Voo sobre montanhas com névoa ao amanhecer',
    en: 'Slow aerial flight over misty mountain ridges at sunrise, warm golden light.',
    arte: (
      <>
        <linearGradient id="ci-m" x2="0" y2="1">
          <stop stopColor="#5f7fb8" />
          <stop offset=".55" stopColor="#ffc59a" />
          <stop offset="1" stopColor="#ffe9d0" />
        </linearGradient>
        <path d={FUNDO} fill="url(#ci-m)" />
        <circle cx="106" cy="36" r="11" fill="#fff6e0" />
        <path d="M0 58l28-22 18 14 26-26 24 24 20-14 44 26v30H0z" fill="#8794bb" />
        <path d="M0 68l30-14 26 10 26-18 30 20 24-10 24 12v22H0z" fill="#5a6a94" />
        <path d="M0 66c40-6 76 4 160-3v10H0z" fill="#ffe7d2" opacity=".5" />
        <path d="M0 82l36-12 30 8 34-14 32 14 28-8v20H0z" fill="#2a3557" />
      </>
    ),
  },
  {
    id: 'estudio',
    n: 'Estúdio',
    pt: 'Estúdio de gravação com câmera, refletores e uma fumaça leve, sem ninguém',
    en: 'An empty recording studio: a cinema camera on a tripod in the foreground, softbox lights and light haze behind it, nobody in the frame.',
    arte: (
      <>
        <radialGradient id="ci-e" cx=".72" cy=".2" r=".95">
          <stop stopColor="#ffd9a0" />
          <stop offset=".28" stopColor="#9a6a50" />
          <stop offset=".7" stopColor="#2a2233" />
          <stop offset="1" stopColor="#120f1c" />
        </radialGradient>
        <path d={FUNDO} fill="url(#ci-e)" />
        <path d="M112 8l26 6-5 22-26-6z" fill="#fff4de" />
        <path d="M122 34l4 56" stroke="#0c0912" strokeWidth="2.4" />
        <path d="M45 34h38a5 5 0 0 1 5 5v17a5 5 0 0 1-5 5H45a5 5 0 0 1-5-5V39a5 5 0 0 1 5-5zM88 42l15-5v21l-15-5zM50 22h24v12H50z" fill="#0b0912" />
        <path d="M64 61L50 90M64 61l14 29M64 61v29" stroke="#0b0912" strokeWidth="3" />
        <circle cx="49" cy="42" r="2" fill="#ff5a5a" />
      </>
    ),
  },
  {
    id: 'formas',
    n: 'Formas 3D',
    pt: 'Formas 3D lisas e coloridas girando devagar',
    en: 'Smooth abstract 3D shapes with gradient colors slowly rotating and floating, soft studio light, clean backdrop.',
    arte: (
      <>
        <linearGradient id="ci-f0" x2="1" y2="1">
          <stop stopColor="#e9e2ff" />
          <stop offset="1" stopColor="#b9c6ff" />
        </linearGradient>
        <radialGradient id="ci-f1" cx=".33" cy=".28" r=".85">
          <stop stopColor="#ffd2f3" />
          <stop offset=".45" stopColor="#f25fc0" />
          <stop offset="1" stopColor="#7a1fb8" />
        </radialGradient>
        <radialGradient id="ci-f2" cx=".33" cy=".28" r=".9">
          <stop stopColor="#d5f6ff" />
          <stop offset=".45" stopColor="#38b6ff" />
          <stop offset="1" stopColor="#2b3fd0" />
        </radialGradient>
        <linearGradient id="ci-f3" x2="1" y2="1">
          <stop stopColor="#ffd987" />
          <stop offset="1" stopColor="#ff7a3c" />
        </linearGradient>
        <path d={FUNDO} fill="url(#ci-f0)" />
        <circle cx="62" cy="48" r="25" fill="url(#ci-f1)" />
        <circle cx="103" cy="30" r="13" fill="url(#ci-f2)" />
        <path d="M89 74a19 19 0 1 1 38 0 19 19 0 0 1-38 0zm11 0a8 8 0 1 0 16 0 8 8 0 0 0-16 0z" fill="url(#ci-f3)" fillRule="evenodd" />
        <circle cx="32" cy="20" r="7" fill="url(#ci-f2)" />
      </>
    ),
  },
  {
    id: 'mesa',
    n: 'Mesa',
    pt: 'Mesa de trabalho com notebook, café e plantas na luz da manhã, sem ninguém',
    en: 'A tidy desk with an open laptop, a cup of coffee and green plants in soft morning light, shallow depth of field, nobody in the frame.',
    arte: (
      <>
        <linearGradient id="ci-d" x2="1" y2="1">
          <stop stopColor="#fff3dd" />
          <stop offset="1" stopColor="#e6c7a0" />
        </linearGradient>
        <linearGradient id="ci-d2" x2="1" y2="1">
          <stop stopColor="#7a8cff" />
          <stop offset="1" stopColor="#39c6d8" />
        </linearGradient>
        <path d={FUNDO} fill="url(#ci-d)" />
        <path d="M0 66h160v24H0z" fill="#a8764b" />
        <path d="M54 26h50a4 4 0 0 1 4 4v34H50V30a4 4 0 0 1 4-4z" fill="#2c2a38" />
        <path d="M54 30h50v30H54z" fill="url(#ci-d2)" />
        <path d="M42 64h74l5 6H37z" fill="#c9ccd6" />
        <path d="M124 56h15v11a5 5 0 0 1-5 5h-5a5 5 0 0 1-5-5zM139 59h3a4 4 0 0 1 0 8h-3" fill="#fff" stroke="#e3d6c6" strokeWidth="1" />
        <path d="M18 58h18l-3 15H21z" fill="#f4efe6" />
        <path d="M27 58c-2-14-12-18-15-28 11 2 15 10 15 20 1-13 5-22 15-27 1 13-6 22-13 35z" fill="#4f9a62" />
      </>
    ),
  },
]

export const ArteCena = ({ c }: { c: CenaIntro }) => (
  <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {c.arte}
  </svg>
)
