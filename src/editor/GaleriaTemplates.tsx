// A galeria dos templates dos motions, por estilo ou pela busca: dentro da aba "Templates", na janela grande (que abre de todo lugar em
// que se escolhe um) ou numa fila de capas. (No código, um template é um "kit".)
import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { filtrarKits, GRUPOS_KIT, KITS } from '../core/kits'
import { BotaoFechar } from './BotaoFechar'
import { useAbaMeio } from './ColunaMeio'
import { Traco } from './ControleVoz'
import { IconeIA } from './IconeIA'
import { escolherKit, resolverKit, todosKits, useFiltroKits, useKits, useKitsFiltrados, type JanelaKits } from './kits'
import { CapaKit } from './MiniMotion'
import { useMotion } from './motionEstado'
import { Lupa } from './PecasMeio'

export const IC_GALERIA = 'M5.5 4.5h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1zM14.5 4.5h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1zM5.5 13.5h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1zM14.5 13.5h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1z'
const IC_AMPLIAR = 'M14 5h5v5M19 5l-6 6M10 19H5v-5M5 19l6-6'

/** Abre a parte "Com IA" para enviar um arquivo como modelo. */
const irCriar = () => useAbaMeio.setState({ aba: 'motion', sub: 'ia' })
/** Abre a janela grande com todos. */
export const verTemplates = (j: JanelaKits) => useFiltroKits.setState({ janela: j })

/** Os estilos e a busca. ampliar = com o botão da janela grande. */
export function FiltroKits({ ampliar }: { ampliar?: boolean }) {
  const nMeus = useKits((s) => s.meus.length)
  const busca = useFiltroKits((s) => s.busca)
  const { grupo } = useKitsFiltrados()
  const chip = (id: typeof grupo, nome: string, n: number) => (
    <button key={id} type="button" aria-pressed={grupo === id} onClick={() => useFiltroKits.setState({ grupo: id })}>
      {nome}
      <small>{n}</small>
    </button>
  )
  return (
    <div className="megal">
      <div className="mecats" role="group" aria-label="Estilos" onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}>
        {chip('todos', 'Todos', nMeus + KITS.length)}
        {nMeus > 0 && chip('meus', 'Meus', nMeus)}
        {GRUPOS_KIT.map(([id, n]) => chip(id, n, filtrarKits(KITS, id).length))}
      </div>
      <Lupa rotulo="Buscar um template" valor={busca} mudar={(v) => useFiltroKits.setState({ busca: v })} />
      {ampliar && (
        <button type="button" className="mebtr" aria-label="Ver todos numa janela maior" title="Ver todos numa janela maior" onClick={() => verTemplates({ atual: resolverKit().id, escolher: abrirKit, criar: irCriar })}>
          <Traco d={IC_AMPLIAR} />
        </button>
      )}
    </div>
  )
}

/** Os cartões que passam no filtro: o de criar um novo (criar), os da pessoa e os prontos. selo = o que o marcado diz; daIA = o que a
 *  IA escolheu (em "Editar o vídeo todo com IA"). */
export function Cartoes({ atual, escolher, criar, selo = 'Em uso', daIA }: JanelaKits & { selo?: string; daIA?: string }) {
  const busca = useFiltroKits((s) => s.busca.trim())
  const { grupo, meus, prontos } = useKitsFiltrados()
  const cartao = (id: string, meu: boolean) => {
    const k = resolverKit(id)
    return (
      <button key={id} type="button" className="mekit" data-v={id} aria-pressed={id === atual} title={k.desc + (k.de ? '\nCriado com a IA a partir de ' + k.de : '')} onClick={() => escolher(id)}>
        <CapaKit kit={k} />
        <span>
          <b>
            {k.n}
            {id === daIA ? <em className="daia">Da IA</em> : id === atual ? selo && <em>{selo}</em> : meu && <em className="meu">Meu</em>}
          </b>
          <small>{k.desc}</small>
        </span>
      </button>
    )
  }
  if (!meus.length && !prontos.length) return <p className="menada">Nenhum template com “{busca}”. Tente um estilo, uma cor ou um material.</p>
  return (
    <div className="mekits">
      {criar && !busca && (grupo === 'todos' || grupo === 'meus') && (
        <button type="button" className="mekit novo pr-api" onClick={criar}>
          <i>
            <IconeIA />
          </i>
          <span>
            <b>Criar com IA</b>
            <small>A partir de uma arte sua</small>
          </span>
        </button>
      )}
      {meus.map((k) => cartao(k.id, true))}
      {prontos.map((k) => cartao(k.id, false))}
    </div>
  )
}

