// A galeria dos modelos de abertura (e de encerramento): na aba Aberturas (em duas colunas, com o destaque ao lado), no Controle de Efeitos e na
// janela grande. As famílias, os que estão em alta e a busca. Cada cartão já aparece com o título e as cores da pessoa e, com o mouse em cima, anda.
// No Controle de Efeitos, onde não há altura para ela rolar (coluna estreita, tela baixa), mostra os que cabem, e o último lugar abre a janela.
import { memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { ehArte } from '../core/arteAbertura'
import type { LadoVinheta, ModeloVinheta, Vinheta } from '../core/vinheta'
import { aoCancelar } from './aoCancelar'
import { arrastavel } from './arrasteAbertura'
import { useArtes } from './artes'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { verArte } from './criacaoArte'
import { IC_GALERIA } from './GaleriaTemplates'
import { IconeTocar } from './IconeTocar'
import { MenuEstilos } from './MenuEstilos'
import { MiniVinheta } from './MiniVinheta'
import { filtrarModelos, filtrarPor, filtroCom, filtrosDe, passarNoModelo, soltarDestaque, useEmDestaque, useFiltroDe, useFiltroModelos, type FiltroModelo } from './modelosFiltro'
import { SERVE } from './modelosServe'
import { IC_LAPIS } from './PecasCriadas'
import { Lupa } from './PecasMeio'
import { ehVertical, useEditor } from './store'
import type { Modelo } from './vinhetaDesenho'
import { emOutroModelo, mesmaImagem, repetirNoEncerramento, trocarModelo, usarModelo, useVinheta, verVinheta } from './vinhetas'
import './galeriaAberturas.css'

export const IC_USAR = 'M12 5.5v13M5.5 12h13'
const IC_AMPLIAR = 'M14 5h5v5M19 5l-6 6M10 19H5v-5M5 19l6-6'
/** As feitas da arte da pessoa vêm na frente, quando há alguma. */
const MINHAS = ['minhas', 'Minhas'] as const
/** Quanto dura cada volta dos cartões (s). */
const VOLTA: Record<LadoVinheta, number> = { abre: 4, fecha: 6 }

/** Os estilos e a busca. ampliar = na coluna: os estilos num botão só, e o que abre a janela grande (nela, eles ficam todos à vista). */
function Filtros({ lado, ampliar, troca = false }: { lado: LadoVinheta; ampliar?: boolean; troca?: boolean }) {
  const busca = useFiltroModelos((s) => s.busca)
  const filtro = useFiltroDe(lado)
  const filtros = filtrosDe(lado)
  const temMinhas = useArtes((s) => s.lista.length > 0)
  const fila = useRef<HTMLDivElement>(null)
  // (numa linha só, a família aberta vem para a vista)
  useLayoutEffect(() => {
    const [f, on] = [fila.current, fila.current?.querySelector<HTMLElement>('[aria-pressed=true]')]
    if (f && on && f.scrollWidth > f.clientWidth) f.scrollLeft = Math.min(on.offsetLeft - f.offsetLeft - 4, Math.max(f.scrollLeft, on.offsetLeft - f.offsetLeft + on.offsetWidth + 28 - f.clientWidth))
  }, [filtro])
  const estilos = temMinhas ? [MINHAS, ...filtros] : filtros
  if (ampliar)
    return (
      <div className="megal intfil">
        <MenuEstilos estilos={estilos.map(([id, n]) => ({ id, n, quantos: filtrarModelos(lado, id).length }))} atual={filtro} escolher={(id) => filtrarPor(lado, id as FiltroModelo)} />
        <Lupa rotulo="Buscar um modelo" valor={busca} mudar={(v) => useFiltroModelos.setState({ busca: v })} />
        <button type="button" className="mebtr" aria-label="Ver todos numa janela maior" title="Ver todos numa janela maior" onClick={() => useFiltroModelos.setState({ janela: lado, troca })}>
          <Traco d={IC_AMPLIAR} />
        </button>
      </div>
    )
  return (
    <div className="megal intfil">
      <div className="mecats" role="group" aria-label="Estilos" ref={fila} onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}>
        {estilos.map(([id, n]) => {
          const quantos = filtrarModelos(lado, id).length
          return (
            <button key={id} type="button" aria-pressed={filtro === id} title={id === 'minhas' ? 'As feitas da sua arte com Zivo IA' : quantos + ' modelos'} onClick={() => filtrarPor(lado, id)}>
              {n.split(' e ')[0]}
              {id === 'todos' && <small>{quantos}</small>}
            </button>
          )
        })}
      </div>
      <Lupa rotulo="Buscar um modelo" valor={busca} mudar={(v) => useFiltroModelos.setState({ busca: v })} />
    </div>
  )
}

