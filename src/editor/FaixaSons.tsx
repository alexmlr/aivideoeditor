// A faixa dos sons na linha do tempo: a trilha de ponta a ponta, com o desenho do volume dela (sobe nas pausas da fala), e cada
// efeito no lugar dele. No Tratamento de áudio ela fica embaixo da onda, e clicar abre o cartão do som na coluna do meio. Em
// Mídias, fica embaixo da faixa da fala, sempre à vista: clicar abre a janela do som (JanelaSom). Arrastar muda o efeito de lugar.
// Lá também aparecem o som da abertura e o do encerramento, e a troca deles com a trilha (SomVinhetaNaLinha).
import { useMemo, useRef, useState } from 'react'
import type { EfeitoNoVideo, SomExtra } from '../core/audio/sons'
import { ed2src } from '../core/trechos'
import type { Intervalo } from '../core/tipos'
import { Traco } from './ControleVoz'
import { FaixaCarregando } from './FaixaCarregando'
import { iniciosFalas, marcarImaAgulha } from './irFala'
import { usePainelVoz } from './painelVoz'
import { previaAtual } from './previa'
import { pontoPerto } from './snap'
import { moverEfeito, usarMinhaMusica, useSonsIA } from './sonsIA'
import { SonsDasVinhetas } from './SomVinhetaNaLinha'
import { criado, nivelDaTrilha, SR_SONS, useMistura } from './sonsVideo'

/** O desenho do volume da trilha, em dB a partir da voz: embaixo e em cima da faixa. */
const DE = -36
const ATE = 2
function silhueta(nivel: (t: number) => number, desde: number, ate: number): { n: number; d: string } {
  const dur = ate - desde
  const n = Math.round(Math.max(160, Math.min(600, dur * 4)))
  const y = (k: number) => 100 - 94 * Math.max(0, Math.min(1, (nivel(desde + (Math.min(k, n - 0.01) / n) * dur) - DE) / (ATE - DE)))
  return { n, d: 'M0 100' + Array.from({ length: n + 1 }, (_, k) => 'L' + k + ' ' + y(k).toFixed(1)).join('') + 'L' + n + ' 100Z' }
}
const fmt = (s: number) => Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0').replace('.', ',')

