// As imagens dos dois cartões da Zivo IA no Upload: paradas, sem nenhuma palavra e só nos tons de roxo, para se entender num olhar. "Editar o vídeo
// todo": o vídeo, a varinha mágica e as quatro coisas que ela faz nele (cortes, textos, imagens e música). "Editar no estilo de outro vídeo": do vídeo de
// que a pessoa gosta para o dela, que fica com a mesma cara. Num cartão pequeno demais, entra um desenho mais simples (chatEdicao.css).
import { useId, type ReactNode } from 'react'
import { estrela } from './IconesVidro'

const [ROXO, LILAS, FUNDO] = ['#7a45e6', '#b49bff', '#25135c']

const Em = ({ x, y, children }: { x: number; y: number; children: ReactNode }) => <g transform={`translate(${x} ${y})`}>{children}</g>
const toca = (r: number) => `M${-r * 0.3} ${-r * 0.44}v${r * 0.88}l${r * 0.76}-${r * 0.44}z`
const coracao = (r: number) => {
  const c = (...n: number[]) => 'C' + n.map((v) => (v * r).toFixed(2)).join(' ')
  return `M0 ${(0.86 * r).toFixed(2)}${c(-1.25, 0.05, -0.92, -0.86, -0.42, -0.82)}${c(-0.16, -0.8, 0, -0.6, 0, -0.42)}${c(0, -0.6, 0.16, -0.8, 0.42, -0.82)}${c(0.92, -0.86, 1.25, 0.05, 0, 0.86)}z`
}
const Play = ({ r, y }: { r: number; y: number }) => (
  <Em x={0} y={y}>
    <circle r={r} fill="#fff" />
    <path d={toca(r)} fill={ROXO} stroke={ROXO} strokeWidth={r * 0.14} strokeLinejoin="round" />
  </Em>
)
/** A tela de um vídeo, com o meio em (0, 0): de vidro, em cima do cartão pintado, ou roxa. */
function Tela({ w, h, r, vidro, children }: { w: number; h: number; r: number; vidro?: boolean; children: ReactNode }) {
  const id = 'pt' + useId().replace(/[^\w-]/g, '')
  const caixa = { x: -w / 2, y: -h / 2, width: w, height: h, rx: r }
  return (
    <>
      <linearGradient id={id} x1="0" y1="0" x2=".75" y2="1">
        <stop stopColor={vidro ? '#a79cf2' : '#9a6bff'} />
        <stop offset="1" stopColor={vidro ? '#6a5fe3' : '#5a4fe0'} />
      </linearGradient>
      <rect {...caixa} y={caixa.y + (vidro ? 5 : 3)} fill={FUNDO} opacity=".3" />
      <rect {...caixa} fill={`url(#${id})`} stroke="#fff" strokeOpacity=".85" strokeWidth={vidro ? 1.8 : 1.5} />
      {children}
    </>
  )
}

// ---------- o vídeo todo ----------