interface PropsCartao {
  m: Modelo
  base: ModeloVinheta
  lado: LadoVinheta
  on: boolean
  escolher: (id: string) => void
  /** Com o "+ Usar" no meio dele. */
  usar?: (id: string) => void
  /** Já está no vídeo. */
  usado?: boolean
  /** Conta por onde o mouse passa ('' = saiu). */
  passar?: (id: string) => void
}
const Cartao = memo(function Cartao({ m, base, lado, on, escolher, usar, usado, passar }: PropsCartao) {
  const [anda, setAnda] = useState(false)
  // (o m de uma feita da arte da pessoa muda quando ela troca o movimento)
  const modelo = useMemo(() => emOutroModelo(base, m.id, lado), [base, m, lado])
  const minha = ehArte(m.id)
  const passa = (em: boolean) => {
    setAnda(em)
    passar?.(em ? m.id : '')
  }
  return (
    <div className="abc" data-m={m.id} title={minha ? [m.n, m.dica].filter(Boolean).join('\n') : m.dica + '\nBom para: ' + SERVE[m.id]} {...arrastavel({ o: 'imagem', lado, soltar: () => usarModelo(lado, m.id) })} onPointerEnter={() => passa(true)} onPointerLeave={() => passa(false)}>
      <button type="button" role="radio" aria-checked={on} onClick={() => escolher(m.id)}>
        <span className="abmini">
          <MiniVinheta modelo={modelo} dur={VOLTA[lado]} anda={anda} naGaleria />
        </span>
        <b>{m.n}</b>
      </button>
      {usado && <em>No vídeo</em>}
      {minha && (
        <button type="button" className="abedita" title="Trocar o movimento, o cenário, o ritmo ou o nome" aria-label={'Mudar ' + m.n} onClick={() => verArte(m.id)}>
          <Traco d={IC_LAPIS} />
        </button>
      )}
      {usar && (
        <button type="button" className="pmins" title={usado ? 'Ver no vídeo' : lado === 'abre' ? 'Pôr no vídeo como abertura' : 'Pôr no vídeo como encerramento'} onClick={() => usar(m.id)}>
          {usado ? <IconeTocar tocando={false} /> : <Traco d={IC_USAR} />}
          {usado ? 'Ver' : 'Usar'}
        </button>
      )}
    </div>
  )
})

/** No encerramento: a mesma imagem da abertura, com os textos, as cores, a logo e o som dela. */
function CartaoDaAbertura({ v }: { v: Vinheta }) {
  const abre = useEditor((s) => s.vinhetas.find((x) => x.lado === 'abre'))
  const [anda, setAnda] = useState(false)
  if (!abre || mesmaImagem(abre, v)) return null
  const foto = abre.midia && (abre.midia.thumb ?? (abre.midia.video ? undefined : abre.midia.url))
  return (
    <div className="abc daabre" title="O encerramento fica igual à abertura. Depois, cada um muda sozinho." onPointerEnter={() => setAnda(true)} onPointerLeave={() => setAnda(false)}>
      <button type="button" onClick={repetirNoEncerramento}>
        <span className="abmini">{foto ? <img src={foto} alt="" draggable={false} /> : <MiniVinheta modelo={abre.modelo} dur={VOLTA.abre} anda={anda} naGaleria />}</span>
        <b>Igual à abertura</b>
      </button>
      <button type="button" className="pmins" title="Pôr no vídeo como encerramento" onClick={repetirNoEncerramento}>
        <Traco d={IC_USAR} />
        Usar
      </button>
    </div>
  )
}

