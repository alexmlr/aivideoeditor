// As cenas dos cartões sem o mascote (o padrão): cada etapa, aba ou botão é um objeto de verdade que faz o que aquilo faz. O vídeo vira um avião de
// papel no Upload, a voz passa por um prisma, o painel do aeroporto traduz. Nenhuma se repete, e dica nova ganha uma cena nova. Todas dão uma volta
// só e recomeçam; o movimento é escrito no jeito curto do movimento.ts. Paradas (menos movimento), ficam no ponto em que já se vê o resultado.
import { createContext, memo, useContext, useId, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import type { IdDica } from './dicas'
import { ImagemSem } from './ImagensSem'
import { quadrosDe } from './movimento'
import type { Mundo } from './MundosZivo'
import { semMovimento } from './preferencias'

const [AZ, CE, RO, RS, VE, AM, VM, ES] = ['#2f8bff', '#4cc3ff', '#8b5cff', '#ff5fa2', '#35d6a0', '#ffc24a', '#ff5470', '#0c0920']
/** Onde a cena para quando não há movimento. */
const PARADA = 0.82
const Dura = createContext(6)

// ---------- as peças ----------

/** O que se mexe: f é o movimento, e (x, y), o lugar em volta do qual ele acontece. */
function M({ f, x = 0, y = 0, mais, children }: { f: string; x?: number; y?: number; mais?: number; children?: ReactNode }) {
  const ref = useRef<SVGGElement>(null)
  const s = useContext(Dura)
  const quadros = useMemo(() => quadrosDe(f, mais), [f, mais])
  useLayoutEffect(() => {
    const a = ref.current?.animate?.(quadros, { duration: s * 1000, iterations: Infinity })
    if (a && semMovimento()) {
      a.pause()
      a.currentTime = s * 1000 * PARADA
    }
    return () => a?.cancel()
  }, [quadros, s])
  return (
    <g transform={`translate(${x} ${y})`}>
      <g ref={ref}>{children}</g>
    </g>
  )
}
/** O fundo e a volta inteira: a cena acende no começo e apaga no fim. */
function Palco({ de, ate, luz = '#fff', lx = 80, ly = 30, d = 6, children }: { de: string; ate: string; luz?: string; lx?: number; ly?: number; d?: number; children: ReactNode }) {
  const id = 'pc' + useId().replace(/[^\w-]/g, '')
  return (
    <Dura.Provider value={d}>
      <linearGradient id={id + 'a'} x1="0" y1="0" x2="0.4" y2="1">
        <stop stopColor={de} />
        <stop offset="1" stopColor={ate} />
      </linearGradient>
      <radialGradient id={id + 'b'} gradientUnits="userSpaceOnUse" cx={lx} cy={ly} r="78">
        <stop stopColor={luz} stopOpacity=".3" />
        <stop offset="1" stopColor={luz} stopOpacity="0" />
      </radialGradient>
      <path d="M0 0h160v90H0z" fill={`url(#${id}a)`} />
      <path d="M0 0h160v90H0z" fill={`url(#${id}b)`} />
      <M f="0 o0|4 o1|95|100 o0">{children}</M>
    </Dura.Provider>
  )
}
/** Uma imagem com os cantos redondos e o meio em (x, y). */
export function Img({ k, x = 0, y = 0, w, h, r = 2.5, fio = true }: { k: Mundo; x?: number; y?: number; w: number; h: number; r?: number; fio?: boolean }) {
  const id = 'cl' + useId().replace(/[^\w-]/g, '')
  return (
    <g transform={`translate(${x - w / 2} ${y - h / 2})`}>
      <clipPath id={id}>
        <rect width={w} height={h} rx={r} />
      </clipPath>
      <rect y="1.6" width={w} height={h} rx={r} fill={ES} opacity=".35" />
      <g clipPath={`url(#${id})`}>
        <svg width={w} height={h}>
          <ImagemSem k={k} />
        </svg>
      </g>
      {fio && <rect x=".3" y=".3" width={w - 0.6} height={h - 0.6} rx={r} fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth=".6" />}
    </g>
  )
}
/** Só aparece onde a forma branca passou. */
function Mostra({ por, children }: { por: ReactNode; children: ReactNode }) {
  const id = 'ms' + useId().replace(/[^\w-]/g, '')
  return (
    <>
      <mask id={id} maskUnits="userSpaceOnUse" x="-160" y="-90" width="480" height="270">
        {por}
      </mask>
      <g mask={`url(#${id})`}>{children}</g>
    </>
  )
}
const T = ({ children, x = 0, y = 0, s = 7, c = '#fff', a = 'middle', w = 750, o }: { children: ReactNode; x?: number; y?: number; s?: number; c?: string; a?: 'start' | 'middle' | 'end'; w?: number; o?: number }) => (
  <text x={x} y={y} fontSize={s} fontWeight={w} fill={c} textAnchor={a} opacity={o} letterSpacing="-.02em">
    {children}
  </text>
)
/** Uma placa com texto, com o meio em (0, 0). */
export const Placa = ({ t, c, w, h = 12, s = 7, cor = '#fff' }: { t?: string; c: string; w: number; h?: number; s?: number; cor?: string }) => (
  <>
    <rect x={-w / 2} y={-h / 2 + 1.4} width={w} height={h} rx={h * 0.28} fill={ES} opacity=".35" />
    <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h * 0.28} fill={c} />
    <rect x={-w / 2} y={-h / 2} width={w} height={h / 2} rx={h * 0.28} fill="#fff" opacity=".13" />
    {t && (
      <T y={s * 0.36} s={s} c={cor}>
        {t}
      </T>
    )}
  </>
)
const barras = (n: number, w: number, h: number, ruim?: boolean) =>
  Array.from({ length: n }, (_, i) => {
    const a = ruim ? 0.3 + 0.7 * Math.abs(Math.sin(i * 12.9898) * Math.cos(i * 4.1)) : 0.16 + 0.84 * Math.abs(Math.sin(i * 0.52) * Math.cos(i * 0.21))
    const x = (-w / 2 + (w * (i + 0.5)) / n).toFixed(1)
    const torto = ruim ? Math.sin(i * 7.7) * h * 0.16 : 0
    return `M${x} ${(torto - (a * h) / 2).toFixed(1)}V${(torto + (a * h) / 2).toFixed(1)}`
  }).join('')
/** A onda de um som, com o meio em (0, 0): limpa ou cheia de ruído. */
const Onda = ({ n = 30, w = 100, h = 24, c = VE, ruim, g = (w / n) * 0.52 }: { n?: number; w?: number; h?: number; c?: string; ruim?: boolean; g?: number }) => (
  <path d={barras(n, w, h, ruim)} stroke={c} strokeWidth={g} strokeLinecap="round" />
)
/** O ponteiro, que afunda quando clica (nos pontos de clica, em %). */
const Ponteiro = ({ f, clica = [] }: { f: string; clica?: number[] }) => (
  <M f={f}>
    {clica.map((p) => (
      <M key={p} f={`0 o0 s.2|${p} o0 s.2|${p + 1} o.9 s.4|${p + 9} o0 s1.7`}>
        <circle r="7" fill="none" stroke="#fff" strokeWidth="1.2" />
      </M>
    ))}
    <M f={clica.length ? '0 s1|' + clica.map((p) => `${p - 3} s1|${p} s.78|${p + 4} s1`).join('|') : '0 s1'}>
      <path d="M0 0v12.5l3.3-2.9 2.3 4.9 2.5-1.1-2.3-4.8h4.4z" fill="#fff" stroke={ES} strokeWidth=".9" strokeLinejoin="round" />
    </M>
  </M>
)
const Certo = ({ r = 6, c = VE }: { r?: number; c?: string }) => (
  <>
    <circle r={r} fill={c} />
    <path d={`M${-r * 0.42} ${r * 0.04}l${r * 0.3} ${r * 0.32} ${r * 0.56}-${r * 0.62}`} fill="none" stroke="#fff" strokeWidth={r * 0.24} strokeLinecap="round" strokeLinejoin="round" />
  </>
)
const Toca = ({ r = 8, c = RO }: { r?: number; c?: string }) => (
  <>
    <circle r={r} fill={c} />
    <path d={`M${-r * 0.28} ${-r * 0.42}v${r * 0.84}l${r * 0.72}-${r * 0.42}z`} fill="#fff" stroke="#fff" strokeWidth={r * 0.12} strokeLinejoin="round" />
  </>
)
/** Uma tesoura em pé, com o corte em (0, 0), que fecha nos pontos de corta, em %. */
const Tesoura = ({ corta }: { corta: number[] }) => {
  const abre = (g: number) => `0 r${g}|` + corta.map((p) => `${p - 3} r${g}|${p} r0 b|${p + 4} r${g}`).join('|')
  const lado = (e: 1 | -1) => (
    <g transform={`scale(${e} 1)`}>
      <path d="M-1.5 15L.2-7 1.9 14z" fill={e > 0 ? '#e9ecff' : '#b9c0ea'} />
      <path d="M-1 13.5l3.6 8" stroke="#ff5470" strokeWidth="2.8" strokeLinecap="round" />
      <ellipse cx="4.8" cy="26" rx="4" ry="5.2" fill="none" stroke="#ff5470" strokeWidth="2.8" />
    </g>
  )
  return (
    <g transform="translate(0 -13)">
      <M y={13} f={abre(-15)}>
        <g transform="translate(0 -13)">{lado(-1)}</g>
      </M>
      <M y={13} f={abre(15)}>
        <g transform="translate(0 -13)">{lado(1)}</g>
      </M>
      <circle cy="13" r="1.3" fill="#5b628f" />
    </g>
  )
}
/** Um pedaço de película, com os furos e o meio em (0, 0). */
const Filme = ({ w, h = 26, c = '#171330', children }: { w: number; h?: number; c?: string; children?: ReactNode }) => (
  <>
    <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="1.2" fill={c} />
    <path d={`M${-w / 2 + 2} ${-h / 2 + 2.3}H${w / 2 - 1}M${-w / 2 + 2} ${h / 2 - 2.3}H${w / 2 - 1}`} stroke="#fff" strokeOpacity=".75" strokeWidth="1.7" strokeDasharray="2.4 2.2" />
    {children}
  </>
)
/** Faíscas que saem do meio, no ponto p. */
const Faisca = ({ p, c = '#fff', r = 13, n = 8 }: { p: number; c?: string; r?: number; n?: number }) => (
  <M f={`0 o0 s.2|${p} o0 s.2|${p + 2} o1 s.5|${p + 9} o0 s1.25`}>
    <path d={Array.from({ length: n }, (_, i) => `M${(Math.cos((i / n) * 6.283) * r * 0.62).toFixed(1)} ${(Math.sin((i / n) * 6.283) * r * 0.62).toFixed(1)}L${(Math.cos((i / n) * 6.283) * r).toFixed(1)} ${(Math.sin((i / n) * 6.283) * r).toFixed(1)}`).join('')} stroke={c} strokeWidth="1.3" strokeLinecap="round" />
  </M>
)
/** Um traço que se risca sozinho: o movimento mexe no d, de 1 a 0. */
const Traco = ({ d, c = '#fff', g = 1.6, f }: { d: string; c?: string; g?: number; f: string }) => (
  <M f={f}>
    <path d={d} pathLength="1" strokeDasharray="1 1.02" fill="none" stroke={c} strokeWidth={g} strokeLinecap="round" strokeLinejoin="round" />
  </M>
)
const surge = (p: number, some = 200) => `0 o0 s.4|${p} o0 s.4 b|${p + 7} o1 s1` + (some < 100 ? `|${some}|${some + 5} o0 s.7` : '')

// ---------- as cenas ----------