/** As quatro coisas que a IA faz no vídeo: os cortes, os textos, as imagens e a música. */
const FEITOS = [
  <><circle cx="-5" cy="7.200" r="3.500" /><circle cx="5" cy="7.200" r="3.500" /><path d="M-3.200 4.200L5.500-10M3.200 4.200L-5.500-10" /></>,
  <path d="M-7.500-4.500V-8h15v3.500M0-8V8.500M-3.500 8.500h7" />,
  <><rect x="-10" y="-8" width="20" height="16" rx="4" /><path d="M-9 5l5-5.500 4 4 3.500-3.500L9.500 5" /><circle cx="-4" cy="-3.200" r="1.300" /></>,
  <><path d="M-3.500 6.500V-7.500L7-9.500V4.500" /><circle cx="-6.300" cy="6.500" r="2.800" /><circle cx="4.200" cy="4.500" r="2.800" /></>,
]
const Tudo = () => (
  <>
    <Em x={130} y={61}>
      <Tela w={162} h={98} r={15} vidro><Play r={22} y={-8} /></Tela>
    </Em>
    {FEITOS.map((desenho, i) => (
      <Em key={i} x={61 + i * 46} y={116}>
        <rect x="-19.500" y="-16.500" width="39" height="39" rx="12.500" fill={FUNDO} opacity=".28" />
        <rect x="-19.500" y="-19.500" width="39" height="39" rx="12.500" fill="#fff" />
        <g transform="scale(1.15)" fill="none" stroke={ROXO} strokeWidth="2.700" strokeLinecap="round" strokeLinejoin="round">{desenho}</g>
      </Em>
    ))}
    <g strokeLinecap="round" strokeWidth="9">
      <path d="M208 27l38.500 39" stroke={FUNDO} strokeOpacity=".3" />
      <path d="M207 23l39.500 39.500" stroke="#fff" />
      <path d="M207 23l9 9" stroke={LILAS} />
    </g>
    <g fill="#fff">
      <path d={estrela(201, 19, 24)} />
      <path d={estrela(232, 13, 8)} opacity=".9" />
      <path d={estrela(170, 1, 5)} opacity=".8" />
    </g>
  </>
)
const MiniTudo = () => (
  <>
    <rect x="1" y="11" width="37" height="28" rx="7" fill="#fff" />
    <Em x={18.5} y={25}><path d={toca(15)} fill={ROXO} stroke={ROXO} strokeWidth="2.400" strokeLinejoin="round" /></Em>
    <path d={estrela(36, 11, 12)} fill="#fff" stroke={ROXO} strokeWidth="2.400" />
  </>
)

// ---------- no estilo de outro ----------

/** Os dois têm a mesma cara; o selo diz qual é qual: o de que a pessoa gosta e o que a IA faz. */
const Igual = ({ x, selo, lado }: { x: number; selo: string; lado: number }) => (
  <Em x={x} y={61}>
    <Tela w={70} h={82} r={13}>
      <path d={toca(25)} transform="translate(-2 -7)" fill="#fff" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      <rect x="-23" y="21" width="26" height="8" rx="4" fill="#fff" />
      <rect x="7" y="21" width="16" height="8" rx="4" fill={LILAS} />
    </Tela>
    <Em x={27 * lado} y={-38}>
      <circle r="14" cy="2" fill={FUNDO} opacity=".28" />
      <circle r="14" fill="#fff" />
      <path d={selo} fill={ROXO} />
    </Em>
  </Em>
)
const Modelo = () => (
  <>
    <Igual x={43} selo={coracao(8.6)} lado={-1} />
    <Igual x={127} selo={estrela(0, 0, 10.5)} lado={1} />
    <Em x={85} y={61}>
      <circle r="14" cy="2" fill={FUNDO} opacity=".28" />
      <circle r="14" fill="#fff" />
      <path d="M-6 0H6M1-5L6 0 1 5" fill="none" stroke={ROXO} strokeWidth="3.400" strokeLinecap="round" strokeLinejoin="round" />
    </Em>
  </>
)
const MiniModelo = () => (
  <>
    {[10.5, 37.5].map((x) => (
      <Em key={x} x={x} y={20}>
        <rect x="-9.500" y="-14" width="19" height="28" rx="5" fill={ROXO} stroke="#fff" strokeOpacity=".7" />
        <path d={toca(12)} fill="#fff" />
      </Em>
    ))}
    <circle cx="24" cy="20" r="7" fill="#fff" />
    <path d="M21 20h6M24.500 17l2.800 3-2.800 3" fill="none" stroke={ROXO} strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
  </>
)

const IMAGENS = { tudo: ['36 -6 220 146', Tudo, MiniTudo], modelo: ['0 2 170 106', Modelo, MiniModelo] } as const
export type IdPorta = keyof typeof IMAGENS
export const IDS_PORTA = Object.keys(IMAGENS) as IdPorta[]

export function ImagemPorta({ k }: { k: IdPorta }) {
  const [caixa, Grande, Mini] = IMAGENS[k]
  return (
    <span className={'chimg parada ' + k} aria-hidden="true">
      <svg viewBox={caixa}><Grande /></svg>
      <svg className="mini" viewBox="0 0 48 40"><Mini /></svg>
    </span>
  )
}
