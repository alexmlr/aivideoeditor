// Menu da mídia: abre no botão direito ou no botão ⋯ do bloco na linha do tempo e da caixa no roteiro.
// Menu do botão direito numa mídia (bloco da linha do tempo, caixa do roteiro ou mídia na prévia): Enquadramento, Baixar, Remover e Transição
// (entrada ou saída, que abre o menu de transições daquele lado) e Efeitos (zoom lento para dentro ou para fora).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { insDe } from '../core/inserts'
import { IconeBaixar } from './baixar'
import { baixarArquivo } from './downloads'
import { IconeLixeira } from './IconeLixeira'
import { definirAudioInsert, definirEfeitoInsert, definirOpInsert, removerInsert, type Insert } from './buscaInserts'
import { Traco } from './ControleVoz'
import type { Efeito } from '../core/inserts'
import { abrirEnqInsert, agulhaDentro, cortarClipe, duplicarClipe, naSelVarias, removerSelVarias, useSelVarias } from './insercaoPool'
import { abrirEditarMidia, podeEditarMidia } from './JanelaEditarMidia'
import { useEditor } from './store'
import { abrirRegenerar } from './geracaoIA'
import { IconeIA } from './IconeIA'
import { midiaPorId } from './pool'
import { abrirMenuTransicao, fmtDurTr, topoAcima, TRANSICOES } from './Transicoes'

const useMenuMidia = create<{ uid: number; camada: number; x: number; y: number } | null>(() => null)

/** Abre o menu no ponto do clique direito. */
export function abrirMenuMidia(e: Pick<MouseEvent, 'preventDefault' | 'stopPropagation' | 'clientX' | 'clientY'>, uid: number, camada: number) {
  e.preventDefault()
  e.stopPropagation()
  useMenuMidia.setState({ uid, camada, x: e.clientX, y: e.clientY }, true)
}

const fechar = () => useMenuMidia.setState(null, true)

