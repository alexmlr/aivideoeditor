// O Zivo em cena: falando para a câmera (é ele quem faz o papel da pessoa que grava) e nas imagens e nos vídeos dos exemplos, em que ele cozinha,
// joga, surfa, viaja. Tudo é desenhado aqui, sem baixar nada; usado nas cenas que explicam as telas (Cena.tsx) e nas demonstrações.
import type { CSSProperties, ReactNode } from 'react'
import { ACOES, Balanca, Vez } from './AcoesZivo'
import { atraso, Boina, Chef, Fone, Fundo, Nota, Oculos, Z } from './zivoPecas'

const Controle = (
  <>
    <path d="M404 604C360 604 344 700 352 738C360 772 404 764 424 722H602C622 764 666 772 674 738C682 700 666 604 622 604Z" fill="#f4f6ff" />
    <path d="M622 604C666 604 682 700 674 738C666 772 622 764 602 722C632 690 634 640 622 604Z" fill="#c4cdf0" />
    <path d="M424 640v52M398 666h52" stroke="#1d1a55" strokeWidth="19" strokeLinecap="round" />
    <circle cx="576" cy="684" r="13" fill="#ff4fa3" />
    <circle cx="604" cy="656" r="13" fill="#2bd4c5" />
    <circle cx="512" cy="646" r="11" fill="#7c5cff" />
  </>
)
const Guitarra = (
  <>
    <path d="M560 640L900 404" stroke="#4a2616" strokeWidth="36" strokeLinecap="round" />
    <path d="M868 392l66-46 34 48-66 46z" fill="#24104a" />
    <path d="M330 690C300 610 380 560 440 590C470 604 500 570 540 566C600 562 630 620 598 664C576 694 590 714 566 752C528 812 440 822 390 782C356 756 342 724 330 690Z" fill="#ff3d6e" />
    <path d="M566 752C528 812 440 822 390 782C460 788 530 740 598 664C576 694 590 714 566 752Z" fill="#c41c4e" />
    <circle cx="480" cy="690" r="34" fill="#ffe1ea" />
    <path d="M434 726L880 414" stroke="#fff" strokeWidth="6" />
  </>
)

// ---------- o filme de cinema que ele corta ----------

/** Um quadro do filme, com os furos: o que ficou bom ou o que tem erro. */
const Quadro = ({ x, ceu, erro }: { x: number; ceu: string; erro?: boolean }) => (
  <g transform={`translate(${x} 62)`}>
    <path d="M-.1 0h26.200v25H-.1z" fill="#120c2e" />
    <path d="M2 1.500h3.500v2.300H2zM8.300 1.500h3.500v2.300H8.300zM14.600 1.500h3.500v2.300h-3.500zM20.900 1.500h3.500v2.300h-3.500zM2 21.200h3.500v2.300H2zM8.300 21.200h3.500v2.300H8.300zM14.600 21.200h3.500v2.300h-3.500zM20.900 21.200h3.500v2.300h-3.500z" fill="#efeaff" />
    <rect x="1.800" y="5.200" width="22.400" height="14.600" rx="1.400" fill={ceu} />
    <path d="M7.500 19.800c0-8 1-11.500 5.500-11.500s5.500 3.500 5.500 11.500z" fill={erro ? '#8b1734' : '#4f7df7'} />
    <path d="M13 8.600c-1.500-1.500-.5-2.600 1-2.200" stroke={erro ? '#8b1734' : '#7a4bf7'} strokeWidth="1.400" strokeLinecap="round" fill="none" />
    {erro ? (
      <path d="M9.700 11.300l2 2M11.700 11.300l-2 2M14.300 11.300l2 2M16.300 11.300l-2 2M11 17q1-1.300 2 0t2 0" stroke="#fff" strokeWidth=".9" strokeLinecap="round" fill="none" />
    ) : (
      <>
        <circle cx="11" cy="12.600" r="1.300" fill="#fff" />
        <circle cx="15" cy="12.600" r="1.300" fill="#fff" />
        <path d="M11 15.400q2 2 4 0" stroke="#fff" strokeWidth=".9" strokeLinecap="round" fill="none" />
      </>
    )}
  </g>
)
const NO_EIXO = { transformBox: 'view-box', transformOrigin: '98px 57px' } as CSSProperties
/** Metade da tesoura: a argola, a haste e a lâmina. A outra é o espelho dela. */
const MeiaTesoura = ({ lamina }: { lamina: string }) => (
  <>
    <path d="M95.700 57L99.500 57 100.400 89C96.900 84 95.400 74 95.700 57Z" fill={lamina} />
    <path d="M98 57.500L102.500 47" stroke="#e0264f" strokeWidth="3.600" strokeLinecap="round" />
    <ellipse cx="104.500" cy="41.500" rx="4.700" ry="6" transform="rotate(20 104.500 41.500)" fill="none" stroke="#ff4d74" strokeWidth="3" />
    {/* (o dedo dele, dentro da argola) */}
    <path d="M98.500 47.500Q101.500 41 105.200 42.500" stroke="#58a0f8" strokeWidth="4.600" strokeLinecap="round" fill="none" />
  </>
)

