// As peças da janela em que a pessoa faz um motion do zero (Estudio.tsx): os desenhos dos botões, os nomes das opções, as cores com a janelinha delas e
// as amostras que se mexem com o mouse em cima.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { brilho, type AcabamentoKit, type EntradaKit, type SaidaKit } from '../core/kits'
import { caixaDoDesenho, ehTexto, type CamadaForma, type CamadaLivre, type CamadaTexto, type DesenhoLivre, type EntradaForma, type FormaLivre, type Vivo } from '../core/motionLivre'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import type { Ancora } from './coresVinheta'
import { useEstudio } from './estudioEstado'
import { ancoraDe, lugarDaCor } from './JanelaCor'
import { IC_CERTO } from './iconesEdicao'
import { resolverKit } from './kits'
import { variadas } from './mapaCores'
import { useMarca } from './marca'
import { girarMini, ligarMini } from './miniaturas'
import { useKitPronto, useVitrine } from './MiniMotion'
import { fichaLivre, pecaDo, pintarForma } from './motionLivre'
import { FORMA_NOVA, novaForma, novoTexto } from './partidas'
import { Quadro, Uma } from './SeletorCores'
import './janelaCor.css'

// ---------- os desenhos ----------
export const IC = {
  /** A janela: um quadro com as alças. */
  modelos: 'M6 5h3.5A1.5 1.5 0 0 1 11 6.5v3A1.5 1.5 0 0 1 9.5 11H6a1.5 1.5 0 0 1-1.5-1.5v-3A1.5 1.5 0 0 1 6 5zM14.5 5H18a1.5 1.5 0 0 1 1.5 1.5v3A1.5 1.5 0 0 1 18 11h-3.5A1.5 1.5 0 0 1 13 9.5v-3A1.5 1.5 0 0 1 14.5 5zM6 13h3.5a1.5 1.5 0 0 1 1.5 1.5v3A1.5 1.5 0 0 1 9.5 19H6a1.5 1.5 0 0 1-1.5-1.5v-3A1.5 1.5 0 0 1 6 13zM14.5 13H18a1.5 1.5 0 0 1 1.5 1.5v3A1.5 1.5 0 0 1 18 19h-3.5a1.5 1.5 0 0 1-1.5-1.5v-3a1.5 1.5 0 0 1 1.5-1.5z',
  estudio: 'M7 5.5h10M7 18.5h10M5.5 7v10M18.5 7v10M4 4h3v3H4zM17 4h3v3h-3zM4 17h3v3H4zM17 17h3v3h-3z',
  texto: 'M5.5 8.2V5.5h13v2.7M12 5.5v13M9.2 18.5h5.6',
  imagem: 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM10 10a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 0 1 10 10zM21 15l-5-5-7.5 7.5',
  desfazer: 'M8.5 5L4.5 9l4 4M5 9h9a5.5 5.5 0 0 1 0 11h-3',
  refazer: 'M15.5 5l4 4-4 4M19 9h-9a5.5 5.5 0 0 0 0 11h3',
  duplicar: 'M10.5 8h7A1.5 1.5 0 0 1 19 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 9 17.5v-8A1.5 1.5 0 0 1 10.5 8zM6 15.8a1.5 1.5 0 0 1-1-1.4V6.5A1.5 1.5 0 0 1 6.5 5H14a1.5 1.5 0 0 1 1.4 1',
  frente: 'M12 3.8v6.4M9.2 6.4L12 3.8l2.8 2.6M4.5 13l7.5 4 7.5-4M4.5 16.8l7.5 4 7.5-4',
  tras: 'M12 13.8v6.4M9.2 17.6l2.8 2.6 2.8-2.6M12 3.2l7.5 4-7.5 4-7.5-4z',
  esq: 'M4.5 4.5v15M8.5 8.5H19M8.5 15.5H15',
  centro: 'M12 4.5v15M6 8.5h12M8.5 15.5h7',
  dir: 'M19.5 4.5v15M5 8.5h10.5M9 15.5h6.5',
  topo: 'M4.5 4.5h15M8.5 8.5V19M15.5 8.5V15',
  meio: 'M4.5 12h15M8.5 6v12M15.5 8.5v7',
  base: 'M4.5 19.5h15M8.5 5v10.5M15.5 9v6.5',
  espacoH: 'M5 5v14M19 5v14M12 8.5v7',
  espacoV: 'M5 5h14M5 19h14M8.5 12h7',
  txEsq: 'M5 7h14M5 12h8.5M5 17h11.5',
  txCentro: 'M5 7h14M7.8 12h8.4M6.2 17h11.6',
  txDir: 'M5 7h14M10.5 12H19M7.5 17H19',
  olho: 'M3.5 12S6.6 6.5 12 6.5 20.5 12 20.5 12 17.4 17.5 12 17.5 3.5 12 3.5 12zM14.4 12a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0z',
  marcador: 'M5 19.5h14M8.2 15.5l-.9-3.2L15.6 4l4 4-8.3 8.3-3.1-.8zM8.2 15.5L6.4 17.3',
  tamanho: 'M3.5 18L8 7l4.5 11M5 14.5h6M14.5 18l3-7.5 3 7.5M15.5 15.5h4',
  letras: 'M5 5v14M19 5v14M9 16l3-8 3 8M10.2 13.5h3.6',
  linhas: 'M12 6h7M12 12h7M12 18h7M6.5 5v14M4.3 7.2L6.5 5l2.2 2.2M4.3 16.8L6.5 19l2.2-2.2',
  cantos: 'M5 19v-6a8 8 0 0 1 8-8h6M5 5h2M5 5v2',
  folga: 'M4.5 4.5h15v15h-15zM9 9h6v6H9z',
  opaco: 'M12 4s6 6.2 6 10a6 6 0 0 1-12 0c0-3.8 6-10 6-10zM8.5 14.5h7M9.5 17.3h5',
  giro: 'M19 12a7 7 0 1 1-2.4-5.3M19.2 4.2v3.6h-3.6',
  traco: 'M4.5 7h15M4.5 12h15M4.5 12.8h15M4.5 17h15M4.5 18h15M4.5 19h15',
  hora: 'M12 7.5V12l3 2M19.5 12a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z',
  mais: 'M12 6v12M6 12h12',
} as const

