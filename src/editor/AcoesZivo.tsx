// O Zivo em ação, nos cartões que abrem ao passar o mouse (dicas.ts): cada etapa, aba ou botão tem a cena dele, e nenhuma se repete. Ele faz, de um
// jeito divertido, o que aquilo faz: malabarista com as mídias, ninja que corta o vídeo em pé, maestro dos motions. Dica nova ganha uma cena nova.
import type { ReactNode } from 'react'
import { BracoAte, type Braco } from './Zivo'
import { A, Boina, Fone, Fundo, Nota, Oculos, Z } from './zivoPecas'

// ---------- o que aparece em mais de uma ----------

/** Um motion: a placa com o texto, com o meio em (0, 0). */
const Placa = ({ t, c, w = t.length * 4.3 + 8, cor = '#fff' }: { t: string; c: string; w?: number; cor?: string }) => (
  <>
    <rect x={-w / 2} y="-6" width={w} height="13" rx="4" fill="#0b0626" opacity=".28" />
    <rect x={-w / 2} y="-7" width={w} height="13" rx="4" fill={c} />
    <text y="2.5" textAnchor="middle" fontSize="7.4" fontWeight="800" fill={cor}>
      {t}
    </text>
  </>
)
/** Uma foto de verdade, com a moldura branca: a praia, a montanha ou o prato. */
const Foto = ({ k = 0, w = 24, h = 17, video }: { k?: number; w?: number; h?: number; video?: boolean }) => {
  const [ceu, chao, sol] = [
    ['#ffb36b', '#1aa0c9', '#fff4cf'],
    ['#7cc8ff', '#3d63b8', '#fff3b8'],
    ['#ffd0e0', '#e8456f', '#fff'],
  ][k]
  return (
    <>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="2" fill="#fff" />
      <rect x={-w / 2 + 1.5} y={-h / 2 + 1.5} width={w - 3} height={h - 3} rx="1" fill={ceu} />
      <circle cx={w / 5} cy={-h / 7} r={h / 7} fill={sol} />
      <path d={`M${-w / 2 + 1.5} ${h / 2 - 1.5}V${h / 8}L${-w / 6} ${-h / 8} ${w / 10} ${h / 6} ${w / 4} ${h / 20} ${w / 2 - 1.5} ${h / 4}V${h / 2 - 1.5}z`} fill={chao} />
      {video && (
        <>
          <circle r="4.6" fill="#0b0626" opacity=".7" />
          <path d="M-1.4-2.3v4.6L2.3 0z" fill="#fff" />
        </>
      )}
    </>
  )
}
const Estrela = ({ c = '#ffe27a' }: { c?: string }) => <path d="M0-7l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill={c} />
const NotaG = ({ c = '#fff' }: { c?: string }) => <path d="M-3 6V-6l9-2.2V4M-3 6a2.6 2.1 0 1 1-5.2 0 2.6 2.1 0 0 1 5.2 0zM6 4A2.6 2.1 0 1 1 .8 4 2.6 2.1 0 0 1 6 4z" fill={c} stroke={c} strokeWidth="1.6" strokeLinejoin="round" />
const Raios = ({ c, o = 0.2 }: { c: string; o?: number }) => <path d="M80 50L-20 30V6zM80 50L10-20h30zM80 50L74-20h22zM80 50l100-60v24zM80 50l100 6v22zM80 50l40 60H92zM80 50L50 110H22zM80 50l-100 24V52z" fill={c} opacity={o} />
const em = (x: number, y: number, s = 1, r = 0) => `translate(${x} ${y})${r ? ` rotate(${r})` : ''}${s === 1 ? '' : ` scale(${s})`}`
/** Um braço que balança a partir do ombro, com o que está na mão (nas medidas da cena, ×10). */
export const Balanca = ({ lado, b, de, ate, s = 0.7, d = 0, frente, e, children }: { lado: 'e' | 'd'; b: Braco; de: number; ate: number; s?: number; d?: number; frente?: boolean; e?: string; children?: ReactNode }) => (
  <A a="zagira" alt s={s} d={d} e={e} o={lado === 'e' ? '356px 560px' : '668px 560px'} v={{ '--a': de + 'deg', '--b': ate + 'deg' }}>
    {children && <g transform={em(b[0], b[1], 10)}>{children}</g>}
    <BracoAte lado={lado} b={b} frente={frente} />
  </A>
)
/** Um de três que se revezam. */
export const Vez = ({ i, s = 4.5, children }: { i: number; s?: number; children: ReactNode }) => (
  <A a="zavez" s={s} d={(i * s) / 3 - s} e="linear" p={{ opacity: i ? 0 : 1 }}>
    {children}
  </A>
)
const Surge = ({ x, y, d = 0, s = 3.6, k = 1, r = 0, children }: { x: number; y: number; d?: number; s?: number; k?: number; r?: number; children: ReactNode }) => (
  <g transform={em(x, y, k, r)}>
    <A a="zasurge" s={s} d={d}>
      {children}
    </A>
  </g>
)

/** A nave dele (sem braços à mostra), parada no ar: a luz desce dela até o lugar onde o vídeo é solto. O vídeo entra entre a luz e a nave. */
const Nave = ({ children }: { children?: ReactNode }) => (
  <>
    <Fundo id="nave" de="#5a4fd6" meio="#3a2f9e" ate="#1d1552" />
    <circle cx="80" cy="36" r="46" fill="#8f7bff" opacity=".2" />
    <circle cx="80" cy="36" r="33" fill="#b7a8ff" opacity=".16" />
    {[[14, 20, 0], [34, 40, 0.7], [24, 66, 1.3], [132, 16, 0.4], [148, 46, 1], [122, 38, 1.6], [48, 14, 1.9]].map(([x, y, d]) => (
      <g key={x} transform={em(x, y, 0.36)}>
        <A a="zapisca" s={2.2} d={-d}>
          <Estrela c="#fff" />
        </A>
      </g>
    ))}
    <path d="M0 90V84Q80 76 160 84V90z" fill="#130d3c" />
    <linearGradient id="mz-naveluz" x2="0" y2="1">
      <stop stopColor="#c9f6ff" stopOpacity=".9" />
      <stop offset="1" stopColor="#7fdcff" stopOpacity=".22" />
    </linearGradient>
    <A a="zaluz" s={2.4}>
      <path d="M64 54h32l14 32q-30 5-60 0z" fill="url(#mz-naveluz)" />
    </A>
    <ellipse cx="80" cy="86" rx="30" ry="3" fill="#b9f3ff" opacity=".5" />
    {children}
    <g transform="translate(80 46)">
      <A a="zavai" alt s={1.6} v={{ '--y': '-2px' }}>
        <A a="zaengole" s={4.4} o="0 8px">
          <Z x={0} y={15} s={0.0635} be={null} bd={null} olhos="felizes" boca="fala" semPlay />
          <path d="M-25 3C-25-50 25-50 25 3z" fill="#bfeeff" opacity=".2" />
          <path d="M-25 3C-25-50 25-50 25 3" fill="none" stroke="#dff7ff" strokeWidth="1.3" opacity=".85" />
          <path d="M-19-6C-18-20-13-28-6-32" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".7" />
          <ellipse cy="12" rx="17" ry="4" fill="#d5f8ff" />
          <path d="M-46 5C-46 0-28-3 0-3S46 0 46 5 26 14 0 14-46 10-46 5z" fill="#ff5fa8" />
          <path d="M-46 5C-46 10-26 14 0 14S46 10 46 5C36 9 20 10 0 10S-36 9-46 5z" fill="#b92f86" />
          <path d="M-30-.6C-18 2 18 2 30-.6 20-2.300 12-3 0-3S-20-2.300-30-.6z" fill="#ffb3d6" />
          {[-34, -17, 0, 17, 34].map((x, i) => (
            <A key={x} a="zapisca" s={1.2} d={-i * 0.24} o={`${x}px 5.5px`}>
              <circle cx={x} cy={i % 4 ? 6 : 4.8} r="2.2" fill="#ffe27a" />
            </A>
          ))}
        </A>
      </A>
    </g>
  </>
)

// ---------- o que ele veste ----------

const Cartola = (
  <>
    <path d="M376 250L396 60C470 36 566 36 636 60L654 250Z" fill="#241a4d" />
    <path d="M636 60L654 250C620 262 580 268 540 270C590 210 610 120 600 48Z" fill="#150f33" />
    <path d="M381 206C466 234 566 234 650 206L654 250C566 280 462 280 376 250Z" fill="#ff4d86" />
    <path d="M318 256C440 312 590 312 712 256" stroke="#241a4d" strokeWidth="36" strokeLinecap="round" fill="none" />
  </>
)
const Capacete = (
  <>
    <path d="M352 268C346 130 430 76 512 76S678 130 672 268C566 300 458 300 352 268Z" fill="#ffd02e" />
    <path d="M672 268C678 130 594 76 512 76C590 110 620 190 606 284C630 280 652 274 672 268Z" fill="#eaa711" />
    <path d="M478 80h68v128h-68z" fill="#fff" opacity=".75" />
    <path d="M326 270C450 318 576 318 698 270" stroke="#f0b312" strokeWidth="34" strokeLinecap="round" fill="none" />
  </>
)
const Formatura = (
  <>
    <path d="M388 210V288C450 316 574 316 636 288V210L512 256z" fill="#1c1b4a" />
    <path d="M512 64L768 174 512 266 256 174z" fill="#2c2b6e" />
    <path d="M512 266L768 174V188L512 282 256 188V174z" fill="#15143a" />
    <path d="M512 174L734 194V292" stroke="#ffd23f" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <circle cx="734" cy="304" r="18" fill="#ffd23f" />
  </>
)
const Redondos = (
  <g fill="none" stroke="#2a1a4a" strokeWidth="13">
    <circle cx="428" cy="412" r="57" />
    <circle cx="596" cy="412" r="57" />
    <path d="M485 408Q512 392 539 408" />
  </g>
)
const Quepe = (
  <>
    <path d="M352 210C330 100 440 60 512 60S694 100 672 210L640 268C560 244 464 244 384 268Z" fill="#23337d" />
    <path d="M384 268L372 222C462 194 562 194 652 222L640 268C560 244 464 244 384 268Z" fill="#141d52" />
    <path d="M366 282C450 236 574 236 658 282 600 312 424 312 366 282Z" fill="#0c1236" />
    <path d="M512 92l15 31 34 5-25 24 6 34-30-16-30 16 6-34-25-24 34-5z" fill="#ffd23f" />
  </>
)
const Coroa = (
  <>
    <path d="M372 262L350 92 440 168 512 62 584 168 674 92 652 262C560 290 464 290 372 262Z" fill="#ffd23f" />
    <path d="M652 262L674 92 584 168C606 210 612 250 600 276C620 272 636 268 652 262Z" fill="#eea51a" />
    <circle cx="512" cy="216" r="22" fill="#ff4d86" />
    <circle cx="430" cy="222" r="15" fill="#39c6ff" />
    <circle cx="594" cy="222" r="15" fill="#2bd48a" />
  </>
)
const Faixa = (
  <>
    <path d="M690 306C760 276 800 320 850 286C826 340 780 350 736 336C780 370 790 400 838 404C780 430 716 390 684 340Z" fill="#c4163c" />
    <path d="M346 322C440 280 590 280 680 322L686 284C590 242 440 242 356 284Z" fill="#ff3d5e" />
    <circle cx="512" cy="274" r="22" fill="#fff" />
  </>
)
const Gravata = <path d="M512 606L436 566V650ZM512 606L588 566V650Z" fill="#ff3d5e" stroke="#ff3d5e" strokeWidth="18" strokeLinejoin="round" />
const Protecao = (
  <>
    <path d="M336 404H690" stroke="#1b2a5e" strokeWidth="24" />
    <rect x="372" y="358" width="284" height="104" rx="48" fill="#bff6ff" opacity=".34" />
    <rect x="372" y="358" width="284" height="104" rx="48" fill="none" stroke="#fff" strokeWidth="18" />
    <path d="M408 392l30-16" stroke="#fff" strokeWidth="14" strokeLinecap="round" />
  </>
)

