// As imagens dos dois cartões da Zivo IA no Upload, paradas: o que cada um faz, num olhar. "Editar o vídeo todo": o vídeo cru, em cinza, e o mesmo vídeo
// pronto. "Com base em um vídeo já editado": o modelo e o seu, com a mesma cara. Num cartão pequeno demais, entra uma versão sem textos (chatEdicao.css).
import { useId, type ReactNode } from 'react'
import { Img, Placa } from './AcoesSem'
import { estrela } from './IconesVidro'

const [ROSA, ROXO, AMARELO, ESCURO] = ['#ff5fa2', '#7a45e6', '#ffe14d', '#0c0920']
const CRU = { filter: 'grayscale(1) brightness(.8)' }

/** A legenda do vídeo, com uma palavra em destaque: (0, y) é o meio dela, e w, a largura da tarja. */
const Legenda = ({ y, t, forte, s, w }: { y: number; t: string; forte: string; s: number; w: number }) => (
  <>
    <rect x={-w / 2} y={y - s * 0.72} width={w} height={s * 1.44} rx={s * 0.34} fill={ESCURO} fillOpacity=".78" />
    <text y={y + s * 0.35} fontSize={s} fontWeight="800" textAnchor="middle" letterSpacing="-.02em" fill="#fff">
      {t}
      <tspan fill={AMARELO} dx={s * 0.3}>
        {forte}
      </tspan>
    </text>
  </>
)
const Em = ({ x, y, children }: { x: number; y: number; children: ReactNode }) => <g transform={`translate(${x} ${y})`}>{children}</g>
const Seta = ({ d, ponta }: { d: string; ponta: string }) => (
  <>
    <path d={d} fill="none" stroke={ROXO} strokeWidth="3.4" strokeLinecap="round" />
    <path d={ponta} fill="none" stroke={ROXO} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </>
)

// ---------- as grandes ----------

const Tudo = () => (
  <>
    <Em x={68} y={50}>
      <g style={CRU}><Img k="fala" w={134} h={94} r={10} /></g>
      <Em x={-40} y={-33}><Placa t="Antes" c="#45424f" w={42} h={17} s={11} /></Em>
    </Em>
    <Em x={222} y={50}>
      <Img k="fala" w={134} h={94} r={10} />
      <Em x={-38} y={-33}><Placa t="Depois" c={ROSA} w={46} h={17} s={11} /></Em>
      <Em x={43} y={-21}>
        <g transform="rotate(5)">
          <rect x="-19" y="-15" width="38" height="30" rx="3.5" fill="#fff" />
          <Img k="montanha" w={34} h={26} r={2} fio={false} />
        </g>
      </Em>
      <Legenda y={32} t="Partiu" forte="viajar!" s={14.5} w={106} />
    </Em>
    <circle cx="145" cy="50" r="19" fill="#fff" />
    <path d={estrela(145, 50, 13)} fill={ROXO} />
  </>
)
const [LW, LH] = [98, 54]
const Modelo = () => (
  <>
    {([['cozinha', 50, 29, 'Modelo', 41, 'Bolo', 'fofinho', 72], ['fala', 119, 87, 'Seu vídeo', 52, 'Olha', 'só isso', 70]] as const).map(([k, x, y, nome, w, t, forte, lw]) => (
      <Em key={k} x={x} y={y}>
        <Img k={k} w={LW} h={LH} r={6} fio={false} />
        <rect x={-LW / 2} y={-LH / 2} width={LW} height={LH} rx="6" fill="none" stroke={ROSA} strokeWidth="2.4" />
        <Em x={w / 2 - LW / 2 + 5} y={-15.5}><Placa t={nome} c={ROSA} w={w} h={14} s={9.5} /></Em>
        <Legenda y={16} t={t} forte={forte} s={11.5} w={lw} />
      </Em>
    ))}
    <Seta d="M108 20C126 20 136 30 136 50" ponta="M129.500 44.500L136 51.500L142.500 44.500" />
  </>
)

// ---------- as pequenas ----------

/** Recorta nos cantos redondos. */
function Borda({ w, h, r, children }: { w: number; h: number; r: number; children: ReactNode }) {
  const id = 'pb' + useId().replace(/[^\w-]/g, '')
  return (
    <>
      <clipPath id={id}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={r} />
      </clipPath>
      <g clipPath={`url(#${id})`}>{children}</g>
    </>
  )
}
const MiniTudo = () => (
  <>
    <Em x={12} y={25}>
      <g style={CRU}><Borda w={22} h={27} r={5}><Img k="fala" y={3} w={64} h={38} r={0} fio={false} /></Borda></g>
    </Em>
    <Em x={36} y={25}>
      <Borda w={22} h={27} r={5}><Img k="fala" y={3} w={64} h={38} r={0} fio={false} /></Borda>
      <path d="M-6 9H6" stroke={AMARELO} strokeWidth="3.4" strokeLinecap="round" />
    </Em>
    <path d={estrela(24, 9, 9)} fill="#fff" />
  </>
)
const MiniModelo = () => (
  <>
    {([['cozinha', 15.5, 12], ['fala', 32.5, 28]] as const).map(([k, x, y]) => (
      <Em key={k} x={x} y={y}>
        <Borda w={29} h={20} r={4}><Img k={k} y={k === 'fala' ? 2 : 0} w={k === 'fala' ? 44 : 33} h={k === 'fala' ? 28 : 20} r={0} fio={false} /></Borda>
        <rect x="-14.500" y="-10" width="29" height="20" rx="4" fill="none" stroke={ROSA} strokeWidth="1.800" />
        <path d="M-7 6H7" stroke={AMARELO} strokeWidth="2.800" strokeLinecap="round" />
      </Em>
    ))}
  </>
)

const IMAGENS = { tudo: ['0 0 290 100', Tudo, MiniTudo], modelo: ['0 0 170 116', Modelo, MiniModelo] } as const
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