// ---------- os nomes ----------
export const FORMAS: readonly (readonly [FormaLivre, string])[] = [
  ['ret', 'Retângulo'], ['elipse', 'Círculo'], ['linha', 'Linha'], ['seta', 'Seta'], ['tri', 'Triângulo'], ['estrela', 'Estrela'], ['balao', 'Balão'], ['fita', 'Fita'], ['pincel', 'Pincelada'], ['rasgo', 'Papel rasgado'],
]
export const nomeDaForma = (q: FormaLivre) => FORMAS.find((f) => f[0] === q)![1]
export const nomeDaCamada = (c: CamadaLivre) => (ehTexto(c) ? c.s.replace(/\*/g, '').replace(/\s+/g, ' ').trim() || 'Texto' : c.tipo === 'forma' ? nomeDaForma(c.qual) : 'Imagem')
export const ENTRADAS_TEXTO: readonly (readonly [EntradaKit, string])[] = [
  ['sobe', 'Sobe'], ['mascara', 'Revela'], ['desliza', 'Desliza'], ['mola', 'Mola'], ['cai', 'Cai'], ['zoom', 'Zoom'], ['estica', 'Estica'], ['foco', 'Foco'], ['abre', 'Abre'], ['onda', 'Onda'], ['vira', 'Vira'],
  ['digita', 'Digitada'], ['escreve', 'À mão'], ['embaralha', 'Embaralha'], ['glitch', 'Falha'], ['pisca', 'Pisca'], ['corte', 'Corte'],
]
export const ENTRADAS_DA_FORMA: readonly (readonly [EntradaForma, string])[] = [
  ['sobe', 'Sobe'], ['mola', 'Mola'], ['corre', 'Corre'], ['abre', 'Abre'], ['desliza', 'Desliza'], ['foco', 'Foco'], ['cai', 'Cai'], ['zoom', 'Zoom'], ['gira', 'Gira'], ['pisca', 'Pisca'], ['corte', 'Corte'],
]
export const ACABAMENTOS: readonly (readonly [AcabamentoKit, string])[] = [
  ['liso', 'Liso'], ['contorno', 'Contorno'], ['dura', 'Sombra dura'], ['relevo', 'Relevo'], ['neon', 'Néon'], ['sobreposto', 'Sobreposto'], ['chroma', 'Separado'], ['metal', 'Metal'],
]
/** Os acabamentos que usam a terceira cor. */
export const COM_EFEITO: ReadonlySet<AcabamentoKit> = new Set(['contorno', 'dura', 'relevo', 'neon', 'sobreposto', 'chroma', 'metal'])
export const SAIDAS: readonly (readonly [SaidaKit, string])[] = [
  ['volta', 'Volta por onde veio'], ['some', 'Some'], ['lado', 'Sai pelo lado'], ['sobe', 'Sobe'], ['desce', 'Desce'], ['encolhe', 'Encolhe'], ['gira', 'Gira'], ['estoura', 'Estoura'], ['desliga', 'Desliga'], ['glitch', 'Falha'],
]
export const DEPOIS: readonly { id: Vivo | 'nada'; n: string; peso: number }[] = [
  { id: 'nada', n: 'Parada', peso: 1.1 }, { id: 'flutua', n: 'Flutua', peso: 1.05 }, { id: 'pulsa', n: 'Pulsa', peso: 0.95 }, { id: 'balanca', n: 'Balança', peso: 1.25 }, { id: 'gira', n: 'Gira', peso: 0.8 },
]

