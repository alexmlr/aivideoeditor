// O que ocupa a tela num Gameplay e num Tutorial enquanto a pessoa fala: uma partida e a tela de um programa, desenhadas e em movimento.
// Aparecem na demonstração do estilo (PreviaEstilo.tsx) até ela escolher as próprias gravações.
import type { Gravacao } from './escolhasIA'

const TIJOLOS = Array.from({ length: 12 }, (_, i) => i * 20 - 20)

const Jogo = () => (
  <>
    <linearGradient id="cg-ceu" x2="0" y2="1">
      <stop stopColor="#1c1457" />
      <stop offset=".55" stopColor="#6b34d6" />
      <stop offset="1" stopColor="#ff7eb6" />
    </linearGradient>
    <path d="M0 0h160v90H0z" fill="url(#cg-ceu)" />
    <path d="M14 13h2v2h-2zM38 22h1.5v1.5H38zM57 9h2v2h-2zM131 27h2v2h-2zM146 12h1.5v1.5H146zM24 34h1.5v1.5H24zM101 7h1.5v1.5H101z" fill="#fff" opacity=".8" />
    <circle cx="108" cy="34" r="17" fill="#ffd773" />
    <path d="M0 60h12v-8h14v-9h16v9h12v8h18v-6h16v-9h14v-7h14v7h12v9h14v-5h18v32H0z" fill="#4a27a8" />
    <path d="M0 68h20v-6h18v6h26v-5h22v5h30v-7h20v7h24v22H0z" fill="#2c1470" />
    <g className="cganda">
      {TIJOLOS.map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M0 74h20v16H0z" fill="#8a4a2c" />
          <path d="M0 74h20v5H0z" fill="#38c36b" />
          <path d="M0 79h20v1.4H0zM10 80v5M0 85h20" fill="#1f8f4c" stroke="#6d371f" strokeWidth=".9" />
        </g>
      ))}
    </g>
    <path d="M86 51h30v7H86z" fill="#e08a45" />
    <path d="M86 51h30v2H86zM96 51v7M106 51v7" fill="#ffc27d" stroke="#a3572a" strokeWidth=".9" />
    {[89, 98, 107].map((x, i) => (
      <ellipse key={x} className="cgmoeda" style={{ animationDelay: i * -0.18 + 's' }} cx={x + 2} cy="44" rx="3" ry="3.6" fill="#ffd23f" stroke="#c98a10" strokeWidth=".9" />
    ))}
    <g className="cgpula">
      <path d="M66 60h11v3h3v7h-2v4h-4v-3h-4v3h-4v-4h-3v-7h3z" fill="#29d3ff" />
      <path d="M70 63h2.4v3.4H70zM75 63h2.4v3.4H75z" fill="#0b2140" />
    </g>
    <path d="M7 7h2v1h2V7h2v1h1v3h-1v1h-1v1h-1v1h-2v-1H8v-1H7v-1H6V8h1zM18 7h2v1h2V7h2v1h1v3h-1v1h-1v1h-1v1h-2v-1h-1v-1h-1v-1h-1V8h1z" fill="#ff4d6d" />
    <path d="M119 7h34v8h-34z" fill="#0c0830" opacity=".55" />
    <text x="136" y="13.4" textAnchor="middle" fontSize="6.4" fontWeight="800" fill="#ffe27a" fontFamily="ui-monospace,Consolas,monospace">
      12 450
    </text>
  </>
)

const Tela = () => (
  <>
    <linearGradient id="cg-mesa" x2="1" y2="1">
      <stop stopColor="#2b3a8f" />
      <stop offset="1" stopColor="#7a3fc0" />
    </linearGradient>
    <linearGradient id="cg-barra" x2="0" y2="1">
      <stop stopColor="#6ee7ff" />
      <stop offset="1" stopColor="#5b7bff" />
    </linearGradient>
    <path d="M0 0h160v90H0z" fill="url(#cg-mesa)" />
    <rect x="9" y="7" width="142" height="74" rx="5" fill="#12182b" stroke="#fff" strokeOpacity=".16" strokeWidth=".7" />
    <path d="M9 12a5 5 0 0 1 5-5h132a5 5 0 0 1 5 5v4H9z" fill="#1f2842" />
    <circle cx="15" cy="11.6" r="1.5" fill="#ff6b6b" />
    <circle cx="20" cy="11.6" r="1.5" fill="#ffc542" />
    <circle cx="25" cy="11.6" r="1.5" fill="#3ddc84" />
    <path d="M9 16h27v60a5 5 0 0 1-5 5H14a5 5 0 0 1-5-5z" fill="#182037" />
    <rect x="12.5" y="20" width="20" height="6" rx="2" fill="#5b7bff" />
    <path d="M14 33h15M14 40h11M14 47h16M14 54h9M14 61h13" stroke="#7c89b4" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M43 25h34M43 31h22" stroke="#e8ecff" strokeWidth="2.4" strokeLinecap="round" />
    <rect className="cgbotao" x="118" y="21.5" width="26" height="9.5" rx="3" fill="#2fd39a" />
    <path d="M124 26.2h14" stroke="#06331f" strokeWidth="1.8" strokeLinecap="round" />
    <rect x="42" y="37" width="102" height="38" rx="3" fill="#0c1121" />
    {[14, 22, 17, 28, 24, 31].map((h, i) => (
      <rect key={i} className="cgsobe" style={{ animationDelay: i * 0.09 + 's' }} x={50 + i * 15.5} y={72 - h} width="9" height={h} rx="1.6" fill="url(#cg-barra)" />
    ))}
    <g className="cgcursor">
      <circle className="cgclique" cx="0" cy="0" r="7" fill="none" stroke="#fff" strokeWidth="1.2" />
      <path d="M0 0l9.4 3.8-4 1.5-1.6 4z" fill="#fff" stroke="#0c1121" strokeWidth=".9" strokeLinejoin="round" />
    </g>
  </>
)

export const CenaGravada = ({ k }: { k: Gravacao }) => (
  <svg className={'cenagravada ' + k} viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {k === 'jogo' ? <Jogo /> : <Tela />}
  </svg>
)