interface PropsCartoes extends Pick<PropsCartao, 'lado' | 'escolher' | 'usar' | 'passar'> {
  v: Vinheta
  lista: Modelo[]
  mostra?: number
  /** O que aparece escolhido (sem ele, o modelo da vinheta). */
  marcado?: string
  grade?: RefObject<HTMLDivElement | null>
}
/** Os cartões. mostra = quantos cabem (Infinity = todos): sobrando algum, o último lugar é o de ver todos. */
function Cartoes({ lado, v, lista, mostra = Infinity, escolher, usar, passar, marcado, grade }: PropsCartoes) {
  // (escrevendo o título, os cartões esperam a vez)
  const base = useDeferredValue(v.modelo)
  const noVideo = useEditor((s) => s.vinhetas.some((x) => x.lado === lado && !x.midia))
  const atual = marcado ?? (v.midia ? '' : v.modelo.id)
  const cabem = mostra >= lista.length ? lista : lista.slice(0, Math.max(1, mostra - 1))
  // o escolhido nunca fica de fora
  const eleito = cabem.length < lista.length && !cabem.some((m) => m.id === atual) ? lista.find((m) => m.id === atual) : undefined
  const vistos = eleito ? [...cabem.slice(0, -1), eleito] : cabem
  return (
    <div className="megrade intmods" role="radiogroup" aria-label="Modelos" ref={grade}>
      {lado === 'fecha' && lista.some((m) => m.lado === 'fecha') && <CartaoDaAbertura v={v} />}
      {vistos.map((m) => (
        <Cartao key={m.id} m={m} base={base} lado={lado} on={m.id === atual} usado={!!usar && noVideo && m.id === v.modelo.id} escolher={escolher} usar={usar} passar={passar} />
      ))}
      {vistos.length < lista.length && (
        <button type="button" className="inttodos" onClick={() => useFiltroModelos.setState({ janela: lado, troca: true })}>
          <span>
            <strong>+{lista.length - vistos.length}</strong>
          </span>
          <b>Ver todos</b>
        </button>
      )}
    </div>
  )
}