/** O desenho de uma forma num botão. */
export function DesenhoForma({ qual, w = 92, h = 56 }: { qual: FormaLivre; w?: number; h?: number }) {
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = cv.current?.getContext('2d')
    if (!c) return
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, w, h)
    const { w: L, h: A, raio } = FORMA_NOVA[qual]
    const k = Math.min((w - 8) / L, (h - 8) / A)
    const [a, b] = [L * k, Math.max(qual === 'linha' ? 7 : 0, A * k)]
    c.translate((w - a) / 2, (h - b) / 2)
    pintarForma(c, novaForma(qual, a, b, { cor: '#6db4ff', cor2: '#2f6ff5', raio: (raio ?? 0) * k }), a, b, 3)
  }, [qual, w, h])
  return <canvas ref={cv} width={w} height={h} aria-hidden="true" />
}
export const IconeCamada = ({ c }: { c: CamadaLivre }) => (c.tipo === 'forma' ? <DesenhoForma qual={c.qual} w={48} h={36} /> : c.tipo === 'imagem' ? <img src={c.img} alt="" draggable={false} /> : <Traco d={IC.texto} />)

// ---------- as cores ----------
export interface CorEst {
  k: string
  n: string
  /** null = sem cor: o clique a põe. */
  c: string | null
  mudar: (c: string) => void
  /** A cor com que ela começa, quando ainda não há nenhuma. */
  nova?: string
  tirar?: () => void
}
const BASICAS = ['#ffffff', '#101014', '#ffd23f', '#ff8a1e', '#ff3b5c', '#e84393', '#7c5cff', '#2f6bff', '#19c3e6', '#0fb58a']
/** As cores que o desenho já usa. */
const coresDo = (d: DesenhoLivre | null) =>
  (d?.camadas ?? []).flatMap((c) => (ehTexto(c) ? [c.cor, c.realce, c.fundo?.cor] : c.tipo === 'forma' ? [c.cor, c.cor2, c.contorno] : [])).filter((c): c is string => !!c)