const Palha = (
  <>
    <path d="M364 262C360 116 430 60 522 60S672 112 664 262Z" fill="#f2c25b" />
    <path d="M365 214C450 246 580 246 664 214V262C572 288 456 288 364 262Z" fill="#e8406b" />
    <path d="M276 262C400 306 624 306 748 262 706 334 318 334 276 262Z" fill="#f9d98a" stroke="#dba43a" strokeWidth="10" strokeLinejoin="round" />
  </>
)

// ---------- as peças de algumas cenas ----------

const Engrenagem = ({ r, c, n = 10 }: { r: number; c: string; n?: number }) => (
  <>
    {Array.from({ length: n }, (_, i) => (
      <rect key={i} x={-r * 0.14} y={-r * 1.24} width={r * 0.28} height={r * 0.5} rx={r * 0.06} fill={c} transform={`rotate(${(i * 360) / n})`} />
    ))}
    <circle r={r} fill={c} />
    <circle r={r * 0.62} fill="#fff" opacity=".2" />
    <circle r={r * 0.3} fill="#1a1346" />
  </>
)
const ondaDe = (x: number, w: number, y: number, h: number, suja?: boolean) =>
  Array.from({ length: Math.floor(w / 4) }, (_, i) => {
    const v = h * (suja ? 0.35 + 0.65 * Math.abs(Math.sin(i * 7.3)) : 0.16 + 0.84 * Math.abs(Math.sin(i * 0.55)))
    return `M${x + i * 4 + 1} ${(y - v / 2).toFixed(1)}v${v.toFixed(1)}`
  }).join('')
const Onda = ({ d, c }: { d: string; c: string }) => <path d={d} stroke={c} strokeWidth="2.2" strokeLinecap="round" fill="none" />
const Erro = ({ t }: { t: string }) => (
  <>
    <path d="M-13-9h26a4 4 0 0 1 4 4V5a4 4 0 0 1-4 4H4l-4 5-4-5h-9a4 4 0 0 1-4-4V-5a4 4 0 0 1 4-4z" fill="#ff5470" />
    <text y="3" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#fff">
      {t}
    </text>
  </>
)
const Balao = ({ t, c }: { t: string; c: string }) => (
  <>
    <path d="M-20-11h40a6 6 0 0 1 6 6V5a6 6 0 0 1-6 6H-6l-9 7 2-7h-7a6 6 0 0 1-6-6V-5a6 6 0 0 1 6-6z" fill="#fff" />
    <text y="3.6" textAnchor="middle" fontSize="10.5" fontWeight="800" fill={c}>
      {t}
    </text>
  </>
)
const PlugE = <path d="M-16 0H-5M-6-5h7a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-7z" stroke="#ffd23f" strokeWidth="3" fill="#ffd23f" strokeLinejoin="round" />

// ---------- as cenas ----------

