// A galeria dos templates dos motions, por estilo ou pela busca: dentro da aba "Templates" (com o que está em uso em destaque) e na
// janela grande, que abre de todo lugar em que se escolhe um. (No código, um template é um "kit".)
import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { filtrarKits, GRUPOS_KIT, KITS } from '../core/kits'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { useAbaMeio } from './abaMeio'
import { Traco } from './ControleVoz'
import { IconeVidro } from './IconesVidro'
import { escolherKit, resolverKit, useFiltroKits, useKits, useKitsFiltrados, type JanelaKits } from './kits'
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
    <button key={id} type="button" aria-pressed={grupo === id} title={n === 1 ? '1 template' : n + ' templates'} onClick={() => useFiltroKits.setState({ grupo: id })}>
      {nome}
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
 *  IA escolheu (em "Editar o vídeo todo com Zivo IA"); destaque = o marcado vem primeiro e grande, com a apresentação dele tocando. */
export function Cartoes({ atual, escolher, criar, selo = 'Em uso', daIA, destaque }: JanelaKits & { selo?: string; daIA?: string; destaque?: boolean }) {
  const busca = useFiltroKits((s) => s.busca.trim())
  const { grupo, meus, prontos } = useKitsFiltrados()
  const grande = destaque && !busca && grupo === 'todos' ? atual : null
  const cartao = (id: string, meu: boolean) => {
    const k = resolverKit(id)
    const viva = id === grande
    return (
      <button key={id} type="button" className={'mekit' + (viva ? ' grande' : '')} data-v={id} aria-pressed={id === atual} title={k.n + '\n' + k.desc + (k.de ? '\nCriado com a IA a partir de ' + k.de : '')} onClick={() => escolher(id)}>
        <CapaKit kit={k} viva={viva} />
        <span>
          <b>{k.n}</b>
          {viva && <small>{k.desc}</small>}
          {id === daIA ? <em className="daia">Da IA</em> : id === atual ? selo && <em>{selo}</em> : meu && <em className="meu">Meu</em>}
        </span>
        {viva && (
          <i aria-hidden="true">
            <Traco d="M9.5 6l6 6-6 6" />
          </i>
        )}
      </button>
    )
  }
  if (!meus.length && !prontos.length) return <p className="menada">Nenhum template com “{busca}”. Tente um estilo, uma cor ou um material.</p>
  return (
    <div className="mekits">
      {grande && cartao(grande, meus.some((k) => k.id === grande))}
      {criar && !busca && (grupo === 'todos' || grupo === 'meus') && (
        <button type="button" className="mekit novo pr-api" title="A Zivo IA cria um template novo a partir de uma arte, um post, um slide ou um vídeo seu" onClick={criar}>
          <i>
            <IconeVidro k="ia" />
          </i>
          <span>
            <b>Criar com Zivo IA</b>
            <small>De uma arte sua</small>
          </span>
        </button>
      )}
      {meus.map((k) => k.id !== grande && cartao(k.id, true))}
      {prontos.map((k) => k.id !== grande && cartao(k.id, false))}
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
        <Cartoes atual={atual} escolher={abrirKit} criar={irCriar} destaque />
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
      onCancel={aoCancelar(fechar)}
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