export function MenuMidia() {
  const m = useMenuMidia()
  const items = useEditor((s) => s.items)
  const [sub, setSub] = useState<'tr' | 'ef' | null>(null)
  const varias = useSelVarias((s) => s.sel)
  useEffect(() => {
    setSub(null)
    if (!m) return
    const fora = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.mmenu, .mmmais')) fechar()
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
  // abre acima do ponteiro; só desce se não couber em cima (fica sempre inteiro na tela)
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !m) return
    el.style.top = topoAcima(m.y, el.offsetHeight) + 'px'
  })
  if (!m) return null
  const it = items.find((x) => x.uid === m.uid)
  const v = it && it.type === 'row' ? (insDe(it, m.camada) as Insert | undefined) : undefined
  if (!v || v.kind === 'ap') return null
  // numa das várias selecionadas na linha do tempo: o Remover vale para todas
  const emGrupo = varias.length > 1 && naSelVarias(varias, { uid: m.uid, camada: m.camada })
  const W = 252
  const x = Math.min(m.x, innerWidth - W - 8)
  const y = m.y
  const nomeTr = (lado: 'e' | 'd' | 'ed') => {
    if (lado === 'ed') {
      const a = v.tr?.e
      const b = v.tr?.d
      if (!a && !b) return 'Sem transição'
      if (!a || !b || a.tipo !== b.tipo || a.quadros !== b.quadros) return 'Diferentes na entrada e na saída'
      return (TRANSICOES.find((q) => q.id === a.tipo)?.nome || a.tipo) + ' · ' + fmtDurTr(a.quadros)
    }
    const t = v.tr?.[lado]
    return t ? (TRANSICOES.find((q) => q.id === t.tipo)?.nome || t.tipo) + ' · ' + fmtDurTr(t.quadros) : 'Sem transição'
  }
  // o submenu abre à direita (ou à esquerda, sem espaço) e para cima (para baixo só se não couber em cima)
  const subEsq = x + W * 2 + 8 > innerWidth
  const subCima = (ref.current?.getBoundingClientRect().bottom ?? y) - 170 > 8
  const abrirTr = (e: React.MouseEvent, lado: 'e' | 'd' | 'ed') => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    fechar()
    abrirMenuTransicao(m.uid, m.camada, lado, r.left + r.width / 2, r.top - 2)
  }
  // áudio: só nas mídias de vídeo com som (ligado quando entram)
  const ehVideo = temSom(v)
  const aud = !!v.aud
  const vol = v.vol ?? 1
  return createPortal(
    <div ref={ref} className="mmenu" role="menu" style={{ left: x, top: y, width: W }} onContextMenu={(e) => e.preventDefault()}>
      <div className="mmop">
        <span className="mmic">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
          </svg>
        </span>
        <span className="mmoptit">Opacidade</span>
        <span className="mmopval">{Math.round((v.op ?? 1) * 100)}%</span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round((v.op ?? 1) * 100)}
          style={{ ['--v' as string]: v.op ?? 1 }}
          aria-label="Opacidade da mídia"
          onChange={(e) => definirOpInsert(m.uid, Number(e.currentTarget.value) / 100, m.camada)}
        />
      </div>
      <div className="mmsep" />
      {v.kind === 'up' && (
        <button
          type="button"
          role="menuitem"
          disabled={agulhaDentro(m.uid, m.camada) == null}
          title={agulhaDentro(m.uid, m.camada) == null ? 'Posicione a agulha dentro da mídia para cortar' : 'Divide a mídia em duas onde a agulha está'}
          onClick={() => {
            fechar()
            cortarClipe(m.uid, m.camada)
          }}
        >
          <span className="mmic">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="6" cy="6" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="6" cy="18" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M8.2 7.6L20 17M8.2 16.4L20 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </span>
          Cortar clipe
        </button>
      )}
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
      {v.kind === 'up' && (
        <button
          type="button"
          role="menuitem"
          disabled={!podeEditarMidia(v)}
          title={podeEditarMidia(v) ? 'Ajustes, filtros, corte e bordas ' + (v?.isVideo ? 'do vídeo' : 'da imagem') : 'Esta mídia não pode ser editada aqui'}
          onClick={() => {
            fechar()
            abrirEditarMidia(m.uid, m.camada)
          }}
        >
          <span className="mmic">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h9M17 7h3M4 17h3M11 17h9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="15" cy="7" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="9" cy="17" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </span>
          Editar mídia
        </button>
      )}
      {v.kind === 'up' && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            fechar()
            duplicarClipe(m.uid, m.camada)
          }}
        >
          <span className="mmic">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="8" y="8" width="12" height="12" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M16 5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </span>
          Duplicar
        </button>
      )}
      {/* gerada pela IA: mudar o texto e gerar outra no lugar dela */}
      {v.kind === 'up' && typeof v.pool === 'string' && midiaPorId(v.pool)?.ia && (
        <button
          type="button"
          role="menuitem"
          className="mmregen"
          title="Gera outra no lugar desta (pode mudar o texto da cena antes)"
          onClick={() => {
            fechar()
            abrirRegenerar(v.pool as string)
          }}
        >
          <span className="mmic">
            <IconeIA />
          </span>
          Regenerar com Zivo IA
        </button>
      )}
      {v.kind === 'up' && v.file && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            fechar()
            if (v.file) baixarArquivo(v.file, v.name || v.file.name)
          }}
        >
          <span className="mmic">
            <IconeBaixar />
          </span>
          Baixar mídia
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        className="mmdel"
        onClick={() => {
          fechar()
          if (emGrupo) removerSelVarias()
          else removerInsert(m.uid, m.camada)
        }}
      >
        <span className="mmic">
          <IconeLixeira />
        </span>
        {emGrupo ? 'Remover as ' + varias.length : 'Remover'}
        <kbd className="mmkbd">Delete</kbd>
      </button>
      <div className="mmsep" />
      <div className="mmsubw" onMouseEnter={() => setSub('tr')} onMouseLeave={() => setSub(null)}>
        <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={sub === 'tr'} className={sub === 'tr' ? 'on' : ''} onClick={() => setSub('tr')}>
          <span className="mmic">
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="6" width="11" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <rect x="10" y="6" width="11" height="12" rx="2" fill="currentColor" opacity=".45" />
              </svg>
          </span>
          Transição
          <Traco d="M10 7l5 5-5 5" />
        </button>
        {sub === 'tr' && (
          <div className={'mmenu mmsub' + (subEsq ? ' esq' : '') + (subCima ? ' cima' : '')} role="menu">
            {(
              [
                ['ed', 'Transição de entrada e saída'],
                ['e', 'Transição de entrada'],
                ['d', 'Transição de saída'],
              ] as const
            ).map(([lado, nome]) => (
              <button key={lado} type="button" role="menuitem" className="mmef" onClick={(e) => abrirTr(e, lado)}>
                <span className="mmic">
                  <IconeLado lado={lado} />
                </span>
                <span className="mmtrtx">
                  {nome}
                  <small>{nomeTr(lado)}</small>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      {v.kind === 'up' && (
        <div className="mmsubw" onMouseEnter={() => setSub('ef')} onMouseLeave={() => setSub(null)}>
          <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={sub === 'ef'} className={sub === 'ef' ? 'on' : ''} onClick={() => setSub('ef')}>
            <span className="mmic">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                <path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="currentColor" />
              </svg>
            </span>
            Efeitos
            {v.ef && <span className="mmefon">{NOMES_EFEITO[v.ef]}</span>}
            <Traco d="M10 7l5 5-5 5" />
          </button>
          {sub === 'ef' && (
            <div className={'mmenu mmsub mmefs' + (subEsq ? ' esq' : '') + (subCima ? ' cima' : '')} role="menu">
              {EFEITOS.map((ef) => {
                const on = v.ef === ef.id
                return (
                  <button
                    key={ef.id}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={on}
                    className={'mmef' + (on ? ' on' : '')}
                    title={on ? 'Clique para tirar o efeito' : ef.dica}
                    onClick={() => definirEfeitoInsert(m.uid, on ? null : ef.id, m.camada)}
                  >
                    <span className="mmic">{ef.ico}</span>
                    <span className="mmtrtx">
                      {ef.nome}
                      <small>{on ? 'Ligado · clique para tirar' : ef.dica}</small>
                    </span>
                    {on && <Traco d="M5 12.5l4.5 4.5L19 7.5" />}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
      {ehVideo && (
        <>
          <div className="mmsep" />
          <button type="button" role="menuitemcheckbox" aria-checked={aud} onClick={() => definirAudioInsert(m.uid, { aud: !aud }, m.camada)}>
            <span className="mmic">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" />
                {aud ? (
                  <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                ) : (
                  <path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                )}
              </svg>
            </span>
            {aud ? 'Desativar áudio' : 'Ativar áudio'}
          </button>
          <div className={'mmop' + (aud ? '' : ' off')}>
            <span className="mmic">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" />
                <path d="M15.5 9a4 4 0 0 1 0 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            <span className="mmoptit">Volume</span>
            <span className="mmopval">{Math.round(vol * 100)}%</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(vol * 100)}
              style={{ ['--v' as string]: vol }}
              disabled={!aud}
              aria-label="Volume da mídia"
              onChange={(e) => definirAudioInsert(m.uid, { vol: Number(e.currentTarget.value) / 100 }, m.camada)}
            />
          </div>
        </>
      )}
    </div>,
    document.body,
  )
}

/** A mídia com a transição na ponta em que ela vale. */
const IconeLado = ({ lado }: { lado: 'e' | 'd' | 'ed' }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3" y="6" width="18" height="12" rx="3" fill="none" stroke="currentColor" strokeWidth="1.7" />
    {lado !== 'd' && <path d="M4 7l6 5-6 5z" fill="currentColor" />}
    {lado !== 'e' && <path d="M20 7l-6 5 6 5z" fill="currentColor" />}
  </svg>
)

const NOMES_EFEITO: Record<Efeito, string> = { zoomIn: 'Zoom in', zoomOut: 'Zoom out' }
const EFEITOS: { id: Efeito; nome: string; dica: string; ico: React.ReactNode }[] = [
  {
    id: 'zoomIn',
    nome: 'Zoom in lento',
    dica: 'A mídia se aproxima aos poucos',
    ico: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" opacity=".5" />
        <rect x="8" y="8.5" width="8" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M5.5 7.5l2.5 2M18.5 7.5l-2.5 2M5.5 16.5l2.5-2M18.5 16.5l-2.5-2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'zoomOut',
    nome: 'Zoom out lento',
    dica: 'A mídia se afasta aos poucos',
    ico: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <rect x="8" y="8.5" width="8" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" opacity=".5" />
        <path d="M8 9.5L5.5 7.5M16 9.5l2.5-2M8 14.5l-2.5 2M16 14.5l2.5 2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
]

/** Mídia de vídeo enviada que tem (ou pode ter) som: ganha o botão e as opções de áudio. */
export const temSom = (v: Insert) => v.kind === 'up' && !!v.isVideo && !v.semAud

/** Botão de áudio no canto de baixo da mídia (linha do tempo e roteiro): azul com o áudio ligado, cinza desligado. */
export function BotaoAudio({ uid, camada, v, className = '' }: { uid: number; camada: number; v: Insert; className?: string }) {
  if (!temSom(v)) return null
  const aud = !!v.aud
  const rot = aud ? 'Desativar áudio' : 'Ativar áudio'
  return (
    <button
      type="button"
      className={'mmaud ' + className + (aud ? ' on' : '')}
      aria-label={rot}
      aria-pressed={aud}
      title={rot}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        definirAudioInsert(uid, { aud: !aud }, camada)
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" />
        {aud ? (
          <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        ) : (
          <path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        )}
      </svg>
    </button>
  )
}

/** Botão ⋯ da mídia (bloco na linha do tempo e caixa no roteiro): abre o menu embaixo dele; clicar de novo fecha. */
export function BotaoMais({ uid, camada, className = '' }: { uid: number; camada: number; className?: string }) {
  const aberto = useMenuMidia((s) => !!s && s.uid === uid && s.camada === camada)
  return (
    <button
      type="button"
      className={'mmmais ' + className + (aberto ? ' on' : '')}
      aria-label="Opções da mídia"
      aria-haspopup="menu"
      aria-expanded={aberto}
      title="Opções da mídia"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        if (aberto) return fechar()
        // escondido (sem o mouse em cima): usa o lugar da mídia
        const b = e.currentTarget.getBoundingClientRect()
        const r = b.width ? b : e.currentTarget.parentElement!.getBoundingClientRect()
        useMenuMidia.setState({ uid, camada, x: r.left, y: r.bottom + 4 }, true)
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="6" cy="12" r="1.9" fill="currentColor" />
        <circle cx="12" cy="12" r="1.9" fill="currentColor" />
        <circle cx="18" cy="12" r="1.9" fill="currentColor" />
      </svg>
    </button>
  )
}
