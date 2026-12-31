// O menu do botão direito numa camada do estúdio, no palco ou na lista: escrever, duplicar, mudar a ordem, tirar o giro e excluir.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { escolhidas, girar } from '../core/estudio'
import { ehTexto } from '../core/motionLivre'
import { Traco } from './ControleVoz'
import { apagarEscolhidas, duplicarEscolhidas, escolher, escreverEm, mudar, ordenarEscolhidas, useEstudio } from './estudioEstado'
import { IC, nomeDaCamada } from './EstudioPecas'
import { IconeLixeira } from './IconeLixeira'
import { topoAcima } from './Transicoes'

const useMenu = create<{ x: number; y: number; em: HTMLElement } | null>(() => null)
export const fecharMenuCamada = () => useMenu.setState(null, true)
/** Abre no ponto do clique. O que não estava escolhido passa a ser o escolhido. */
export function abrirMenuCamada(e: { preventDefault: () => void; clientX: number; clientY: number; currentTarget: Element }, id: string) {
  e.preventDefault()
  if (!useEstudio.getState().sel.includes(id)) escolher([id])
  useMenu.setState({ x: e.clientX, y: e.clientY, em: e.currentTarget.closest('dialog') ?? document.body }, true)
}

const W = 224
export function MenuCamada() {
  const menu = useMenu()
  const d = useEstudio((s) => s.d)
  const sel = useEstudio((s) => s.sel)
  const cs = d ? escolhidas(d, sel) : []
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => fecharMenuCamada, [])
  useLayoutEffect(() => {
    if (ref.current && menu) ref.current.style.top = topoAcima(menu.y, ref.current.offsetHeight) + 'px'
  })
  useEffect(() => {
    if (!menu) return
    const fora = (e: globalThis.PointerEvent) => !ref.current?.contains(e.target as Node) && fecharMenuCamada()
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      fecharMenuCamada()
    }
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc, true)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc, true)
    }
  }, [menu])
  if (!menu || !cs.length) return null
  const um = cs.length === 1 ? cs[0] : null
  const item = (ic: string | null, nome: string, f: () => void, kbd?: string) => (
    <button
      type="button"
      role="menuitem"
      className={ic ? undefined : 'mmdel'}
      onClick={() => {
        fecharMenuCamada()
        f()
      }}
    >
      <span className="mmic">{ic ? <Traco d={ic} /> : <IconeLixeira />}</span>
      {nome}
      {kbd && <kbd className="mmkbd">{kbd}</kbd>}
    </button>
  )
  return createPortal(
    <div ref={ref} className="mmenu estmenu" role="menu" style={{ left: Math.min(menu.x, innerWidth - W - 8), top: menu.y, width: W }} onContextMenu={(e) => e.preventDefault()}>
      <div className="mmmotit">
        <b>{um ? nomeDaCamada(um) : cs.length + ' escolhidas'}</b>
      </div>
      {um && ehTexto(um) && item(IC.texto, 'Escrever', () => escreverEm(um.id))}
      {item(IC.duplicar, 'Duplicar', duplicarEscolhidas, 'Ctrl D')}
      <div className="mmsep" />
      {item(IC.frente, 'Na frente de tudo', () => ordenarEscolhidas('frente'))}
      {item(IC.tras, 'Atrás de tudo', () => ordenarEscolhidas('tras'))}
      {cs.some((c) => c.giro) && item(IC.giro, 'Tirar o giro', () => mudar((x) => girar(x, cs.map((c) => c.id), 0)))}
      <div className="mmsep" />
      {item(null, 'Excluir', () => apagarEscolhidas(), 'Del')}
    </div>,
    menu.em,
  )
}
