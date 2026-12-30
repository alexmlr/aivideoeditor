// A faixa dos sons na linha do tempo de Mídias, em verde, embaixo da do vídeo: a trilha com o desenho do som dela, as pontas e a entrada e a
// saída à mão, e cada efeito no lugar dele, numa linha embaixo dela. Clicar abre os ajustes daquele som; arrastar muda ele de lugar; o botão
// direito abre o menu dele (MenuTrilha). Aqui também aparecem o som da abertura e o do encerramento, e a troca deles com a trilha
// (SomVinhetaNaLinha).
import { useCallback, useRef, useState } from 'react'
import { forcaEntre, ondaDo } from '../core/audio/onda'
import type { EfeitoNoVideo } from '../core/audio/sons'
import { ed2src } from '../core/trechos'
import type { Intervalo } from '../core/tipos'
import { BlocoTrilha } from './AbaSons'
import { abrirSons, controlarSom, escolherSom } from './abrirSons'
import { useArrasteTrilha } from './arrasteTrilha'
import { Traco } from './ControleVoz'
import { FaixaCarregando } from './FaixaCarregando'
import { iniciosFalas, marcarImaAgulha } from './irFala'
import { abrirMenuTrilha } from './MenuTrilha'
import { OndaBarras } from './OndaBarras'
import { previaAtual } from './previa'
import { pontoPerto } from './snap'
import { moverEfeito, usarMinhaMusica, useSonsIA } from './sonsIA'
import { SonsDasVinhetas } from './SomVinhetaNaLinha'
import { criado, SR_SONS, useMistura } from './sonsVideo'
import './faixaSons.css'

const fmt = (s: number) => Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0').replace('.', ',')
const IC_NOTA = 'M9 18V6l10-2v11.5M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z'

export function FaixaSons({ ranges, edDur }: { ranges: Intervalo[]; edDur: number }) {
  const m = useMistura()
  const sel = useSonsIA((s) => s.sel)
  const compondo = useSonsIA((s) => (s.criando === 'trilha' ? s.pct : null))
  const lendo = useSonsIA((s) => s.lendo === 'trilha')
  const ima = useArrasteTrilha((s) => s.ima)
  const ref = useRef<HTMLDivElement>(null)
  /** Um arquivo do computador passando por cima: soltar usa a música como trilha. */
  const [solta, setSolta] = useState(false)
  /** O efeito sendo arrastado: onde está agora e se grudou no começo de uma fala. */
  const [arr, setArr] = useState<{ id: string; x: number; ima: boolean } | null>(null)
  const arrastou = useRef(false)
  const irPara = (x: number) => previaAtual.p?.irPara(ed2src(ranges, Math.max(0, Math.min(edDur - 0.01, x))), true)
  /** Abre os controles deste som; com o ponto do clique, a agulha vai para lá. */
  const abrir = (id: string, clientX: number | null) => {
    controlarSom(id)
    if (clientX != null) {
      const r = ref.current!.getBoundingClientRect()
      irPara(((clientX - r.left) / r.width) * edDur)
    }
  }
  const menu = (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    e.stopPropagation()
    useSonsIA.setState({ sel: id })
    abrirMenuTrilha(id, e.clientX, e.clientY)
  }

  const pegar = (e: React.PointerEvent<HTMLButtonElement>, s: EfeitoNoVideo) => {
    e.stopPropagation()
    arrastou.current = false
    if (e.button !== 0) return
    const el = e.currentTarget
    const larg = ref.current!.getBoundingClientRect().width
    const x0 = e.clientX
    let x = s.t
    el.setPointerCapture(e.pointerId)
    const mover = (ev: PointerEvent) => {
      if (!arrastou.current) {
        if (Math.abs(ev.clientX - x0) < 4) return
        arrastou.current = true
        previaAtual.p?.pause()
        escolherSom(s.id)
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
  const temArquivo = (e: React.DragEvent) => [...e.dataTransfer.types].includes('Files')
  const tr = m?.trilha
  const efeitos = m?.efeitos.filter((s) => !s.vinheta) ?? []
  return (
    <div
      className={'tsons' + (solta ? ' solta' : '') + (efeitos.length ? ' comef' : '')}
      ref={ref}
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
        abrirSons()
        if (arq) void usarMinhaMusica(arq)
      }}
    >
      {!tr && !solta && compondo == null && !lendo && (
        <span className="tsvaga" style={{ left: pc(livre[0]), width: pc(livre[1] - livre[0]) }}>
          <button type="button" className="tssem" title="Pôr uma música de fundo no vídeo" onPointerDown={(e) => e.stopPropagation()} onClick={() => abrirSons()}>
            <Traco d="M12 6v12M6 12h12" />
            Adicionar trilha sonora
          </button>
        </span>
      )}
      {solta && <span className="tsaviso">Solte a música aqui</span>}
      {lendo && <FaixaCarregando txt="Lendo a música…" tipo="local" />}
      {compondo != null && <FaixaCarregando txt="Compondo a trilha…" pct={compondo * 100} tipo="api" />}
      {m && tr && (
        <BlocoTrilha c={criado(tr.som)} m={m} on={sel === 'trilha'} faixa={() => ref.current!} aoClicar={(x) => abrir('trilha', x)} aoMenu={(e) => menu(e, 'trilha')} dica="Clique para abrir e ajustar. Arraste para mudar a trilha de lugar">
          {/* (o nome começa depois da troca com o som da abertura) */}
          <span className="tsnome" style={{ marginLeft: (Math.max(0, livre[0] - tr.desde) / (tr.ate - tr.desde)) * 100 + '%' }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={IC_NOTA} />
            </svg>
            {tr.nome}
          </span>
        </BlocoTrilha>
      )}
      {m && <SonsDasVinhetas m={m} ranges={ranges} edDur={edDur} />}
      {efeitos.map((s) => {
        const pego = arr?.id === s.id ? arr : null
        const x = pego?.x ?? s.t
        return (
          <button
            key={s.id}
            type="button"
            className={'tsefeito' + (sel === s.id ? ' on' : '') + (criado(s.som)?.meu ? ' meu' : '') + (pego ? ' arr' : '') + (pego?.ima ? ' ima' : '')}
            style={{ left: pc(x), width: pc(Math.min(s.l.length / SR_SONS, edDur - x)) }}
            title={s.nome + ' em ' + fmt(x) + ': arraste para mudar o lugar (Delete tira)'}
            onPointerDown={(e) => pegar(e, s)}
            onClick={() => {
              if (arrastou.current) return
              controlarSom(s.id)
              irPara(s.t)
            }}
            onContextMenu={(e) => menu(e, s.id)}
            onKeyDown={(e) => {
              const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
              if (!d) return
              e.preventDefault()
              e.stopPropagation()
              escolherSom(s.id)
              moverEfeito(s.id, s.t + d * (e.shiftKey ? 1 : 0.1))
            }}
          >
            <OndaEfeito s={s} />
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 10v4M12 5v14M19 9v6" />
            </svg>
            <b>{s.nome}</b>
          </button>
        )
      })}
      {ima != null && <i className="tsima" style={{ left: pc(ima) }} />}
    </div>
  )
}

function OndaEfeito({ s: { l, r } }: { s: EfeitoNoVideo }) {
  const dura = l.length / SR_SONS
  const forca = useCallback((a: number, b: number) => forcaEntre(ondaDo({ l, r }, SR_SONS), a * dura, b * dura), [l, r, dura])
  return <OndaBarras forca={forca} barra={1.5} vao={1.5} />
}