export const ACOES = {
  /** Mídias, trilha, efeitos e motion: malabarismo com tudo o que entra no vídeo. */
  /** Upload: ele puxa o vídeo para dentro da nave. */
  nave: (
    <Nave>
      <g transform="translate(80 76)">
        <A a="zasobe" s={4.4}>
          <rect x="-13" y="-8.5" width="26" height="17" rx="3" fill="#fff" />
          <rect x="-11.5" y="-7" width="23" height="14" rx="2" fill="#6d4bf5" />
          <path d="M-7.5-3v6l5-3z" fill="#fff" />
          <text x="4.8" y="2" textAnchor="middle" fontSize="5.4" fontWeight="800" fill="#fff">
            MP4
          </text>
        </A>
        <A a="zasolta" s={4.4} p={{ opacity: 0 }}>
          <path d="M8 4l3.2 11 2.5-4.3 4.9-.9z" fill="#fff" stroke="#130d3c" strokeWidth="1" strokeLinejoin="round" />
        </A>
      </g>
    </Nave>
  ),
  /** A mesma, esperando: quem leva o vídeo até a luz é a cena (cenas.ts). */
  naveLivre: <Nave />,
  malabares: (
    <>
      <Fundo id="malabares" de="#ff6aa2" meio="#a93bd6" ate="#4a24b8" />
      <Raios c="#fff" o={0.13} />
      <ellipse cx="80" cy="92" rx="62" ry="12" fill="#2a1172" opacity=".6" />
      <g className="zvbate">
        <Z x={80} y={101} s={0.1} be={[238, 470, 250, 620]} bd={[786, 470, 774, 620]} olhos="felizes" />
      </g>
      {[<Foto key="f" w={26} h={18} />, <NotaG key="n" c="#7ff0c0" />, <Placa key="t" t="Uau!" c="#ff8a3d" />].map((x, i) => (
        <A key={i} a="zamalabar" s={3.3} d={-i * 1.1} e="linear">
          <A a="zagira" alt s={0.8} v={{ '--a': '-10deg', '--b': '10deg' }}>
            {x}
          </A>
        </A>
      ))}
    </>
  ),
  /** Minhas mídias: ele solta a foto no lugar dela, na linha do tempo. */
  encaixa: (
    <>
      <Fundo id="encaixa" de="#3fd0ee" meio="#3b86ea" ate="#3b3fc4" />
      <circle cx="80" cy="40" r="46" fill="#fff" opacity=".13" />
      <Z x={80} y={97} s={0.108} frente be={[330, 512, 270, 610]} bd={[694, 512, 754, 610]} semPlay />
      <path d="M0 64h160v26H0z" fill="#17124a" />
      <path d="M0 64h160v1.6H0z" fill="#6f86ff" />
      <rect x="5" y="69" width="51" height="16" rx="3" fill="#6f86b8" />
      <rect x="104" y="69" width="51" height="16" rx="3" fill="#6f86b8" />
      <path d={ondaDe(9, 44, 77, 9)} stroke="#c7d4f5" strokeWidth="1.4" strokeLinecap="round" />
      <path d={ondaDe(108, 44, 77, 9)} stroke="#c7d4f5" strokeWidth="1.4" strokeLinecap="round" />
      <rect x="59" y="68" width="42" height="18" rx="3" fill="none" stroke="#fff" strokeWidth="1.3" strokeDasharray="3 2.4" opacity=".8" />
      <g transform="translate(80 53)">
        <A a="zaencaixa" s={3.4}>
          <Foto w={42} h={19} />
        </A>
      </g>
    </>
  ),
  /** Controle de Efeitos: na mesa de som, e a luz muda com o que ele mexe. */
  /** O Controle de Efeitos: numa mesa de controles, cada ajuste muda a imagem na hora. Ela começa pequena, torta e sem cor. */
  mesa: (
    <>
      <Fundo id="mesa" de="#3b2a9c" meio="#251a6e" ate="#120d3c" />
      <rect x="58" y="4" width="98" height="50" rx="5" fill="#0b0826" stroke="#6f5cff" strokeWidth="1.6" />
      <path d="M58 29h98M107 4v50" stroke="#fff" strokeWidth=".6" strokeDasharray="2 2.5" opacity=".28" />
      <clipPath id="mz-mesatela">
        <rect x="59" y="5" width="96" height="48" rx="4" />
      </clipPath>
      <g clipPath="url(#mz-mesatela)">
        <g transform="translate(107 29)">
          <A a="zmtam" s={7.5}>
            <A a="zmgiro" s={7.5}>
              <A a="zmcor" s={7.5}>
                <Foto w={74} h={42} />
              </A>
            </A>
          </A>
        </g>
      </g>
      {[[70, 12, 0], [146, 14, 0.1], [142, 46, 0.2]].map(([x, y, d]) => (
        <g key={x} transform={em(x, y, 0.9)}>
          <A a="zmpronto" s={7.5} d={d - 7.5} p={{ opacity: 0 }}>
            <Estrela />
          </A>
        </g>
      ))}
      <Z x={25} y={92} s={0.092} be={null} bd={null} olhos="felizes" semPlay />
      <path d="M52 58h100a5 5 0 0 1 5 4.5L160 90H46l1.5-27.5A5 5 0 0 1 52 58z" fill="#2c2570" />
      <path d="M52 58h100a5 5 0 0 1 5 4.5v1.5H47.5v-1.5A5 5 0 0 1 52 58z" fill="#7c5cff" />
      {(
        [
          ['Tamanho', 66, '#39c6ff'],
          ['Giro', 99, '#ff7eb6'],
          ['Cor', 132, '#ffd23f'],
        ] as const
      ).map(([t, x, c], i) => (
        <g key={t} transform={em(x, 0)}>
          <A a="zmvez" s={7.5} d={i * 1.95 - 7.5} p={{ opacity: 0 }}>
            <rect x="-15" y="61" width="30" height="28" rx="5" fill={c} opacity=".3" />
          </A>
          <text y="87.5" textAnchor="middle" fontSize="6" fontWeight="700" fill="#fff">
            {t}
          </text>
          {i === 1 ? (
            <g transform="translate(0 71)">
              <circle r="8.5" fill="#0f0b33" />
              <A a="zmbotao" s={7.5}>
                <circle r="6.8" fill={c} />
                <path d="M0-1.5v-4" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
              </A>
            </g>
          ) : (
            <>
              <path d="M0 64v15" stroke="#0f0b33" strokeWidth="4" strokeLinecap="round" />
              <A a={i ? 'zmbarra3' : 'zmbarra1'} s={7.5}>
                <rect x="-6.5" y="61.5" width="13" height="5" rx="2.2" fill={c} />
              </A>
            </>
          )}
        </g>
      ))}
      <path className="zmbraco" stroke="#4f86f7" strokeWidth="7" strokeLinecap="round" fill="none" />
      <A a="zmmao" s={7.5} p={{ transform: 'translate(132px,64px)' }}>
        <circle r="5.2" fill="#5ba6fb" />
        <circle cx="-1.4" cy="-1.6" r="1.5" fill="#a8d8ff" opacity=".7" />
      </A>
    </>
  ),
  /** Aberturas: a cortina abre e ele se apresenta. */
  cortina: (
    <>
      <Fundo id="cortina" de="#1c1a6b" ate="#0d0930" />
      <path d="M80-6L30 90h100z" fill="#fff3cf" opacity=".22" />
      <ellipse cx="80" cy="82" rx="50" ry="8" fill="#fff3cf" opacity=".3" />
      <Z x={80} y={82} s={0.082} acena chapeu={Cartola} roupa={Gravata} semPlay olhos="felizes" />
      <Surge x={80} y={77} s={4.4} d={-3.4} k={1.15}>
        <Placa t="Meu canal" c="#4c72f6" />
      </Surge>
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(160 0) scale(-1 1)' : undefined}>
          <A a="zacortina" s={4.4} p={{ transform: 'translateX(-60px)' }}>
            <path d="M-4 0h86v90H-4z" fill="#d32652" />
            <path d="M8 0v90M26 0v90M44 0v90M62 0v90" stroke="#a5163f" strokeWidth="6" />
            <path d="M78 0h4v90h-4z" fill="#ffd166" />
          </A>
        </g>
      ))}
      <path d="M0 0h160v7c-14 8-26 8-40 0-14 8-26 8-40 0-14 8-26 8-40 0-14 8-26 8-40 0z" fill="#ef3c67" />
      <path d="M0 0h160v2H0z" fill="#ffd166" />
    </>
  ),
  /** Motion Graphics: os textos saem da cartola do mágico. */
  magico: (
    <>
      <Fundo id="magico" de="#7a2ff0" meio="#4a1fa8" ate="#1c0d52" />
      <circle cx="54" cy="42" r="42" fill="#c08bff" opacity=".22" />
      <Z
        x={54}
        y={101}
        s={0.108}
        be={[270, 690, 250, 600]}
        bd={null}
        chapeu={Cartola}
        semPlay
        roupa={Gravata}
        atras={
          <>
            <path d="M380 520C260 620 230 800 210 960H820C800 800 770 620 644 520Z" fill="#e8264f" />
            <Balanca lado="d" b={[826, 520, 770, 640]} de={-12} ate={16}>
              <path d="M-1 1L15-13" stroke="#17102e" strokeWidth="3" strokeLinecap="round" />
              <path d="M12.5-11L15-13" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            </Balanca>
          </>
        }
      />
      {(
        [
          ['Dica 1', '#ff4f9a', '-16px', '-49px'],
          ['Uau!', '#2bbf8a', '15px', '-34px'],
          ['100%', '#ff8a3d', '-8px', '-20px'],
        ] as const
      ).map(([t, c, x, y], i) => (
        <g key={t} transform="translate(126 66)">
          <A a="zasalta" s={3.6} d={i * 0.5} v={{ '--x': x, '--y': y }}>
            <Placa t={t} c={c} />
          </A>
        </g>
      ))}
      <path d="M109 62h34l-4 28h-26z" fill="#17102e" />
      <ellipse cx="126" cy="62" rx="20" ry="4.6" fill="#2d2058" />
      <ellipse cx="126" cy="62" rx="14" ry="2.8" fill="#0a0618" />
      <path d="M110.5 71h31l-.9 6h-29.2z" fill="#ff4d86" />
      <g transform="translate(103 30)">
        <A a="zapisca" s={1.1}>
          <Estrela />
        </A>
      </g>
    </>
  ),
  /** Legendas: no karaokê, a letra acende na hora de cada palavra. */
  karaoke: (
    <>
      <Fundo id="karaoke" de="#ff4f9a" meio="#8a2be0" ate="#2a1172" />
      <path d="M80 14L-10 90h40zM80 14l90 76h-40z" fill="#ffe27a" opacity=".16" />
      <path d="M80 0v5" stroke="#fff" strokeWidth="1.2" />
      <Z x={80} y={94} s={0.104} boca="fala" olhos="felizes" bd={null} be={[232, 440, 240, 600]}>
        <Balanca lado="d" frente b={[668, 592, 800, 690]} de={-3} ate={4} s={0.5}>
          <path d="M4 5L-7-3" stroke="#1a1548" strokeWidth="5" strokeLinecap="round" />
          <circle cx="-9" cy="-4.5" r="5.2" fill="#1a1548" />
          <circle cx="-9.5" cy="-5" r="4.2" fill="#e6ebff" />
          <path d="M-12.5-6l6 4M-11-8.5l5 3.5" stroke="#9aa6d8" strokeWidth=".9" />
        </Balanca>
      </Z>
      {[22, 138].map((x, i) => (
        <g key={x} transform={em(x, 24)}>
          <circle r="11" fill="#e9e4ff" />
          <A a="zapisca" s={0.9} d={-i * 0.4}>
            <path d="M-7-7h5v5h-5zM2-7h5v5H2zM-2.5-2h5v5h-5zM-9 0h4v4h-4zM5 1h5v4H5zM-3 5h5v4h-5z" fill="#b28bff" />
          </A>
          <path d="M0-11v-20" stroke="#fff" strokeWidth="1.2" />
        </g>
      ))}
      <rect x="14" y="68" width="132" height="17" rx="6" fill="#120a33" opacity=".92" />
      {(
        [
          ['Canta', 40],
          ['junto', 78],
          ['comigo', 119],
        ] as const
      ).map(([t, x], i) => (
        <g key={t}>
          <text x={x} y="80.5" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#fff">
            {t}
          </text>
          <Vez i={i} s={2.7}>
            <text x={x} y="80.5" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#ffd84a">
              {t}
            </text>
          </Vez>
        </g>
      ))}
    </>
  ),
  /** O play de cada fala: no sofá, com o controle remoto na mão. */
  sofa: (
    <>
      <Fundo id="sofa" de="#ffc48a" meio="#f58a6b" ate="#b2487a" />
      <path d="M0 78h160v12H0z" fill="#7a2f5c" />
      <path d="M4 46c0-6 5-9 10-9h48c6 0 10 3 10 9v36H4z" fill="#3f8f8a" />
      <Z x={36} y={90} s={0.094} be={null} bd={null} frente>
        <Balanca lado="d" frente b={[830, 560, 750, 660]} de={0} ate={-5} s={0.6}>
          <rect x="-2" y="-9" width="6" height="14" rx="2" fill="#1a1548" transform="rotate(52)" />
          <circle cx="4" cy="-3" r="1.3" fill="#ff4d5e" />
        </Balanca>
      </Z>
      <path d="M0 62c0-4 3-6 7-6s6 2 6 6v22H0zM62 66c0-4 3-6 6-6s7 2 7 6v18H62zM4 76h68v8H4z" fill="#56b0a6" />
      <A a="zapisca" s={0.9}>
        <path d="M75 50q3 4 1 8M79 47q5 6 2 13" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </A>
      <path d="M112 72v8M100 81h24" stroke="#1a1040" strokeWidth="4" strokeLinecap="round" />
      <rect x="86" y="14" width="68" height="58" rx="5" fill="#1a1040" />
      <rect x="89" y="17" width="62" height="52" rx="3" fill="#3a2f9e" />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={em(93, 22 + i * 15)}>
          <circle cx="5" cy="5.5" r="5" fill="#fff" />
          <path d="M3.5 3v5l4-2.5z" fill="#3a2f9e" />
          <rect x="13" y="1" width="41" height="9" rx="3" fill="#fff" opacity=".22" />
          <A a="zaenche" s={4.2} d={i * 0.8} o="13px 0" e="linear">
            <rect x="13" y="1" width="41" height="9" rx="3" fill="#5bd0ff" />
          </A>
        </g>
      ))}
    </>
  ),
  /** Editar o vídeo todo: com seis braços, ele faz tudo ao mesmo tempo. */
  polvo: (
    <>
      <Fundo id="polvo" de="#4a7bff" meio="#5a3af0" ate="#a32bd0" />
      <Raios c="#fff" o={0.12} />
      <Z
        x={80}
        y={100}
        s={0.098}
        be={null}
        bd={null}
        olhos="felizes"
        boca="fala"
        atras={
          <>
            <Balanca lado="e" b={[60, 250, 250, 330]} de={-5} ate={6} s={0.6}>
              <g transform="translate(-2 -7) rotate(-14)">
                <path d="M0 0L-5-13M0 0L5-13" stroke="#e8edff" strokeWidth="3" strokeLinecap="round" />
                <circle cx="-4" cy="4" r="3.4" fill="none" stroke="#ff4d74" strokeWidth="2.6" />
                <circle cx="4" cy="4" r="3.4" fill="none" stroke="#ff4d74" strokeWidth="2.6" />
              </g>
            </Balanca>
            <Balanca lado="d" b={[964, 250, 774, 330]} de={6} ate={-5} s={0.75}>
              <g transform="translate(6 -11)">
                <Foto w={27} h={19} />
              </g>
            </Balanca>
            <Balanca lado="e" b={[-40, 500, 170, 470]} de={5} ate={-5} s={0.8}>
              <g transform="translate(-6 -5) scale(1.2)">
                <NotaG c="#7ff0c0" />
              </g>
            </Balanca>
            <Balanca lado="d" b={[1064, 500, 854, 470]} de={-5} ate={5} s={0.55}>
              <g transform="translate(6 -11)">
                <Placa t="Olá!" c="#ff8a3d" />
              </g>
            </Balanca>
            <Balanca lado="e" b={[60, 740, 200, 580]} de={-5} ate={6} s={0.7}>
              <path d="M2 4L-7-7" stroke="#1a1548" strokeWidth="4.4" strokeLinecap="round" />
              <circle cx="-9" cy="-9.5" r="5.4" fill="#e6ebff" />
              <path d="M-13-10l6 5M-11-13.5l6 5" stroke="#9aa6d8" strokeWidth="1" />
            </Balanca>
            <Balanca lado="d" b={[964, 740, 824, 580]} de={5} ate={-6} s={0.65}>
              <g transform="translate(8 -8) scale(1.3)">
                <Estrela />
              </g>
            </Balanca>
          </>
        }
      />
    </>
  ),
  /** Com base em outro vídeo: ele se olha no modelo e fica com o mesmo estilo. */
  espelho: (
    <>
      <Fundo id="espelho" de="#46406f" ate="#28234c" />
      <A a="zacopia" s={4.4}>
        <path d="M80 0h80v90H80z" fill="#ff8a3d" />
        <path d="M120 44L80 10V0h12zM120 44l-6-44h16zM120 44l40-34v16zM120 44l40 30v16h-6zM120 44l6 46h-16zM120 44L80 78V62z" fill="#ffd166" opacity=".6" />
      </A>
      <path d="M0 0h80v90H0z" fill="#ff8a3d" />
      <path d="M40 44L0 10V0h12zM40 44L34 0h16zM40 44L80 10v16zM40 44l40 30v16h-6zM40 44l6 46H30zM40 44L0 78V62z" fill="#ffd166" opacity=".6" />
      <g className="zvbate">
        <Z x={40} y={92} s={0.085} be={[250, 430, 240, 600]} bd={[790, 700, 800, 600]} rosto={<>{Oculos}{Boina}</>} semPlay roupa={Gravata} />
      </g>
      <g className="zvbate">
        <Z
          x={120}
          y={92}
          s={0.085}
          be={[250, 430, 240, 600]}
          bd={[790, 700, 800, 600]}
          semPlay
          roupa={<A a="zacopia" s={4.4}>{Gravata}</A>}
          rosto={<A a="zacopia" s={4.4}>{Oculos}{Boina}</A>}
        />
      </g>
      <path d="M80 0v90" stroke="#fff" strokeWidth="2.4" />
      <circle cx="80" cy="46" r="9" fill="#fff" />
      <path d="M75.5 46h8M80.5 42.5l3.5 3.5-3.5 3.5" stroke="#e8264f" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  /** Decupar com Zivo IA: os erros aparecem, e ele acerta todos com o martelo. */
  martelo: (
    <>
      <Fundo id="martelo" de="#8be36b" meio="#2fb98a" ate="#167a8c" />
      <path d="M0 26c12-8 22-8 32 0s22 8 32 0 22-8 32 0 22 8 32 0 22-8 32 0V0H0z" fill="#fff" opacity=".16" />
      <Z
        x={62}
        y={99}
        s={0.106}
        be={[262, 700, 240, 610]}
        bd={null}
        olhos="felizes"
        atras={
          <A a="zamartelo" s={1.7} e="linear" o="668px 560px">
            <g transform="translate(850 400) scale(10)">
              <path d="M0 0L9-14" stroke="#8a4b22" strokeWidth="3.4" strokeLinecap="round" />
              <g transform="translate(10 -16) rotate(33)">
                <rect x="-12" y="-7" width="24" height="14" rx="3" fill="#ff4d74" />
                <path d="M-8-7v14M8-7v14" stroke="#fff" strokeWidth="2.4" />
              </g>
            </g>
            <BracoAte lado="d" b={[850, 400, 790, 560]} />
          </A>
        }
      />
      <path d="M0 70h160v20H0z" fill="#0f5a5c" />
      <path d="M0 70h160v2H0z" fill="#7ff0c0" />
      <ellipse cx="126" cy="76" rx="22" ry="5" fill="#062c33" />
      <ellipse cx="22" cy="78" rx="17" ry="4" fill="#062c33" />
      <clipPath id="za-mesa">
        <path d="M0 0h160v78H0z" />
      </clipPath>
      <g clipPath="url(#za-mesa)">
      <g transform="translate(126 62)">
        <A a="zatoma" s={1.7} o="0 14px">
          <Erro t="hum…" />
        </A>
      </g>
      <g transform="translate(22 66)">
        <A a="zaespia" s={3.4}>
          <Erro t="é…" />
        </A>
      </g>
      </g>
      <g transform="translate(126 58)">
        <A a="zabum" s={1.7} p={{ opacity: 0 }}>
          <path d="M-24-10l7 4M24-10l-7 4M-26 3h7M26 3h-7M0-20v7" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        </A>
      </g>
    </>
  ),
  /** Melhorar com 1 clique: ele pula no botão, e a voz fica limpa. */
  botao: (
    <>
      <Fundo id="botao" de="#38b6ff" meio="#2f6df0" ate="#2a2fa8" />
      <A a="zasuja" s={2.6} e="linear" p={{ opacity: 0 }}>
        <Onda d={ondaDe(4, 44, 44, 44, true) + ondaDe(114, 44, 44, 44, true)} c="#a9b8d8" />
      </A>
      <A a="zalimpa" s={2.6} e="linear">
        <Onda d={ondaDe(4, 44, 44, 44) + ondaDe(114, 44, 44, 44)} c="#fff" />
      </A>
      <path d="M46 78h68l6 12H40z" fill="#1b1c66" />
      <A a="zaaperta" s={2.6} e="linear">
        <path d="M54 70c0-5 12-8 26-8s26 3 26 8v9c0 4-12 7-26 7s-26-3-26-7z" fill="#c4163c" />
        <ellipse cx="80" cy="70" rx="26" ry="8" fill="#ff4d6a" />
        <ellipse cx="74" cy="68" rx="12" ry="2.8" fill="#fff" opacity=".35" />
      </A>
      <A a="zapulo" s={2.6} e="linear" o="80px 70px">
        <Z x={80} y={71} s={0.066} be={[240, 400, 250, 580]} bd={[784, 400, 774, 580]} olhos="felizes" />
      </A>
      <g transform="translate(80 70)">
        <A a="zabum" s={2.6} d={-0.52} p={{ opacity: 0 }}>
          <path d="M-36-8l-8-4M36-8l8-4M-38 2h-9M38 2h9" stroke="#ffe27a" strokeWidth="3" strokeLinecap="round" />
        </A>
      </g>
    </>
  ),
  /** Melhorar com Zivo IA: ele aspira o barulho e deixa só a voz. */
  aspirador: (
    <>
      <Fundo id="aspirador" de="#b58bff" meio="#7c4cf0" ate="#3a1f9e" />
      <Onda d={ondaDe(84, 76, 34, 34)} c="#fff" />
      {[
        [96, 18, 0],
        [112, 58, 0.4],
        [128, 12, 0.8],
        [146, 26, 1.2],
        [138, 58, 0.2],
        [152, 48, 1],
        [106, 34, 0.6],
        [122, 40, 1.4],
      ].map(([x, y, d]) => (
        <g key={x} transform={em(x, y)}>
          <A a="zasuga" s={1.8} d={d - 1.8} e="ease-in" v={{ '--x': 88 - x + 'px', '--y': 66 - y + 'px' }}>
            <path d="M-3.5-1.5l3-2.5 3.5 2L3.5 2 0 3.5-3.5 2z" fill="#2a1660" />
          </A>
        </g>
      ))}
      <path d="M22 80C4 60 6 40 22 44" stroke="#1a1548" strokeWidth="5" fill="none" strokeLinecap="round" />
      <Z x={42} y={96} s={0.1} be={null} bd={null} frente boca="calma">
        <A a="zavai" alt s={0.5} v={{ '--x': '18px' }}>
          <g transform="translate(700 620) scale(10)">
            <path d="M-22 4L10 4" stroke="#1a1548" strokeWidth="5.6" strokeLinecap="round" />
            <path d="M8 .5L22-7v22L8 7.5z" fill="#ff4f9a" />
            <path d="M21-8v24" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          </g>
          <BracoAte lado="d" b={[720, 660, 780, 620]} frente />
          <BracoAte lado="e" b={[480, 670, 300, 720]} frente />
        </A>
      </Z>
      <rect x="4" y="66" width="26" height="18" rx="8" fill="#ff4f9a" />
      <path d="M8 74h18" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <circle cx="10" cy="85" r="3.4" fill="#1a1548" />
      <circle cx="24" cy="85" r="3.4" fill="#1a1548" />
    </>
  ),
  /** Enviar mídias: a caixa aberta recebe as fotos, os vídeos e as pastas. */
  caixa: (
    <>
      <Fundo id="caixa" de="#ffe08a" meio="#ffb14a" ate="#f2743c" />
      <circle cx="80" cy="42" r="44" fill="#fff" opacity=".2" />
      <Z x={80} y={90} s={0.092} be={null} bd={null} olhos="felizes" />
      <path d="M44 62h72l-6 8H50z" fill="#7a4520" />
      {[
        <Foto key="0" w={26} h={18} />,
        <Foto key="1" w={26} h={18} k={1} video />,
        <g key="2" strokeWidth="2" strokeLinejoin="round">
          <path d="M-13-9h9l3 3.500h14V9h-26z" fill="#5a2fd0" stroke="#5a2fd0" />
          <path d="M-13-2h26V9h-26z" fill="#a27bff" stroke="#a27bff" />
        </g>,
      ].map((x, i) => (
        <g key={i} transform={em([58, 101, 80][i], 72)}>
          <A a="zacaixa" s={3} d={i - 3} e="cubic-bezier(.5,0,.9,.6)" v={{ '--a': [-20, 18, 10][i] + 'deg' }}>
            {x}
          </A>
        </g>
      ))}
      <path d="M44 62l-14 8 6 5 10-5zM116 62l14 8-6 5-10-5z" fill="#e8b06a" />
      <path d="M46 68h68v22H46z" fill="#d68f45" />
      <path d="M46 68h68v3H46z" fill="#b87232" />
      <path d="M74 68h12v22H74z" fill="#f2cf94" />
      <path d="M46 80C34 78 34 66 44 64M114 80c12-2 12-14 2-16" stroke="#4f86f7" strokeWidth="7" strokeLinecap="round" fill="none" />
      <circle cx="49" cy="80" r="4.8" fill="#5ba6fb" />
      <circle cx="111" cy="80" r="4.8" fill="#5ba6fb" />
    </>
  ),
  /** Crie o template: no laboratório, a arte entra no frasco e saem as placas prontas. */
  cientista: (
    <>
      <Fundo id="cientista" de="#5ef0d0" meio="#1faeb8" ate="#1c4f9e" />
      <path d="M0 14h36M0 17v-9M8 14V5M15 14V8M23 14V4M30 14V7" stroke="#fff" strokeWidth="3" opacity=".5" strokeLinecap="round" />
      <Z x={58} y={99} s={0.104} be={null} bd={[812, 470, 790, 620]} semPlay cabeca={Protecao} roupa={
        <>
          <path d="M324 512C308 600 312 797 514 797C712 797 716 600 700 512L604 548 512 700 420 548Z" fill="#fff" />
          <path d="M420 548L372 600 430 622 512 700M604 548L652 600 594 622 512 700V797" stroke="#b9c8ea" strokeWidth="12" fill="none" strokeLinejoin="round" />
        </>
      } boca="oh" />
      <path d="M0 78h160v12H0z" fill="#123a78" />
      <path d="M0 78h160v2H0z" fill="#8ff5e4" />
      <g transform="translate(103 56)">
        <A a="zamergulha" s={3.8}>
          <Foto w={22} h={16} k={2} />
        </A>
      </g>
      <path d="M96 40h14v14l12 20c1 3-1 5-4 5H88c-3 0-5-2-4-5l12-20z" fill="#e9ffff" opacity=".5" />
      <A a="zacor" s={3.8} e="linear">
        <path d="M91 62h24l7 12c1 3-1 5-4 5H88c-3 0-5-2-4-5z" fill="#ff4f9a" />
      </A>
      <path d="M94 40h18" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      {[96, 104, 110].map((x, i) => (
        <circle key={x} className="zvsobe" style={{ animationDelay: `${i * 0.7 - 2}s` }} cx={x} cy="66" r="2.2" fill="#fff" opacity=".8" />
      ))}
      {(
        [
          ['Título', '#ff4f9a'],
          ['Lista', '#ff8a3d'],
          ['Preço', '#7c5cff'],
        ] as const
      ).map(([t, c], i) => (
        <Surge key={t} x={139} y={16 + i * 19} d={1.3 + i * 0.35 - 3.8} s={3.8}>
          <Placa t={t} c={c} w={34} />
        </Surge>
      ))}
    </>
  ),
  /** Templates: no provador, cada roupa muda o estilo todo. */
  provador: (
    <>
      {['#7c5cff', '#12b886', '#ff7a45'].map((c, i) => (
        <Vez key={c} i={i}>
          <path d="M0 0h160v90H0z" fill={c} />
        </Vez>
      ))}
      <path d="M0 0h160v90H0z" fill="#fff" opacity=".1" />
      <rect x="44" y="4" width="72" height="100" rx="36" fill="#fff" opacity=".24" />
      <rect x="44" y="4" width="72" height="100" rx="36" fill="none" stroke="#fff" strokeWidth="2.4" />
      <g className="zvbate">
        <Z
          x={80}
          y={99}
          s={0.1}
          acena
          semPlay
          chapeu={
            <>
              <Vez i={0}>{Coroa}</Vez>
              <Vez i={1}>{Cartola}</Vez>
              <Vez i={2}>{Boina}</Vez>
            </>
          }
          roupa={
            <Vez i={1}>
              {Gravata}
            </Vez>
          }
          rosto={<Vez i={2}>{Oculos}</Vez>}
        />
      </g>
      {(
        [
          ['Realeza', '#4a2ad0', '#ffd23f'],
          ['Elegante', '#0b4a38', '#fff'],
          ['Artista', '#c4163c', '#ffe9c9'],
        ] as const
      ).map(([t, c, cor], i) => (
        <Vez key={t} i={i}>
          <g transform="translate(80 78) scale(1.25)">
            <Placa t={t} c={c} cor={cor} />
          </g>
        </Vez>
      ))}
      <g fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 8h30M126 8h30M12 8v5M26 8v5M134 8v5M148 8v5" />
        <path d="M12 13l-7 7 4 5 3-2v18h12V23M26 13l7 7-4 5" opacity=".9" />
        <path d="M134 13l-7 28h14zM148 13l-5 9h11z" />
      </g>
    </>
  ),
  /** Motions com Zivo IA: o maestro chama cada texto na batida certa. */
  maestro: (
    <>
      <Fundo id="maestro" de="#ff9a5c" meio="#d8407a" ate="#571a78" />
      <path d="M-4 24q42-14 84 0t84 0M-4 31q42-14 84 0t84 0M-4 38q42-14 84 0t84 0" stroke="#fff" strokeWidth="1" fill="none" opacity=".5" />
      <Z
        x={80}
        y={103}
        s={0.104}
        be={null}
        bd={null}
        semPlay
        boca="calma"
        roupa={
          <>
            <path d="M322 540C308 610 312 797 514 797C716 797 716 610 702 540C650 590 590 610 556 612L512 740 468 612C430 608 370 590 322 540Z" fill="#17102e" />
            {Gravata}
          </>
        }
        atras={
          <>
            <Balanca lado="e" b={[232, 420, 230, 600]} de={-14} ate={10} s={0.9} />
            <Balanca lado="d" b={[792, 420, 794, 600]} de={14} ate={-10} s={0.9}>
              <path d="M0 0L13-13" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            </Balanca>
          </>
        }
      />
      <Surge x={26} y={26}>
        <Placa t="Dica 1" c="#5a3af0" />
      </Surge>
      <Surge x={135} y={32} d={0.9}>
        <Placa t="50%" c="#12a07a" />
      </Surge>
      <Surge x={24} y={56} d={1.8}>
        <Placa t="Olha!" c="#e8264f" />
      </Surge>
      <path d="M62 74h36l5 12H57z" fill="#2a1450" />
      <path d="M80 86v6" stroke="#2a1450" strokeWidth="4" />
      <path d="M67 77.5h10M66 81h11M83 77.5h10M83 81h11" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity=".8" />
      <Nota x={118} y={60} cor="#ffe27a" />
      <Nota x={46} y={40} d={1.2} cor="#ffe27a" />
    </>
  ),
  /** Criar do zero: na obra, peça por peça. */
  obra: (
    <>
      <Fundo id="obra" de="#8fd8ff" ate="#ffe9b0" />
      <path d="M94-2h70M102-2v10M150-2v90" stroke="#f0a21a" strokeWidth="4" />
      <path d="M145 8l10 10M155 8l-10 10M145 28l10 10M155 28l-10 10M145 48l10 10M155 48l-10 10" stroke="#f0a21a" strokeWidth="1.6" />
      <path d="M0 80h160v10H0z" fill="#c98058" />
      <Z
        x={46}
        y={85}
        s={0.09}
        be={null}
        bd={null}
        chapeu={Capacete}
        olhos="felizes"
        atras={<BracoAte lado="e" b={[262, 420, 240, 600]} />}
      >
        <Balanca lado="d" b={[800, 520, 780, 640]} de={-24} ate={14} s={0.42}>
          <path d="M0 0l5-11" stroke="#8a4b22" strokeWidth="3" strokeLinecap="round" />
          <rect x="-2" y="-16" width="15" height="7" rx="2" fill="#4a5478" transform="rotate(20 5 -12)" />
        </Balanca>
      </Z>
      <rect x="86" y="64" width="54" height="16" rx="3" fill="#7c5cff" />
      <text x="113" y="75.5" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff">
        Título
      </text>
      <rect x="86" y="46" width="26" height="17" rx="3" fill="#ff4f9a" />
      <circle cx="99" cy="54.5" r="5" fill="#fff" />
      <g transform="translate(127 54.5)">
        <A a="zaguincho" s={3.6}>
          <path d="M0-80v66M0-14l-10 5M0-14l10 5" stroke="#4a5478" strokeWidth="1.5" />
        </A>
        <A a="zadesce" s={3.6}>
          <Foto w={26} h={17} />
        </A>
      </g>
    </>
  ),
  /** Aberturas com Zivo IA: ele acende o pavio, e a logo explode no céu. */
  fogos: (
    <>
      <Fundo id="fogos" de="#141050" meio="#3a1a86" ate="#c0397e" />
      <path d="M12 12h1.6v1.6H12zM36 30h1.2v1.2H36zM60 10h1.6v1.6H60zM150 60h1.6v1.6H150zM20 50h1.4v1.4H20z" fill="#fff" />
      <path d="M0 90V74h10v-8h12v10h10V62h14v28zM112 90V70h12v-9h12v12h10V62h14v28z" fill="#120a33" />
      <Z x={48} y={97} s={0.098} be={[262, 420, 240, 600]} bd={[826, 660, 780, 560]} boca="oh" />
      <A a="zafoguete" s={3.2} e="linear">
        <path d="M112 84l-3-12c0-5 3-8 3-8s3 3 3 8z" fill="#ffd23f" />
        <path d="M110 84h4l-2 8z" fill="#ff6a3d" />
      </A>
      <g transform="translate(112 34)">
        {['#ffd23f', '#5bd0ff', '#ff6fa8'].map((c, i) => (
          <A key={c} a="zaexplode" s={3.2} d={i * 0.07}>
            <path
              d={Array.from({ length: 12 }, (_, k) => {
                const a = ((k + i / 3) * Math.PI) / 6
                const [p, q] = [23 - i * 2, 31 - i * 4]
                return `M${(Math.cos(a) * p).toFixed(1)} ${(Math.sin(a) * p).toFixed(1)}L${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}`
              }).join('')}
              stroke={c}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </A>
        ))}
        <A a="zalogo" s={3.2}>
          <circle r="17" fill="#fff" />
          <circle r="14" fill="#5a3af0" />
          <path d="M-5-8v16L9 0z" fill="#fff" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
        </A>
      </g>
    </>
  ),
  /** Miniatura: o clique do fotógrafo, e a capa sai pronta. */
  fotografo: (
    <>
      <Fundo id="fotografo" de="#ff5f7e" meio="#e0356e" ate="#7a1a6b" />
      <circle cx="52" cy="44" r="42" fill="#fff" opacity=".14" />
      <Z x={52} y={101} s={0.108} frente semPlay be={[404, 640, 300, 680]} bd={[620, 640, 724, 680]} olhos="felizes">
        <g transform="translate(512 640) scale(10)">
          <rect x="-13" y="-9" width="26" height="18" rx="3.5" fill="#1d1740" />
          <path d="M-6-9l2-4h8l2 4z" fill="#1d1740" />
          <rect x="6" y="-7" width="5" height="3" rx="1" fill="#ffe27a" />
          <circle r="6.6" fill="#4a4488" />
          <circle r="4.4" fill="#5bd0ff" />
          <circle cx="-1.4" cy="-1.4" r="1.3" fill="#fff" />
        </g>
      </Z>
      <g transform="translate(121 45) rotate(5)">
        <A a="zarevela" s={3.6}>
          <rect x="-34" y="-23" width="68" height="46" rx="3" fill="#fff" />
          <rect x="-31" y="-20" width="62" height="40" rx="1.5" fill="#ffce3d" />
          <path d="M-31-20h14L-2 20h-29zM31-20h-8L6 20h25z" fill="#ff7a3d" opacity=".55" />
          <g transform="translate(-14 32) scale(.56)">
            <Z x={0} y={18} s={0.128} be={null} bd={null} semPernas boca="oh" />
          </g>
          <text x="13" y="1" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff" stroke="#c4163c" strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">
            UAU!
          </text>
          <path d="M22 13C14 15 8 14 4 10M3.5 14.5V9.5h5" stroke="#c4163c" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </A>
      </g>
      <A a="zaflash" s={3.6} e="linear" p={{ opacity: 0 }}>
        <path d="M0 0h160v90H0z" fill="#fff" />
      </A>
    </>
  ),
  /** Cortes para Reels e Shorts: o ninja corta o vídeo deitado em três em pé. */
  ninja: (
    <>
      <Fundo id="ninja" de="#ffb0a0" meio="#f0607a" ate="#5b1f6e" />
      <circle cx="44" cy="40" r="32" fill="#fff" opacity=".28" />
      <Z
        x={40}
        y={95}
        s={0.096}
        r={4}
        be={[250, 680, 240, 590]}
        bd={null}
        cabeca={Faixa}
        boca="calma"
        atras={
          <A a="zaespada" s={3.2} o="668px 560px">
            <g transform="translate(830 480) scale(10)">
              <path d="M2-3L26-30" stroke="#f3f6ff" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M-2-6L6 1" stroke="#ffd23f" strokeWidth="3" strokeLinecap="round" />
              <path d="M2-3L-4 4" stroke="#17102e" strokeWidth="3.6" strokeLinecap="round" />
            </g>
            <BracoAte lado="d" b={[830, 480, 780, 610]} />
          </A>
        }
      />
      {[0, 1, 2].map((i) => (
        <A key={i} a="zacorte" s={3.2} v={{ '--x': (i - 1) * 4.5 + 'px', '--y': ['3px', '-3px', '3px'][i], '--a': [-4, 0, 4][i] + 'deg' }} o={`${95 + i * 20}px 46px`}>
          <rect x={85 + i * 20} y="26" width="20.2" height="40" fill={['#ffc36b', '#5bd0ff', '#7be0b0'][i]} />
          <circle cx={95 + i * 20} cy="42" r="5" fill="#4c72f6" />
          <path d={`M${88 + i * 20} 66c0-12 3-16 7-16s7 4 7 16z`} fill="#4c72f6" />
          <circle cx={93.2 + i * 20} cy="41.5" r="1.1" fill="#fff" />
          <circle cx={96.8 + i * 20} cy="41.5" r="1.1" fill="#fff" />
          <path d={`M${85 + i * 20} 26h20.2v3H${85 + i * 20}zM${85 + i * 20} 63h20.2v3H${85 + i * 20}z`} fill="#17102e" />
        </A>
      ))}
      <A a="zarisco" s={3.2} e="linear" p={{ opacity: 0 }}>
        <path d="M108 14l-6 64M128 14l-6 64" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      </A>
    </>
  ),
  /** Títulos e capítulos: na máquina de escrever. */
  datilografa: (
    <>
      <Fundo id="datilografa" de="#ffe6b8" meio="#f7b27a" ate="#b8604e" />
      <Z x={40} y={99} s={0.1} be={null} bd={null} boca="calma" />
      <A a="zapapel" s={4.2} e="steps(4, jump-none)">
        <rect x="72" y="26" width="66" height="70" rx="2" fill="#fff" />
        {['Como surfar', '0:00 Início', '1:24 A onda', '#surf'].map((t, i) => (
          <A key={t} a="zaescreve" s={4.2} d={i * 1.05} e="linear">
            <text x="77" y={36 + i * 11} fontSize={i ? 6.8 : 8.4} fontWeight="800" fill={['#241a63', '#4a5478', '#4a5478', '#4c72f6'][i]}>
              {t}
            </text>
          </A>
        ))}
      </A>
      <path d="M62 57h86l6 33H56z" fill="#2f9e94" />
      <path d="M62 57h86l1 4H61z" fill="#7fe3d0" />
      <rect x="57" y="53" width="8" height="8" rx="3" fill="#1a4f55" />
      <rect x="145" y="53" width="8" height="8" rx="3" fill="#1a4f55" />
      <path d="M72 73h64M69 81h70" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray="0 9" />
      <A a="zavai" alt s={0.17} v={{ '--y': '5px' }}>
        <path d="M54 62Q66 58 82 68" stroke="#4f86f7" strokeWidth="7.4" strokeLinecap="round" fill="none" />
        <circle cx="83" cy="69" r="4.8" fill="#5ba6fb" />
      </A>
      <path d="M0 88h160v4H0z" fill="#8a3f1e" />
    </>
  ),
  /** Outros idiomas: a volta ao mundo, cumprimentando em cada língua. */
  globo: (
    <>
      <Fundo id="globo" de="#ffd1e8" meio="#b79bff" ate="#5b6cf0" />
      <path className="zvonda" d="M14 30c3-5 9-5 11 0 5-1 8 2 8 5H8c0-3 2-5 6-5zM130 58c3-4 8-4 10 0 4 0 7 2 7 5h-23c0-3 2-5 6-5z" fill="#fff" opacity=".8" />
      <clipPath id="za-globo">
        <circle cx="60" cy="112" r="52" />
      </clipPath>
      <circle cx="60" cy="112" r="52" fill="#2aa7e8" />
      <g clipPath="url(#za-globo)">
        <A a="zarola" s={7} e="linear">
          {[0, 104].map((x) => (
            <path key={x} transform={`translate(${x} 0)`} d="M12 78c8-8 20-10 24-3s-4 8-2 14-12 9-18 3-10-8-4-14zM52 66c10-4 22 0 24 6s-8 6-6 12-14 6-18-2-8-12 0-16zM88 80c6-6 18-6 20 1s-6 12-14 11-12-6-6-12z" fill="#4ed08a" />
          ))}
        </A>
      </g>
      <Z x={60} y={67} s={0.07} acena boca="fala" olhos="felizes" bd={[790, 640, 800, 580]} />
      {(
        [
          ['Olá!', '#4a2ad0'],
          ['Hello!', '#e0264f'],
          ['¡Hola!', '#0f8a62'],
        ] as const
      ).map(([t, c], i) => (
        <Vez key={t} i={i}>
          <g transform="translate(118 30) scale(1.2)">
            <Balao t={t} c={c} />
          </g>
        </Vez>
      ))}
    </>
  ),
  /** Conexões: ele liga um cabo no outro. */
  /** As falas cortadas: com a lanterna na testa, ele acha o que saiu do vídeo. */
  lanterna: (
    <>
      <Fundo id="lanterna" de="#262a63" meio="#171a45" ate="#0b0c26" />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={em(88, 11 + i * 25)}>
          <A a="zaacha" s={5.4} d={[0, 1.7, 3.5][i] - 5.4}>
            <rect width="64" height="18" rx="6" fill="#3a2350" stroke="#ff7d9c" strokeWidth="1.2" strokeDasharray="4 3" />
            <circle cx="10" cy="9" r="5" fill="#ff5f84" />
            <path d="M8 7l4 4M12 7l-4 4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
            <path d={`M20 6.5h${[36, 28, 34][i]}M20 12h${[22, 32, 18][i]}`} stroke="#f3dcea" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M18 9.3h42" stroke="#ff5f84" strokeWidth="1.6" strokeLinecap="round" />
          </A>
        </g>
      ))}
      <linearGradient id="mz-facho">
        <stop stopColor="#fff3b0" stopOpacity=".75" />
        <stop offset="1" stopColor="#fff3b0" stopOpacity=".12" />
      </linearGradient>
      <Z x={36} y={98} s={0.1} be={null} bd={null} semPlay />
      <A a="zavarre" s={5.4} o="42px 34px">
        <path d="M46 31L158 14V62L46 39z" fill="url(#mz-facho)" />
        <rect x="35" y="29" width="12" height="12" rx="3.5" fill="#ffd23f" />
        <rect x="45" y="30" width="3.5" height="10" rx="1.5" fill="#fffbe0" />
      </A>
      <path d="M20 41Q36 32 53 39" stroke="#ff8a3d" strokeWidth="3.2" strokeLinecap="round" fill="none" />
    </>
  ),
  /** Os cortes finos de uma fala: ela é a sanfona que ele abre e fecha. */
  sanfona: (
    <>
      <Fundo id="sanfona" de="#ffd36b" meio="#ff8f5a" ate="#c4366e" />
      <circle cx="80" cy="42" r="46" fill="#fff" opacity=".16" />
      <circle cx="80" cy="42" r="33" fill="#fff" opacity=".14" />
      <path d="M0 80h160v10H0z" fill="#8a2458" />
      <Z x={80} y={94} s={0.102} be={null} bd={null} olhos="felizes" semPlay />
      {[-1, 1].map((l) => (
        <g key={l} transform={`translate(80 0) scale(${l} 1)`}>
          <A a="zavai" alt s={1.5} v={{ '--x': '18px' }} p={{ transform: 'translateX(18px)' }}>
            <path d="M12 56Q24 48 29 56" stroke="#4f86f7" strokeWidth="7" strokeLinecap="round" fill="none" />
            <rect x="17" y="54" width="9" height="28" rx="3.5" fill="#2a1a5e" />
            <path d="M21.5 60v16" stroke="#ffd23f" strokeWidth="2" strokeLinecap="round" />
            <circle cx="28" cy="67" r="5.2" fill="#5ba6fb" />
          </A>
        </g>
      ))}
      <A a="zaestica" alt s={1.5} o="80px 68px">
        <rect x="45" y="56" width="70" height="24" rx="2" fill="#7c5cff" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path key={i} d={`M${45 + i * 10} 56h5v24h-5z`} fill="#9a80ff" />
        ))}
        <path d="M52 64v8M59 60v16M66 63v10M73 59v18M80 63v10M87 60v16M94 64v8M101 61v14M108 64v8" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      </A>
      <Nota x={20} y={34} />
      <Nota x={134} y={28} d={-1.1} cor="#fff3b0" />
      <Nota x={30} y={16} d={-1.8} cor="#ffe1f0" />
    </>
  ),
  /** Mostrar as legendas: o avião dele puxa a faixa com o que está sendo dito. */
  aviao: (
    <>
      <Fundo id="aviao" de="#3f9bff" meio="#7cc8ff" ate="#d6f1ff" />
      <circle cx="20" cy="16" r="9" fill="#fff3b0" />
      {[[18, 74, 0], [70, 14, -1.2], [132, 78, -0.6], [120, 12, -2]].map(([x, y, d]) => (
        <A key={x} a="zavai" alt s={3.4} d={d} v={{ '--x': '-9px' }}>
          <path d={`M${x} ${y}h20a5 5 0 0 0 0-10 8 8 0 0 0-15-2 6.5 6.5 0 0 0-5 12z`} fill="#fff" opacity=".9" />
        </A>
      ))}
      <A a="zavoa" s={5.6}>
        <A a="zavai" alt s={1.1} v={{ '--y': '-3px' }}>
          <path d="M92 50L112 50" stroke="#24305e" strokeWidth="1.4" />
          <path d="M4 37h88v26H4l7-13z" fill="#17142b" />
          <text x="51" y="54.5" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">
            Oi, <tspan fill="#ffd23f">gente!</tspan>
          </text>
          <Z x={130} y={66} s={0.06} be={null} bd={null} olhos="felizes" semPlay />
          <path d="M108 38l8 10-4 3-9-3z" fill="#c4234f" />
          <path d="M108 48Q130 43 150 47c5 1 6 9 0 12-12 5-30 5-38-1z" fill="#ff4d6d" />
          <path d="M112 58c8 6 26 6 38 1 3-1 4-4 4-6-14 6-30 7-42 5z" fill="#c4234f" />
          <path d="M122 56h20l-7 8h-20z" fill="#ffe27a" />
          <path d="M136 43q8-7 10 3z" fill="#d6f6ff" opacity=".85" />
          <A a="zapisca" s={0.22} o="156px 52px">
            <path d="M156 40v24" stroke="#24305e" strokeWidth="2.6" strokeLinecap="round" />
          </A>
          <circle cx="155" cy="52" r="2.6" fill="#24305e" />
        </A>
      </A>
    </>
  ),
  /** Enquadrar: o quadro fecha nele, e o resto fica de fora. */
  recorte: (
    <>
      <Fundo id="recorte" de="#ffc48a" meio="#ff8f7a" ate="#8a3f8f" />
      <circle cx="34" cy="22" r="10" fill="#fff3b0" />
      <path d="M0 66L30 38 54 60 82 32 116 62 136 46 160 64V90H0z" fill="#8a4a96" />
      <path d="M0 76Q60 64 160 74V90H0z" fill="#4f2a6e" />
      <Z x={104} y={86} s={0.074} acena />
      <A a="zaenquadra" s={5} p={{ transform: 'translate(104px,46px)' }}>
        <path fillRule="evenodd" d="M-300-300h600v600h-600zM-32-31h64v62h-64z" fill="#0b0626" opacity=".62" />
        <path d="M-10.7-31v62M10.7-31v62M-32-10.3h64M-32 10.3h64" stroke="#fff" strokeWidth=".6" opacity=".45" />
        <path d="M-32-20v-11h11M21-31h11v11M32 20v11h-11M-21 31h-11v-11" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </A>
    </>
  ),
  /** A grade: de skate, ele para bem em cima da linha, e ela acende. */
  alinha: (
    <>
      <Fundo id="alinha" de="#20c6c0" meio="#1b7fb8" ate="#2a3a94" />
      <path d="M0 82h160v8H0z" fill="#16235e" />
      <path d="M53.3 0v90M106.7 0v90M0 30h160M0 60h160" stroke="#fff" strokeWidth="1.2" opacity=".55" strokeDasharray="4 3" />
      <A a="zaalinha" s={4.8} o="106px 80px">
        <Z x={106.7} y={79} s={0.096} be={[262, 540, 250, 610]} bd={[772, 540, 780, 610]} />
        <path d="M86 77q4 4 8 4h26q4 0 8-4" stroke="#ffb52e" strokeWidth="4" strokeLinecap="round" fill="none" />
        <circle cx="96" cy="84" r="3.2" fill="#ff4f86" />
        <circle cx="118" cy="84" r="3.2" fill="#ff4f86" />
      </A>
      <A a="zaacende" s={4.8}>
        <path d="M106.7 0v90M0 30h160" stroke="#ffe27a" strokeWidth="1.8" />
        {[[70, 14], [144, 14], [146, 48]].map(([x, y]) => (
          <g key={y + x} transform={em(x, y, 0.8)}>
            <Estrela />
          </g>
        ))}
      </A>
    </>
  ),
  /** Tela cheia: a televisão pequena cresce até tomar a cena toda. */
  telao: (
    <>
      <Fundo id="telao" de="#4a3a8c" ate="#1c1440" />
      <path d="M0 70h160v20H0z" fill="#120c30" />
      <path d="M46 66h68v7H46z" fill="#7a4a2a" />
      <path d="M52 73v10M108 73v10" stroke="#5e3519" strokeWidth="4" strokeLinecap="round" />
      <A a="zapisca" s={1.2}>
        <path d="M40 24v-9h11M109 15h11v9M120 57v9h-5M45 66h-5v-9" stroke="#8fe3ff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </A>
      <A a="zatela" s={4.6} o="80px 45px">
        <rect x="-3" y="-3" width="166" height="96" rx="9" fill="#0b0826" />
        <rect x="1" y="1" width="158" height="88" rx="6" fill="#ff9a5c" />
        <circle cx="80" cy="44" r="38" fill="#fff" opacity=".28" />
        <circle cx="80" cy="44" r="27" fill="#fff" opacity=".28" />
        <path d="M1 72Q50 58 100 70T159 66V83a6 6 0 0 1-6 6H7a6 6 0 0 1-6-6z" fill="#1aa0c9" />
        <Z x={80} y={88} s={0.098} be={[262, 420, 240, 600]} bd={[762, 420, 790, 600]} olhos="felizes" />
      </A>
    </>
  ),
  /** Cortar a fala inteira: ela passa na máquina de picar papel. */
  triturador: (
    <>
      <Fundo id="triturador" de="#c9d6ff" meio="#8aa2f0" ate="#4a4fb0" />
      <path d="M0 82h160v8H0z" fill="#2c2f7a" />
      <Z x={38} y={88} s={0.09} be={[258, 640, 250, 600]} bd={[930, 520, 840, 660]} olhos="felizes" />
      <path d="M86 58h60v20H86z" fill="#1d2050" />
      <clipPath id="mz-picado">
        <path d="M80 60h72v30H80z" />
      </clipPath>
      <g clipPath="url(#mz-picado)">
        <A a="zasai" s={4.2}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <path key={i} d={`M${94 + i * 6.3} 56q${i % 2 ? 3 : -3} 9 0 16t0 ${11 + (i % 3) * 2}`} stroke={i % 3 ? '#fff' : '#ff8fae'} strokeWidth="3.6" fill="none" />
          ))}
        </A>
      </g>
      <clipPath id="mz-papel">
        <path d="M80-60h72V41H80z" />
      </clipPath>
      <g clipPath="url(#mz-papel)">
        <A a="zaentra" s={4.2}>
          <rect x="91" y="8" width="50" height="30" rx="4" fill="#fff" />
          <circle cx="101" cy="18" r="5.5" fill="#7c5cff" />
          <path d="M99.5 15.2v5.6l4.4-2.8z" fill="#fff" />
          <path d="M111 15h23M111 21h16M97 30h35" stroke="#b9bfe6" strokeWidth="3" strokeLinecap="round" />
        </A>
      </g>
      <path d="M86 40h60a4 4 0 0 1 4 4v18H82V44a4 4 0 0 1 4-4z" fill="#e8455f" />
      <path d="M88 41h56" stroke="#5c1226" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M82 57h68v5H82z" fill="#b3263f" />
      <A a="zapisca" s={0.8}>
        <circle cx="142" cy="50" r="2.6" fill="#ffe27a" />
      </A>
      <circle cx="80" cy="54" r="5" fill="#5ba6fb" />
    </>
  ),
  /** Os cortes finos: na barbearia, ele apara a pontinha da fala. */
  barbeiro: (
    <>
      <Fundo id="barbeiro" de="#bff1ff" meio="#6cc4f0" ate="#3a6fd0" />
      <path d="M0 78h160v12H0z" fill="#23408f" />
      <rect x="8" y="12" width="9" height="42" rx="4.5" fill="#fff" />
      <path d="M8 24l9-7v7l-9 7zM8 37l9-7v7l-9 7zM8 50l9-7v7l-9 7z" fill="#ff4d6d" />
      <path d="M6 12h13M6 54h13" stroke="#23408f" strokeWidth="4" strokeLinecap="round" />
      <path d="M118 64v14M106 80h24" stroke="#16265c" strokeWidth="5" strokeLinecap="round" />
      <rect x="86" y="58" width="64" height="8" rx="4" fill="#e8455f" />
      <A a="zaapara" s={3.8} o="88px 44px">
        <path d="M91 30h-6l-4 4 4 4-5 4 5 4-5 4 5 4-3 4h9z" fill="#ff7d9c" />
      </A>
      <rect x="90" y="30" width="58" height="28" rx="5" fill="#7c5cff" />
      <path d="M90 30h7v28h-7z" fill="#a48dff" />
      <path d="M102 41v6M107 37v14M112 40v8M117 35v18M122 39v10M127 36v16M132 41v6M137 38v12M142 41v6" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <Z x={46} y={87} s={0.088} be={[318, 690, 262, 640]} bd={null} olhos="felizes" roupa={<path d="M330 548Q514 610 698 548L712 640C712 740 620 797 514 797S312 740 312 640z" fill="#fff" opacity=".92" />} semPlay />
      <A a="zamaquina" s={3.8}>
        <path d="M58 58Q66 60 72 48" stroke="#4f86f7" strokeWidth="7" strokeLinecap="round" fill="none" />
        <rect x="64" y="40" width="18" height="9" rx="4" fill="#1c1b3a" />
        <path d="M82 40h4v9h-4z" fill="#dfe6ff" />
        <path d="M86 41.5h2M86 44.5h2M86 47.5h2" stroke="#8b9bd4" strokeWidth="1.4" />
        <circle cx="72" cy="48" r="5" fill="#5ba6fb" />
      </A>
    </>
  ),
  /** Como funciona: o professor, com a explicação para tocar na lousa. */
  professor: (
    <>
      <Fundo id="professor" de="#ffd98a" meio="#f7a35c" ate="#b8553a" />
      <rect x="62" y="8" width="92" height="66" rx="5" fill="#8a4f2a" />
      <rect x="66" y="12" width="84" height="58" rx="2.5" fill="#1f6b58" />
      <path d="M70 66q20-6 36 0t40-2" stroke="#fff" strokeWidth="5" opacity=".07" strokeLinecap="round" fill="none" />
      <A a="zaescala" alt s={0.9} o="108px 36px" v={{ '--a': '1', '--b': '1.1' }}>
        <circle cx="108" cy="36" r="16" fill="#fff" />
        <path d="M103 28v16l13-8z" fill="#1f6b58" stroke="#1f6b58" strokeWidth="3" strokeLinejoin="round" />
      </A>
      <path d="M76 61h64" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" opacity=".3" />
      <A a="zaenche" s={4.8} o="76px 61px" e="linear">
        <path d="M76 61h64" stroke="#ffd166" strokeWidth="3.6" strokeLinecap="round" />
      </A>
      <path d="M0 80h160v10H0z" fill="#7a3a26" />
      <Z x={32} y={86} s={0.09} be={null} bd={null} chapeu={<></>} rosto={<>{Redondos}{Formatura}</>} boca="fala" roupa={Gravata} semPlay />
      <path d="M14 60q-5 9 6 11M49 60q6 9-5 11" stroke="#4f86f7" strokeWidth="6.6" strokeLinecap="round" fill="none" />
      <rect x="18" y="66" width="28" height="9" rx="1.5" fill="#e8264f" />
      <path d="M20 73h25" stroke="#fff" strokeWidth="1.8" />
      <circle cx="19" cy="71" r="4.2" fill="#5ba6fb" />
      <circle cx="45" cy="71" r="4.2" fill="#5ba6fb" />
    </>
  ),
  /** As dicas: ele é o botão da chave, e corre para ligar e desligar. */
  chave: (
    <>
      <Fundo id="chave" de="#4a4d74" meio="#33365a" ate="#1d1f3a" />
      <A a="zaacende" s={4.6}>
        <path d="M0 0h160v90H0z" fill="#5b2fd6" />
        <circle cx="113" cy="45" r="62" fill="#c25cff" opacity=".35" />
        <circle cx="113" cy="45" r="46" fill="#ff9ae6" opacity=".25" />
      </A>
      <rect x="14" y="14" width="132" height="62" rx="31" fill="#10122b" />
      <rect x="17" y="17" width="126" height="56" rx="28" fill="#5a5e86" />
      <A a="zaacende" s={4.6}>
        <rect x="17" y="17" width="126" height="56" rx="28" fill="#8b5cff" />
        <path d="M34 33l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM60 26l2 4.5 4.5 2-4.5 2-2 4.5-2-4.5-4.5-2 4.5-2zM58 53l2 4.5 4.5 2-4.5 2-2 4.5-2-4.5-4.5-2 4.5-2z" fill="#ffe27a" />
      </A>
      <clipPath id="mz-botaochave">
        <circle cx="47" cy="45" r="25" />
      </clipPath>
      <A a="zachave" s={4.6}>
        <circle cx="47" cy="48" r="26" fill="#0b0626" opacity=".35" />
        <circle cx="47" cy="45" r="26" fill="#fff" />
        <g clipPath="url(#mz-botaochave)">
          <circle cx="47" cy="45" r="25" fill="#dfe6ff" />
          <Z x={47} y={96} s={0.086} be={null} bd={null} />
        </g>
      </A>
    </>
  ),
  /** Novo projeto: ele rega, e nasce um vídeo novo. */
  jardim: (
    <>
      <Fundo id="jardim" de="#8fe3ff" meio="#8df0c4" ate="#2fb98a" />
      <circle cx="136" cy="16" r="10" fill="#fff3b0" />
      <A a="zaescala" alt s={1.8} o="136px 16px" v={{ '--a': '1', '--b': '1.14' }}>
        <circle cx="136" cy="16" r="15" fill="#fff3b0" opacity=".35" />
      </A>
      <path d="M18 24h20a5 5 0 0 0 0-10 8 8 0 0 0-15-2 6.5 6.5 0 0 0-5 12z" fill="#fff" opacity=".85" />
      <path d="M0 72Q46 58 92 68T160 64V90H0z" fill="#23956f" />
      <path d="M0 80Q60 70 160 78V90H0z" fill="#7a4a2a" />
      <path d="M12 84h12M40 86h9M74 84h7M128 86h12M146 82h8" stroke="#5e3519" strokeWidth="2" strokeLinecap="round" />
      <Z x={44} y={84} s={0.088} be={[330, 700, 262, 640]} bd={null} olhos="felizes" />
      <g transform="translate(128 80)">
        <A a="zabrota" s={4.6}>
          <path d="M0 0C-2-12 2-20 0-34" stroke="#1c7d4d" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M0-10C-12-10-14-18-14-20-6-20 0-18 0-10zM0-16C10-16 13-23 13-26 5-26 0-22 0-16z" fill="#37c978" />
          <g transform="translate(0 -40)">
            <A a="zaabre" s={4.6}>
              {[0, 60, 120, 180, 240, 300].map((r) => (
                <ellipse key={r} cy="-12" rx="6.5" ry="8.5" transform={`rotate(${r})`} fill={r % 120 ? '#ff9ad0' : '#ff5fa8'} />
              ))}
              <circle r="9.5" fill="#6d4bf5" />
              <path d="M-3-5v10l8-5z" fill="#fff" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
            </A>
          </g>
        </A>
        <path d="M-9 1Q0-5 9 1z" fill="#5e3519" />
      </g>
      <A a="zarega" s={4.6} o="60px 56px">
        <path d="M58 54Q66 58 74 52" stroke="#4f86f7" strokeWidth="7" strokeLinecap="round" fill="none" />
        <path d="M76 44h16l2 16H74z" fill="#ffb52e" />
        <path d="M92 54l12-11 2.5 2.5L94 59z" fill="#e8921a" />
        <path d="M101 40l8 8" stroke="#e8921a" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M78 44Q84 34 91 44" fill="none" stroke="#e8921a" strokeWidth="2.6" />
        <circle cx="75" cy="52" r="5" fill="#5ba6fb" />
      </A>
      <A a="zapinga" s={4.6} e="linear">
        {[0, 1, 2, 3].map((i) => (
          <A key={i} a="zapapel" s={0.5} d={-i * 0.13} e="linear" v={{ animationDirection: 'reverse' }}>
            <path d={`M${108 + i * 6} ${61 + (i % 2) * 5}v4`} stroke="#2f8dff" strokeWidth="2.2" strokeLinecap="round" />
          </A>
        ))}
      </A>
    </>
  ),
  /** Meus projetos: a estante com os vídeos guardados, e ele na escada que corre. */
  estante: (
    <>
      <Fundo id="estante" de="#3a1d6e" ate="#1c0f42" />
      {[0, 1].map((l) => (
        <g key={l}>
          <path d={`M4 ${40 + l * 40}h152v4H4z`} fill="#a8683a" />
          <path d={`M4 ${43 + l * 40}h152v1.5H4z`} fill="#71401f" />
          {[0, 1, 2, 3, 4].map((c) => {
            const cartao = <Foto k={(c + l) % 3} w={24} h={17} video />
            // (os dois que ele tira da prateleira)
            const sai = l ? -1 : [2, 4].indexOf(c)
            return (
              <g key={c} transform={em(20 + c * 30, 30 + l * 40, 1)}>
                {sai < 0 ? cartao : <A a="zatira" s={6} d={sai ? 3 - 6 : 0}>{cartao}</A>}
              </g>
            )
          })}
        </g>
      ))}
      <path d="M4 9h152" stroke="#d9a15f" strokeWidth="2.4" strokeLinecap="round" />
      <A a="zaescada" s={6}>
        <path d="M34 8L30 90M54 8l4 82" stroke="#ffd27a" strokeWidth="3" strokeLinecap="round" />
        <path d="M33 24h22M32 40h24M31 56h26M30 72h28" stroke="#ffd27a" strokeWidth="2.6" strokeLinecap="round" />
        <Z x={45} y={82} s={0.074} be={null} bd={null} olhos="felizes" />
        <path d="M34 58Q27 54 31 45M56 58q7-4 2-13" stroke="#4f86f7" strokeWidth="5.6" strokeLinecap="round" fill="none" />
        <circle cx="31.5" cy="44" r="3.8" fill="#5ba6fb" />
        <circle cx="57.5" cy="44" r="3.8" fill="#5ba6fb" />
      </A>
    </>
  ),
  /** O projeto que se salva sozinho: ele toma conta do cofre. */
  cofre: (
    <>
      <Fundo id="cofre" de="#2fd3c4" meio="#1b8fb0" ate="#153a78" />
      <circle cx="104" cy="46" r="46" fill="#fff" opacity=".12" />
      <path d="M0 80h160v10H0z" fill="#0e2a5c" />
      <Z x={34} y={86} s={0.088} be={null} bd={null} olhos="felizes" chapeu={<></>} rosto={Quepe} />
      <path d="M20 58Q14 66 24 68M48 58q8 7-2 10" stroke="#4f86f7" strokeWidth="6.6" strokeLinecap="round" fill="none" />
      <path d="M78 78h10v6H78zM126 78h10v6h-10z" fill="#1d2550" />
      <rect x="72" y="16" width="70" height="64" rx="8" fill="#6f7fb8" />
      <rect x="76" y="20" width="62" height="56" rx="5" fill="#18204a" />
      <path d="M80 60h54" stroke="#33407a" strokeWidth="2" />
      <g transform="translate(107 46)">
        <A a="zaguarda" s={5}>
          <Foto w={34} h={24} video />
        </A>
      </g>
      <A a="zaporta" s={5} o="138px 48px">
        <rect x="76" y="20" width="62" height="56" rx="5" fill="#aebbe8" />
        <rect x="81" y="25" width="52" height="46" rx="3" fill="#8b9bd4" />
        <path d="M134 30v8M134 58v8" stroke="#5a69a6" strokeWidth="4" strokeLinecap="round" />
        <g transform="translate(107 48)">
          <circle r="14" fill="#e6ebff" />
          <A a="zaroda" s={5}>
            <path d="M0-12v24M-12 0h24" stroke="#5a69a6" strokeWidth="3.4" strokeLinecap="round" />
          </A>
          <circle r="4.6" fill="#ffd23f" />
        </g>
      </A>
      <g transform="translate(142 20)">
        <A a="zaok" s={5}>
          <circle r="10" fill="#22c07a" stroke="#fff" strokeWidth="2" />
          <path d="M-4.4.4l3 3.2L4.6-3.4" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </A>
      </g>
    </>
  ),
  tomada: (
    <>
      <Fundo id="tomada" de="#1f2a7a" meio="#2f3fb8" ate="#0f1650" />
      <circle cx="80" cy="44" r="44" fill="#5b8bff" opacity=".22" />
      <path d="M22 56C22 84 40 74 52 70M138 56c0 28-18 18-30 14" stroke="#ffd23f" strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="4" y="16" width="38" height="38" rx="9" fill="#fff" />
      <path d="M12 26h22a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H22l-6 5v-5h-4a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3z" fill="#e0785a" />
      <circle cx="17" cy="33.5" r="1.8" fill="#fff" />
      <circle cx="23" cy="33.5" r="1.8" fill="#fff" />
      <circle cx="29" cy="33.5" r="1.8" fill="#fff" />
      <rect x="118" y="16" width="38" height="38" rx="9" fill="#5a3af0" />
      <path d="M131 26v18l16-9z" fill="#fff" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      <Z x={80} y={100} s={0.1} be={null} bd={null} semPlay olhos="felizes" />
      <A a="zaliga" s={2.8} v={{ '--x': '-9px' }}>
        <path d="M64 66Q44 78 60 74" stroke="#4f86f7" strokeWidth="7.4" strokeLinecap="round" fill="none" />
        <g transform="translate(75 72) scale(1.15)">
          {PlugE}
          <path d="M3-2.5h5M3 2.5h5" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </g>
        <circle cx="64" cy="72" r="5" fill="#5ba6fb" />
      </A>
      <A a="zaliga" s={2.8} v={{ '--x': '9px' }}>
        <path d="M96 66q20 12 4 8" stroke="#4f86f7" strokeWidth="7.4" strokeLinecap="round" fill="none" />
        <g transform="translate(88 72) scale(-1.15 1.15)">
          {PlugE}
        </g>
        <circle cx="97" cy="72" r="5" fill="#5ba6fb" />
      </A>
      <g transform="translate(82 72)">
        <A a="zachoque" s={2.8} e="linear">
          <path d="M0-13v-9M-8-11l-5-7M8-11l5-7M0 11v6" stroke="#fff6a8" strokeWidth="2.8" strokeLinecap="round" />
        </A>
      </g>
    </>
  ),
  /** A velocidade de reprodução: na esteira, ele anda e depois corre. O vídeo, na tela da frente, é o mesmo. */
  esteira: (
    <>
      <Fundo id="esteira" de="#ffcf7d" meio="#ff9477" ate="#a8418f" />
      <circle cx="66" cy="42" r="40" fill="#fff" opacity=".14" />
      <path d="M0 81h160v9H0z" fill="#5e1f63" />
      <g transform="translate(66 78)">
        <A a="zatrota" s={5.6} e="linear">
          <Z
            x={0} y={-1} s={0.084} r={5} semPernas olhos="felizes" boca="fala"
            be={null} bd={null}
            atras={([['#3c50dc', 560, 1], ['#4f6bf2', 462, -1]] as const).map(([c, x, l]) => (
              <A key={x} a="zapasso" s={5.6} e="linear" o={`${x}px 730px`} v={{ '--a': 27 * l + 'deg', '--b': -27 * l + 'deg' }}>
                <path d={`M${x} 730V850`} stroke={c} strokeWidth="92" strokeLinecap="round" />
                <ellipse cx={x + 26} cy="872" rx="72" ry="36" fill={c} />
              </A>
            ))}
          >
            {(['e', 'd'] as const).map((l, i) => (
              <A key={l} a="zapasso" s={5.6} e="linear" o={i ? '668px 560px' : '356px 560px'} v={{ '--a': (i ? 24 : -24) + 'deg', '--b': (i ? -24 : 24) + 'deg' }}>
                <BracoAte lado={l} b={i ? [770, 660, 800, 560] : [290, 690, 236, 610]} />
              </A>
            ))}
          </Z>
        </A>
      </g>
      <clipPath id="mz-esteira-faixa">
        <rect x="24" y="77" width="88" height="8" rx="4" />
      </clipPath>
      <rect x="24" y="77" width="88" height="8" rx="4" fill="#2a1747" />
      <g clipPath="url(#mz-esteira-faixa)">
        <A a="zaesteira" s={5.6} e="linear">
          <path d={Array.from({ length: 26 }, (_, i) => `M${28 + i * 12} 77l-3 8`).join('')} stroke="#ff8fb4" strokeWidth="2.6" />
        </A>
      </g>
      <path d="M108 80L117 46" stroke="#3a2160" strokeWidth="4.4" strokeLinecap="round" />
      <path d="M104 50h12" stroke="#3a2160" strokeWidth="4" strokeLinecap="round" />
      <rect x="112" y="14" width="43" height="32" rx="6" fill="#1d1240" />
      <rect x="115" y="17" width="37" height="26" rx="4" fill="#332064" />
      {(['zasuja', 'zalimpa'] as const).map((a, i) => (
        <A key={a} a={a} s={5.6} p={{ opacity: i }}>
          <text x="133.5" y="34" textAnchor="middle" fontSize="12.500" fontWeight="850" fill={i ? '#ffe27a' : '#fff'}>
            {i ? '2,0 x' : '1,0 x'}
          </text>
        </A>
      ))}
      <A a="zalimpa" s={5.6} p={{ opacity: 1 }}>
        <path d="M8 34h17M3 46h20M10 58h13" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".8" />
      </A>
    </>
  ),
  /** A lupa do roteiro: ele pesca a palavra num mar de letras, e ela sai da água inteira. */
  pescador: (
    <>
      <Fundo id="pescador" de="#ffbe7d" meio="#f4739b" ate="#7a3fd6" />
      <circle cx="118" cy="52" r="24" fill="#fff0c2" opacity=".35" /><circle cx="118" cy="52" r="16" fill="#fff3cf" />
      <path d="M0 50Q14 40 30 47T64 48 84 50V60H0z" fill="#c2568f" opacity=".55" />
      <clipPath id="mz-pescalinha"><path d="M70 19h90v71H70z" /></clipPath>
      <path d="M0 56Q20 52.5 40 56T80 56 120 56 160 56V90H0z" fill="#3c78ee" />
      <g clipPath="url(#mz-pescalinha)">
        <A a="zapesca" s={5.6} p={{ transform: 'translateY(-34px)' }}>
          <path d="M104-50V66" stroke="#fff" strokeWidth=".9" />
          <g transform="translate(104 57)"><circle r="3.4" fill="#fff" /><path d="M-3.400 0a3.400 3.400 0 0 1 6.800 0z" fill="#ff3d5e" /></g>
          <g transform="translate(104 75)">
            <A a="zavai" alt s={0.5} v={{ '--x': '1.2px' }}>
              <path d="M16 0l11-7.500v15z" fill="#0f7fe0" /><rect x="-20" y="-8" width="40" height="16" rx="8" fill="#1c9bff" /><path d="M-20 0a8 8 0 0 1 8-8h24a8 8 0 0 1 8 8z" fill="#fff" opacity=".22" />
              <text y="3.600" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff">preço</text>
            </A>
          </g>
        </A>
      </g>
      <g opacity=".82"><path d="M0 61Q20 57.500 40 61T80 61 120 61 160 61V90H0z" fill="#2f5fd8" /><path d="M0 74Q20 71 40 74T80 74 120 74 160 74V90H0z" fill="#2747b4" /></g>
      {([['a', 71, 82], ['n', 80, 71], ['e', 90, 86], ['o', 103, 84], ['r', 116, 87], ['s', 133, 72], ['i', 128, 85], ['m', 142, 84], ['u', 152, 73]] as const).map(([l, x, y], i) => (
        <g key={l} transform={em(x, y, 1, ((i * 47) % 40) - 20)}>
          <A a="zavai" alt s={1.6 + (i % 4) * 0.3} d={-i * 0.37} v={{ '--y': '-2.4px' }}>
            <text textAnchor="middle" fontSize={9 + (i % 3)} fontWeight="800" fill="#dbe8ff" opacity=".7">{l}</text>
          </A>
        </g>
      ))}
      <A a="zarespinga" s={5.6} o="104px 61px" p={{ opacity: 0 }}>
        <path d="M90 58l-5-7M97 55l-2-9M111 55l2-9M118 58l5-7" stroke="#fff" strokeWidth="2.200" strokeLinecap="round" />
      </A>
      <Z x={34} y={80} s={0.083} be={[226, 640, 250, 560]} bd={null} semPernas olhos="felizes" boca="sorri" chapeu={Palha}>
        <Balanca lado="d" b={[800, 560, 770, 660]} de={-1.6} ate={1.6} s={1.3}>
          <path d="M-8 7L1-1" stroke="#5a2f16" strokeWidth="4.400" strokeLinecap="round" /><path d="M-2 2Q34-26 56-38" fill="none" stroke="#7a4522" strokeWidth="2.200" strokeLinecap="round" />
          <circle cx="6" cy="-1" r="3" fill="#e9ecff" /><circle cx="6" cy="-1" r="1.100" fill="#5a2f16" />
        </Balanca>
      </Z>
      <path d="M0 74h62v5.500H0z" fill="#a9683c" /><path d="M0 79.500h62v2.500H0z" fill="#7a4522" /><path d="M8 82h6v8H8zM46 82h6v8h-6z" fill="#6a3a1c" /><path d="M18 74v5.500M38 74v5.500" stroke="#7a4522" strokeWidth=".9" />
    </>
  ),
  /** A nota da voz: o jurado ouve no fone e levanta a placa. Com ruído, ela é baixa; a voz fica limpa, e a placa vira 98. */
  jurado: (
    <>
      <Fundo id="jurado" de="#a07bff" meio="#6a47e0" ate="#20125a" />
      <Raios c="#fff" o={0.12} />
      <rect x="100" y="12" width="54" height="36" rx="7" fill="#150c40" />
      <rect x="103.5" y="15.5" width="47" height="29" rx="4.5" fill="#251866" />
      <path d="M124 48h6v22h-6z" fill="#150c40" />
      {(['zasuja', 'zalimpa'] as const).map((a, i) => (
        <A key={a} a={a} s={5.6} p={{ opacity: i }}>
          <g transform="translate(127 30)">
            <Onda c={i ? '#5fe6bd' : '#ff7d93'} d={Array.from({ length: 11 }, (_, k) => { const h = i ? 2 + 8 * Math.abs(Math.sin(k * 0.62 + 0.3)) : 2 + 9 * Math.abs(Math.sin(k * 12.9 + 1) * Math.cos(k * 4.1)); const t = i ? 0 : Math.sin(k * 7.7) * 3; return `M${k * 4 - 20} ${(t - h).toFixed(1)}V${(t + h).toFixed(1)}` }).join('')} />
          </g>
          <Z x={44} y={109} s={0.115} be={null} bd={null} semPernas olhos={i ? 'felizes' : 'abertos'} boca={i ? 'sorri' : 'oh'} cabeca={<Fone cor="#39c6ff" />} />
        </A>
      ))}
      <path d="M0 72h160v18H0z" fill="#3a1f8f" /><path d="M0 72h160v3.5H0z" fill="#6c49da" />
      <g transform={em(80, 84, 0.7)}><Estrela /></g><g transform={em(66, 84, 0.45)}><Estrela /></g><g transform={em(94, 84, 0.45)}><Estrela /></g>
      <g transform="translate(44 109) scale(.115) translate(-512 -897)">
        <Balanca lado="d" b={[850, 520, 800, 640]} de={-4} ate={3} s={1.4}>
          <path d="M0 2V-14" stroke="#f3e6ff" strokeWidth="2.6" strokeLinecap="round" />
          <g transform="translate(0 -23)">
            <A a="zavira" s={5.6}>
              <circle r="13" fill="#150c40" opacity=".35" cy="1.5" /><circle r="13" fill="#fff" />
              {(['zasuja', 'zalimpa'] as const).map((a, i) => (
                <A key={a} a={a} s={5.6} p={{ opacity: i }}>
                  <circle r="11" fill="none" stroke={i ? '#1f8fff' : '#f0506e'} strokeWidth="2" />
                  <text y="4.3" textAnchor="middle" fontSize="12.5" fontWeight="900" letterSpacing="-.04em" fill={i ? '#0f5fc0' : '#c92a4b'}>{i ? 98 : 28}</text>
                </A>
              ))}
            </A>
          </g>
        </Balanca>
      </g>
      <Surge x={88} y={14} d={2.4} s={5.6} k={0.7}><Estrela /></Surge>
      <Surge x={52} y={12} d={2.6} s={5.6} k={0.5}><Estrela c="#fff" /></Surge>
    </>
  ),
  /** Configurações: o mecânico acerta as engrenagens. */
  mecanico: (
    <>
      <Fundo id="mecanico" de="#8fa0ff" meio="#5b62e0" ate="#2c2a86" />
      <g transform="translate(126 30)">
        <A a="zavolta" s={7} e="linear">
          <Engrenagem r={19} c="#ffd23f" n={12} />
        </A>
      </g>
      <g transform="translate(138 69)">
        <A a="zavolta" s={4.66} e="linear" v={{ '--a': '-360deg' }}>
          <Engrenagem r={12.5} c="#ff6fa8" n={8} />
        </A>
      </g>
      <g transform="translate(16 22)">
        <A a="zavolta" s={6} e="linear" v={{ '--a': '-360deg' }}>
          <Engrenagem r={14} c="#5cf2c8" />
        </A>
      </g>
      <Z x={62} y={99} s={0.104} be={[250, 690, 240, 600]} bd={null} chapeu={Capacete} boca="calma">
        <Balanca lado="d" b={[826, 560, 780, 660]} de={-16} ate={10} s={0.6}>
          <path d="M-5 5L11-11" stroke="#e8edff" strokeWidth="4.6" strokeLinecap="round" />
          <path d="M13.5-20.5a8.2 8.2 0 1 0 7 7l-5 1.5-3.5-3.5z" fill="#e8edff" stroke="#e8edff" strokeWidth="1" strokeLinejoin="round" />
        </Balanca>
      </Z>
    </>
  ),
} satisfies Record<string, ReactNode>

