// O menu de um som guardado (parte Som da aba Aberturas): os 3 pontinhos ou o botão direito no cartão dele. Renomear e apagar.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { Traco } from './ControleVoz'
import { useMeusSons } from './meusSons'
import { espacoToca } from './painelVoz'
import { IconeLixeira } from './IconeLixeira'
import { apagarMeuSom, renomearMeuSom } from './somIntro'
import { topoAcima } from './Transicoes'

const LARG = 236
const IC_LAPIS = 'M4 20l1-4.2L15.8 5a1.8 1.8 0 0 1 2.55 0l.65.65a1.8 1.8 0 0 1 0 2.55L8.2 19z'
const useMenu = create<{ id: string; x: number; y: number } | null>(() => null)
export const abrirMenuSom = (id: string, x: number, y: number) => useMenu.setState({ id, x, y }, true)
const fechar = () => useMenu.setState(null, true)

export function MenuSom() {
  const m = useMenu()
  const som = useMeusSons((s) => s.lista.find((x) => x.id === m?.id))
  useEffect(() => {
    if (!m) return
    const fora = (e: PointerEvent) => !(e.target as HTMLElement).closest('.mmenu') && fechar()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    // (com o vídeo tocando, o roteiro rola sozinho: só conta quando é a lista dos sons que anda)
    const rola = (e: Event) => (e.target as Element).closest?.('.intpool') && fechar()
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc)
    addEventListener('scroll', rola, true)
    addEventListener('resize', fechar)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc)
      removeEventListener('scroll', rola, true)
      removeEventListener('resize', fechar)
    }
  }, [m])
  useEffect(() => fechar, [])
  return m && som ? createPortal(<Menu key={m.id + m.x + m.y} {...m} nome={som.nome} ia={!!som.pedido} />, document.body) : null
}

function Menu({ id, x, y, nome, ia }: { id: string; x: number; y: number; nome: string; ia: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  // o que está aberto: o campo do nome, ou o pedido de certeza para apagar
  const [modo, setModo] = useState<'' | 'nome' | 'apaga'>('')
  const [n, setN] = useState(nome)
  useLayoutEffect(() => {
    ref.current!.style.top = topoAcima(y, ref.current!.offsetHeight) + 'px'
  })
  const gravar = () => {
    renomearMeuSom(id, n)
    fechar()
  }
  return (
    <div ref={ref} className="mmenu mmmo" role="menu" style={{ left: Math.min(x, innerWidth - LARG - 8), top: y, width: LARG }} onContextMenu={(e) => e.preventDefault()}>
      <div className="mmmotit">
        <b>{nome}</b>
        {ia && <small>criado com Zivo IA</small>}
      </div>
      {modo === 'nome' ? (
        <div className="vzcampo mmnome">
          <Traco d={IC_LAPIS} />
          <input
            type="text"
            autoFocus
            value={n}
            maxLength={40}
            aria-label="Nome do som"
            onFocus={(e) => e.target.select()}
            onChange={(e) => setN(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) gravar()
              else espacoToca(e)
            }}
          />
          <button type="button" title="Guardar o nome" aria-label="Guardar o nome" onClick={gravar}>
            <Traco d="M5 12.5l4.5 4.5L19 7.5" />
          </button>
        </div>
      ) : (
        <button type="button" role="menuitem" onClick={() => setModo('nome')}>
          <span className="mmic">
            <Traco d={IC_LAPIS} />
          </span>
          Renomear
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        className={'mmdel' + (modo === 'apaga' ? ' certeza' : '')}
        onClick={() => {
          if (modo !== 'apaga') return setModo('apaga')
          fechar()
          apagarMeuSom(id)
        }}
      >
        <span className="mmic">
          <IconeLixeira />
        </span>
        {modo === 'apaga' ? 'Clique de novo para apagar' : 'Apagar'}
      </button>
    </div>
  )
}