/** aoAbrir: em Mídias, abre a janela do som acima do ponto (x, y); sem ele, o cartão do Tratamento de áudio. */
export function FaixaSons({ ranges, edDur, aoAbrir }: { ranges: Intervalo[]; edDur: number; aoAbrir?: (id: string, x: number, y: number) => void }) {
  const m = useMistura()
  const sel = useSonsIA((s) => s.sel)
  const compondo = useSonsIA((s) => (aoAbrir && s.criando === 'trilha' ? s.pct : null))
  const lendo = useSonsIA((s) => !!aoAbrir && s.lendo)
  /** Um arquivo do computador passando por cima: soltar usa a música como trilha. */
  const [solta, setSolta] = useState(false)
  /** O efeito sendo arrastado: onde está agora e se grudou no começo de uma fala. */
  const [arr, setArr] = useState<{ id: string; x: number; ima: boolean } | null>(null)
  const arrastou = useRef(false)
  const onda = useMemo(() => (m?.trilha ? silhueta(nivelDaTrilha(m), m.trilha.desde, m.trilha.ate) : null), [m])
  if (!m && !aoAbrir) return null
  /** Escolhe o som; no Tratamento de áudio, com o cartão dele em "Trilha e efeitos". */
  const escolher = (aba: SomExtra['tipo'], id: string) => {
    if (!aoAbrir) usePainelVoz.setState({ ia: true, opcao: 'trilha' })
    useSonsIA.setState({ aba, sel: id, outro: false })
  }
  const janela = (e: React.MouseEvent<HTMLElement>, id: string) => {
    const r = e.currentTarget.getBoundingClientRect()
    aoAbrir?.(id, e.detail ? e.clientX : r.left + Math.min(r.width / 2, 200), r.top)
  }
  const irPara = (x: number) => previaAtual.p?.irPara(ed2src(ranges, Math.max(0, Math.min(edDur - 0.01, x))), true)

  const pegar = (e: React.PointerEvent<HTMLButtonElement>, s: EfeitoNoVideo) => {
    e.stopPropagation()
    arrastou.current = false
    if (e.button !== 0) return
    const el = e.currentTarget
    const larg = el.parentElement!.getBoundingClientRect().width
    const x0 = e.clientX
    let x = s.t
    el.setPointerCapture(e.pointerId)
    const mover = (ev: PointerEvent) => {
      if (!arrastou.current) {
        if (Math.abs(ev.clientX - x0) < 4) return
        arrastou.current = true
        previaAtual.p?.pause()
        escolher('efeito', s.id)
      }
      const solto = Math.max(0, Math.min(edDur - 0.05, s.t + ((ev.clientX - x0) / larg) * edDur))
      // gruda no começo das falas, como a agulha (com Alt, corre solto)
      const ima = ev.altKey ? null : pontoPerto(solto, iniciosFalas(), (6 / larg) * edDur)
      marcarImaAgulha(ima)
      x = ima ?? solto
      setArr({ id: s.id, x, ima: ima != null })
      irPara(x)
    }
    const largar = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', mover)
      el.removeEventListener('pointerup', largar)
      el.removeEventListener('pointercancel', largar)
      marcarImaAgulha(null)
      if (arrastou.current && ev.type === 'pointerup') moverEfeito(s.id, x)
      setArr(null)
    }
    el.addEventListener('pointermove', mover)
    el.addEventListener('pointerup', largar)
    el.addEventListener('pointercancel', largar)
  }

  /** O espaço livre para a trilha: o som da abertura e o do encerramento ficam nas pontas. */
  const pontas = [...(m?.efeitos ?? [])].filter((e) => e.vinheta && (e.t < 0.01 || e.vinheta === 'fecha'))
  const livre = [Math.max(0, ...pontas.map((e) => (e.vinheta === 'abre' ? e.ate! : 0))), Math.min(edDur, ...pontas.map((e) => (e.vinheta === 'fecha' ? e.t : edDur)))]
  const pc = (x: number) => (x / edDur) * 100 + '%'
  const temArquivo = (e: React.DragEvent) => !!aoAbrir && [...e.dataTransfer.types].includes('Files')
  return (
    <div
      className={'tsons' + (solta ? ' solta' : '')}
      onDragOver={(e) => {
        if (!temArquivo(e)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        setSolta(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setSolta(false)}
      onDrop={(e) => {
        if (!temArquivo(e)) return
        e.preventDefault()
        setSolta(false)
        const arq = e.dataTransfer.files[0]
        if (arq) void usarMinhaMusica(arq)
        aoAbrir?.('trilha', e.clientX, e.currentTarget.getBoundingClientRect().top)
      }}
    >
      {aoAbrir && !onda && !solta && compondo == null && !lendo && (
        <span className="tsvaga" style={{ left: pc(livre[0]), width: pc(livre[1] - livre[0]) }}>
          <button type="button" className="tssem" title="Pôr uma música de fundo no vídeo" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => janela(e, 'trilha')}>
            <Traco d="M12 6v12M6 12h12" />
            Adicionar trilha sonora
          </button>
        </span>
      )}
      {solta && <span className="tsaviso">Solte a música aqui</span>}
      {lendo && <FaixaCarregando txt="Lendo a música…" tipo="local" />}
      {compondo != null && <FaixaCarregando txt="Compondo a trilha…" pct={compondo * 100} tipo="api" />}
      {m && onda && (
        <button
          type="button"
          className={'tstrilha' + (sel === 'trilha' ? ' on' : '') + (criado(m.trilha!.som)?.meu ? ' meu' : '')}
          title="Trilha do vídeo: clique para ajustar"
          style={{ left: pc(m.trilha!.desde), width: pc(m.trilha!.ate - m.trilha!.desde) }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            escolher('trilha', 'trilha')
            const r = e.currentTarget.getBoundingClientRect()
            const { desde, ate } = m.trilha!
            if (e.detail) irPara(desde + ((e.clientX - r.left) / r.width) * (ate - desde))
            janela(e, 'trilha')
          }}
          onContextMenu={(e) => {
            if (!aoAbrir) return
            e.preventDefault()
            escolher('trilha', 'trilha')
            aoAbrir('trilha', e.clientX, e.currentTarget.getBoundingClientRect().top)
          }}
        >
          <svg viewBox={'0 0 ' + onda.n + ' 100'} preserveAspectRatio="none" aria-hidden="true">
            <path d={onda.d} />
          </svg>
          {/* (o nome começa depois da troca com o som da abertura) */}
          <span style={{ marginLeft: (Math.max(0, livre[0] - m.trilha!.desde) / (m.trilha!.ate - m.trilha!.desde)) * 100 + '%' }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 18V6l10-2v11.5M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z" />
            </svg>
            {m.trilha!.nome}
          </span>
        </button>
      )}
      {m && aoAbrir && <SonsDasVinhetas m={m} ranges={ranges} edDur={edDur} />}
      {m?.efeitos.map((s) => {
        if (s.vinheta) return null
        const pego = arr?.id === s.id ? arr : null
        const x = pego?.x ?? s.t
        return (
          <button
            key={s.id}
            type="button"
            className={'tsefeito' + (sel === s.id ? ' on' : '') + (pego ? ' arr' : '') + (pego?.ima ? ' ima' : '')}
            style={{ left: (x / edDur) * 100 + '%', width: (Math.min(s.l.length / SR_SONS, edDur - x) / edDur) * 100 + '%' }}
            title={s.nome + ' em ' + fmt(x) + ': arraste para mudar o lugar (Delete tira)'}
            onPointerDown={(e) => pegar(e, s)}
            onClick={(e) => {
              if (arrastou.current) return
              escolher('efeito', s.id)
              irPara(s.t)
              janela(e, s.id)
            }}
            onContextMenu={(e) => {
              if (!aoAbrir) return
              e.preventDefault()
              escolher('efeito', s.id)
              aoAbrir(s.id, e.clientX, e.currentTarget.getBoundingClientRect().top)
            }}
            onKeyDown={(e) => {
              const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
              if (!d) return
              e.preventDefault()
              e.stopPropagation()
              escolher('efeito', s.id)
              moverEfeito(s.id, s.t + d * (e.shiftKey ? 1 : 0.1))
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 10v4M12 5v14M19 9v6" />
            </svg>
            <b>{s.nome}</b>
          </button>
        )
      })}
    </div>
  )
}
