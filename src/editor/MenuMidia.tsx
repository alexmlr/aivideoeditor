// Menu do botão direito numa mídia (bloco da linha do tempo ou caixa do roteiro): Enquadramento, Remover e Transição
// (entrada ou saída, que abre o menu de transições daquele lado).
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { insDe } from '../core/inserts'
import { removerInsert, type Insert } from './buscaInserts'
import { abrirEnqInsert } from './insercaoPool'
import { useEditor } from './store'
import { abrirMenuTransicao, fmtDurTr, TRANSICOES } from './Transicoes'

const useMenuMidia = create<{ uid: number; camada: number; x: number; y: number } | null>(() => null)

/** Abre o menu no ponto do clique direito. */
export function abrirMenuMidia(e: React.MouseEvent, uid: number, camada: number) {
  e.preventDefault()
  e.stopPropagation()
  useMenuMidia.setState({ uid, camada, x: e.clientX, y: e.clientY }, true)
}

const fechar = () => useMenuMidia.setState(null, true)

export function MenuMidia() {
  const m = useMenuMidia()
  const items = useEditor((s) => s.items)
  const [sub, setSub] = useState(false)
  useEffect(() => {
    setSub(false)
    if (!m) return
    const fora = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.mmenu')) fechar()
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc)
    addEventListener('scroll', fechar, true)
    addEventListener('resize', fechar)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc)
      removeEventListener('scroll', fechar, true)
      removeEventListener('resize', fechar)
    }
  }, [m])
  if (!m) return null
  const it = items.find((x) => x.uid === m.uid)
  const v = it && it.type === 'row' ? (insDe(it, m.camada) as Insert | undefined) : undefined
  if (!v || v.kind === 'ap') return null
  const W = 210
  const x = Math.min(m.x, innerWidth - W - 8)
  const y = Math.min(m.y, innerHeight - 150)
  // o submenu abre à direita (ou à esquerda, sem espaço) e para cima quando não cabe embaixo
  const subEsq = x + W * 2 + 8 > innerWidth
  const subCima = y + 100 + 110 > innerHeight
  const nomeTr = (lado: 'e' | 'd') => {
    const t = v.tr?.[lado]
    return t ? (TRANSICOES.find((q) => q.id === t.tipo)?.nome || t.tipo) + ' · ' + fmtDurTr(t.quadros) : 'Sem transição'
  }
  const abrirTr = (e: React.MouseEvent, lado: 'e' | 'd') => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    fechar()
    abrirMenuTransicao(m.uid, m.camada, lado, r.left + r.width / 2, r.bottom + 4)
  }
  return createPortal(
    <div className="mmenu" role="menu" style={{ left: x, top: y, width: W }} onContextMenu={(e) => e.preventDefault()}>
      {v.kind === 'up' && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            fechar()
            abrirEnqInsert(m.uid, m.camada)
          }}
        >
          <span className="mmic">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 3v14h14M3 7h14v14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          Enquadramento
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        className="mmdel"
        onClick={() => {
          fechar()
          removerInsert(m.uid, m.camada)
        }}
      >
        <span className="mmic">×</span>
        Remover
      </button>
      <div className="mmsep" />
      <div className="mmsubw" onMouseEnter={() => setSub(true)} onMouseLeave={() => setSub(false)}>
        <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={sub} className={sub ? 'on' : ''} onClick={() => setSub((s) => !s)}>
          <span className="mmic">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="6" width="11" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <rect x="10" y="6" width="11" height="12" rx="2" fill="currentColor" opacity=".45" />
            </svg>
          </span>
          Transição
          <span className="mmseta">›</span>
        </button>
        {sub && (
          <div className={'mmenu mmsub' + (subEsq ? ' esq' : '') + (subCima ? ' cima' : '')} role="menu">
            <button type="button" role="menuitem" onClick={(e) => abrirTr(e, 'e')}>
              Entrada
              <small>{nomeTr('e')}</small>
            </button>
            <button type="button" role="menuitem" onClick={(e) => abrirTr(e, 'd')}>
              Saída
              <small>{nomeTr('d')}</small>
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
