// Menu da mídia: abre no botão direito ou no botão ⋯ do bloco na linha do tempo (e no botão direito em cima dela, na prévia). Traz o que se faz com
// um clique; a transição de cada lado e os efeitos abrem no Controle de Efeitos.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { nomeDosEfeitos } from '../core/efeitosVideo'
import { insDe } from '../core/inserts'
import { IconeBaixar } from './baixar'
import { baixarArquivo } from './downloads'
import { IconeLixeira } from './IconeLixeira'
import { definirAudioInsert, definirOpInsert, definirSubida, fxDaMidia, removerInsert, type Insert } from './buscaInserts'
import { abrirControle } from './abaMeio'
import { controlarMidia, controlarTransicao, useControle, type LadoTr } from './controle'
import { Traco } from './ControleVoz'
import { abrirEnqInsert, agulhaDentro, cortarClipe, duplicarClipe, naSelVarias, removerSelVarias, useSelVarias } from './insercaoPool'
import { abrirEditarMidia, podeEditarMidia } from './JanelaEditarMidia'
import { useEditor } from './store'
import { abrirRegenerar } from './geracaoIA'
import { IconeIA } from './IconeIA'
import { midiaPorId } from './pool'
import { IC_SOBE } from './SubirTrilha'
import { nomeTransicao, topoAcima } from './Transicoes'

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
  const [sub, setSub] = useState(false)
  const varias = useSelVarias((s) => s.sel)
  const temTrilha = useEditor((s) => s.sons.some((x) => x.tipo === 'trilha'))
  useEffect(() => {
    setSub(false)
    if (!m) return
    const fora = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.mmenu, .mmmais')) fechar()
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    // (só a rolagem dela: ao escolher um item, as listas e o roteiro também andam sozinhos)
    const rola = (e: WheelEvent) => !(e.target as HTMLElement).closest('.mmenu') && fechar()
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc)
    addEventListener('wheel', rola, true)
    addEventListener('resize', fechar)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc)
      removeEventListener('wheel', rola, true)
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
  const nomeTr = (lado: LadoTr) => {
    const t = v.tr?.[lado === 'd' ? 'd' : 'e']
    const b = v.tr?.d
    if (lado === 'ed' && (t?.tipo !== b?.tipo || t?.quadros !== b?.quadros)) return 'Diferentes na entrada e na saída'
    return t ? nomeTransicao(t) : 'Sem transição'
  }
  const efeitos = nomeDosEfeitos(fxDaMidia(v))
  // o submenu abre à direita (ou à esquerda, sem espaço) e para cima (para baixo só se não couber em cima)
  const subEsq = x + W * 2 + 8 > innerWidth
  const subCima = (ref.current?.getBoundingClientRect().bottom ?? y) - 170 > 8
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
      <div className="mmsubw" onMouseEnter={() => setSub(true)} onMouseLeave={() => setSub(false)}>
        <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={sub} className={sub ? 'on' : ''} onClick={() => setSub(true)}>
          <span className="mmic">
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="6" width="11" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <rect x="10" y="6" width="11" height="12" rx="2" fill="currentColor" opacity=".45" />
              </svg>
          </span>
          Transição
          <Traco d="M10 7l5 5-5 5" />
        </button>
        {sub && (
          <div className={'mmenu mmsub' + (subEsq ? ' esq' : '') + (subCima ? ' cima' : '')} role="menu">
            {(
              [
                ['ed', 'Transição de entrada e saída'],
                ['e', 'Transição de entrada'],
                ['d', 'Transição de saída'],
              ] as const
            ).map(([lado, nome]) => (
              <button
                key={lado}
                type="button"
                role="menuitem"
                className="mmef"
                onClick={() => {
                  fechar()
                  controlarTransicao(m.uid, m.camada, lado)
                }}
              >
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
        <button
          type="button"
          role="menuitem"
          title="Abre os efeitos no Controle de Efeitos"
          onClick={() => {
            fechar()
            controlarMidia(m.uid, m.camada, 'efeitos')
          }}
        >
          <span className="mmic">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
              <path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="currentColor" />
            </svg>
          </span>
          Efeitos
          {efeitos && <span className="mmefon">{efeitos}</span>}
        </button>
      )}
      {v.kind === 'up' && temTrilha && (
        <button
          type="button"
          role="menuitemcheckbox"
          aria-checked={!!v.sobe}
          title="A música cresce enquanto a mídia aparece e volta ao normal quando ela acaba"
          onClick={() => {
            fechar()
            definirSubida(emGrupo ? varias : [{ uid: m.uid, camada: m.camada }], v.sobe ? null : {})
            // (ligou: os controles de quanto e em quanto tempo já aparecem)
            if (v.sobe) return
            if (!emGrupo) return controlarMidia(m.uid, m.camada, 'som')
            useControle.setState({ midia: 'som', volta: null })
            abrirControle()
          }}
        >
          <span className="mmic">
            <Traco d={IC_SOBE} />
          </span>
          Subir a trilha sonora
          {v.sobe && <span className="mmefon">+{v.sobe.db} dB</span>}
        </button>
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
const IconeLado = ({ lado }: { lado: LadoTr }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3" y="6" width="18" height="12" rx="3" fill="none" stroke="currentColor" strokeWidth="1.7" />
    {lado !== 'd' && <path d="M4 7l6 5-6 5z" fill="currentColor" />}
    {lado !== 'e' && <path d="M20 7l-6 5 6 5z" fill="currentColor" />}
  </svg>
)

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
