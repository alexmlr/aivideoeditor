// Etapa Cortes (igual ao protótipo): prévia editada e linha do tempo à esquerda, roteiro editável à direita.
// Resumo ao lado do título, "Ordem das partes" (vídeo em várias partes) e "Concluir cortes e ir para a validação".
import { useLayoutEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { aplicarOrdem, resumoCortes } from '../core/cortes'
import { ordemPartes } from '../core/partes'
import { rowKeepDur } from '../core/trechos'
import { useTrechos } from './agora'
import { EditorShell } from './EditorShell'
import { fmtT } from './enquadramento'
import { fmtDur } from './formato'
import { PainelPrevia } from './PainelPrevia'
import { previaAtual } from './previa'
import { Roteiro } from './Roteiro'
import { JanelaEnquadramento } from './JanelaEnquadramento'
import { ehVertical, useEditor } from './store'
import './cortes.css'

/** "Tempo total: 2 minutos e 5 segundos" (as horas só aparecem a partir de 1 hora). */
function tempoTotal(seg: number) {
  const h = Math.floor(seg / 3600)
  const mi = Math.floor((seg % 3600) / 60)
  const se = seg % 60
  const u = (n: number, a: string, b: string) => n + ' ' + (n === 1 ? a : b)
  return 'Tempo total: ' + (h ? u(h, 'hora', 'horas') + ', ' : '') + u(mi, 'minuto', 'minutos') + ' e ' + u(se, 'segundo', 'segundos')
}

export function Cortes() {
  const pronto = useEditor((s) => s.pronto)
  const set = useEditor((s) => s.set)
  const { items, fontes, fps, edDur } = useTrechos()
  const nav = useNavigate()
  const leftRef = useRef<HTMLElement>(null)
  const vertical = ehVertical(fontes)
  const [expandido, setExpandido] = useState(() => lerExpandido())
  const [enq, setEnq] = useState(false)
  // vídeo vertical: os controles e a linha do tempo vão para uma faixa na largura toda, embaixo
  const [faixa, setFaixa] = useState<HTMLDivElement | null>(null)
  useAjustaPrev(leftRef, vertical, expandido, faixa)
  if (!pronto) return <Navigate to="/" replace />

  const alternarExpandido = () => {
    const on = !expandido
    setExpandido(on)
    try {
      localStorage.setItem(CHAVE_EXPANDIDO, on ? '1' : '0')
    } catch {
      /* sem localStorage: só não lembra a escolha */
    }
  }

  const r = resumoCortes(items)
  const keep = Math.round(
    items.reduce((a, it) => (it.type === 'row' ? a + (it.start != null ? rowKeepDur(it, fontes, fps) : it.cut ? 0 : it.d || 0) : a), 0),
  )
  const concluir = (
    <div className="card cutcard">
      {fontes.length > 1 && <OrdemPartes />}
      <button
        type="button"
        className="export"
        id="valida"
        onClick={() => {
          previaAtual.p?.pause()
          set({ cortesOk: true })
          nav('/validacao')
        }}
      >
        Concluir cortes e ir para a validação
      </button>
    </div>
  )
  return (
    <EditorShell etapa="cut">
      <div className={'edv modo-cortes' + (vertical ? ' vertical' : '') + (expandido ? ' expandido' : '')}>
        <div className="mhead">
          <div className="mhrow">
            <h1>Revise os cortes</h1>
            <div className="hstats">
              <span><b>{r.falas}</b> falas</span>
              <span><b>{r.pausas}</b> pausas</span>
              <span><b>{r.palavras}</b> palavras</span>
              <span><b>{fmtT(edDur)}</b> final</span>
            </div>
          </div>
          <p>Clique numa palavra para cortar só ela (ou arraste sobre várias). Clique no espaço vazio da fala para cortar a fala inteira.</p>
        </div>
        <main className="main">
          <section className="left" aria-label="Prévia e resumo" ref={leftRef}>
            <PainelPrevia faixa={vertical ? faixa : null} expandido={expandido} aoExpandir={alternarExpandido} aoEnquadrar={() => setEnq(true)} />
            {!vertical && concluir}
          </section>
          <section className="right" aria-label="Roteiro">
            <div className="rhead">
              <div />
              <div>VÍDEO</div>
              <div>ÁUDIO</div>
            </div>
            <Roteiro />
            <div className="foot">{tempoTotal(keep)}</div>
            {vertical && <div className="vside">{concluir}</div>}
          </section>
          {vertical && <div className="card vstrip" ref={setFaixa} />}
        </main>
      </div>
      {enq && <JanelaEnquadramento aoFechar={() => setEnq(false)} />}
    </EditorShell>
  )
}

const CHAVE_EXPANDIDO = 'edv-expandido'
function lerExpandido() {
  try {
    return localStorage.getItem(CHAVE_EXPANDIDO) === '1'
  } catch {
    return false
  }
}

/** Quadrinhos na ordem atual das partes: arrastar ou ← → reordena (offsets, tempos e roteiro acompanham). */
function OrdemPartes() {
  const fontes = useEditor((s) => s.fontes)
  const [de, setDe] = useState<number | null>(null)
  const [alvo, setAlvo] = useState<number | null>(null)
  const o = ordemPartes(fontes)
  const mover = (a: number, b: number) => {
    if (a === b || b < 0 || b >= o.length) return
    const n = o.slice()
    const [x] = n.splice(a, 1)
    n.splice(b, 0, x)
    const ed = useEditor.getState()
    const res = aplicarOrdem(ed.fontes, ed.items, n)
    // a prévia para e volta ao começo do 1º trecho
    previaAtual.p?.voltarAoInicio()
    ed.set({ fontes: res.fontes })
    ed.setItems(res.items)
  }
  return (
    <div className="partes">
      <div className="lab">Ordem das partes · arraste para reordenar</div>
      <div className="ptiles">
        {o.map((i, k) => (
          <div
            key={fontes[i].id}
            className={'ptile' + (de === k ? ' arrastando' : '') + (alvo === k && de !== k ? ' alvo' : '')}
            title={fontes[i].name}
            draggable
            onDragStart={(e) => {
              setDe(k)
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', String(k))
            }}
            onDragEnd={() => (setDe(null), setAlvo(null))}
            onDragOver={(e) => {
              if (de == null) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              setAlvo(k)
            }}
            onDragLeave={() => setAlvo((a) => (a === k ? null : a))}
            onDrop={(e) => {
              e.preventDefault()
              const d = de
              setDe(null)
              setAlvo(null)
              if (d != null && d !== k) mover(d, k)
            }}
          >
            <div className="pth">{fontes[i].thumb && <img alt="" src={fontes[i].thumb} />}</div>
            <b>Parte {i + 1}</b>
            <span>{fontes[i].name}</span>
            <small>{fmtDur(fontes[i].dur)}</small>
            <div className="pmv">
              <button type="button" title="Mover para antes" disabled={k === 0} onClick={(e) => (e.stopPropagation(), mover(k, k - 1))}>
                ←
              </button>
              <button type="button" title="Mover para depois" disabled={k === o.length - 1} onClick={(e) => (e.stopPropagation(), mover(k, k + 1))}>
                →
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * A coluna da esquerda nunca passa da altura da tela: se o conteúdo não couber, o vídeo diminui; se ainda não couber,
 * a lista de partes ganha rolagem própria e, em último caso, a coluna rola (ajustaPrev do protótipo).
 */
function useAjustaPrev(leftRef: React.RefObject<HTMLElement | null>, vertical: boolean, expandido: boolean, faixa: unknown) {
  useLayoutEffect(() => {
    const L = leftRef.current
    if (!L) return
    const ajusta = () => {
      const p = L.querySelector<HTMLElement>('.prev')
      if (!p || matchMedia('(max-width:1100px)').matches) return
      const pt = L.querySelector<HTMLElement>('.partes')
      p.style.width = ''
      if (pt) pt.style.maxHeight = ''
      L.style.overflowY = ''
      // vertical expandido: o vídeo ocupa a altura toda pelo CSS
      if (vertical && expandido) return
      const gap = parseFloat(getComputedStyle(L).rowGap) || 12
      const sobra = () => {
        L.classList.add('medindo')
        const filhos = [...L.children].filter((c) => (c as HTMLElement).offsetParent !== null) as HTMLElement[]
        const v = L.clientHeight - filhos.reduce((a, c) => a + c.offsetHeight, 0) - gap * Math.max(0, filhos.length - 1) - 2
        L.classList.remove('medindo')
        return v
      }
      let livre = sobra()
      // 1) o vídeo ocupa o espaço que sobra (até um mínimo); no vertical ele também cresce
      if (!vertical && livre >= 0) return
      const h = Math.max(vertical ? 200 : 140, p.offsetHeight + livre)
      if (vertical) p.style.width = Math.round((Math.min(h, innerHeight * 0.8) * 9) / 16) + 'px'
      else p.style.width = Math.round(Math.min(L.clientWidth - 24, (h * 16) / 9)) + 'px'
      livre = sobra()
      if (livre < 0 && pt) {
        pt.style.maxHeight = Math.max(76, pt.offsetHeight + livre) + 'px'
        livre = sobra()
      }
      if (livre < 0) L.style.overflowY = 'auto'
    }
    let t = 0
    const agenda = () => {
      clearTimeout(t)
      t = window.setTimeout(ajusta, 50)
    }
    ajusta()
    addEventListener('resize', agenda)
    return () => {
      clearTimeout(t)
      removeEventListener('resize', agenda)
    }
  }, [leftRef, vertical, expandido, faixa])
}