// ---------- as cenas ----------

const MUNDOS = {
  ...ACOES,
  /** Falando para a câmera: a pessoa que grava. */
  fala: (
    <>
      <Fundo id="fala" de="#5a4fd6" meio="#3a2f9e" ate="#241a63" />
      <circle cx="80" cy="42" r="50" fill="#8f7bff" opacity=".28" />
      <circle cx="80" cy="42" r="38" fill="#b7a8ff" opacity=".2" />
      <path d="M116 30h34M116 52h30" stroke="#1b1450" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M120 18h4v11h-4zM125 15h3.4v14H125zM129.5 19h4v10h-4z" fill="#ff8fb1" />
      <path d="M129.5 19h4v10h-4z" fill="#ffd166" />
      <path d="M139 24h7l-1 5h-5z" fill="#eae6ff" />
      <path d="M142.5 24c-4-1-5-5-4-8 3 1 4.5 4 4 8zM142.5 24c0-4 2-7 5-7.5 .4 3.5-1.6 6.5-5 7.500z" fill="#3ddc97" />
      <rect x="121" y="40" width="15" height="11" rx="1.5" fill="#120d3d" />
      <path d="M127 43v5l4-2.500z" fill="#5bd0ff" />
      <path d="M18 90V26M10 90l8-12 8 12" stroke="#150f45" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <circle cx="18" cy="17" r="10.5" fill="none" stroke="#fff6da" strokeWidth="3.2" />
      <circle cx="18" cy="17" r="14" fill="#fff1c4" opacity=".16" />
      <Z x={80} y={112} s={0.132} boca="fala" acena />
    </>
  ),
  /** Na mesa de montagem: ele corta fora o pedaço do filme que tem erro. */
  corta: (
    <>
      <Fundo id="corta" de="#ff8a5c" meio="#c23a78" ate="#5a1c78" />
      <circle cx="66" cy="42" r="50" fill="#ffd9a8" opacity=".2" />
      <circle cx="66" cy="42" r="37" fill="#fff" opacity=".14" />
      <g transform="translate(139 24)" fill="none" stroke="#3a1257" strokeWidth="3" opacity=".75">
        <circle r="15" />
        <circle r="3" />
        <circle cy="-8" r="3.200" strokeWidth="2" />
        <circle cx="7.600" cy="-2.500" r="3.200" strokeWidth="2" />
        <circle cx="4.700" cy="6.500" r="3.200" strokeWidth="2" />
        <circle cx="-4.700" cy="6.500" r="3.200" strokeWidth="2" />
        <circle cx="-7.600" cy="-2.500" r="3.200" strokeWidth="2" />
      </g>
      <Z x={62} y={104} s={0.124} be={[352, 640, 250, 650]} bd={[802, 428, 806, 560]} />
      {[
        [-34, '#ffd166'],
        [-8, '#5bd0ff'],
        [18, '#ffb38a'],
        [44, '#7be0b0'],
        [70, '#ffd166'],
      ].map(([x, c]) => (
        <Quadro key={x} x={+x + 2} ceu={String(c)} />
      ))}
      <g className="zvcai" style={{ transformBox: 'view-box', transformOrigin: '98px 74px' }}>
        <Quadro x={98} ceu="#ff6b7f" erro />
        <Quadro x={124} ceu="#ff8a8a" erro />
        <Quadro x={150} ceu="#ff6b7f" erro />
      </g>
      {/* (a mão que segura o filme fica por cima dele) */}
      <g transform="translate(62 104) scale(.124) translate(-512 -897)">
        <path d="M332 566v44M368 560v52M404 566v44" stroke="url(#zv-be-f)" strokeWidth="34" strokeLinecap="round" />
      </g>
      <g className="zvtesa" style={NO_EIXO}>
        <MeiaTesoura lamina="#dfe6f7" />
      </g>
      <g className="zvtesb" style={NO_EIXO}>
        <g transform="translate(196 0) scale(-1 1)">
          <MeiaTesoura lamina="#b9c4e4" />
        </g>
      </g>
      <circle cx="98" cy="57" r="1.700" fill="#5b2140" />
      <g className="zvtique" stroke="#fff" strokeWidth="1.600" strokeLinecap="round">
        <path d="M108 58l5-3M88 58l-5-3" />
      </g>
    </>
  ),
  /** No microfone: a voz. */
  podcast: (
    <>
      <Fundo id="podcast" de="#1f3f8f" ate="#111a4a" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <path key={i} d={`M${i * 20} 0l10 16 10-16zM${i * 20} 34l10-16 10 16z`} fill="#fff" opacity=".055" />
      ))}
      <circle cx="80" cy="46" r="42" fill="#3f8bff" opacity=".22" />
      <Z x={74} y={112} s={0.13} boca="fala" be={null} bd={null} cabeca={<Fone cor="#39c6ff" />} />
      <path d="M160 74L132 60 112 70" stroke="#0a0f33" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="rotate(-24 104 71)">
        <rect x="93" y="64" width="22" height="13" rx="6.5" fill="#0a0f33" />
        <rect x="93" y="64" width="12" height="13" rx="6" fill="#7e8cc9" />
        <path d="M96 66v9M99 64.500v12M102 64.500v12" stroke="#0a0f33" strokeWidth=".8" />
      </g>
      <rect x="8" y="10" width="25" height="10" rx="3" fill="#ff3d5e" />
      <circle className="zvpulsa" cx="13.5" cy="15" r="2" fill="#fff" />
      <path d="M18 15h11" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  cozinha: (
    <>
      <Fundo id="cozinha" de="#ffe3b8" ate="#ffb36b" />
      <path d="M0 14h160M0 28h160M0 42h160M0 56h160M20 0v14M60 0v14M100 0v14M140 0v14M0 14v14M40 14v14M80 14v14M120 14v14M20 28v14M60 28v14M100 28v14M140 28v14M0 42v14M40 42v14M80 42v14M120 42v14" stroke="#fff" strokeWidth="1" opacity=".5" />
      <path d="M8 34h38" stroke="#8a4b22" strokeWidth="3" strokeLinecap="round" />
      <rect x="11" y="20" width="9" height="13" rx="2" fill="#ff6a4d" />
      <rect x="11" y="18" width="9" height="4" rx="1.5" fill="#fff" />
      <rect x="23" y="23" width="8" height="10" rx="2" fill="#3cbf8a" />
      <rect x="23" y="21" width="8" height="3.5" rx="1.5" fill="#fff" />
      <rect x="34" y="17" width="9" height="16" rx="2" fill="#ffd04a" />
      <rect x="34" y="15.5" width="9" height="4" rx="1.5" fill="#fff" />
      <Z x={74} y={108} s={0.112} be={[300, 700, 270, 640]} bd={[812, 566, 800, 660]} chapeu={Chef} olhos="felizes" />
      <path d="M108 71h9" stroke="#3a2018" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M116 68h32c0 6-4 9-9 9h-14c-5 0-9-3-9-9z" fill="#2c2a3f" />
      <path d="M116 68h32" stroke="#6b6a86" strokeWidth="2" strokeLinecap="round" />
      <g transform="translate(132 48)">
        <g className="zvpula">
          <ellipse rx="11" ry="4" fill="#d98232" />
          <ellipse cy="-1.2" rx="11" ry="3.4" fill="#ffc36b" />
          <path d="M-3-3.500h6v2.600h-6z" fill="#fff3c9" />
        </g>
      </g>
      <path className="zvsobe" d="M122 62c-2-3 2-4 0-8M142 62c-2-3 2-4 0-8" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M0 77h160v13H0z" fill="#8a3f1e" />
      <path d="M0 77h160v3.400H0z" fill="#c96a35" />
      <path d="M22 77c-1-6 3-9 9-9s10 3 9 9z" fill="#fff" />
      <path d="M24 71c4-4 11-4 14 0" stroke="#ffcf5c" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </>
  ),
  jogo: (
    <>
      <Fundo id="jogo" de="#2a0f5e" ate="#0c0b2e" />
      <path d="M0 8h30M0 14h20M130 8h30M140 14h20" stroke="#ff3fae" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M6 24h20v14H6zM10 44h16v12H10z" fill="none" stroke="#27e0ff" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M12 28l4 3-4 3M136 26l9-5 9 5v10l-9 5-9-5z" fill="none" stroke="#a96bff" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M140 52h12v12h-12z" fill="none" stroke="#ff3fae" strokeWidth="1.5" />
      <path d="M42 90V30c0-14 10-22 22-22h32c12 0 22 8 22 22v60z" fill="#15103f" />
      <path d="M50 90V34c0-10 5-16 12-17M110 90V34c0-10-5-16-12-17" stroke="#ff3fae" strokeWidth="3" fill="none" />
      <Z x={80} y={103} s={0.12} frente semPlay be={[402, 694, 330, 650]} bd={[626, 694, 700, 650]} boca="oh" cabeca={<Fone />} segura={Controle} />
      <circle cx="80" cy="96" r="44" fill="#4b7bff" opacity=".16" />
      <g fontFamily="inherit" fontWeight="800" fontSize="8">
        <text className="zvsobe" x="122" y="50" fill="#ffe27a">
          +100
        </text>
        <text className="zvsobe" style={atraso(1.2)} x="20" y="70" fill="#5cf2c8">
          +50
        </text>
      </g>
    </>
  ),
  surf: (
    <>
      <Fundo id="surf" de="#ff8f6b" meio="#ffc27a" ate="#ffe9b0" />
      <circle cx="122" cy="30" r="14" fill="#fff4cf" />
      <circle cx="122" cy="30" r="20" fill="#fff4cf" opacity=".35" />
      <path d="M14 20c4-4 9-4 11 0 5-1 8 2 8 5H8c0-3 3-5 6-5zM60 12c3-3 7-3 9 0 4 0 6 2 6 4H55c0-2 2-4 5-4z" fill="#fff" opacity=".75" />
      <path d="M0 52h160v38H0z" fill="#1aa0c9" />
      <path d="M160 90V40C138 22 100 24 88 44c14-8 28-4 32 8-20-2-50 10-120 14v24z" fill="#0f7fb8" />
      <path d="M160 40C138 22 100 24 88 44c14-8 28-4 32 8 4-10 20-14 40-8z" fill="#d8f6ff" />
      <g transform="translate(12 0)">
        <g className="zvbalanca">
        <Z x={66} y={70} s={0.072} r={-9} olhos="felizes" rosto={Oculos} acena />
        <path d="M34 77c12-6 50-14 66-13-6 7-44 18-62 18-4 0-6-3-4-5z" fill="#ffdc4a" />
        <path d="M36 79c18-1 46-8 62-14" stroke="#ff5a7d" strokeWidth="2" fill="none" />
        </g>
      </g>
      <path className="zvonda" d="M-8 80c10-6 18-6 27 0s18 6 27 0 18-6 27 0 18 6 27 0 18-6 27 0 18 6 27 0 18-6 27 0v14H-8z" fill="#5fd0ee" />
      <path className="zvonda" style={{ animationDelay: '-1.4s' }} d="M-8 85c10-5 18-5 27 0s18 5 27 0 18-5 27 0 18 5 27 0 18-5 27 0 18 5 27 0 18-5 27 0v9H-8z" fill="#fff" opacity=".85" />
    </>
  ),
  espaco: (
    <>
      <Fundo id="espaco" de="#130b3a" meio="#2b1772" ate="#5b2aa8" />
      <path d="M12 12h1.600v1.600H12zM34 26h1.200v1.200H34zM58 8h1.600v1.600H58zM104 14h1.200v1.200H104zM150 40h1.600v1.600H150zM22 46h1.600v1.600H22zM46 40h1v1h-1zM118 44h1.200v1.200H118z" fill="#fff" />
      <path className="zvpulsa" d="M30 10l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#ffe9a8" />
      <circle cx="130" cy="24" r="13" fill="#ff9a5c" />
      <path d="M130 11a13 13 0 0 1 0 26c5-7 5-19 0-26z" fill="#d95f4a" />
      <ellipse cx="130" cy="24" rx="22" ry="5" fill="none" stroke="#ffe0b0" strokeWidth="2" transform="rotate(-18 130 24)" />
      <path d="M-4 90c20-20 50-26 84-26s64 6 84 26z" fill="#cfd3ee" />
      <ellipse cx="36" cy="80" rx="8" ry="2.6" fill="#a5abd2" />
      <ellipse cx="118" cy="77" rx="6" ry="2" fill="#a5abd2" />
      <path d="M112 72V40" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M113 41c6-3 9 3 16 0v11c-7 3-10-3-16 0z" fill="#ff4f86" />
      <path d="M119 44v5l4-2.500z" fill="#fff" />
      <g className="zvboia">
        <Z
          x={72}
          y={70}
          s={0.071}
          acena
          semPlay
          roupa={
            <>
              <path d="M326 540C316 575 312 600 312 630C312 738 404 797 514 797C620 797 712 740 712 634C712 600 706 570 700 540C640 606 386 606 326 540Z" fill="#f3f5ff" />
              <path d="M712 634C712 740 620 797 514 797C450 797 396 780 360 748C520 776 660 716 668 566C680 558 692 550 700 540C706 570 712 600 712 634Z" fill="#c3c9ea" />
              <path d="M484 640l64 36-64 36z" fill="#4c72f6" stroke="#4c72f6" strokeWidth="16" strokeLinejoin="round" />
            </>
          }
        >
          <circle cx="512" cy="372" r="282" fill="#bfe6ff" opacity=".17" />
          <circle cx="512" cy="372" r="282" fill="none" stroke="#fff" strokeWidth="26" />
          <path d="M310 290c18-52 52-90 96-112" fill="none" stroke="#fff" strokeWidth="26" strokeLinecap="round" opacity=".8" />
        </Z>
      </g>
    </>
  ),
  show: (
    <>
      <Fundo id="show" de="#3b0f5c" ate="#12082e" />
      <path d="M30 0L4 90h44zM80 0L50 90h60zM130 0l-18 90h44z" fill="#ff4fa3" opacity=".22" />
      <path d="M52 0L36 90h36zM108 0L90 90h38z" fill="#4fd2ff" opacity=".2" />
      <path d="M0 0h160v5H0z" fill="#0b0520" />
      <path d="M22 5h12v5H22zM74 5h12v5H74zM126 5h12v5h-12z" fill="#ffe27a" />
      <path d="M0 74h160v16H0z" fill="#1d0c42" />
      <rect x="10" y="44" width="18" height="30" rx="2" fill="#0b0520" />
      <circle className="zvpulsa" cx="19" cy="62" r="6" fill="#5a4a9c" />
      <circle cx="19" cy="50.5" r="3" fill="#5a4a9c" />
      <rect x="132" y="44" width="18" height="30" rx="2" fill="#0b0520" />
      <circle className="zvpulsa" cx="141" cy="62" r="6" fill="#5a4a9c" />
      <circle cx="141" cy="50.5" r="3" fill="#5a4a9c" />
      <g className="zvbate">
        <Z x={78} y={82} s={0.089} frente semPlay be={[470, 700, 300, 700]} bd={[752, 512, 760, 590]} olhos="felizes" segura={Guitarra} />
      </g>
      <Nota x={114} y={34} cor="#ffe27a" />
      <Nota x={38} y={40} d={0.8} cor="#5cf2c8" />
      <Nota x={124} y={50} d={1.5} cor="#ff9ad0" />
      <path d="M0 90c0-8 12-8 12 0 1-9 14-9 15 0 0-8 12-8 13 0 1-10 14-10 15 0 0-8 12-8 13 0 1-9 14-9 15 0 0-8 12-8 13 0 1-10 14-10 15 0 0-8 12-8 13 0 1-9 14-9 15 0 0-8 12-8 21 0z" fill="#07031a" />
    </>
  ),
  treino: (
    <>
      <Fundo id="treino" de="#c8f04c" ate="#27b56d" />
      <path d="M0 70h160v20H0z" fill="#14653f" />
      <path d="M0 70h160v2.500H0z" fill="#0d4a2e" />
      <path d="M14 70V34h18v36M128 70V34h18v36" stroke="#14653f" strokeWidth="3" fill="none" />
      <path d="M12 44h22M12 56h22M126 44h22M126 56h22" stroke="#14653f" strokeWidth="5" strokeLinecap="round" />
      <g className="zvbate">
        <Z x={80} y={86} s={0.082} boca="calma" be={[262, 128, 236, 400]} bd={[764, 128, 790, 400]} />
        <path d="M46 23h68" stroke="#20263f" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="38" y="10" width="6" height="26" rx="2.5" fill="#20263f" />
        <rect x="45" y="14" width="5" height="18" rx="2" fill="#ff4d5e" />
        <rect x="116" y="10" width="6" height="26" rx="2.5" fill="#20263f" />
        <rect x="110" y="14" width="5" height="18" rx="2" fill="#ff4d5e" />
      </g>
      <path className="zvsobe" d="M56 44c-2 3-2 4 0 5 2-1 2-2 0-5zM104 40c-2 3-2 4 0 5 2-1 2-2 0-5z" fill="#e6fbff" />
    </>
  ),
  pintura: (
    <>
      <Fundo id="pintura" de="#fff3e0" ate="#ffd3c2" />
      <circle cx="24" cy="20" r="12" fill="#ff9f6b" opacity=".45" />
      <circle cx="40" cy="64" r="8" fill="#7c5cff" opacity=".25" />
      <path d="M0 80h160v10H0z" fill="#c98058" />
      <path d="M118 88L128 20M150 88L138 20M133 70v18" stroke="#8a4b22" strokeWidth="3" strokeLinecap="round" />
      <rect x="106" y="18" width="48" height="44" rx="2" fill="#fff" />
      <Vez i={0}>
        <path d="M106 48l14-13 10 9 9-7 15 13v10a2 2 0 0 1-2 2h-44a2 2 0 0 1-2-2z" fill="#4a69e8" />
        <circle cx="141" cy="29" r="5" fill="#ffb02e" />
        <path d="M112 26c6-4 12 4 18 0" stroke="#ff5fa2" strokeWidth="3" strokeLinecap="round" fill="none" />
      </Vez>
      <Vez i={1}>
        <path d="M108 20h44v40h-44z" fill="#ffc27a" />
        <circle cx="130" cy="40" r="10" fill="#fff4cf" />
        <path d="M108 44q11-6 22 0t22 0v16h-44z" fill="#1aa0c9" />
        <path d="M108 52q11-5 22 0t22 0v8h-44z" fill="#5fd0ee" />
      </Vez>
      <Vez i={2}>
        <path d="M108 20h44v40h-44z" fill="#2b1772" />
        <circle cx="132" cy="40" r="10" fill="#ff9a5c" />
        <ellipse cx="132" cy="40" rx="17" ry="4" fill="none" stroke="#ffe0b0" strokeWidth="2" transform="rotate(-18 132 40)" />
        <path d="M114 26h2v2h-2zM146 28h2v2h-2zM116 52h2v2h-2zM144 54h2v2h-2z" fill="#fff" />
      </Vez>
      <path d="M102 62h56" stroke="#8a4b22" strokeWidth="3.4" strokeLinecap="round" />
      <Z x={58} y={104} s={0.108} bd={null} be={[250, 640, 250, 600]} chapeu={Boina} boca="calma" />
      <g transform="translate(58 104) scale(.108) translate(-512 -897)">
        <Balanca lado="d" b={[826, 420, 800, 590]} de={-5} ate={9} s={0.45}>
          <path d="M-2 4L12-15" stroke="#8a4b22" strokeWidth="2.600" strokeLinecap="round" />
          <path d="M10-13l4-7 2 4-3 5z" fill="#ff5fa2" />
        </Balanca>
      </g>
      <path d="M14 76c-4-8 4-16 14-15s16 8 12 15c-3 5-9 1-13 4s-10 2-13-4z" fill="#e8b983" />
      <circle cx="21" cy="68" r="2.4" fill="#ff4d5e" />
      <circle cx="28" cy="65.5" r="2.4" fill="#ffd04a" />
      <circle cx="34.5" cy="69" r="2.4" fill="#2bc48a" />
      <circle cx="22" cy="75" r="2.4" fill="#4a69e8" />
    </>
  ),
  montanha: (
    <>
      <Fundo id="montanha" de="#58b9ff" ate="#d5f0ff" />
      <circle cx="26" cy="20" r="9" fill="#fff3b8" />
      <path className="zvonda" d="M100 20c4-5 11-5 13 0 5-1 9 2 9 6H92c0-3 3-6 8-6z" fill="#fff" />
      <path d="M-6 90l42-46 26 26 18-16 40 36z" fill="#7fa3dc" />
      <path d="M18 90l66-54 72 54z" fill="#3d63b8" />
      <path d="M84 36l72 54h-40C108 70 98 52 84 36z" fill="#2c4a94" />
      <path d="M84 36L62 54l9 3 8-6 8 8 8-5 13 3z" fill="#fff" />
      <Z x={82} y={42} s={0.045} olhos="felizes" acena bd={[800, 470, 780, 590]} atras={<rect x="560" y="480" width="210" height="250" rx="70" fill="#ff7a3d" />} />
      <path d="M95 40V8" stroke="#5b2f16" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M95.5 9c7-3 10 3 18 0v10c-8 3-11-3-18 0z" fill="#ff4f86" />
      <path className="zvonda" style={{ animationDelay: '-1s' }} d="M4 80c4-6 13-6 16 0 6-1 10 3 10 10H-4c0-6 3-10 8-10zM132 82c4-5 11-5 13 0 5-1 9 2 9 8h-30c0-5 3-8 8-8z" fill="#fff" opacity=".9" />
    </>
  ),
  heroi: (
    <>
      <Fundo id="heroi" de="#ffce3d" ate="#ff7a3d" />
      <g fill="#fff" opacity=".28">
        <path d="M80 45L-10 20V4zM80 45L20-10h24zM80 45L84-10h22zM80 45l90-46v24zM80 45l90 14v20zM80 45l30 60H84zM80 45L48 105H22zM80 45l-96 24V48z" />
      </g>
      <path d="M0 90V68h12v-8h12v14h10V56h14v16h12v-8h14v12h12V60h14v14h12V54h14v18h12v-8h16v26z" fill="#a8301f" opacity=".8" />
      <g className="zvboia">
        <Z
          x={62}
          y={76}
          s={0.078}
          r={24}
          bd={[800, 210, 800, 440]}
          be={[250, 600, 260, 600]}
          atras={<path d="M400 500C240 560 160 760 90 960C240 900 330 980 440 900C560 960 640 880 700 820L650 500Z" fill="#e8264f" />}
        />
      </g>
      <path d="M16 34h16M8 46h18M20 58h12" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  cinema: (
    <>
      <Fundo id="cinema" de="#7a1238" ate="#2b0820" />
      <path d="M0 0h26c0 34-6 66-18 90H0zM160 0h-26c0 34 6 66 18 90h8z" fill="#d32652" />
      <path d="M8 0c0 36-2 66-6 90M17 0c0 32-4 64-12 90M152 0c0 36 2 66 6 90M143 0c0 32 4 64 12 90" stroke="#8c1238" strokeWidth="2" fill="none" />
      <path d="M0 0h160v7c-14 8-26 8-40 0-14 8-26 8-40 0-14 8-26 8-40 0-14 8-26 8-40 0z" fill="#ef3c67" />
      <path d="M80 4L38 90h84z" fill="#fff3cf" opacity=".2" />
      <ellipse cx="80" cy="84" rx="42" ry="7" fill="#fff3cf" opacity=".28" />
      <Z x={80} y={85} s={0.083} acena bd={[786, 560, 800, 640]} />
      <g transform="translate(104 45)">
        <path d="M0 9h27v17a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2z" fill="#17162b" />
        <path d="M4 15h12M4 20h19" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
        <g transform="rotate(-14 0 8)">
          <path d="M0 3h27v5H0z" fill="#fff" />
          <path d="M3 3h5l-3 5H0zM12 3h5l-3 5H9zM21 3h5l-3 5h-5z" fill="#17162b" />
        </g>
      </g>
    </>
  ),
  detetive: (
    <>
      <Fundo id="detetive" de="#7fe3d0" ate="#2c8f9e" />
      <path d="M10 14h34v26H10zM116 10h34v26h-34z" fill="#fff" opacity=".5" />
      <path d="M15 21h22M15 27h16M15 33h20M121 17h22M121 23h14M121 29h20" stroke="#1d6472" strokeWidth="2" strokeLinecap="round" opacity=".6" />
      <path d="M44 27C60 8 98 8 116 22" stroke="#ff4d5e" strokeWidth="1.6" fill="none" strokeDasharray="3 2.5" />
      <Z x={74} y={112} s={0.13} be={null} bd={[806, 520, 800, 660]} boca="calma" />
      <path d="M112 63l9 15" stroke="#6b3416" strokeWidth="5" strokeLinecap="round" />
      <circle cx="104" cy="49" r="15.5" fill="#7fb6fb" />
      <g className="zvpisca">
        <ellipse cx="102" cy="49.5" rx="10.6" ry="12" fill="#12104A" />
        <ellipse cx="102.2" cy="50" rx="9" ry="10.4" fill="#fff" />
        <circle cx="101" cy="51" r="7" fill="#101a3c" />
        <circle cx="98.4" cy="47.4" r="2.6" fill="#fff" />
        <circle cx="104" cy="54" r="1.2" fill="#fff" />
      </g>
      <circle cx="104" cy="49" r="15.5" fill="none" stroke="#2a2146" strokeWidth="3.4" />
      <path d="M95 43c2-4 5-6 9-6" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </>
  ),
  foguete: (
    <>
      <Fundo id="foguete" de="#2a63ff" meio="#6a3ff5" ate="#ff7ec2" />
      <path d="M14 14h1.600v1.600H14zM140 60h1.600v1.600H140zM126 12h1.600v1.600H126zM30 52h1.200v1.200H30zM72 8h1.400v1.400H72z" fill="#fff" />
      <path className="zvpulsa" d="M34 14l1.2 3.4 3.4 1.2-3.4 1.200L34 23.200l-1.2-3.4-3.4-1.2 3.4-1.200z" fill="#fff" />
      <g className="zvboia">
        <g transform="rotate(-20 80 54)">
          <Z x={82} y={70} s={0.068} olhos="felizes" acena />
          <path className="zvbate" d="M40 62L14 56l10 8-14 3 16 4z" fill="#ffd23f" />
          <path d="M40 60l-15 1 6 4-8 3 17 3z" fill="#ff6a3d" />
          <path d="M40 53h54c18 0 30 7 38 13-8 6-20 13-38 13H40c-3-8-3-18 0-26z" fill="#f4f6ff" />
          <path d="M38 71h72c10-1 16-3 22-5-8 6-20 13-38 13H40c-1-3-2-5-2-8z" fill="#c4cdf0" />
          <path d="M110 55c10 2 17 7 22 11-5 4-12 9-22 11 4-7 4-15 0-22z" fill="#ff4f86" />
          <circle cx="98" cy="66" r="5.6" fill="#4c72f6" stroke="#20267a" strokeWidth="2" />
          <path d="M40 53L30 42h16l8 11zM40 79L30 88h16l8-9z" fill="#ff4f86" />
        </g>
      </g>
      <path d="M0 90c4-12 18-12 22-4 6-6 16-4 18 4zM116 90c2-8 12-10 17-4 6-8 20-6 27 4z" fill="#fff" opacity=".85" />
    </>
  ),
} satisfies Record<string, ReactNode>

export type Mundo = keyof typeof MUNDOS
export const IDS_MUNDO = Object.keys(MUNDOS) as Mundo[]

export function MundoZivo({ k, parado, className = '' }: { k: Mundo; parado?: boolean; className?: string }) {
  return (
    <svg className={'mundozv ' + (parado ? 'zvparado ' : '') + className} viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {MUNDOS[k]}
    </svg>
  )
}
