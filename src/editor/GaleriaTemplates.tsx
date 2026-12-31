// A galeria dos templates dos motions, por estilo ou pela busca: dentro da aba "Templates" e na janela grande, que abre de todo lugar em que
// se escolhe um. O destaque é sempre "Criar com Zivo IA"; depois dele vem o que está em uso. (No código, um template é um "kit".)
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { filtrarKits, GRUPOS_KIT, KITS, type FichaKit } from '../core/kits'
import type { TplId } from '../core/motion'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { irCriar } from './abaMeio'
import { CartaoCriar, type TelaCriar } from './CartaoCriar'
import { CartaoZero } from './CartaoZero'
import { Traco } from './ControleVoz'
import { abrirEstudio } from './estudioEstado'
import { escolherKit, resolverKit, useFiltroKits, useKits, useKitsFiltrados, type JanelaKits } from './kits'
import { CapaKit, TEMPO_CAPA } from './MiniMotion'
import { useMotion } from './motionEstado'
import { Lupa } from './PecasMeio'

export const IC_GALERIA = 'M5.5 4.5h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1zM14.5 4.5h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1zM5.5 13.5h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1zM14.5 13.5h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1z'
const IC_AMPLIAR = 'M14 5h5v5M19 5l-6 6M10 19H5v-5M5 19l6-6'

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
        <button type="button" className="mebtr" aria-label="Ver todos numa janela maior" title="Ver todos numa janela maior" onClick={() => verTemplates({ atual: resolverKit().id, escolher: abrirKit, criar: irCriar, doZero: criarDoZero })}>
          <Traco d={IC_AMPLIAR} />
        </button>
      )}
    </div>
  )
}

/** O template que nasce da arte de exemplo, em dois motions: de uma arte para a outra, eles mudam. */
const DA_ARTE: Record<string, TplId[]> = { Feira: ['tt', 'ls'], Arena: ['nb', 'let'], Ateliê: ['nc', 'tt'], Recreio: ['let', 'gb'] }
const TelaTemplate = ({ a }: TelaCriar) => <CapaKit kit={a.kit} tipos={DA_ARTE[a.kit.n]} viva parada />

/** Os cartões que passam no filtro: em destaque, os de criar um novo (criar e doZero); depois, o que está em uso, os da pessoa e os prontos. selo = o que o
 *  marcado diz; daIA = o que a IA escolheu (em "Editar o vídeo todo com Zivo IA"); capa = outra imagem no cartão; naFrente = o em uso vem antes. */
export function Cartoes({ atual, escolher, criar, doZero, selo = 'Em uso', daIA, capa, naFrente = !!criar }: JanelaKits & { selo?: string; daIA?: string; capa?: (k: FichaKit) => ReactNode; naFrente?: boolean }) {
  const busca = useFiltroKits((s) => s.busca.trim())
  const { meus, prontos } = useKitsFiltrados()
  const cartao = (id: string, meu: boolean) => {
    const k = resolverKit(id)
    return (
      <button key={id} type="button" className="mekit" data-v={id} aria-pressed={id === atual} title={k.n + '\n' + k.desc + (k.de ? '\nCriado com a Zivo IA a partir de ' + k.de : '')} onClick={() => escolher(id)}>
        {capa ? capa(k) : <CapaKit kit={k} />}
        <span>
          <b>{k.n}</b>
          {id === daIA ? <em className="daia">Da Zivo IA</em> : id === atual ? selo && <em>{selo}</em> : meu && <em className="meu">Meu</em>}
        </span>
      </button>
    )
  }
  if (!meus.length && !prontos.length) return <p className="menada">Nenhum template com “{busca}”. Tente um estilo, uma cor ou um material.</p>
  // (na janela e nas telas de escolha sem o destaque, cada um fica no lugar dele)
  const frente = naFrente && [...meus, ...prontos].some((k) => k.id === atual) ? atual : null
  return (
    <div className="mekits">
      {criar && !busca && (
        <CartaoCriar Tela={TelaTemplate} vez={2 * TEMPO_CAPA} dica="De um post, um slide, um cartaz ou um vídeo seu" aoClicar={criar}>
          Envie uma arte sua, e ela vira um template de motion
        </CartaoCriar>
      )}
      {doZero && !busca && <CartaoZero aoClicar={doZero} />}
      {frente && cartao(frente, meus.some((k) => k.id === frente))}
      {meus.map((k) => k.id !== frente && cartao(k.id, true))}
      {prontos.map((k) => k.id !== frente && cartao(k.id, false))}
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
        <Cartoes atual={atual} escolher={abrirKit} criar={irCriar} doZero={criarDoZero} />
      </div>
    </>
  )
}
const criarDoZero = () => void abrirEstudio()
function abrirKit(id: string) {
  escolherKit(id)
  useMotion.setState({ kitAberto: true, prevTpl: null })
}

export function JanelaTemplates() {
  const j = useFiltroKits((s) => s.janela)
  return j && <Janela {...j} />
}
function Janela({ atual, escolher, criar, doZero }: JanelaKits) {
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
  /** Fecha e segue para onde o cartão leva. */
  const sair = (f?: () => void) =>
    f &&
    (() => {
      fechar()
      f()
    })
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
            criar={sair(criar)}
            doZero={sair(doZero)}
          />
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