/** As capas de todos numa fila que anda para o lado, com o escolhido à vista. */
export function FilaKits({ atual, escolher, parada = false }: { atual: string | null; escolher: (id: string) => void; parada?: boolean }) {
  useKits() // (um ajuste muda a capa)
  const fila = useRef<HTMLDivElement>(null)
  // (ao abrir, ele já está no lugar: deslizar passaria por todos)
  const desliza = useRef(false)
  useEffect(() => {
    const el = fila.current
    const on = el?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (!el || !on) return
    const x = Math.max(0, on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2)
    el.scrollTo({ left: x, behavior: desliza.current && Math.abs(x - el.scrollLeft) < 1600 ? 'smooth' : 'instant' })
    desliza.current = true
  }, [atual])
  const andar = (d: number) => fila.current?.scrollBy({ left: d * fila.current.clientWidth * 0.7, behavior: 'smooth' })
  return (
    <div className="miarola">
      <button type="button" className="miaseta" aria-label="Templates anteriores" onClick={() => andar(-1)}>
        <Traco d="M14.5 6L8.5 12l6 6" />
      </button>
      <div ref={fila} onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}>
        {todosKits().map(({ id }) => {
          const k = resolverKit(id)
          return (
            <button key={id} type="button" className="miakit" aria-pressed={id === atual} disabled={parada} title={k.n + ' · ' + k.desc} onClick={() => escolher(id)}>
              <CapaKit kit={k} />
              <b>{k.n}</b>
            </button>
          )
        })}
      </div>
      <button type="button" className="miaseta" aria-label="Mais templates" onClick={() => andar(1)}>
        <Traco d="M9.5 6l6 6-6 6" />
      </button>
    </div>
  )
}

/** Onde a rolagem estava ao abrir um template: na volta, a galeria aparece no mesmo lugar. */
const rolada = { em: '', y: 0 }
/** A galeria dentro da aba: escolher um template abre os motions dele. */
export function Galeria() {
  const rol = useRef<HTMLDivElement>(null)
  const atual = useKits((s) => s.atual)
  const { grupo } = useKitsFiltrados()
  const onde = grupo + ' ' + useFiltroKits((s) => s.busca.trim())
  useLayoutEffect(() => {
    if (rol.current) rol.current.scrollTop = rolada.em === onde ? rolada.y : 0
    rolada.em = onde
  }, [onde])
  return (
    <>
      <FiltroKits ampliar />
      <div className="merol" ref={rol} onScroll={(e) => (rolada.y = e.currentTarget.scrollTop)}>
        <Cartoes atual={atual} escolher={abrirKit} criar={irCriar} />
      </div>
    </>
  )
}
function abrirKit(id: string) {
  escolherKit(id)
  useMotion.setState({ kitAberto: true, prevTpl: null })
}

export function JanelaTemplates() {
  const j = useFiltroKits((s) => s.janela)
  return j && <Janela {...j} />
}
function Janela({ atual, escolher, criar }: JanelaKits) {
  const ref = useRef<HTMLDialogElement>(null)
  const rol = useRef<HTMLDivElement>(null)
  const { grupo } = useKitsFiltrados()
  const busca = useFiltroKits((s) => s.busca.trim())
  useLayoutEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  useLayoutEffect(() => {
    if (rol.current) rol.current.scrollTop = 0
  }, [grupo, busca])
  const fechar = () => {
    ref.current?.close()
    useFiltroKits.setState({ janela: null })
  }
  return createPortal(
    <dialog
      ref={ref}
      className="trfoco rotfoco"
      aria-label="Templates"
      onCancel={(e) => {
        e.preventDefault()
        fechar()
      }}
      // (os atalhos do editor ficam quietos enquanto ela está aberta)
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div className="trjan rotjan kitjan pr-local">
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <Traco d={IC_GALERIA} />
          </span>
          <div>
            <b>Templates</b>
            <span>Cores, letras, movimento e sons de todos os motions. O mouse em cima mostra em ação.</span>
          </div>
          <BotaoFechar aoClicar={fechar} />
        </header>
        <FiltroKits />
        <div className="merol" ref={rol}>
          <Cartoes
            atual={atual}
            escolher={(id) => {
              escolher(id)
              fechar()
            }}
            criar={
              criar &&
              (() => {
                criar()
                fechar()
              })
            }
          />
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