/** Quantos cartões cabem quando a galeria não rola: até o fim do que está ao lado dela, e nunca menos que `filas` filas. */
function useCabem(grade: RefObject<HTMLDivElement | null>, n: number, filas: number): number {
  const [cabem, setCabem] = useState(n)
  useLayoutEffect(() => {
    const g = grade.current
    if (!g) return
    const rolo = g.parentElement!
    const ao = g.closest('.intdois')?.querySelector<HTMLElement>(':scope>.intlado')
    const medir = () => {
      if (getComputedStyle(rolo).overflowY === 'auto') return setCabem(Infinity)
      const cs = getComputedStyle(g)
      const cols = cs.gridTemplateColumns.split(' ').length
      const vao = parseFloat(cs.rowGap) || 0
      const [a, l] = [g.getBoundingClientRect(), ao?.getBoundingClientRect()]
      const alto = (g.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0
      if (!alto || !a.width) return
      const doLado = !!l && l.width > 0 && l.right <= a.left + 2
      setCabem(cols * Math.max(filas, doLado ? Math.floor((l.bottom - a.top + vao + 2) / (alto + vao)) : 0))
    }
    medir()
    const ro = new ResizeObserver(medir)
    for (const x of [rolo, ao]) if (x) ro.observe(x)
    return () => ro.disconnect()
  }, [grade, n, filas])
  return cabem
}

/** Os modelos do filtro, com as feitas da arte da pessoa como elas estão agora. */
function useModelos(lado: LadoVinheta, filtro: FiltroModelo, busca: string): Modelo[] {
  const artes = useArtes((s) => s.lista)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => filtrarModelos(lado, filtro, busca), [lado, filtro, busca, artes])
}
/** Passa para o filtro em que este modelo aparece (procurando algo, nada muda). */
const mostrarNoFiltro = (lado: LadoVinheta, id: string) => {
  const s = useFiltroModelos.getState()
  if (!s.busca) filtrarPor(lado, filtroCom(id, lado === 'abre' ? s.filtro : s.filtroFim, lado))
}
/** Os modelos que passam no filtro. A galeria abre com o escolhido à vista, também quando ele não está entre os que estão em alta. */
function useLista(lado: LadoVinheta, v: Vinheta, grade: RefObject<HTMLDivElement | null>): { lista: Modelo[]; busca: string } {
  const busca = useFiltroModelos((s) => s.busca)
  const filtro = useFiltroDe(lado)
  const lista = useModelos(lado, filtro, busca)
  const [ao] = useState(() => (v.midia ? '' : v.modelo.id))
  useLayoutEffect(() => {
    if (ao) mostrarNoFiltro(lado, ao)
  }, [lado, ao])
  useLayoutEffect(() => {
    const rolo = grade.current?.parentElement
    if (!rolo) return
    const on = rolo.querySelector<HTMLElement>('[aria-checked=true]')
    // (só o que está dentro da galeria rola: a aba fica onde está)
    const [r, o] = [rolo.getBoundingClientRect(), on?.getBoundingClientRect()]
    rolo.scrollTop = o ? Math.max(0, rolo.scrollTop + o.bottom - r.bottom + 8) : 0
  }, [lista, grade])
  return { lista, busca }
}
/** A galeria no Controle de Efeitos: o clique já troca a que está no vídeo. */
export function Galeria({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const vert = useEditor((s) => ehVertical(s.fontes))
  const grade = useRef<HTMLDivElement>(null)
  const { lista, busca } = useLista(lado, v, grade)
  const mostra = useCabem(grade, lista.length, vert ? 2 : 3)
  const escolher = useCallback(
    (id: string) => {
      trocarModelo(lado, id)
      verVinheta(lado)
    },
    [lado],
  )
  return (
    <>
      <Filtros lado={lado} ampliar troca />
      <div className="introla">
        {lista.length ? <Cartoes lado={lado} v={v} lista={lista} mostra={mostra} escolher={escolher} grade={grade} /> : <Nada busca={busca} />}
      </div>
    </>
  )
}
/** Escolher sem pôr no vídeo: com outro já nele, o clique só leva o modelo ao destaque. */
const verNoDestaque = (lado: LadoVinheta, id: string, dentro: boolean) => (dentro ? useEmDestaque.setState({ fica: id }) : trocarModelo(lado, id))
/** A galeria da aba Aberturas, em duas colunas: o mouse em cima mostra o modelo no destaque, e "+ Usar" o põe no vídeo. */
export function GaleriaDupla({ lado, v, dentro }: { lado: LadoVinheta; v: Vinheta; dentro: boolean }) {
  const grade = useRef<HTMLDivElement>(null)
  const { lista, busca } = useLista(lado, v, grade)
  const fica = useEmDestaque((s) => s.fica)
  const escolher = useCallback((id: string) => verNoDestaque(lado, id, dentro), [lado, dentro])
  const usar = useCallback(
    (id: string) => {
      soltarDestaque()
      usarModelo(lado, id)
    },
    [lado],
  )
  useEffect(() => soltarDestaque, [lado])
  return (
    <>
      <Filtros lado={lado} ampliar />
      <div className="abrol">
        {lista.length ? <Cartoes lado={lado} v={v} lista={lista} marcado={fica || (v.midia && dentro ? '' : v.modelo.id)} escolher={escolher} usar={usar} passar={passarNoModelo} grade={grade} /> : <Nada busca={busca} />}
      </div>
    </>
  )
}
const Nada = ({ busca }: { busca: string }) => <p className="menada">Nenhum modelo com “{busca.trim()}”. Tente um estilo, um material ou um assunto.</p>

/** A janela com todos, em cartões grandes. */
export function JanelaAberturas() {
  const lado = useFiltroModelos((s) => s.janela)
  return lado && <Janela lado={lado} />
}
function Janela({ lado }: { lado: LadoVinheta }) {
  const { v, dentro } = useVinheta(lado)
  const { busca, troca } = useFiltroModelos()
  const filtro = useFiltroDe(lado)
  const fica = useEmDestaque((s) => s.fica)
  const vert = useEditor((s) => ehVertical(s.fontes))
  const ref = useRef<HTMLDialogElement>(null)
  const rol = useRef<HTMLDivElement>(null)
  const lista = useModelos(lado, filtro, busca)
  useLayoutEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  useLayoutEffect(() => {
    if (rol.current) rol.current.scrollTop = 0
  }, [filtro, busca])
  const fechar = useCallback(
    (id?: string) => {
      ref.current?.close()
      useFiltroModelos.setState({ janela: null, busca: '' })
      // (na volta, a galeria da aba mostra o que foi escolhido)
      if (id) mostrarNoFiltro(lado, id)
    },
    [lado],
  )
  const escolher = useCallback(
    (id: string) => {
      if (troca) trocarModelo(lado, id)
      else verNoDestaque(lado, id, dentro)
      fechar(id)
      if (troca && dentro) verVinheta(lado)
    },
    [lado, dentro, troca, fechar],
  )
  const usar = useCallback(
    (id: string) => {
      soltarDestaque()
      fechar(id)
      usarModelo(lado, id)
    },
    [lado, fechar],
  )
  return createPortal(
    <dialog
      ref={ref}
      className="trfoco rotfoco"
      aria-label={lado === 'abre' ? 'Modelos de abertura' : 'Modelos de encerramento'}
      onCancel={aoCancelar(fechar)}
      // (os atalhos do editor ficam quietos enquanto ela está aberta)
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div className={'trjan rotjan kitjan intjanela pr-local' + (vert ? ' pe' : '')}>
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <Traco d={IC_GALERIA} />
          </span>
          <div>
            <b>{lado === 'abre' ? 'Modelos de abertura' : 'Modelos de encerramento'}</b>
            <span>Com o seu título e as suas cores. O mouse em cima mostra em ação.</span>
          </div>
          <BotaoFechar aoClicar={() => fechar()} />
        </header>
        <Filtros lado={lado} />
        <div className="merol" ref={rol}>
          {lista.length ? <Cartoes lado={lado} v={v} lista={lista} marcado={fica || undefined} escolher={escolher} usar={usar} /> : <Nada busca={busca} />}
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
