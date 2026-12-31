// Os controles da linha do tempo, os mesmos em todas as etapas (a prévia das etapas e o Upload): o tocador (tocar, do começo e
// o tempo), a velocidade e o zoom.
import { useEffect, useRef, type CSSProperties, type Ref } from 'react'
import { Traco } from './ControleVoz'
import { IconeTocar } from './IconeTocar'
import { teclaVeloc } from './rodaLinha'
import { sairTelaCheia, useTelaCheia } from './telaCheia'
import { mudarVeloc, nomeVeloc, useVeloc, VELOCIDADES } from './velocidade'

const AVISO_VELOC = 'A velocidade de reprodução não afeta o vídeo, é somente para a visualização.'

/** Título do bloco, à esquerda do zoom. */
export function TituloLinha() {
  return (
    <span className="tltit">
      <i className="blic">
        <Traco d="M4 6.8h8.5M8.5 12H20M4 17.2h6.5M15.6 3.6v16.8" />
      </i>
      Linha do Tempo
    </span>
  )
}

interface PropsTocador {
  tocando: boolean
  parado: boolean
  aoTocar: () => void
  aoComeco: () => void
  /** O tempo de agora e o total. */
  agora: string
  total: string
  /** Quanto do vídeo já passou (0 a 1). */
  p?: number
  /** A prévia das etapas escreve direto no tempo e no anel (--p) a cada quadro, fora do React. */
  refAgora?: Ref<HTMLElement>
  refTotal?: Ref<HTMLElement>
  refAnel?: Ref<HTMLDivElement>
}

/** Tocar, com o anel do quanto do vídeo já passou em volta; do começo, na beira dele; embaixo, o tempo. */
export function Tocador({ tocando, parado, aoTocar, aoComeco, agora, total, p, refAgora, refTotal, refAnel }: PropsTocador) {
  const nome = tocando ? 'Pausar' : 'Tocar'
  return (
    <div className="transport" role="group" aria-label="Tocar o vídeo">
      <div className={'tdisco' + (tocando ? ' ativo' : '')} ref={refAnel} style={p == null ? undefined : ({ '--p': p.toFixed(4) } as CSSProperties)}>
        <svg className="tanel" viewBox="0 0 120 120" aria-hidden="true">
          <defs>
            <linearGradient id="tanelcor" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#d06bff" />
              <stop offset=".5" stopColor="#8a6bff" />
              <stop offset="1" stopColor="#35b4ff" />
            </linearGradient>
          </defs>
          <circle className="trilho" cx="60" cy="60" r="56" />
          <circle className="andou" cx="60" cy="60" r="56" pathLength="1" />
          <circle className="ponto" cx="60" cy="4" r="4.4" />
        </svg>
        <button type="button" className="tplay" id="bPlay" aria-label={nome} title={nome + ' (barra de espaço)'} disabled={parado} onClick={aoTocar}>
          <IconeTocar tocando={tocando} />
        </button>
        <button type="button" className="tcomeco" id="bRestart" aria-label="Tocar do começo" title="Tocar do começo (Shift + barra de espaço)" disabled={parado} onClick={aoComeco}>
          <svg className="vztraco" viewBox="0 0 24 24" aria-hidden="true">
            <path className="gira" d="M5 7.7a8.2 8.2 0 1 1-1.1 5.6M4.5 3.3v4.6h4.6" />
            <path className="cheio" d="M10.4 9.3v5.4l4.5-2.7z" />
          </svg>
        </button>
      </div>
      <span className="ttime">
        <b ref={refAgora}>{agora}</b> <i ref={refTotal}>{total}</i>
      </span>
    </div>
  )
}

/** A velocidade de reprodução da prévia, com o aviso de que ela não muda o vídeo. Clicar no número volta a 1.0x. */
export function VelocLinha() {
  const v = useVeloc((s) => s.v)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const s = teclaVeloc(e)
      if (!s || !ref.current?.offsetParent) return
      e.preventDefault()
      mudarVeloc(s)
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [])
  return (
    <>
      <p className="tvelnota" id="tvelnota" title={AVISO_VELOC}>
        <Traco d="M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 11v5.5M12 7.8v.1" />
        <span>{AVISO_VELOC}</span>
      </p>
      <div className={'tveloc' + (v === 100 ? '' : ' fora')} ref={ref} role="group" aria-label="Velocidade de reprodução" aria-describedby="tvelnota" title="Teclas < e >">
        <span>Velocidade de reprodução</span>
        <button type="button" aria-label="Mais devagar" aria-keyshortcuts="<" disabled={v === VELOCIDADES[0]} onClick={() => mudarVeloc(-1)}>
          <Traco d="M6 12h12" />
        </button>
        <button type="button" className="num" aria-label={nomeVeloc(v) + (v === 100 ? '' : ': voltar para ' + nomeVeloc(100))} title={v === 100 ? undefined : 'Voltar para ' + nomeVeloc(100)} disabled={v === 100} onClick={() => mudarVeloc(0)}>
          {nomeVeloc(v)}
        </button>
        <button type="button" aria-label="Mais rápido" aria-keyshortcuts=">" disabled={v === VELOCIDADES[VELOCIDADES.length - 1]} onClick={() => mudarVeloc(1)}>
          <Traco d="M6 12h12M12 6v12" />
        </button>
      </div>
    </>
  )
}

/** Na tela cheia, a saída fica na ponta da linha do tempo. */
export function SairTelaCheia() {
  if (!useTelaCheia((s) => s.on)) return null
  return (
    <button type="button" className="tsair" title="Voltar ao editor (Esc)" onClick={() => sairTelaCheia()}>
      <Traco d="M9 4v2.5A2.5 2.5 0 0 1 6.5 9H4M20 9h-2.5A2.5 2.5 0 0 1 15 6.5V4M15 20v-2.5a2.5 2.5 0 0 1 2.5-2.5H20M4 15h2.5A2.5 2.5 0 0 1 9 17.5V20" />
      Sair da tela cheia
    </button>
  )
}

export function ZoomLinha({ id, zoom, fator, aoMudar }: { id: string; zoom: number; fator: number; aoMudar: (v: number) => void }) {
  return (
    <div className="tzoombar" title="Zoom da linha do tempo: teclas − e =, ou Ctrl + roda do mouse. A roda sozinha anda com a agulha.">
      <label htmlFor={id}>Zoom</label>
      <button type="button" aria-label="Diminuir zoom" aria-keyshortcuts="-" onClick={() => aoMudar(zoom - 10)}>
        <Traco d="M6 12h12" />
      </button>
      <input
        id={id}
        type="range"
        min="0"
        max="100"
        step="1"
        value={zoom}
        aria-label="Zoom da linha do tempo"
        style={{ '--p': zoom / 100 } as CSSProperties}
        onChange={(e) => aoMudar(+e.target.value)}
      />
      <button type="button" aria-label="Aumentar zoom" aria-keyshortcuts="=" onClick={() => aoMudar(zoom + 10)}>
        <Traco d="M6 12h12M12 6v12" />
      </button>
      <b>{(fator < 10 ? fator.toFixed(1).replace('.', ',') : Math.round(fator)) + '×'}</b>
    </div>
  )
}
