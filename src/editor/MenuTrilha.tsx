// O menu da trilha e dos efeitos na linha do tempo (botão direito): o que se faz com o som sem sair dela. Abre acima do ponteiro.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { VOL_SOM } from '../core/audio/sons'
import { emDb, forcaEmPalavras } from './AbaSons'
import { abrirSons, controlarSom } from './abrirSons'
import { levarPonta, ocuparVideo } from './arrasteTrilha'
import { Traco } from './ControleVoz'
import { IconeIA } from './IconeIA'
import { IconeLixeira } from './IconeLixeira'
import { agulhaNoVideo, moverEfeito, mudarSom, ouvirSom, porEfeito, tirarSom, TIPOS_MUSICA, usarMinhaMusica } from './sonsIA'
import { useEditor } from './store'
import { topoAcima } from './Transicoes'

const LARG = 262
const useMenu = create<{ id: string; x: number; y: number } | null>(() => null)
export const abrirMenuTrilha = (id: string, x: number, y: number) => useMenu.setState({ id, x, y }, true)
const fechar = () => useMenu.setState(null, true)

export function MenuTrilha() {
  const m = useMenu()
  const s = useEditor((e) => e.sons.find((x) => x.id === m?.id))
  const ref = useRef<HTMLDivElement>(null)
  const arq = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (ref.current && m) ref.current.style.top = topoAcima(m.y, ref.current.offsetHeight) + 'px'
  })
  useEffect(() => {
    if (!m) return
    const fora = (e: PointerEvent) => !(e.target as HTMLElement).closest('.mmenu') && fechar()
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      fechar()
    }
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc, true)
    addEventListener('resize', fechar)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc, true)
      removeEventListener('resize', fechar)
    }
  }, [m])
  useEffect(() => fechar, [])
  const trilha = s?.tipo === 'trilha'
  const { min, max } = VOL_SOM[trilha ? 'trilha' : 'efeito']
  const bt = (nome: string, ico: React.ReactNode, f: () => void, dica?: string) => (
    <button
      type="button"
      role="menuitem"
      title={dica}
      onClick={() => {
        fechar()
        f()
      }}
    >
      <span className="mmic">{typeof ico === 'string' ? <Traco d={ico} /> : ico}</span>
      {nome}
    </button>
  )
  return (
    <>
      {/* (fica fora do menu: ele fecha assim que a janela de escolher o arquivo abre) */}
      <input
        ref={arq}
        type="file"
        accept={TIPOS_MUSICA}
        hidden
        onChange={(e) => {
          const a = e.target.files?.[0]
          e.target.value = ''
          if (a) void usarMinhaMusica(a)
        }}
      />
      {m &&
        s &&
        createPortal(
          <div ref={ref} className="mmenu mmmo" role="menu" style={{ left: Math.min(m.x, innerWidth - LARG - 8), top: m.y, width: LARG }} onContextMenu={(e) => e.preventDefault()}>
            <div className="mmmotit">
              <b>{s.nome}</b>
              <small>{trilha ? 'trilha sonora' : 'efeito sonoro'}</small>
            </div>
            <div className="mmop">
              <span className="mmic">
                <Traco d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
              </span>
              <span>Volume</span>
              <span className="mmopval" title="Em relação ao volume da voz">
                {forcaEmPalavras(s.tipo, s.vol)} · {emDb(s.vol)}
              </span>
              <input type="range" min={min} max={max} step={1} value={s.vol} style={{ '--v': (s.vol - min) / (max - min) } as React.CSSProperties} aria-label="Volume" onChange={(e) => mudarSom(s.id, { vol: +e.target.value })} />
            </div>
            <div className="mmsep" />
            {bt('Ouvir', 'M8 5.5v13l10.5-6.5z', () => ouvirSom(s.id), trilha ? 'A partir da agulha' : 'No lugar dele')}
            {bt(trilha ? 'Ajustar a trilha' : 'Ajustar o efeito', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', () => controlarSom(s.id), 'Abre no Controle de Efeitos')}
            <div className="mmsep" />
            {trilha ? (
              <>
                <div className="mmduo">
                  <button type="button" role="menuitem" title="A trilha passa a começar onde a agulha está" onClick={() => (fechar(), levarPonta('ini', agulhaNoVideo()))}>
                    Começar na agulha
                  </button>
                  <button type="button" role="menuitem" title="A trilha passa a terminar onde a agulha está" onClick={() => (fechar(), levarPonta('fim', agulhaNoVideo()))}>
                    Terminar na agulha
                  </button>
                </div>
                {bt('Ocupar o vídeo todo', 'M3.5 6v12M20.5 6v12M7 12h10M9.5 9L6.5 12l3 3M14.5 9l3 3-3 3', ocuparVideo)}
                <div className="mmsep" />
                {bt('Trocar por uma música minha…', 'M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15', () => arq.current?.click())}
                {bt('Criar outra com Zivo IA', <IconeIA />, () => abrirSons('trilha', true))}
              </>
            ) : (
              <>
                {bt('Levar para a agulha', 'M12 4v16M4 12h4.5M6 9.5L8.5 12 6 14.5M20 12h-4.5M18 9.5L15.5 12l2.5 2.5', () => moverEfeito(s.id, agulhaNoVideo()))}
                {bt('Repetir na agulha', 'M8.5 8.5h11v11h-11zM15.5 5h-11v11', () => porEfeito(s.som), 'O mesmo efeito outra vez, onde a agulha está: não custa')}
              </>
            )}
            <div className="mmsep" />
            <button
              type="button"
              role="menuitem"
              className="mmdel"
              onClick={() => {
                fechar()
                tirarSom(s.id)
              }}
            >
              <span className="mmic">
                <IconeLixeira />
              </span>
              {trilha ? 'Remover a trilha' : 'Remover o efeito'}
              <kbd className="mmkbd">Delete</kbd>
            </button>
          </div>,
          document.body,
        )}
    </>
  )
}