const CENAS: Record<IdDica, () => ReactNode> = {
  /** O vídeo se dobra, vira um avião de papel e pousa na área de envio. */
  up: () => (
    <Palco de="#173a8f" ate="#0b1236" luz={CE} lx={120}>
      <rect x="93" y="21" width="56" height="42" rx="5" fill="#fff" fillOpacity=".06" stroke={CE} strokeWidth="1" strokeDasharray="3.5 2.6" />
      <M f="0 o0|58 o0|64 o1"><rect x="93" y="21" width="56" height="42" rx="5" fill={CE} fillOpacity=".16" stroke={CE} strokeWidth="1.6" /></M>
      <Mostra por={<Traco f="0 o0 d1|24 o1 d1|56 d0" d="M30 60C44 22 78 12 98 28S112 48 121 42" c="#fff" g={6} />}>
        <path d="M30 60C44 22 78 12 98 28S112 48 121 42" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1" strokeDasharray="2 3" strokeLinecap="round" />
      </Mostra>
      <M x={30} y={58} f="0 o1 s1|10 i|18 sx.75 sy.1 r-20|19 o0"><Img k="surf" w={42} h={25} /></M>
      <M f="0 o0 x30 y58 s.6 r-34|17 o0|19 o1 s1.05 l|27 x40 y34 r-42 l|37 x62 y19 r-14 l|47 x90 y23 r24 l|56 x121 y42 r12|61 o1 s1.15|62 o0">
        <path d="M-15-9L16 0-15 9l5-9z" fill="#fff" />
        <path d="M-10 0L16 0-15 9z" fill="#b9d4ff" />
        <path d="M-10 0l-2.5 11 7-6z" fill="#7fa9ef" />
      </M>
      <M x={121} y={42} f="0 o0 sx.7 sy.1|61 o0 b|68 o1 sx1 sy1"><Img k="surf" w={50} h={36} /></M>
      <M x={121} y={42} f={surge(70)}><Toca c={AZ} /></M>
    </Palco>
  ),
  /** A tesoura corta a película: os erros caem e o resto se junta. */
  cut: () => (
    <Palco de="#3b1c5e" ate="#130b2e" luz={RS} d={7}>
      {([['fala', -10, 29], ['surf', 48, 0], ['montanha', 106, -29]] as const).map(([k, x, anda]) => (
        <M key={k} x={x + 32} y={52} f={`0|58 x0|68 x${anda}`}><Filme w={29} ><Img k={k} w={25} h={15} r={1} fio={false} /></Filme></M>
      ))}
      {([['é…', 51, 25], ['hum…', 109, 50]] as const).map(([t, x, p]) => (
        <M key={t} x={x} y={52} f={`0 r0|${p} y0 r0 i|${p + 16} y62 x${p > 30 ? 7 : -7} r${p > 30 ? 34 : -34}|${p + 17} o0`}>
          <Filme w={29} c="#5e1431"><rect x="-12.5" y="-7.5" width="25" height="15" rx="1" fill={VM} /><T y={2.6} s={7.5}>{t}</T></Filme>
        </M>
      ))}
      <M f="0 x20 y92|10 x36.5 y64|18|21 x65.5|29 y64|38 x94.5|46 x123.5|54 x123.5 y64|62 x150 y140"><g transform="scale(.8)"><Tesoura corta={[13, 24, 41, 49]} /></g></M>
      <M x={65.5} y={52} f="0 o0|67 o0|69 o1|78 o0"><path d="M0-15V15" stroke="#fff" strokeWidth="2" strokeLinecap="round" /></M>
      <M x={94.5} y={52} f="0 o0|67 o0|69 o1|78 o0"><path d="M0-15V15" stroke="#fff" strokeWidth="2" strokeLinecap="round" /></M>
      <M x={80} y={20} f={surge(72)}><Certo r={8} /></M>
    </Palco>
  ),
  /** A onda cheia de ruído atravessa o anel e sai limpa. */
  au: () => (
    <Palco de="#0e4256" ate="#0a1530" luz={VE}>
      <svg x="80" y="15" width="80" height="60" viewBox="80 15 80 60"><g transform="translate(60 45)"><M f="0 x0 l|100 x72"><Onda n={64} w={320} h={40} c={VE} /></M></g></svg>
      <svg x="0" y="15" width="80" height="60" viewBox="0 15 80 60"><g transform="translate(40 45)"><M f="0 x0 l|100 x72"><Onda n={64} w={320} h={46} c="#ff7d8e" ruim /></M></g></svg>
      <ellipse cx="80" cy="45" rx="13" ry="36" fill="#0b1734" />
      <ellipse cx="80" cy="45" rx="13" ry="36" fill={VE} fillOpacity=".16" stroke="#eafff8" strokeWidth="3" />
      <ellipse cx="80" cy="45" rx="8.5" ry="28" fill="none" stroke={VE} strokeWidth="1.2" />
      {[0, 33, 66].map((p) => <M key={p} x={80} y={45} mais={p} f="0 o0 s.95|4 o.9|24 o0 s1.45"><ellipse rx="13" ry="36" fill="none" stroke={VE} strokeWidth="1.2" /></M>)}
      <M x={80} y={45} f="0 s1|50 s1.08|100 s1"><path d="M-3.5-8a3.5 3.5 0 0 1 7 0v7a3.5 3.5 0 0 1-7 0zM-7-2a7 7 0 0 0 14 0M0 5v6M-4 11h8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" /></M>
    </Palco>
  ),
  /** O vídeo pronto se abre em camadas, a imagem, o texto e a música, e fecha de novo. */
  ed: () => (
    <Palco de="#33237e" ate="#100c30" luz={RO} d={7}>
      {(
        [
          [22, <><rect x="-37" y="-21" width="74" height="42" rx="3" fill={VE} fillOpacity=".14" stroke={VE} strokeWidth=".8" /><g transform="translate(0 14)"><Onda n={26} w={64} h={9} /></g></>, 'Música', VE],
          [7, <Img key="v" k="fala" w={74} h={42} />, 'Sua fala', CE],
          [-8, <><rect x="-37" y="-21" width="74" height="42" rx="3" fill={RO} fillOpacity=".12" stroke="#b79bff" strokeWidth=".8" /><Img k="surf" x={21} y={-8} w={26} h={18} /></>, 'Imagem', '#b79bff'],
          [-23, <><rect x="-37" y="-21" width="74" height="42" rx="3" fill={RS} fillOpacity=".1" stroke={RS} strokeWidth=".8" /><g transform="translate(-19 -10)"><Placa t="3 dicas" c={RS} w={29} h={11} s={7} /></g></>, 'Texto', RS],
        ] as [number, ReactNode, string, string][]
      ).map(([y, peca, nome, c], i) => (
        <g key={nome}>
          <M x={80} y={45} f={`0 s1.25|14 y0 x0 r0 k0 sx1.25 sy1.25|30 x-16 y${y} r-10 k38 sx.88 sy.62|70|84 x0 y0 r0 k0 sx1.25 sy1.25`}>{peca}</M>
          <M f={`0 o0|${28 + i * 5} o0 x6|${34 + i * 5} o1 x0|66|71 o0`}><path d={`M107 ${45 + y - 4}h12`} stroke={c} strokeWidth="1.2" /><T x={122} y={45 + y - 1.5} a="start" s={7} c={c}>{nome}</T></M>
        </g>
      ))}
    </Palco>
  ),
  /** O vídeo termina e se espalha pela TV, pelo computador e pelo celular. */
  ex: () => (
    <Palco de="#1c3f86" ate="#0c1033" luz={AM} lx={80} ly={45}>
      <M x={80} y={43} f="0 o0 s.8|34 o0 s.8 b|42 o1 s1"><rect x="-32" y="-20" width="64" height="38" rx="2.5" fill={ES} stroke="#8fa3e8" strokeWidth="1.2" /><path d="M-10 24h20M0 18v6" stroke="#8fa3e8" strokeWidth="2" strokeLinecap="round" /><Img k="surf" y={-1} w={60} h={34} r={1.5} fio={false} /></M>
      <M x={30} y={58} f="0 o0|40 o0 x40 y-14 s.6|52 o1 x0 y0 s1"><rect x="-19" y="-12" width="38" height="24" rx="2" fill={ES} stroke="#8fa3e8" strokeWidth="1" /><path d="M-24 14h48" stroke="#c3cdf6" strokeWidth="3" strokeLinecap="round" /><Img k="surf" w={35} h={21} r={1} fio={false} /></M>
      <M x={132} y={52} f="0 o0|44 o0 x-42 y-8 s.6|56 o1 x0 y0 s1"><rect x="-10.5" y="-19" width="21" height="38" rx="3.5" fill={ES} stroke="#8fa3e8" strokeWidth="1" /><Img k="surf" w={18} h={34} r={2.5} fio={false} /></M>
      <M x={80} y={42} f="0 o1 s1|33 s1|40 o0 s.75"><Img k="surf" w={96} h={56} r={3.5} /><path d="M-41 21h82" stroke="#fff" strokeOpacity=".35" strokeWidth="2.6" strokeLinecap="round" /><Traco f="0 d1 l|28 d0" d="M-41 21h82" c={CE} g={2.6} /></M>
      {[0, 1, 2, 3].map((i) => <M key={i} x={128 + (i % 2) * 7} y={30} mais={i * 9} f="0 o0 s.3|58 o0 s.3 y6 b|63 o1 s1 y0|76 o0 y-24"><path d="M0 3.5C-6-1-3-5.5 0-2.5 3-5.5 6-1 0 3.5z" fill={RS} /></M>)}
      <M x={80} y={41} f={surge(62)}><Certo r={9} /></M>
    </Palco>
  ),
  /** As fotos caem do leque para cima da palavra que elas mostram. */
  midias: () => (
    <Palco de="#3a2480" ate="#120c30" luz={AM} ly={5} d={7}>
      <T x={21} y={83} s={8.5} c="#cfc8f5" w={600}>Fui à</T>
      <T x={83} y={83} s={8.5} c="#cfc8f5" w={600}>e comi</T>
      {([['praia', 48, 36], ['panquecas', 124, 63]] as const).map(([t, x, p]) => (
        <M key={t} x={x} y={83} f={`0 s1|${p} s1 b|${p + 4} s1.2|${p + 9} s1.08`}>
          <M f={`0 o1|${p} o1|${p + 3} o0`}><T s={8.5}>{t}</T></M>
          <M f={`0 o0|${p} o0|${p + 3} o1`}><T s={8.5} c={AM} w={850}>{t}</T><path d="M0-9v-6" stroke={AM} strokeWidth="1.6" strokeLinecap="round" /></M>
        </M>
      ))}
      <M x={80} y={74} f="0 r-22|100 r-22"><g transform="translate(0 -52)"><Img k="jogo" w={34} h={22} /></g></M>
      <M x={80} y={74} f="0 r22 y0 x0|50 r22|63 r0 x44 y25 b|68 s1.04|72 s1"><g transform="translate(0 -52)"><Img k="cozinha" w={48} h={32} /></g></M>
      <M x={80} y={74} f="0 r0 x0 y0|22 y-4|36 r0 x-32 y25 b|41 s1.04|46 s1"><g transform="translate(0 -52)"><Img k="surf" w={48} h={32} /></g></M>
    </Palco>
  ),
  /** Dois botões giratórios de estúdio: um aproxima e gira a imagem, o outro muda a cor. */
  efeitos: () => (
    <Palco de="#23284f" ate="#0c0e22" luz={CE} lx={120}>
      <svg x="8" y="14" width="84" height="62" viewBox="8 14 84 62">
        <M x={50} y={45} f="0 s1 r0 h0|12|34 s1.5 r-10|52|74 h150"><Img k="montanha" w={86} h={64} r={0} fio={false} /></M>
      </svg>
      <rect x="8" y="14" width="84" height="62" rx="4" fill="none" stroke="#0f1230" strokeWidth="5" />
      <rect x="10" y="16" width="80" height="58" rx="3" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth=".7" />
      {([['Zoom', 25, CE, 12, 34], ['Cor', 66, RS, 52, 74]] as const).map(([n, y, c, a, b]) => (
        <g key={n} transform={`translate(126 ${y})`}>
          <path d="M-11.7 11.7A16.5 16.5 0 1 1 11.7 11.7" fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="2.6" strokeLinecap="round" />
          <Traco f={`0 d.8|${a} d.8|${b} d.18`} d="M-11.7 11.7A16.5 16.5 0 1 1 11.7 11.7" c={c} g={2.6} />
          <circle cy="1.5" r="11.5" fill="#05060f" opacity=".6" />
          <circle r="11.5" fill="#454d84" />
          <circle r="9" fill="#2a3060" />
          <M f={`0 r-81|${a} r-81|${b} r86`}><path d="M0-3.5V-8" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /></M>
        </g>
      ))}
      <T x={126} y={46.5} s={6.5} c="#c9d6ff">Zoom</T>
      <T x={126} y={87} s={6.5} c="#ffc9de">Cor</T>
    </Palco>
  ),
  /** A cortina do teatro abre, os refletores acendem e a marca aparece. */
  intro: () => (
    <Palco de="#1b1146" ate="#07051a" luz={RO} ly={50}>
      <M f="0 o0|34 o0|46 o1"><path d="M20-4L62 70H98L34-4z" fill="#ffe9b8" opacity=".17" /><path d="M140-4L98 70H62L126-4z" fill="#ffe9b8" opacity=".17" /></M>
      <ellipse cx="80" cy="72" rx="46" ry="7" fill="#fff" opacity=".1" />
      <M x={80} y={44} f="0 o0 s.6 y8|40 o0 s.6 y8 b|52 o1 s1 y0">
        <path d="M0-24l12 7v14L0 4l-12-7v-14z" fill={AZ} /><path d="M0-24l12 7L0-10l-12-7z" fill={CE} /><path d="M0-10V4l12-7v-14z" fill={RO} />
        <T y={19} s={13} w={850}>SUA MARCA</T>
      </M>
      <Faisca p={52} c={AM} r={46} n={14} />
      {([-1, 1] as const).map((e) => (
        <g key={e} transform={`translate(80 0) scale(${e} 1)`}>
          <M x={84} f="0 sx1|10 sx1|38 sx.24">
            <path d="M0-2H-85V84q-5 6-10.6 0t-0 0Q-80 90-74.4 84T-63.8 84T-53 84T-42.5 84T-32 84T-21 84T-10.6 84T0 84z" fill="#b3204f" />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={i} d={`M${-10.6 * i - 1}-2h-4.5v88h4.5z`} fill={i % 2 ? '#e03a6e' : '#8c1440'} opacity=".6" />)}
          </M>
        </g>
      ))}
      <path d="M0-2h160v9q-10 8-20 0t-20 0-20 0-20 0-20 0-20 0-20 0-20 0z" fill="#8c1440" />
      <path d="M0 7q10 8 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0" fill="none" stroke={AM} strokeWidth="1.3" />
    </Palco>
  ),
  /** A agulha passa pela voz, e cada palavra dita salta da onda para a tela. */
  motion: () => (
    <Palco de="#5a1f6b" ate="#170b30" luz={RS} d={7}>
      <g transform="translate(80 74)"><Onda n={48} w={148} h={18} c="#a48be0" /></g>
      <Mostra por={<M x={6} y={60} f="0 sx0 l|72 sx1"><path d="M0 0h148v30H0z" fill="#fff" /></M>}><g transform="translate(80 74)"><Onda n={48} w={148} h={18} c="#fff" /></g></Mostra>
      <M y={60} f="0 x6 l|72 x154|76 o0"><path d="M0 0v28" stroke={AM} strokeWidth="1.5" strokeLinecap="round" /><circle r="2.3" fill={AM} /></M>
      <M x={36} y={34} f="0 o0|13 o0 y34 s.2 b|21 o1 y0 s1"><T y={13} s={42} w={900} c={AM}>3</T></M>
      {['d', 'i', 'c', 'a', 's'].map((l, i) => <M key={i} x={[64, 78.5, 90.5, 105.5, 121][i]} y={34} mais={i * 2.2} f={`0 o0|28 o0 y34 s.2 r${i % 2 ? 40 : -40} b|36 o1 y0 s1 r0`}><T y={12} s={27} w={850}>{l}</T></M>)}
      <Traco f="0 o0 d1|56 o0 d1|57 o1|66 d0" d="M57 54q38-6 74 0" c={RS} g={3.2} />
      <Faisca p={20} c={AM} r={26} n={10} />
      <M x={139} y={25} f={surge(66)}><path d="M0-8l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill={CE} /></M>
    </Palco>
  ),
  /** O braço da vitrola desce no disco, e a música toma conta do vídeo. */
  sons: () => (
    <Palco de="#0f4a48" ate="#08162a" luz={VE} lx={40} ly={45}>
      <M x={112} y={45} f="0 s1|24 s1 b|28 s1.03|34 s1|50 s1.03|58 s1|74 s1.03|82 s1"><Img k="show" w={78} h={50} r={3.5} /></M>
      <Mostra por={<M x={40} y={45} f="0 s0|22 s0|50 s1"><circle r="122" fill="#fff" /></M>}>
        <g transform="translate(112 58)"><M f="0 sy.4|22 sy.4|30 sy1|38 sy.5|46 sy1.1|54 sy.6|62 sy1|70 sy.5|78 sy1.1|86 sy.6"><Onda n={20} w={68} h={20} c={VE} g={1.9} /></M></g>
      </Mostra>
      <circle cx="40" cy="47" r="30" fill="#000" opacity=".4" />
      <M x={40} y={45} f="0 r0|16 r0 l|100 r900">
        <circle r="30" fill="#14121f" />
        {[26, 22.5, 19, 15.5].map((r) => <circle key={r} r={r} fill="none" stroke="#fff" strokeOpacity=".13" strokeWidth=".7" />)}
        <path d="M0 0L-10-28A30 30 0 0 1 4-29.7zM0 0L10 28A30 30 0 0 1-4 29.7z" fill="#fff" opacity=".13" />
        <circle r="11" fill={VE} /><path d="M-3 4V-4l6-1.5V2.5M-3 4a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0zM3 2.5a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0z" fill="none" stroke="#fff" strokeWidth="1.2" />
      </M>
      <M x={68} y={14} f="0 r-30|6 r-30|18 r8"><circle r="4.5" fill="#dfe6ff" /><path d="M0 0L-3 24l-9 9" fill="none" stroke="#dfe6ff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" /><path d="M-10 30l-5 5.5" stroke={AM} strokeWidth="4" strokeLinecap="round" /></M>
      {[0, 1, 2].map((i) => <M key={i} x={62 + i * 9} y={30} mais={i * 14} f="0 o0|24 o0 y0 s.5|30 o1 s1|46 o0 y-26 x9"><path d="M-2 5V-4l6-1.5V3M-2 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM4 3a2 2 0 1 1-4 0 2 2 0 0 1 4 0z" fill="none" stroke="#fff" strokeWidth="1.3" /></M>)}
    </Palco>
  ),
  /** A mesma legenda troca de roupa: simples, com placa e colorida. */
  legendas: () => (
    <Palco de="#26306b" ate="#0c0f2b" luz={AM} ly={70}>
      <Img k="fala" x={80} y={39} w={122} h={66} r={4} />
      {(
        [
          [4, 32, <T key="a" y={3} s={11} w={600}>Boa viagem</T>],
          [36, 64, <g key="b"><rect x="-37" y="-9" width="74" height="17" rx="4" fill={AM} /><T y={4} s={12} w={850} c="#1b1236">Boa viagem</T></g>],
          [68, 99, <g key="c"><text y="5" fontSize="17" fontWeight="900" textAnchor="middle" fill="#fff" stroke={RS} strokeWidth="4" strokeLinejoin="round" paintOrder="stroke">BOA <tspan fill="#ffe14d">VIAGEM</tspan></text></g>],
        ] as [number, number, ReactNode][]
      ).map(([a, b, peca]) => <M key={a} x={80} y={62.5} f={`0 o0 sy0|${a} o1 sy0 b|${a + 6} sy1|${b} sy1 i|${b + 3} sy0|${b + 3.5} o0`}>{peca}</M>)}
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${66 + i * 14} 81)`}>
          <circle r="2.6" fill="#fff" opacity=".28" />
          <M f={`0 o0 s.4|${4 + i * 32} o0 s.4 b|${9 + i * 32} o1 s1|${i < 2 ? 34 + i * 32 : 99}|${i < 2 ? 36 + i * 32 : 100} o0`}><circle r="4" fill={['#fff', AM, RS][i]} /></M>
        </g>
      ))}
    </Palco>
  ),
  /** O play solta o som, e as palavras pulam quando são ditas. */
  play: () => (
    <Palco de="#2f2a86" ate="#0f0c30" luz={RO} lx={34} ly={45}>
      {[0, 22, 44].map((p) => <M key={p} x={34} y={45} mais={p} f="0 o0 s1|14 o0 s1|17 o.8|40 o0 s2.1"><circle r="19" fill="none" stroke="#b7a3ff" strokeWidth="1.3" /></M>)}
      <M x={34} y={45} f="0 s1|9 s1|12 s.86 b|18 s1"><Toca r={19} /></M>
      {[['Hoje', 81, 36], ['eu', 104, 36], ['vou', 124, 36], ['mostrar', 90, 57], ['a', 116.5, 57], ['praia', 136, 57]].map(([t, x, y], i) => (
        <M key={i} x={+x} y={+y} mais={i * 10} f="0 y0 s1|16 y0 s1 b|21 y-5 s1.18|28 y0 s1">
          <T s={11.5} c="#8f86cf" w={800}>{t}</T>
          <M mais={i * 10} f="0 o0|16 o0|18 o1"><T s={11.5} w={800}>{t}</T></M>
        </M>
      ))}
      <path d="M67 74h84" stroke="#fff" strokeOpacity=".2" strokeWidth="2.6" strokeLinecap="round" />
      <Traco f="0 o0 d1|15 o0 d1|15.5 o1 l|78 d0" d="M67 74h84" c={CE} g={2.6} />
      <Ponteiro f="0 x70 y80|9 x38 y50|20|34 x46 y78 o1|40 o0" clica={[12]} />
    </Palco>
  ),
  /** A fala é uma tira de papel: a tesoura corta, ela cai, e depois volta. */
  tesoura: () => (
    <Palco de="#47205f" ate="#150c30" luz={VM} d={7}>
      {[18, 72].map((y, i) => <g key={y} opacity=".75"><rect x="12" y={y - 9} width="136" height="18" rx="2" fill="#efeaff" /><T x={20} y={y + 3} a="start" s={8.5} c="#3a2d6e" w={650}>{['Oi, pessoal, tudo bem?', 'Hoje eu vou mostrar'][i]}</T></g>)}
      <M x={80} y={45} f="0 o0|30 o0|34 o1|60 o1|66 o0"><rect x="-68" y="-9.5" width="136" height="19" rx="2" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth=".9" strokeDasharray="3 2.5" /></M>
      {([-1, 1] as const).map((e) => (
        <M key={e} x={80 + e * 34} y={45} f={`0 y0 r0|24 y0 r0 i|42 y70 r${e * 24} x${e * 10}|60|74 y0 r0 x0`}>
          <svg x={-34} y={-10} width="68" height="21" viewBox={`${e < 0 ? 0 : 68} 0 68 21`}><rect width="136" height="20" rx="2" fill="#fff" /><T x={8} y={13.5} a="start" s={9.5} c={VM} w={750}>Hoje eu... é... hum... opa...</T></svg>
        </M>
      ))}
      <M f="0 x80 y104|14 x80 y58|22 y50|32 y50|44 x120 y110"><Tesoura corta={[13, 22]} /></M>
      <M x={146} y={36} f={surge(76)}><circle r="9" fill={VE} /><path d="M4-1.5a4.5 4.5 0 1 0 .4 3M4.6-5v3.7H1" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></M>
    </Palco>
  ),
  /** As alças puxam as pontas da fala, e mais vídeo aparece dos dois lados. */
  fino: () => (
    <Palco de="#1f3f7d" ate="#0b1230" luz={CE}>
      <g transform="translate(80 43)">
        <g opacity=".3"><Filme w={150} h={44} />{(['cozinha', 'surf', 'fala', 'montanha', 'foguete'] as const).map((k, i) => <Img key={k} k={k} x={-58 + i * 29} w={27} h={30} r={1} fio={false} />)}</g>
        <Mostra por={<><M f="0 sx1|12 sx1 b|34 sx2.7"><path d="M-22-24H0v48h-22z" fill="#fff" /></M><M f="0 sx1|44 sx1 b|66 sx2.2"><path d="M0-24h22v48H0z" fill="#fff" /></M></>}>
          <Filme w={150} h={44} c="#2d5fc0" />
          {(['cozinha', 'surf', 'fala', 'montanha', 'foguete'] as const).map((k, i) => <Img key={k} k={k} x={-58 + i * 29} w={27} h={30} r={1} fio={false} />)}
        </Mostra>
        {([[-1, 'x-22', 'x-59.4', 12, 34], [1, 'x22', 'x48.4', 44, 66]] as const).map(([e, a, b, p, q]) => (
          <M key={e} f={`0 ${a}|${p} ${a} b|${q} ${b}`}><rect x="-3.5" y="-26" width="7" height="52" rx="3.5" fill="#fff" /><path d="M-1-6V6M1-6V6" stroke="#5a6bb5" strokeWidth=".9" /><path d={e < 0 ? 'M-7 0h-7M-11-3l-3 3 3 3' : 'M7 0h7M11-3l3 3-3 3'} fill="none" stroke={AM} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></M>
        ))}
      </g>
      <M x={36} y={82} f={surge(34)}><T s={7.5} c={AM}>+ 6 frames</T></M>
      <M x={118} y={82} f={surge(66)}><T s={7.5} c={AM}>+ 4 frames</T></M>
    </Palco>
  ),
  /** A chave liga, o letreiro de neon pisca e a legenda acende sobre o vídeo. */
  legver: () => (
    <Palco de="#231d58" ate="#0a0822" luz={RS} ly={62}>
      <M f="0 o.55|26 o.55|30 o1"><Img k="fala" x={80} y={36} w={116} h={62} r={4} /></M>
      <text x="80" y="62" fontSize="14.5" fontWeight="800" textAnchor="middle" fill="none" stroke="#8d84c9" strokeWidth=".5" opacity=".8">Boa viagem</text>
      <M f="0 o0|22 o0 l|23 o1 l|25 o.1 l|28 o.9 l|30 o.2 l|33 o1">
        <text x="80" y="62" fontSize="14.5" fontWeight="800" textAnchor="middle" fill="none" stroke={RS} strokeWidth="6" strokeLinejoin="round" opacity=".28">Boa viagem</text>
        <text x="80" y="62" fontSize="14.5" fontWeight="800" textAnchor="middle" fill="none" stroke={RS} strokeWidth="3" strokeLinejoin="round" opacity=".7">Boa viagem</text>
        <T x={80} y={62} s={14.5} w={800} c="#fff4fa">Boa viagem</T>
      </M>
      <g transform="translate(80 79)">
        <rect x="-12" y="-6.5" width="24" height="13" rx="6.5" fill="#4a4480" />
        <M f="0 o0|17 o0|23 o1"><rect x="-12" y="-6.5" width="24" height="13" rx="6.5" fill={VE} /></M>
        <M f="0 x-5.5|16 x-5.5 b|22 x5.5"><circle r="5" fill="#fff" /></M>
      </g>
      <Ponteiro f="0 x120 y88 o1|12 x82 y80|26|40 x112 y86|46 o0" clica={[17]} />
    </Palco>
  ),
  /** O visor da câmera procura o melhor pedaço da paisagem, e ele vira o quadro. */
  enquadrar: () => (
    <Palco de="#1d3d6b" ate="#0b1430" luz={CE}>
      <g opacity=".5"><Img k="heroi" x={80} y={45} w={160} h={90} r={0} fio={false} /></g>
      <M x={80} y={45} f="0 o0 s1|60 o0 s1|61 o1 x0 y18 s1.05|78 x0 y34 s2.1"><Img k="heroi" w={160} h={90} r={0} fio={false} /></M>
      <Mostra por={<M x={80} y={45} f="0 s1 r0|12 s1|34 x-22 y6 s.75 r-7|56 x0 y-17 s.5 r0|60|78 x0 y0 s1.08"><path d="M-66-37H66V37H-66z" fill="#fff" /></M>}>
        <M f="0 o1|60 o1|61 o0"><Img k="heroi" x={80} y={45} w={160} h={90} r={0} fio={false} /></M>
      </Mostra>
      <M x={80} y={45} f="0 s1 r0|12 s1|34 x-22 y6 s.75 r-7|56 x0 y-17 s.5 r0|60|78 x0 y0 s1.08">
        <path d="M-66-24v-13h15M51-37h15v13M66 24v13H51M-51 37h-15V24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-6 0H6M0-6V6" stroke="#fff" strokeOpacity=".8" strokeWidth="1.3" strokeLinecap="round" />
      </M>
      <M f="0 o0|59 o0|61 o.85|68 o0"><path d="M0 0h160v90H0z" fill="#fff" /></M>
      <M x={138} y={16} f="0 o1|50 o1|100 o1"><circle r="3" fill={VM} /></M>
    </Palco>
  ),
  /** O nível a laser risca a parede, e o quadro torto fica reto. */
  grade: () => (
    <Palco de="#5b4a78" ate="#241b40" luz="#fff" ly={10} d={7}>
      <M x={80} y={13} f="0 r-9|42 r-9 b|58 r0">
        <path d="M0 0L-20 13M0 0L20 13" stroke="#e9e2ff" strokeWidth=".9" />
        <rect x="-44" y="12" width="88" height="54" rx="1.5" fill="#1a1235" opacity=".4" transform="translate(2 3)" />
        <rect x="-44" y="12" width="88" height="54" rx="1.5" fill="#c99656" /><rect x="-41" y="15" width="82" height="48" fill="#f7efe0" />
        <Img k="montanha" y={39} w={74} h={40} r={0.5} fio={false} />
      </M>
      <circle cx="80" cy="13" r="1.6" fill="#fff" />
      <Traco f="0 o0 d1|14 o0 d1|15 o1|26 d0|76 o1|84 o0" d="M4 31.5H156" c="#ff3d6e" g={1.1} />
      <Traco f="0 o0 d1|24 o0 d1|25 o1|36 d0|76 o1|84 o0" d="M80 4V86" c="#ff3d6e" g={1.1} />
      <M f="0 o0|36 o0|40 o.35|76|84 o0"><path d="M4 31.5H156M80 4V86" stroke="#ff3d6e" strokeWidth="4" /></M>
      <g transform="translate(12 31.5)"><rect x="-8" y="-8" width="14" height="16" rx="3" fill={AM} /><rect x="3" y="-3" width="5" height="6" rx="1" fill="#2a2147" /><circle cx="-2.5" r="2.3" fill="#ff3d6e" /></g>
      <g transform="translate(80 82)"><rect x="-19" y="-4.5" width="38" height="9" rx="4.5" fill="#1b1435" /><rect x="-15" y="-3" width="30" height="6" rx="3" fill="#b9f27c" /><path d="M-4.5-3v6M4.5-3v6" stroke="#2f5a1a" strokeWidth=".8" /><M f="0 x-9|42 x-9 b|58 x0"><ellipse rx="3.3" ry="2.1" fill="#fff" /></M></g>
      <M x={128} y={76} f={surge(60)}><Certo r={7} /></M>
    </Palco>
  ),
  /** A luz da sala apaga, e o quadro pequeno vira a tela do cinema. */
  tela: () => (
    <Palco de="#33265e" ate="#0b0820" luz={CE} ly={35}>
      <M f="0 o0|26 o0|44 o.82"><path d="M0 0h160v90H0z" fill="#030210" /></M>
      <M f="0 o0|40 o0|54 o1"><path d="M4 62L-14 92h188L156 62z" fill={CE} opacity=".15" /></M>
      <M x={80} y={38} f="0 s.42 y4|24 s.42 y4|48 s1 y-1"><Img k="espaco" w={150} h={68} r={2} /></M>
      <Ponteiro f="0 x130 y80|12 x98 y48|24|34 x120 y70|40 o0" clica={[17]} />
      {[0, 1].map((l) => (
        <M key={l} f={`0 o0|${36 + l * 5} o0 y22|${54 + l * 5} o1 y0`}>
          {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${i * 20 - 6 + l * 10} 96v${l ? -13 : -20}q0-5 5-5h7q5 0 5 5v${l ? 13 : 20}z`} fill={l ? '#0d0820' : '#2a1238'} />)}
          {l === 1 && [[46, 1], [66, 1], [106, 1]].map(([x]) => <path key={x} d={`M${x} 82c0-9 13-9 13 0z`} fill="#0d0820" transform={`translate(-3 -1)`} />)}
        </M>
      ))}
    </Palco>
  ),
  /** A janela do trem: a paisagem corre mais depressa, e o rolo de filme, em cima da mesinha, continua igual. */
  veloc: () => (
    <Palco de="#4b3590" ate="#150e36" luz={AM} ly={28} d={7.5}>
      <rect x="6" y="2" width="148" height="62" rx="14" fill="#241850" />
      <clipPath id="sem-trem"><rect x="11" y="7" width="138" height="52" rx="10" /></clipPath>
      <g clipPath="url(#sem-trem)">
        <path d="M11 7h138v52H11z" fill="#ffb36b" /><path d="M11 30h138v29H11z" fill="#ff8f7a" /><circle cx="60" cy="29" r="9" fill="#fff3cf" />
        <M f="0 x0 l|40 x-8 l|100 x-44"><path d="M0 44l24-18 16 13 26-23 24 22 22-14 24 18 24-21 26 23 20-15 24 14V60H0z" fill="#c0638f" /></M>
        <M f="0 x0 l|40 x-24 l|100 x-150"><path d={'M0 50' + 'q20-13 40 0t40 0'.repeat(5) + 'V60H0z'} fill="#73408f" /></M>
        <M f="0 x0 l|40 x-56 l|100 x-400">{Array.from({ length: 17 }, (_, i) => <path key={i} d={`M${i * 34 + 20} 60V46m-6.500 5l6.500-17 6.500 17z`} fill="#35205f" stroke="#35205f" strokeWidth="2" strokeLinejoin="round" />)}</M>
        <path d="M11 55h138v5H11z" fill="#2a184e" />
        <M f="0 o0|40 o0|50 o1"><M f="0 x40 l|40 x40 l|100 x-420"><path d={Array.from({ length: 14 }, (_, i) => `M${i * 42 + (i % 3) * 9} ${14 + ((i * 17) % 34)}h${18 + (i % 4) * 5}`).join('')} stroke="#fff" strokeOpacity=".75" strokeWidth="1.3" strokeLinecap="round" /></M></M>
      </g>
      <path d="M11 17a10 10 0 0 1 10-10h34L30 59h-9a10 10 0 0 1-10-10z" fill="#fff" opacity=".09" />
      <M x={122} y={20} f="0 s1|39 s1|43 s1.18 b|50 s1">
        <Placa c="#160f38" w={40} h={17} />
        <M f="0 o1|40 o1|42 o0"><T y={3.8} s={10.5} w={800}>1,0 x</T></M>
        <M f="0 o0|40 o0|42 o1"><T y={3.8} s={10.5} w={800} c={AM}>2,0 x</T></M>
      </M>
      <path d="M0 80h160v10H0z" fill="#8a5b45" /><path d="M0 80h160v2.2H0z" fill="#b77f5f" />
      <g transform="translate(40 66)">
        <circle r="14.5" fill="#dfe3f7" /><circle r="14.500" fill="none" stroke="#9aa2cf" strokeWidth="1.2" />
        {[0, 1, 2, 3, 4].map((i) => <circle key={i} r="3.9" cx={(Math.sin(i * 1.2566) * 8.4).toFixed(2)} cy={(-Math.cos(i * 1.2566) * 8.4).toFixed(2)} fill="#2b2250" />)}<circle r="2" fill="#2b2250" />
      </g>
      <g transform="translate(86 72.500)"><Placa t="Seu vídeo: 0:42" c="#fff" cor="#2a1a5a" w={60} h={13} s={7.2} /></g>
      <M x={120} y={72.5} f={surge(66)}><Certo r={7} /></M>
      <Ponteiro f="0 x150 y88|28 x126 y23|44|58 x152 y70" clica={[39]} />
    </Palco>
  ),
  /** Um clique empurra a primeira peça do dominó, e cada uma faz a parte dela até o vídeo pronto. */
  tudo: () => (
    <Palco de="#4a28a8" ate="#120b35" luz="#c79bff">
      <g transform="translate(-9 -14) scale(1.22)">
      <path d="M12 74H130" stroke="#fff" strokeOpacity=".3" strokeWidth="1.6" strokeLinecap="round" />
      {(
        [
          [VM, 'M-3 2.2L3.2-5M3 2.2L-3.2-5M-2 3.8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM5 3.8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z'],
          [VE, 'M-4-2v4M-1.3-4v8M1.3-2.5v5M4-3.5v7'],
          [CE, 'M-4.5-3.5h9v7h-9zM-4 3l3-3.5 2 2 1.5-1.5L4.5 2'],
          [RS, 'M-3.5-3.5h7M0-3.5v7.5'],
          [AM, 'M-2 3V-3.5l5-1V2M-2 3a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 0 1 2.6 0z'],
        ] as const
      ).map(([c, d], i) => (
        <M key={c} x={25 + i * 17} y={73} mais={i * 5.5} f={`0 r0|20 r0 i|27.5 r${i === 4 ? 80 : 62} b|31`}>
          <rect x="-11" y="-37" width="11" height="37" rx="2.5" fill={c} /><rect x="-11" y="-37" width="4" height="37" rx="2" fill="#fff" opacity=".25" />
          <path d={d} transform="translate(-5.3 -20)" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </M>
      ))}
      <Ponteiro f="0 x8 y76|14 x6 y50|20 x13 y48|30 x9 y66|38 o0" clica={[19]} />
      </g>
      <M x={80} y={43} f="0 o0 s.1 x44 y16|50 o0 s.1 x44 y16|51 o1|68 s1 x0 y0"><Img k="fala" w={116} h={68} r={4} /><g transform="translate(-34 -20)"><Placa t="3 dicas" c={RS} w={36} h={13} s={8} /></g><T y={26} s={9} c={AM} w={850}>Boa viagem</T></M>
      <M x={128} y={65} f={surge(71)}><Toca r={10} /></M>
    </Palco>
  ),
  /** O estilo sai do vídeo de modelo como uma película e cola no seu. */
  modelo: () => (
    <Palco de="#27358f" ate="#0c1033" luz={RS} lx={40}>
      <T x={41} y={13} s={6.5} c="#c6ceff" w={650}>O modelo</T><T x={119} y={13} s={6.5} c="#c6ceff" w={650}>O seu vídeo</T>
      <Img k="montanha" x={41} y={42} w={66} h={46} r={3} />
      <Img k="fala" x={119} y={42} w={66} h={46} r={3} />
      <M x={41} y={42} f="0 x0 y0 s1 r0 k0|14|28 y-9 s1.05 r-5 k8|50 x72 y-10 r5 k-8|64 x78 y0 s1 r0 k0">
        <rect x="-33" y="-23" width="66" height="46" rx="3" fill={RS} opacity=".32" />
        <path d="M-33-20a3 3 0 0 1 3-3H-6L-33 6z" fill="#fff" opacity=".16" />
        <rect x="-33" y="-23" width="66" height="46" rx="3" fill="none" stroke="#ffd0e2" strokeWidth="1.1" />
        <g transform="translate(-15 -14)"><Placa t="DIA 1" c={RS} w={27} h={11} s={6.5} /></g><T y={18} s={9} w={850} c="#ffe14d">no topo</T>
      </M>
      <M x={41} y={42} f="0 o0|26 o0|34 o.9"><g transform="translate(-15 -14)"><Placa t="DIA 1" c={RS} w={27} h={11} s={6.5} /></g><T y={18} s={9} w={850} c="#ffe14d">no topo</T></M>
      <g transform="translate(119 42)"><Faisca p={64} c="#ffd0e2" r={48} n={16} /></g>
      {[RS, '#ffe14d', RO].map((c, i) => <g key={c}><circle cx={31 + i * 10} cy="76" r="4" fill={c} /><M x={31 + i * 10} y={76} mais={i * 3} f="0 o0|28 o0 x0 y0|30 o1|44 x39 y-9|56 x78 y0"><circle r="4" fill={c} /></M></g>)}
    </Palco>
  ),
  /** O radar varre a gravação e marca cada erro que encontra. */
  decupar: () => (
    <Palco de="#231a63" ate="#090720" luz={RO} ly={45} d={7}>
      {[38, 27, 16].map((r) => <circle key={r} cx="80" cy="45" r={r} fill="none" stroke="#a58cff" strokeOpacity=".35" strokeWidth=".8" />)}
      <path d="M42 45h76M80 7v76" stroke="#a58cff" strokeOpacity=".22" strokeWidth=".7" />
      <g opacity=".5" transform="translate(80 45)"><Onda n={52} w={156} h={26} c="#8a7ad8" /></g>
      <M x={80} y={45} f="0 r0 l|100 r720">{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d="M0 0V-38A38 38 0 0 0-6.6-37.4z" fill="#b69cff" opacity={0.5 - i * 0.08} transform={`rotate(${-i * 10})`} />)}<path d="M0 0V-38" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" /></M>
      {(
        [['é…', 104, 27, 10], ['hum…', 97, 66, 20], ['repetiu', 54, 58, 33]] as const
      ).map(([t, x, y, p]) => (
        <g key={t} transform={`translate(${x} ${y})`}>
          <M f={`0 o0 s.3|${p} o0 s.3|${p + 1} o1|${p + 14} o0 s2.6`}><circle r="6" fill="none" stroke={VM} strokeWidth="1.5" /></M>
          <M f={`0 o0 s.2|${p} o0 s.2 b|${p + 6} o1 s1`}><circle r="3" fill={VM} /></M>
          <M f={`0 o0 s.5|${p + 3} o0 s.5 b|${p + 10} o1 s1`}><g transform={`translate(${x > 80 ? 22 : -22} -1)`}><Placa t={t} c={VM} w={t.length * 4 + 11} h={12} s={7.5} /></g></M>
        </g>
      ))}
      <M x={80} y={45} f="0 o0 s.3|60 o0 s.3 b|68 o1 s1"><rect x="-26" y="-9" width="52" height="18" rx="9" fill="#fff" /><T y={3.2} s={9} c="#3b1f9c" w={800}>3 erros</T></M>
    </Palco>
  ),
  /** O holofote percorre a tela, para em cada parte e mostra o que ela faz. */
  como: () => (
    <Palco de="#1f1a4d" ate="#08061c" luz={RO} d={8}>
      {[0, 1].map((claro) => {
        const tela = (
          <>
            <rect x="8" y="9" width="144" height="72" rx="5" fill={claro ? '#3a3480' : '#1c1840'} /><path d="M8 20h144" stroke="#fff" strokeOpacity=".15" strokeWidth=".7" />
            {[0, 1, 2].map((i) => <circle key={i} cx={15 + i * 5} cy="14.5" r="1.4" fill="#fff" opacity=".4" />)}
            <rect x="15" y="27" width="47" height="34" rx="3" fill="none" stroke={claro ? CE : '#5b5698'} strokeWidth="1.2" strokeDasharray="3 2" />
            <rect x="70" y="30" width="32" height="13" rx="6.5" fill={claro ? RO : '#322c66'} /><T x={86} y={39.2} s={7} o={claro ? 1 : 0.3}>Cortar</T>
            <rect x="110" y="27" width="36" height="34" rx="3" fill={claro ? '#14103a' : '#262055'} />
            {claro === 1 && <><M x={38.5} y={44} f="0 o0 y-22 s.7|15 o0 y-22 s.7|24 o1 y0 s1"><Img k="surf" w={40} h={27} /></M><M x={128} y={44} f="0 o0|58 o0 s.6 b|66 o1 s1"><Img k="surf" w={32} h={30} /><Certo r={6} /></M></>}
            {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={15 + i * 26.5} y="67" width="25" height="8" rx="2" fill={claro ? [AZ, VM, AZ, VM, AZ][i] : '#322c66'} opacity=".9" />)}
          </>
        )
        return claro ? (
          <Mostra key="a" por={<><M f="0 o0 x38 y44 s.4|7 o0|12 o1 s1|28 x38 y44|38 x86 y40 s.95|50|60 x128 y44 s1|72|82 x80 y45 s5"><circle r="27" fill="#fff" /></M></>}>{tela}</Mostra>
        ) : (
          <g key="b">{tela}</g>
        )
      })}
      <M f="0 o0 x38 y44 s.4|7 o0|12 o1 s1|28 x38 y44|38 x86 y40 s.95|50|60 x128 y44 s1|70|78 o0 s2"><circle r="27" fill="none" stroke="#fff" strokeWidth="1.6" /></M>
      {[[61, 24, 14, 30], [109, 20, 39, 52], [150, 24, 61, 74]].map(([x, y, a, b], i) => <M key={i} x={x} y={y} f={`0 o0 s.2|${a} o0 s.2 b|${a + 5} o1 s1|${b}|${b + 3} o0 s.6|${79 + i * 2} o0 s.2 b|${83 + i * 2} o1 s.85`}><circle r="8.5" fill={[CE, RO, VE][i]} stroke="#fff" strokeWidth="1.5" /><T y={3.6} s={10} w={850}>{i + 1}</T></M>)}
    </Palco>
  ),
  /** O abajur ilumina a explicação. Puxou a cordinha, apagou. */
  dicas: () => (
    <Palco de="#231c4c" ate="#0b0820" luz={RO} d={7}>
      <rect x="30" y="60" width="100" height="16" rx="8" fill="#443a86" /><T x={80} y={71} s={8} c="#cfc6ff" w={650}>Exportar</T>
      <M f="0 o1|44 o1|47 o0|100 o0">
        <path d="M62 23L30 90h100L98 23z" fill="#ffe6a6" opacity=".22" />
        <M x={64} y={43} f="0 y0 s1|40 s1"><rect x="-34" y="-10" width="68" height="20" rx="5" fill="#fff" /><path d="M12 9.5l4 5 4-5z" fill="#fff" /><Img k="surf" x={-23} w={18} h={14} r={2} fio={false} /><T x={10} y={3} s={7.2} c="#33246e" w={750}>Leve o vídeo</T></M>
        <rect x="30" y="60" width="100" height="16" rx="8" fill={RO} /><T x={80} y={71} s={8}>Exportar</T>
      </M>
      <path d="M80 0v8" stroke="#a79de0" strokeWidth="1.5" /><path d="M68 8h24l10 16H58z" fill="#8d7cf0" /><path d="M68 8h9L69 24H58z" fill="#fff" opacity=".2" />
      <M f="0 o1|44 o1|47 o.15"><path d="M71 24a9 7 0 0 0 18 0z" fill="#fff0b8" /></M>
      <M f="0 y0|34 y0|42 y7 b|48 y0"><path d="M101 23v20" stroke="#e5defc" strokeWidth="1" /><circle cx="101" cy="45" r="2.8" fill={AM} /></M>
      <Ponteiro f="0 x146 y84|28 x102 y46|34|42 y53|48 y46|62 x122 y64" clica={[42]} />
      <M x={134} y={16} f={surge(54)}><rect x="-12" y="-6.5" width="24" height="13" rx="6.5" fill="#4a4480" /><circle cx="-5.5" r="5" fill="#fff" /></M>
    </Palco>
  ),
  /** A luz negra passa pela folha e revela as falas escondidas. */
  cortadas: () => (
    <Palco de="#1a1145" ate="#070518" luz="#7b4dff">
      <rect x="26" y="6" width="108" height="78" rx="3" fill="#e9e4ff" /><rect x="26" y="6" width="108" height="78" rx="3" fill="#2a1d6b" opacity=".12" />
      {[['Oi, pessoal, tudo bem?', 20], ['Hoje eu vou mostrar', 48], ['a minha viagem', 76]].map(([t, y]) => <T key={t} x={35} y={+y} a="start" s={8.5} c="#2d2360" w={650}>{t}</T>)}
      <Mostra por={<M f="0 y-34|12 y-34 l|62 y92"><path d="M0-150h160V0H0z" fill="#fff" /></M>}>
        {[['Hoje eu... é... hum...', 34], ['não, espera, de novo', 62]].map(([t, y]) => <g key={t}><rect x="31" y={+y - 9} width="98" height="13" rx="2" fill={VM} opacity=".22" /><T x={35} y={+y} a="start" s={8.5} c="#d61f4d" w={750}>{t}</T><path d={`M33 ${+y - 3}h92`} stroke="#d61f4d" strokeWidth="1" /></g>)}
      </Mostra>
      <M f="0 y-34|12 y-34 l|62 y92|64 o0"><path d="M0-15h160v15H0z" fill="#8a5cff" opacity=".4" /><path d="M0 0h160" stroke="#d7c5ff" strokeWidth="1.8" /><rect x="-2" y="-6" width="16" height="12" rx="3" fill="#0d0824" stroke="#b69cff" strokeWidth="1" /><rect x="146" y="-6" width="16" height="12" rx="3" fill="#0d0824" stroke="#b69cff" strokeWidth="1" /></M>
    </Palco>
  ),
  /** As lâminas aparam as pontas de todas as falas de uma vez. */
  finos: () => (
    <Palco de="#1f4a6e" ate="#0a1430" luz={CE}>
      {([['Oi, pessoal', -5, 3], ['Fui à praia', 6, -4], ['Até mais', -2, 6]] as const).map(([t, x, k], i) => (
        <g key={t} transform={`translate(80 ${22 + i * 23})`}>
          {([-1, 1] as const).map((e) => <M key={e} mais={i * 1.5} f={`0 o1|34 y0 r0 i|50 y50 x${e * 12} r${e * 70} o1|51 o0`}><rect x={e < 0 ? -58 + x + k : 38} y="-9" width={20 - (e < 0 ? x + k : -x)} height="18" rx="2" fill={VM} opacity=".85" /></M>)}
          <rect x="-39" y="-9" width="78" height="18" rx="2" fill={AZ} /><rect x="-39" y="-9" width="78" height="8" rx="2" fill="#fff" opacity=".13" />
          <T y={3.3} s={9}>{t}</T>
        </g>
      ))}
      {([-1, 1] as const).map((e) => (
        <M key={e} x={80 + e * 39} f={`0 y-90|14 y-90 i|34 y0|46|60 y-90`}><path d={`M0-4h${e * 12}v92h${-e * 9}z`} fill="#dfe6ff" /><path d="M0-4v92" stroke="#fff" strokeWidth="1.2" /><path d={`M${e * 7}-4v90`} stroke="#98a5db" strokeWidth=".8" /></M>
      ))}
      <M f="0 o0|33 o0|35 o.6|42 o0"><path d="M41 2v86M119 2v86" stroke="#fff" strokeWidth="3" /></M>
      {[0, 1, 2].map((i) => <M key={i} x={119} y={14 + i * 23} mais={i * 4} f={surge(62)}><Certo r={5.5} /></M>)}
    </Palco>
  ),
  /** O zíper une o roteiro ao que foi falado. Onde falta uma fala, ele avisa. */
  roteiro: () => (
    <Palco de="#2d2a78" ate="#0e0c2c" luz={AM} ly={48} d={7}>
      {([-1, 1] as const).map((e) => (
        <M key={e} f={`0 x${e * 7}|12 x${e * 7}|66 x0`}>
          <rect x={e < 0 ? 4 : 86} y="8" width="70" height="78" rx="4" fill={e < 0 ? '#f2eeff' : '#4d43ad'} />
          <T x={e < 0 ? 39 : 121} y={18.5} s={6} w={700} c={e < 0 ? '#7f72b8' : '#cfc7ff'}>{e < 0 ? 'Roteiro' : 'O que você falou'}</T>
          {['Boas-vindas', e < 0 ? 'O preço' : '', 'A praia'].map((t, i) => t ? <T key={i} x={e < 0 ? 39 : 121} y={36 + i * 20} s={8.5} w={750} c={e < 0 ? '#2d2360' : '#fff'}>{t}</T> : <rect key={i} x="96" y="48" width="50" height="13" rx="3" fill="none" stroke={AM} strokeWidth="1" strokeDasharray="2.5 2" />)}
          <path d={`M${e < 0 ? 74 : 86} 8v78`} stroke={e < 0 ? '#c9bdf0' : '#7a6ee0'} strokeWidth="2.4" />
          <path d={Array.from({ length: 13 }, (_, i) => (e < 0 ? `M74 ${11 + i * 6}h7` : `M86 ${14 + i * 6}h-7`)).join('')} stroke={AM} strokeWidth="2.6" strokeLinecap="round" />
        </M>
      ))}
      <M x={80} f="0 y8|12 y8 l|66 y82|74 y108"><path d="M-6-6h12l2 8-8 7-8-7z" fill="#fff" /><rect x="-2" y="6" width="4" height="10" rx="2" fill="#d6ceff" stroke="#8f82cf" strokeWidth=".6" /></M>
      {[33, 53, 73].map((y, i) => <M key={y} x={80} y={y} f={surge(66 + i * 4)}>{i === 1 ? <><circle r="7" fill={AM} /><T y={3.6} s={10} w={900} c="#2a1a4a">!</T></> : <Certo r={6} />}</M>)}
      <M x={121} y={57} f={surge(74)}><T s={7.5} c={AM}>Faltou falar</T></M>
    </Palco>
  ),
  /** A lupa corre pela folha: dentro dela o texto cresce e se lê, e a palavra procurada fica acesa por onde ela passa. */
  lupa: () => {
    const z = 1.7
    /** Por onde a lupa vai: o ponto da volta (%) e o lugar. */
    const passa = [[0, 186, -8], [13, 76, 21], [23, 76, 21], [37, 112, 47], [47, 112, 47], [61, 46, 72], [71, 46, 72], [84, 133, 73]]
    const vai = (k: number) => passa.map(([p, x, y]) => `${p} x${(x * k).toFixed(1)} y${(y * k).toFixed(1)}`).join('|')
    const folha = (lente?: boolean) => (
      <>
        <path d={'M25 21h15M46 21h12M94 21h20M120 21h14M25 34h26M57 34h13M76 34h24M106 34h28M25 47h12M43 47h22M71 47h22M131 47h3M25 60h22M53 60h26M85 60h10M101 60h28M65 73h19M90 73h12M108 73h16' + (lente ? '' : 'M66 21h20M102 47h20M36 73h20')} stroke="#cdd1ec" strokeWidth="4.8" strokeLinecap="round" />
        {[[76, 21, 15], [112, 47, 39], [46, 73, 63]].map(([x, y, p]) => (
          <g key={p} transform={`translate(${x} ${y})`}>
            {lente && <T y={2.4} s={6.6} c="#2a2460">preço</T>}
            <M f={`0 o0 s.7|${p} o0 s.7 b|${p + 5} o1 s1`}><rect x="-13" y="-5.6" width="26" height="11.2" rx="3.2" fill={AZ} /><T y={2.4} s={6.6}>preço</T></M>
          </g>
        ))}
      </>
    )
    return (
      <Palco de="#3346a8" ate="#0c1238" luz={CE} lx={60} ly={40} d={7}>
        <path d="M14 8h132v92H14z" fill="#aeb9f5" opacity=".35" transform="rotate(-3.5 80 50)" />
        <path d="M14 9h132v92H14z" fill={ES} opacity=".3" /><path d="M14 7h132v92H14z" fill="#fbfaff" />
        {folha()}
        <M f={vai(1)}>
          <g transform="rotate(42)"><rect x="20" y="1" width="36" height="8.6" rx="4.3" fill={ES} opacity=".28" /><path d="M18-2.6h9v5.2h-9z" fill="#c3cbf2" /><rect x="25" y="-4.4" width="31" height="8.8" rx="4.4" fill="#5b36c9" /><rect x="28" y="-2.6" width="24" height="2" rx="1" fill="#fff" opacity=".4" /></g>
          <circle cx="1.5" cy="3" r="20" fill={ES} opacity=".28" />
          <clipPath id="sem-lupa"><circle r="18" /></clipPath>
          <g clipPath="url(#sem-lupa)">
            <circle r="18" fill="#fff" />
            <M f={vai(-z)}><g transform={`scale(${z})`}>{folha(true)}</g></M>
            <path d="M-18-18h20L-8 18h-10z" fill="#dff1ff" opacity=".4" />
          </g>
          <circle r="18.4" fill="none" stroke="#e9ecff" strokeWidth="3.2" /><circle r="16.9" fill="none" stroke="#8a93cf" strokeWidth=".7" />
          <path d="M-13.7-5A14.6 14.6 0 0 1-5-13.7" fill="none" stroke="#a9d8ff" strokeWidth="1.8" strokeLinecap="round" />
        </M>
        <M x={124} y={17} f={surge(78)}><Placa t="3 vezes" c={RO} w={38} h={13} s={7.6} /></M>
      </Palco>
    )
  },
  /** O medidor de um som antigo: com a voz cheia de ruído, o ponteiro fica no vermelho; ela se limpa na tela, e ele sobe até perto de 100. */
  nota: () => (
    <Palco de="#4a3494" ate="#120a30" luz={AM} lx={54} ly={40} d={7}>
      <path d="M22 80h18v6H22zM120 80h18v6h-18z" fill="#0d0826" />
      <rect x="4" y="9" width="152" height="73" rx="8" fill="#8a5736" /><path d="M12 9h136a8 8 0 0 1 8 8v2H4v-2a8 8 0 0 1 8-8z" fill="#b67a4e" />
      <rect x="11" y="16" width="138" height="59" rx="4" fill="#241b42" /><path d="M11 20a4 4 0 0 1 4-4h130a4 4 0 0 1 4 4v1H11z" fill="#fff" opacity=".14" />
      <clipPath id="sem-vu"><rect x="17" y="22" width="80" height="47" rx="4" /></clipPath>
      <g clipPath="url(#sem-vu)">
        <path d="M17 22h80v47H17z" fill="#ffe3a6" /><circle cx="57" cy="76" r="48" fill="#fff6de" />
        <g fill="none" strokeWidth="5"><path d="M26.4 50.3A40 40 0 0 1 57 36" stroke="#f0506e" /><path d="M57 36A40 40 0 0 1 77 41.4" stroke="#f5b02e" /><path d="M77 41.4A40 40 0 0 1 87.6 50.3" stroke="#1f8fff" /></g>
        <path d={Array.from({ length: 11 }, (_, i) => { const a = ((i * 10 - 50) * Math.PI) / 180; const p = (r: number) => (57 + Math.sin(a) * r).toFixed(1) + ' ' + (76 - Math.cos(a) * r).toFixed(1); return 'M' + p(i % 5 ? 34.5 : 33) + 'L' + p(37.4) }).join('')} stroke="#4a3417" strokeWidth=".9" />
        {([[0, 26.5, 61], [50, 57, 50.5], [100, 88, 61]] as const).map(([n, x, y]) => <T key={n} x={x} y={y} s={6.2} w={800} c="#4a3417">{n}</T>)}
        <M x={57} y={76} f="0 r-50 b|9 r-22|13 r-27|17 r-20|22 r-26|27 r-21|33 r-24|38 r-22 l|55 r49|60 r46.5|66 r48.5|80 r47.5"><path d="M0 0V-42" stroke="#1b1330" strokeWidth="1.9" strokeLinecap="round" /></M>
        <circle cx="57" cy="73" r="8" fill="#1b1330" /><path d="M17 22h34L33 69H17z" fill="#fff" opacity=".28" />
      </g>
      <rect x="103" y="22" width="40" height="23" rx="3" fill="#080d28" />
      <g transform="translate(123 33.5)">
        <Mostra por={<><path d="M-20-12h40v24h-40z" fill="#fff" /><M f="0 x-42|38 x-42 l|60 x0"><path d="M-20-12h40v24h-40z" fill="#000" /></M></>}><M f="0 y-.5 l|6 y.6 l|12 y-.6 l|18 y.6 l|24 y-.5"><Onda n={13} w={38} h={15} c="#ff6f8a" ruim /></M></Mostra>
        <Mostra por={<M f="0 x-42|38 x-42 l|60 x0"><path d="M-20-12h40v24h-40z" fill="#fff" /></M>}><Onda n={13} w={38} h={19} c={CE} /></Mostra>
        <M f="0 o0 x-21|38 o0 x-21|39 o1 x-21 l|60 o1 x21|61 o0"><path d="M0-11.5v23" stroke="#fff" strokeWidth="1.3" /></M>
      </g>
      {[28, 47, 66, 84, 98].map((n, i, { length }) => (
        <M key={n} x={123} y={65} f={(i ? `0 o0|${37.4 + i * 4.4} o0|${37.8 + i * 4.4} o1` : '0 o1') + (i < length - 1 ? `|${41.8 + i * 4.4} o1|${42.2 + i * 4.4} o0` : ' s1|56 s1 b|60 s1.22|68 s1')}>
          <T s={19} w={850} c={n < 50 ? '#ff8399' : n < 80 ? AM : '#6fd2ff'}>{n}</T>
        </M>
      ))}
      <M x={123} y={58.5} f="0"><Faisca p={58} c="#6fd2ff" r={20} n={10} /></M>
    </Palco>
  ),
  /** Um clique solta uma onda de choque, e o som se arruma por onde ela passa. */
  umclique: () => (
    <Palco de="#134d6a" ate="#091430" luz={VE} ly={45}>
      <g transform="translate(80 45)"><Mostra por={<><circle r="130" fill="#fff" /><M f="0 s0|22 s0|62 s1"><circle r="100" fill="#000" /></M></>}><M f="0 y-.8 l|5 y1 l|10 y-1 l|15 y1 l|20 y-.8"><Onda n={44} w={154} h={62} c="#ff8a97" ruim /></M></Mostra></g>
      <g transform="translate(80 45)"><Mostra por={<M f="0 s0|22 s0|62 s1"><circle r="100" fill="#fff" /></M>}><Onda n={44} w={154} h={58} c={VE} /></Mostra></g>
      {[0, 5].map((p) => <M key={p} x={80} y={45} mais={p} f="0 o0 s0|22 o0 s.1|23 o1|62 o0 s1"><circle r="98" fill="none" stroke="#fff" strokeWidth="2" /></M>)}
      <M x={80} y={45} f="0 s1|18 s1|22 s.84 b|30 s1"><circle r="17" fill="#0a1f3d" /><circle r="14.5" fill={AZ} /><path d="M-14.5 0a14.5 14.5 0 0 1 29 0z" fill="#fff" opacity=".16" /><path d="M0-7l1.9 5.1L7 0 1.9 1.9 0 7l-1.9-5.1L-7 0l5.1-1.9z" fill="#fff" /></M>
      <Ponteiro f="0 x120 y84|16 x84 y49|28|42 x116 y80|50 o0" clica={[22]} />
    </Palco>
  ),
  /** O som entra misturado no prisma e sai separado: fica só a voz. */
  vozia: () => (
    <Palco de="#1d1748" ate="#070516" luz={CE} lx={70} ly={45} d={7}>
      <Traco f="0 o0 d1|6 o0 d1|7 o1|22 d0" d="M-4 58L66 46" g={5} c="#fff" />
      <g transform="translate(30 53) rotate(-9.7)"><M f="0 o0|18 o0|24 o1"><Onda n={16} w={56} h={17} c="#cfcaf0" ruim /></M></g>
      {([['Voz', 14, CE, 30, 0], ['Música', 45, RS, 33, 62], ['Ruído', 76, '#a9a3c8', 36, 56]] as const).map(([t, y, c, p, some]) => (
        <M key={t} f={some ? `0 o1|${some} o1|${some + 10} o.12` : '0 o1'}>
          <Traco f={`0 o0 d1|${p - 6} o0 d1|${p - 5} o.9|${p + 8} d0`} d={`M80 45L164 ${y}`} c={c} g={some ? 4 : 5} />
          <M x={126} y={45 + (y - 45) * 0.56} f={`0 o0|${p + 6} o0 s.6 b|${p + 13} o1 s1`}><g transform={`rotate(${((y - 45) / 84) * 50})`}><Onda n={14} w={34} h={15} c={some ? '#fff' : '#fff'} ruim={t === 'Ruído'} /></g></M>
        </M>
      ))}
      <path d="M74 13L104 68H44z" fill="#b7d8ff" fillOpacity=".22" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /><path d="M74 13L82 68H44z" fill="#fff" opacity=".12" />
      <M x={116} y={16} f={surge(66)}><Placa t="A sua voz" c={AZ} w={42} h={13} s={7.5} /></M>
    </Palco>
  ),
  /** As fotos soltas mergulham na pasta, que fecha com tudo dentro. */
  enviar: () => (
    <Palco de="#1f4b95" ate="#0b1236" luz={CE} ly={70}>
      <path d="M40 44q0-5 5-5h20l6 6h44q5 0 5 5v30q0 5-5 5H45q-5 0-5-5z" fill="#2a6fe0" />
      {(['surf', 'cozinha', 'montanha', 'foguete', 'jogo'] as const).map((k, i) => (
        <M key={k} mais={i * 8} f={`0 o1 x${[34, 124, 80, 22, 140][i]} y${[-20, -24, -20, -20, -20][i]} r${[-30, 34, -14, 40, -50][i]} i|22 x${[62, 98, 80, 66, 95][i]} y${[34, 32, 28, 30, 34][i]} r${[-10, 12, -3, 6, -8][i]}|32 y66|34 o0`}><Img k={k} w={34} h={23} /></M>
      ))}
      <M x={80} y={85} f="0 sy.78 k-7|60 sy.78 k-7 b|68 sy1 k0"><path d="M-40-33q0-4 5-4h70q5 0 5 4V-5q0 5-5 5h-70q-5 0-5-5z" fill={CE} /><path d="M-40-33q0-4 5-4h70q5 0 5 4v5h-80z" fill="#fff" opacity=".25" /></M>
      <M x={80} y={68} f={surge(70)}><T y={4} s={12} w={850} c="#0d3a78">5 mídias</T></M>
      <M x={120} y={46} f={surge(74)}><Certo r={9} /></M>
    </Palco>
  ),
  /** O que se escreve vira tinta, e o pincel pinta a imagem. */
  gerar: () => (
    <Palco de="#5a2a86" ate="#160c33" luz={AM} d={7}>
      <rect x="25" y="5" width="110" height="60" rx="3" fill="#f6f1ff" />
      <Mostra por={<Traco f="0 o0 d1|32 o0 d1|33 o1 l|72 d0" d="M22 14L138 8L22 26L138 22L22 40L138 36L22 54L138 50L22 66L138 62" c="#fff" g={17} />}><Img k="surf" x={80} y={35} w={110} h={60} r={3} fio={false} /></Mostra>
      <M f="0 o0 x30 y14|31 o0|33 o1 l|37.3 x134 y8 l|41.7 x28 y26 l|46 x134 y22 l|50.3 x28 y40 l|54.7 x134 y36 l|59 x28 y54 l|63.3 x134 y50 l|67.7 x28 y64 l|72 x134 y60|78 x170 y90 o0">
        <path d="M0 0c-6-1-8-6-6-12 5 1 9 4 9 9z" fill={AM} /><path d="M-4-10l5-4 6 6-4 5z" fill="#d8dcf5" /><path d="M2-13L22-37q3-3 5-1t0 5L7-8z" fill={RO} />
      </M>
      <rect x="25" y="71" width="110" height="14" rx="7" fill="#fff" fillOpacity=".14" stroke="#fff" strokeOpacity=".35" strokeWidth=".7" />
      <Mostra por={<M x={33} y={70} f="0 sx0|6 sx0 l|28 sx1"><path d="M0 0h96v16H0z" fill="#fff" /></M>}><T x={34} y={81} a="start" s={8.5}>uma praia no pôr do sol</T></Mostra>
      <M y={74} f="0 x34|6 x34 l|28 x127|32 o0"><path d="M0 0v8" stroke={AM} strokeWidth="1.5" /></M>
    </Palco>
  ),
  /** O leque de amostras se abre, uma é puxada e veste o texto. */
  kits: () => (
    <Palco de="#40246f" ate="#120b2e" luz={RS} lx={50} d={7}>
      {([[AZ, 500], [VE, 800], [AM, 900], [RO, 650], [RS, 850]] as const).map(([c, w], i) => {
        const g = [-56, -28, 0, 28, 56][i]
        return (
          <M key={c} x={48} y={96} f={`0 r0|8 r0 b|26 r${g * 0.72}` + (i === 3 ? `|38 r${g * 0.72}|46 r${g * 0.72} y-6 x6|60 x66 y-23 r0 s1|66 o1|70 o0 s1.1` : '')}>
            <rect x="-13" y="-72" width="26" height="72" rx="4" fill={ES} opacity=".3" transform="translate(1.5 1.5)" /><rect x="-13" y="-72" width="26" height="72" rx="4" fill="#fff" /><path d="M-13-68a4 4 0 0 1 4-4H9a4 4 0 0 1 4 4v38h-26z" fill={c} />
            <T y={-46} s={15} w={w}>Aa</T><path d="M-8-23H8M-8-17H3" stroke="#cfc8ea" strokeWidth="2" strokeLinecap="round" />
          </M>
        )
      })}
      <T x={118} y={82} s={8} c="#d7cdf7" w={600}>Hoje eu dou 3 dicas</T>
      <M x={114} y={46} f="0 o0 s.4|66 o0 s.4 b|74 o1 s1"><Placa t="3 dicas" c={RO} w={66} h={27} s={16} /></M>
      <g transform="translate(114 46)"><Faisca p={69} c="#d7c5ff" r={46} n={14} /></g>
      <Ponteiro f="0 o0 x90 y88|24 o1|38 x74 y48|46 x82 y42|60 x142 y60|72|84 x150 y80" clica={[40]} />
    </Palco>
  ),
  /** As cores da arte pingam e enchem as peças do template novo. */
  criar: () => (
    <Palco de="#5c2458" ate="#170b2c" luz={AM} d={7}>
      <M x={80} y={23} f="0 s1|18 s1 b|22 s1.04|28 s1"><Img k="pintura" w={62} h={36} /></M>
      {([['Título', 32, '#ff6f91', 16], ['Lista', 80, '#8a4fb0', 26], ['Número', 128, '#ff9d4d', 36]] as const).map(([t, x, c, p]) => (
        <g key={t}>
          <M x={x} y={0} f={`0 o0|${p} o0 x${(80 - x) * 0.75} y38 s.3|${p + 5} o1 s1 y43 i|${p + 15} x0 y61 sy1.25|${p + 16} o0`}><path d="M0-6c4 5 5 7 5 9a5 5 0 0 1-10 0c0-2 1-4 5-9z" fill={c} /></M>
          <rect x={x - 21} y="57" width="42" height="26" rx="5" fill="#fff" fillOpacity=".1" stroke="#fff" strokeOpacity=".4" strokeWidth=".8" strokeDasharray="3 2.2" />
          <Mostra por={<rect x={x - 21} y="57" width="42" height="26" rx="5" fill="#fff" />}><M x={x} y={84} f={`0 sy0|${p + 14} sy0 b|${p + 28} sy1`}><path d="M-22 0V-26q5.5-4 11 0t11 0 11 0 11 0V0z" fill={c} /></M></Mostra>
          <M x={x} y={73} f={surge(p + 26)}><T s={9.5} w={850}>{t}</T></M>
        </g>
      ))}
    </Palco>
  ),
  /** O marca-texto passa no roteiro, e as palavras descem para o ponto certo do vídeo. */
  moia: () => (
    <Palco de="#4a2388" ate="#120a30" luz={RS} d={7}>
      <rect x="14" y="6" width="132" height="40" rx="3" fill="#fbf8ff" />
      {([[19, 37, 47, 12], [35.5, 73.3, 27, 24]] as const).map(([y, x, w, p], i) => <Mostra key={i} por={<M x={x} y={y - 8} f={`0 sx0|${p} sx0 l|${p + 8} sx1`}><path d={`M0 0h${w}v13H0z`} fill="#fff" /></M>}><rect x={x} y={y - 7} width={w} height="10.5" rx="2" fill="#ff9cc6" /></Mostra>)}
      <T x={22} y={19.5} a="start" s={9} c="#33246e" w={650}>São <tspan fontWeight="800">só 3 dicas</tspan> de luz</T>
      <T x={22} y={36} a="start" s={9} c="#33246e" w={650}>A primeira: a janela</T>
      <M f={`0 o0 x28 y24|6 o0|10 o1 x36 y22 l|20 x76 y22|24 x72 y38 l|32 x106 y38|40 x150 y60|44 o0`}><path d="M0 0l4-9 6 4-5 7z" fill={RS} /><path d="M4-9L18-32l9 5L11-4z" fill="#3b2a7d" /><path d="M8-14l8 5" stroke={AM} strokeWidth="2" /></M>
      <path d="M10 78h140" stroke="#7f6ad0" strokeWidth="11" strokeLinecap="round" opacity=".45" /><g transform="translate(80 78)"><Onda n={48} w={138} h={8} c="#d2c6ff" /></g>
      {([['3 dicas', 54, 17, 44, 58, 40], ['Janela', 90, 33, 112, 58, 48]] as const).map(([t, x, y, a, b, p]) => <M key={t} f={`0 o0 x${x} y${y} s.8|${p} o0 b|${p + 5} o1 s1.08|${p + 18} x${a} y${b} s1`}><Placa t={t} c={RS} w={44} h={15} s={9} /><M f={`0 o0|${p + 18} o0|${p + 22} o1`}><path d="M0 8v7" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" /></M></M>)}
    </Palco>
  ),
  /** Formas soltas voam e se encaixam até virar um motion, que ganha vida. */
  zero: () => (
    <Palco de="#27307e" ate="#0c0d2c" luz={CE} d={7}>
      <g stroke="#fff" strokeOpacity=".09" strokeWidth=".6"><path d="M0 15h160M0 30h160M0 45h160M0 60h160M0 75h160M20 0v90M40 0v90M60 0v90M80 0v90M100 0v90M120 0v90M140 0v90" /></g>
      <M x={80} y={45} f="0 s1 r0|62 s1 r0|66 s1.1 r-3|72 s1.1 r3 b|78 s1 r0">
        <M f="0 x-52 y-26 r-40|10|24 x0 y0 r0"><rect x="-46" y="-17" width="92" height="34" rx="7" fill={AZ} /></M>
        <M f="0 x44 y26 r60|18|34 x0 y0 r0"><path d="M10-17H39a7 7 0 0 1 7 7V10a7 7 0 0 1-7 7H-10z" fill={RO} /></M>
        <M f="0 x20 y-30|28|44 x0 y0"><circle cx="-29" r="11.5" fill={AM} /></M>
        <M f="0 x-24 y42 r90|34|50 x0 y0 r0"><path d="M-32.5-6v12l10-6z" fill="#fff" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" /></M>
        <M f="0 o1 x26 y-38 r18|42|58 x0 y0 r0"><T x={13} y={5.5} s={16} w={880}>Assista</T></M>
      </M>
      {[[24, 45, 45], [34, 60, 45], [50, 51, 45]].map(([p, x, y], i) => <g key={i} transform={`translate(${x} ${y})`}><Faisca p={p} r={12} /></g>)}
      <Ponteiro f="0 x36 y30|10 x40 y32|24 x92 y52|30 x100 y20|44 x60 y50|50 x110 y20|58 x104 y54|70 x140 y80|76 o0" />
    </Palco>
  ),
  /** O laser desenha a logo traço por traço, e ela se acende. */
  abreia: () => (
    <Palco de="#141035" ate="#05040f" luz={AZ} ly={40} d={7}>
      <Traco f="0 o0 d1|6 o0 d1|7 o1 l|30 d0" d="M80 10l26 15v30L80 70 54 55V25z" c={CE} g={1.8} />
      <Traco f="0 o0 d1|29 o0 d1|30 o1 l|42 d0" d="M80 70V40L54 25M80 40l26-15" c={CE} g={1.8} />
      <M f="0 o0 x80 y10|6 o0|7 o1 l|11 x106 y25 l|15 x106 y55 l|19 x80 y70 l|23 x54 y55 l|27 x54 y25 l|30 x80 y70 l|34 x80 y40 l|38 x54 y25 l|39 x80 y40 l|42 x106 y25|44 o0"><circle r="4.5" fill={CE} opacity=".4" /><circle r="1.9" fill="#fff" /></M>
      <M f="0 o0|46 o0|56 o1"><path d="M80 10l26 15-26 15-26-15z" fill={CE} /><path d="M54 25l26 15v30L54 55z" fill={AZ} /><path d="M106 25L80 40v30l26-15z" fill={RO} /></M>
      <g transform="translate(80 40)"><Faisca p={50} c={CE} r={58} n={18} /></g>
      <Mostra por={<path d="M80 10l26 15v30L80 70 54 55V25z" fill="#fff" />}><M f="0 x-40|58 x-40|74 x130"><path d="M40 0h12L30 90H18z" fill="#fff" opacity=".55" /></M></Mostra>
      <M x={80} y={84} f="0 o0 sx1.5|60 o0 sx1.5|72 o1 sx1"><T s={9} w={750} c="#cfe4ff">SUA MARCA</T></M>
    </Palco>
  ),
  /** Numa parede de vídeos iguais, a capa com texto forte é a que chama o clique. */
  miniatura: () => (
    <Palco de="#2a1f57" ate="#0b0820" luz={AM} ly={45}>
      {Array.from({ length: 9 }, (_, i) => <g key={i} transform={`translate(${28 + (i % 3) * 52} ${17 + Math.floor(i / 3) * 28})`}><rect x="-23" y="-12" width="46" height="21" rx="2.5" fill="#3b3373" /><path d="M-3-6v8l7-4z" fill="#5b529c" /></g>)}
      <M x={80} y={45} f="0 s.42 o1|14 s.42 b|34 s1"><Img k="surf" w={106} h={62} r={4} /></M>
      <M x={80} y={57} f="0 o0 s2.4 r-10|40 o0 s2.4 r-10 i|47 o1 s1 r-4"><rect x="-49" y="-13" width="98" height="25" rx="3" fill="#ffe14d" /><T y={5} s={14.5} w={900} c="#1c1238">DIA DE PRAIA</T></M>
      <M x={80} y={45} f="0 o0|46 o0|47 o.8|53 o0"><rect x="-53" y="-31" width="106" height="62" rx="4" fill="#fff" /></M>
      <Ponteiro f="0 o0 x150 y92|52 o0|56 o1|68 x110 y38" clica={[72]} />
    </Palco>
  ),
  /** Os moldes de celular recortam os melhores pedaços do filme deitado. */
  cortes: () => (
    <Palco de="#5a1e63" ate="#150a2c" luz={RS} d={7}>
      <M f="0 o1|62 o1|72 o.35"><g transform="translate(80 45)"><Filme w={150} h={56} />{(['surf', 'heroi', 'show'] as const).map((k, i) => <Img key={k} k={k} x={-49 + i * 49} w={46} h={42} r={1} fio={false} />)}</g></M>
      {(['surf', 'heroi', 'show'] as const).map((k, i) => (
        <g key={k}>
          <M x={31 + i * 49} y={45} mais={i * 13} f="0 o0 y-70|10 o1 y-70|18 y0 i|21 s.93 b|26 s1|28 o0"><rect x="-13" y="-22" width="26" height="44" rx="4" fill="#fff" fillOpacity=".12" stroke="#fff" strokeWidth="2.2" /></M>
          <M x={31 + i * 49} y={45} mais={i * 13} f={`0 o0 s1|21 o0|22 o1 b|32 y-4 s1.1 r${[-4, 0, 4][i]}|${58 - i * 13} y-4 s1.1|${68 - i * 13} y0 x${[6, 0, -6][i]} s1.48 r0`}>
            <rect x="-13" y="-23.5" width="26" height="47" rx="4" fill={ES} stroke="#fff" strokeWidth="1.3" /><Img k={k} w={23.5} h={44.5} r={3} fio={false} />
            <g transform="translate(0 15)"><Placa t={['Uau!', 'Topo', 'Ao vivo'][i]} c={[AZ, RS, RO][i]} w={20} h={7} s={4.5} /></g>
          </M>
        </g>
      ))}
    </Palco>
  ),
  /** A máquina de escrever bate o título e os capítulos. */
  textos: () => (
    <Palco de="#23486f" ate="#0a1330" luz={AM} ly={20} d={7}>
      <M f="0 y30|8 y30|28 y30|32 y18|46 y18|50 y6|62 y6|66 y-4">
        <rect x="34" y="16" width="92" height="90" rx="1.5" fill="#fffdf6" />
        <Mostra por={<M x={40} y={20} f="0 sx0|8 sx0 l|28 sx1"><path d="M0 0h82v14H0z" fill="#fff" /></M>}><T x={41} y={31} a="start" s={10} w={850} c="#22194d">Um dia na praia</T></Mostra>
        {['0:00  A chegada', '1:20  O mar'].map((t, i) => <Mostra key={t} por={<M x={40} y={34 + i * 12} f={`0 sx0|${32 + i * 18} sx0 l|${46 + i * 16} sx1`}><path d="M0 0h82v12H0z" fill="#fff" /></M>}><T x={41} y={43.5 + i * 12} a="start" s={8} w={600} c="#4c4380">{t}</T></Mostra>)}
      </M>
      <rect x="14" y="58" width="132" height="9" rx="4.5" fill="#12203f" /><circle cx="14" cy="62.5" r="6" fill={AM} /><circle cx="146" cy="62.5" r="6" fill={AM} />
      <path d="M24 66h112l9 28H15z" fill="#3e5fa8" /><path d="M24 66h112l1.5 5h-115z" fill="#fff" opacity=".18" />
      {Array.from({ length: 18 }, (_, i) => <M key={i} x={33 + (i % 9) * 11.7 + (i > 8 ? 2 : 0)} y={i > 8 ? 86.5 : 77} mais={((i * 7) % 18) * 0.9} f="0 y0|9 y0|10 y1.8|12 y0|27 y0|28 y1.8|30 y0|43 y0|44 y1.8|46 y0"><circle cy="1" r="4" fill="#12203f" /><circle r="4" fill="#f4f1ff" /></M>)}
    </Palco>
  ),
  /** O painel do aeroporto vira as letras e diz a mesma coisa em outra língua. */
  idiomas: () => {
    const PALAVRAS = ['OLÁ ', 'HELLO ', 'HOLA ', 'BONJOUR'].map((p) => p.trim().padEnd(7))
    return (
      <Palco de="#1b2350" ate="#080a1e" luz={AM} ly={48} d={8}>
        <rect x="6" y="9" width="148" height="72" rx="6" fill="#0a0c1f" stroke="#39437c" strokeWidth="1.5" />
        {PALAVRAS.map((p, v) => <M key={p} x={80} y={22.5} f={`0 o0|${v * 22 + (v ? 3 : 0)} o0|${v * 22 + 6} o1|${v < 3 ? v * 22 + 21 : 99}|${v < 3 ? v * 22 + 24 : 100} o0`}><T s={8} c="#ffcf70" w={650}>{['Português', 'Inglês', 'Espanhol', 'Francês'][v]}</T></M>)}
        {Array.from({ length: 7 }, (_, i) => (
          <g key={i} transform={`translate(${20 + i * 20} 51)`}>
            <rect x="-9" y="-19" width="18" height="38" rx="2.5" fill="#232a52" />
            {PALAVRAS.map((p, v) => {
              const a = v * 22 + i * 0.9
              return <M key={v} f={`0 o${v ? 0 : 1} sy${v ? 0 : 1}` + (v ? `|${a + 2} o1 sy0|${a + 5} sy1` : '') + (v < 3 ? `|${a + 21.5} sy1 i|${a + 24} sy0|${a + 24.1} o0` : '')}><T y={9.5} s={26} w={800}>{p[i]}</T></M>
            })}
            <path d="M-9 0H9" stroke="#0a0c1f" strokeWidth=".8" /><path d="M-9-19H9V0H-9z" fill="#fff" opacity=".05" />
          </g>
        ))}
      </Palco>
    )
  },
  /** A lata do filme ganha um nome novo e se guarda sozinha. */
  salvo: () => (
    <Palco de="#15506a" ate="#08152c" luz={VE} lx={80} ly={45} d={7}>
      <Traco f="0 o0 d1|57 o0 d1|58 o1|76 d0" d="M80 4a41 41 0 1 1-.1 0z" c={VE} g={3} />
      <circle cx="80" cy="47" r="34" fill="#02060f" opacity=".45" /><circle cx="80" cy="45" r="34" fill="#c5cee6" /><circle cx="80" cy="45" r="30.5" fill="#93a0c6" /><circle cx="80" cy="45" r="27" fill="#aab6d8" />
      {[0, 72, 144, 216, 288].map((g) => <circle key={g} cx="80" cy="27" r="6" fill="#5f6c98" transform={`rotate(${g} 80 45)`} />)}
      <g transform="translate(80 45)">
        <rect x="-45" y="-11" width="90" height="22" rx="2.5" fill="#fff" transform="translate(0 1.5)" opacity=".3" /><rect x="-45" y="-11" width="90" height="22" rx="2.5" fill="#fffbe9" /><path d="M-45-11h7v22h-7z" fill={AM} />
        <Mostra por={<M x={45} y={-11} f="0 sx1|14 sx1 l|24 sx0"><path d="M-84 0H0v22h-84z" fill="#fff" /></M>}><T x={3} y={4} s={11} w={600} c="#8b86a8">Sem nome</T></Mostra>
        <Mostra por={<M x={-38} y={-11} f="0 sx0|28 sx0 l|50 sx1"><path d="M0 0h84v22H0z" fill="#fff" /></M>}><T x={3} y={4} s={11} w={800} c="#1d2b52">Viagem à praia</T></Mostra>
        <M f="0 o0 x40 y6|26 o0|28 x-34 y6 o1 l|50 x43 y6|56 x60 y40|58 o0"><path d="M0 0l2.5-6L17-21l5 5L7-1.5z" fill={AM} /><path d="M0 0l2.5-6L7-1.5z" fill="#fff" /></M>
      </g>
      <M x={118} y={70} f={surge(76)}><Certo r={9} /></M>
    </Palco>
  ),
  /** A claquete bate, e começa um filme novo, em branco. */
  novo: () => (
    <Palco de="#23408e" ate="#0b0f30" luz={CE} d={6}>
      <M x={80} y={45} f="0 o1 x0 y0 s1|12|26 x-130 r-14|27 o0"><Img k="surf" w={104} h={62} r={4} /><T y={24} s={9} w={850} c="#ffe14d">Viagem</T></M>
      <M x={80} y={45} f="0 o0 x130 r14|16 o1 x130 r14|34 x0 r0"><rect x="-52" y="-22" width="104" height="58" rx="4" fill="#1a1740" stroke="#fff" strokeOpacity=".5" strokeWidth=".8" />
        <path d="M-52-3h104M-16-3v39M22-3v39" stroke="#fff" strokeOpacity=".25" strokeWidth=".8" />
        <T x={-34} y={8} s={6} c="#a9b6f5" w={600}>CENA</T><T x={-34} y={27} s={17} w={850}>1</T><T x={3} y={8} s={6} c="#a9b6f5" w={600}>TOMADA</T><T x={3} y={27} s={17} w={850}>1</T><T x={37} y={8} s={6} c="#a9b6f5" w={600}>VÍDEO</T><T x={37} y={26} s={11} w={850} c={CE}>novo</T>
        <path d="M-52-18a4 4 0 0 1 4-4h96a4 4 0 0 1 4 4v9H-52z" fill="#fff" /><path d="M-44-22h13l-8 13h-13zM-18-22H-5l-8 13h-13zM8-22h13l-8 13H0zM34-22h13l-8 13H26z" fill="#1a1740" />
        <M x={-50} y={-23} f="0 r0|34 r0|46 r-24|52 r-24 i|57 r0 b|59 r-3|62 r0"><rect y="-13" width="102" height="13" rx="3" fill="#fff" /><path d="M6-13h13l8 13H14zM32-13h13l8 13H40zM58-13h13l8 13H66zM84-13h13l5 9v4H92z" fill="#1a1740" /></M>
      </M>
      <M x={80} y={21} f="0 o0 s.4|57 o0 s.4|58 o1|68 o0 s1.3"><path d="M-62 0h-13M62 0h13M-54-13l-10-9M54-13l10-9" stroke={AM} strokeWidth="3" strokeLinecap="round" /></M>
    </Palco>
  ),
  /** Da estante sai um filme já começado, e ele continua de onde parou. */
  projetos: () => (
    <Palco de="#46265a" ate="#130b26" luz={AM} ly={5} d={7}>
      <path d="M0 83h160v7H0z" fill="#8a5a3c" /><path d="M0 83h160v2H0z" fill="#fff" opacity=".2" />
      {([['Receitas', 18, VE, 62], ['Viagem', 36, RS, 70], ['Aula 1', 54, AZ, 58], ['Loja', 72, AM, 66], ['Podcast', 90, RO, 60], ['Entrevista', 108, CE, 70], ['Treino', 126, '#ff8a5c', 57], ['Natal', 143, VE, 64]] as const).map(([t, x, c, h], i) => (
        <M key={t} x={x} y={83} f={i === 1 ? '0 y0 r0|14 y0|26 y-9 r-5|36 x44 y-6 r0 s.9|40 o1|43 o0' : '0 o1|38 o1|46 o.3'}>
          <rect x="-8" y={-h} width="16" height={h} rx="1.5" fill={c} /><path d={`M-8 ${-h + 6}H8M-8 -7H8`} stroke="#fff" strokeOpacity=".7" strokeWidth="1.2" /><rect x="-8" y={-h} width="4" height={h} rx="1.5" fill="#fff" opacity=".2" />
          <text transform={`translate(2.6 ${-h / 2}) rotate(-90)`} fontSize="8" fontWeight="750" textAnchor="middle" fill="#fff">{t}</text>
        </M>
      ))}
      <M x={80} y={42} f="0 o0 sx.12 sy.9|41 o0 sx.12 sy.9|43 o1 b|54 sx1 sy1"><Img k="surf" w={106} h={62} r={4} /><T y={3} s={14} w={850}>Viagem</T><path d="M-43 21h86" stroke="#fff" strokeOpacity=".4" strokeWidth="3.2" strokeLinecap="round" /><path d="M-43 21h50" stroke={RS} strokeWidth="3.2" strokeLinecap="round" /><M f="0 x0|60 x0 l|96 x20"><path d="M-10 21h17" stroke={RS} strokeWidth="3.2" strokeLinecap="round" /><circle cx="7" cy="21" r="4" fill="#fff" /></M></M>
      <Ponteiro f="0 x84 y88|12 x40 y50|24|36 x96 y70|44 o0" clica={[15]} />
    </Palco>
  ),
  /** O plugue entra na tomada, a energia corre pelo cabo e o que se escreve no chat acontece no vídeo. */
  conexoes: () => (
    <Palco de="#2a2478" ate="#0b0a26" luz={CE} ly={45} d={7}>
      <rect x="4" y="12" width="52" height="66" rx="6" fill="#f3efff" /><T x={30} y={23} s={6} c="#7d70b5" w={700}>A sua IA</T>
      <rect x="104" y="12" width="52" height="66" rx="6" fill="#171338" stroke="#6d5fd0" strokeWidth="1" /><T x={130} y={23} s={6} c="#bcb0ff" w={700}>O seu vídeo</T>
      <M x={130} y={43} f="0 s1"><Img k="fala" w={44} h={28} /></M>
      <M f="0 x-5|10 x-5|22 x0"><path d="M56 45h13" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /><path d="M68 37h6q4 0 4 4v8q0 4-4 4h-6z" fill="#fff" /><path d="M78 41.5h5M78 48.5h5" stroke={AM} strokeWidth="2.2" strokeLinecap="round" /></M>
      <path d="M104 45H92" stroke="#6d5fd0" strokeWidth="3.5" /><path d="M94 35.5H86q-5 0-5 5v9q0 5 5 5h8z" fill={RO} />
      <g transform="translate(82 45)"><Faisca p={21} c={AM} r={17} n={10} /></g>
      <M x={30} y={36} f={surge(28)}><rect x="-22" y="-7" width="44" height="14" rx="5" fill={RO} /><T y={2.1} s={5.7}>Crie a legenda</T></M>
      {[0, 1, 2].map((i) => <M key={i} y={45} mais={i * 4} f="0 o0 x52|40 o0 x52|41 o1 l|54 x108|55 o0"><circle r="4.5" fill={CE} opacity=".4" /><circle r="2.2" fill="#fff" /></M>)}
      <M x={130} y={52.6} f={surge(58)}><rect x="-18" y="-4" width="36" height="8" rx="2" fill="#ffe14d" /><T y={2.1} s={5.8} w={850} c="#1c1238">Boa viagem</T></M>
      <M x={30} y={57} f={surge(68)}><rect x="-22" y="-7" width="26" height="14" rx="5" fill="#ddd4fb" /><T x={-9} y={2.3} s={6.3} c="#33246e">Pronto</T></M>
      {[0, 1, 2, 3].map((i) => <rect key={i} x={108 + i * 11.3} y="63" width="10" height="8" rx="1.5" fill={AZ} opacity=".75" />)}
    </Palco>
  ),
  /** O rolo de tinta passa e pinta o editor com as cores da marca. */
  config: () => {
    const app = (a: string, b: string, c: string, fundo: string) => (
      <>
        <rect x="16" y="9" width="128" height="72" rx="6" fill={fundo} /><rect x="21" y="14" width="25" height="62" rx="4" fill="#fff" opacity=".08" />
        <path d="M33.5 19l7 4v8l-7 4-7-4v-8z" fill={a} />{[0, 1, 2].map((i) => <rect key={i} x="25" y={43 + i * 10} width="17" height="6" rx="3" fill={i ? '#fff' : a} opacity={i ? 0.2 : 1} />)}
        <rect x="52" y="14" width="86" height="41" rx="4" fill={b} /><T x={95} y={39} s={14} w={850}>Seu título</T>
        <rect x="52" y="60" width="40" height="7" rx="2" fill={c} /><rect x="95" y="60" width="43" height="7" rx="2" fill={a} /><rect x="52" y="70" width="86" height="6" rx="2" fill={b} opacity=".55" />
      </>
    )
    return (
      <Palco de="#33304a" ate="#14121f" luz={RS} d={7}>
        {app('#77728f', '#5a566f', '#8d88a5', '#2b2838')}
        <Mostra por={<Traco f="0 o0 d1|11 o0 d1|12 o1 l|62 d0" d="M12 20H148V45H12V70H148" c="#fff" g={27} />}>{app(RS, RO, AM, '#2c1758')}</Mostra>
        <M f="0 o0 x-14 y20|9 o1 l|12 x8 l|27 x148 y20 l|30 x148 y45 l|45 x12 y45 l|47.5 x12 y70 l|62 x148 y70|70 x186 y80">
          <rect x="-5" y="-14" width="10" height="28" rx="4" fill={RS} /><rect x="-5" y="-14" width="4" height="28" rx="2" fill="#fff" opacity=".35" /><path d="M0-14v-4h12v22h7" fill="none" stroke="#dfe3f5" strokeWidth="2" strokeLinejoin="round" /><rect x="17" y="1" width="20" height="6.5" rx="3" fill={AM} />
        </M>
        <M x={138} y={14} f={surge(70)}><Certo r={8} /></M>
      </Palco>
    )
  },
}

/** A cena de uma dica. */
export const AcaoSem = memo(function AcaoSem({ k }: { k: IdDica }) {
  return (
    <svg className="acaosem" viewBox="0 0 160 90" aria-hidden="true">
      {CENAS[k]()}
    </svg>
  )
})
export const IDS_ACAO = Object.keys(CENAS) as IdDica[]