/** As cores do que está escolhido, com o nome do que cada uma pinta. O clique abre a janelinha. */
export function CoresEst({ cores }: { cores: CorEst[] }) {
  const [aberta, setAberta] = useState<{ k: string; de: Ancora; em: HTMLElement } | null>(null)
  const a = cores.find((x) => x.k === aberta?.k)
  return (
    <>
      <div className="corlin estcores" role="group" aria-label="Cores">
        {cores.map((x) => (
          <button
            key={x.k}
            type="button"
            className={x.c ? undefined : 'sem'}
            aria-haspopup="dialog"
            aria-expanded={aberta?.k === x.k}
            title={x.c ? 'Trocar: ' + x.n.toLowerCase() : 'Pôr: ' + x.n.toLowerCase()}
            style={x.c ? ({ '--c': x.c } as CSSProperties) : undefined}
            onClick={(e) => {
              if (aberta?.k === x.k) return setAberta(null)
              if (!x.c) x.mudar(x.nova ?? '#ffffff')
              setAberta({ k: x.k, de: ancoraDe(e.currentTarget), em: e.currentTarget.closest('dialog') ?? document.body })
            }}
          >
            <i>{!x.c && <Traco d={IC.mais} />}</i>
            <span>{x.n}</span>
          </button>
        ))}
      </div>
      {aberta && a?.c && createPortal(<JanelinhaCor key={a.k} x={{ ...a, c: a.c }} de={aberta.de} fechar={() => setAberta(null)} />, aberta.em)}
    </>
  )
}
function JanelinhaCor({ x, de, fechar }: { x: CorEst & { c: string }; de: Ancora; fechar: () => void }) {
  // (as prontas são as de quando ela abriu: a cor que está mudando não as empurra)
  const [prontas] = useState(() => {
    const k = resolverKit().cores
    return variadas([...useMarca.getState().cores, ...coresDo(useEstudio.getState().d), k.destaque, k.destaque2, k.extra, k.fundo, ...BASICAS], 20)
  })
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { left, top } = lugarDaCor(de, el.offsetWidth, el.offsetHeight)
    el.style.left = left + 'px'
    el.style.top = top + 'px'
  }, [de])
  const fim = useRef(fechar)
  useEffect(() => {
    fim.current = fechar
  })
  useEffect(() => {
    const fora = (e: globalThis.PointerEvent) => !(e.target as HTMLElement).closest('.corjan, .corlin') && fim.current()
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      fim.current()
    }
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc, true)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc, true)
    }
  }, [])
  const cor = x.c.toLowerCase()
  return (
    <div ref={ref} className="trpainel corjan estcor pr-local" role="dialog" aria-label={x.n}>
      <div className="trtopo">
        <b>{x.n}</b>
        <BotaoFechar aoClicar={fechar} />
      </div>
      <Quadro cor={x.c} mudar={x.mudar} />
      <div className="corjuma">
        <Uma nome="Código da cor" cor={x.c} on={false} abrir={() => undefined} mudar={x.mudar} />
      </div>
      <div className="corjprontas" role="group" aria-label="Cores prontas">
        {prontas.map((c) => (
          <button key={c} type="button" style={{ '--c': c } as CSSProperties} aria-pressed={c === cor} aria-label={'Usar ' + c.toUpperCase()} title={c.toUpperCase()} onClick={() => x.mudar(c)}>
            {c === cor && <Traco d={IC_CERTO} />}
          </button>
        ))}
      </div>
      {x.tirar && (
        <button
          type="button"
          className="vzlink corjpal"
          onClick={() => {
            fechar()
            x.tirar!()
          }}
        >
          Tirar esta cor
        </button>
      )}
    </div>
  )
}

// ---------- as amostras ----------
const L = 148
const A = 68
/** Um desenho pequeno, com o que a opção faz. Com o mouse em cima, ele se mexe. */
function Amostra({ d, anda }: { d: DesenhoLivre; anda: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const pronto = useKitPronto(fichaLivre(d))
  useEffect(() => {
    if (!pronto || !cv.current) return
    const [p, b] = [pecaDo(d), caixaDoDesenho(d)]
    const [w, h] = [b.x1 - b.x0, b.y1 - b.y0]
    const s = Math.min((L - 26) / w, (A - 20) / h)
    return ligarMini(
      cv.current,
      (c, t) => {
        c.translate((L - w * s) / 2, (A - h * s) / 2)
        c.scale(s, s)
        p.des(c, 0, 0, t)
      },
      p.fim + 2,
      p.fim + 0.6,
      true,
    )
  }, [d, pronto])
  return <canvas ref={cv} width={L} height={A} aria-hidden="true" onMouseEnter={anda ? (e) => girarMini(e.currentTarget, true) : undefined} onMouseLeave={anda ? (e) => girarMini(e.currentTarget, false) : undefined} />
}
interface PropsAmostras<T extends string> {
  rotulo: string
  opcoes: readonly (readonly [T, string])[]
  atual: T
  /** A camada que mostra a opção. `chave` muda quando o que ela mostra muda. */
  faz: (id: T) => CamadaLivre
  chave: string
  /** Elas se apresentam uma a uma e, com o mouse em cima, a que ele aponta. */
  anda?: boolean
  escolher: (id: T) => void
}
const SEM_GRADE = { current: null }
/** As opções de um efeito, cada uma na própria letra (ou na própria forma) que está escolhida. */
export function Amostras<T extends string>({ rotulo, opcoes, atual, faz, chave, anda = false, escolher }: PropsAmostras<T>) {
  const ds = useMemo(() => new Map(opcoes.map(([id]) => [id, { pe: false, camadas: [{ ...faz(id), quando: 0.1 }], saida: 'some', som: 'suave', dur: 5 } as DesenhoLivre])), [opcoes, chave]) // eslint-disable-line react-hooks/exhaustive-deps
  const grade = useRef<HTMLDivElement>(null)
  useVitrine(anda ? grade : SEM_GRADE, 1700)
  const c = ds.get(atual)?.camadas[0]
  const claro = !!c && ehTexto(c) && brilho(c.cor) < 0.16
  return (
    <div ref={grade} className={'estams' + (claro ? ' claro' : '')} role="radiogroup" aria-label={rotulo}>
      {opcoes.map(([id, n]) => (
        <button key={id} type="button" role="radio" aria-checked={id === atual} title={n} onClick={() => escolher(id)}>
          <Amostra d={ds.get(id)!} anda={anda} />
          <span>{n}</span>
        </button>
      ))}
    </div>
  )
}
/** A letra de um texto numa palavra curta, para mostrar um efeito. */
export const palavra = (c: CamadaTexto, s: string, p: Partial<CamadaTexto>): CamadaTexto => novoTexto(false, s, 120, { fonte: c.fonte, peso: c.peso, cor: c.cor, realce: c.realce, efeito: c.efeito, caixa: c.caixa, ...p, id: 'amostra' })
/** Uma forma (ou uma imagem) num tamanho de amostra. */
export function miudo(c: CamadaForma | (CamadaLivre & { tipo: 'imagem' }), ent: EntradaForma): CamadaLivre {
  const k = Math.min(300 / c.w, 160 / c.h)
  const linha = c.tipo === 'forma' && c.qual === 'linha'
  return { ...c, id: 'amostra', x: 0, y: 0, w: c.w * k, h: Math.max(linha ? 14 : 1, c.h * k), giro: undefined, vivo: undefined, sombra: undefined, opaco: undefined, ...(c.raio && { raio: c.raio * k }), ...(c.tipo === 'forma' && c.traco && { traco: Math.max(5, c.traco * k) }), ent } as CamadaLivre
}
