// Finalização: o vídeo pronto, para assistir antes de exportar. É o vídeo com tudo no lugar (cenaFinal.ts): cortes, abertura, mídias, motions,
// legenda e som. O mesmo tocador mostra um vídeo curto na janela "Prepare a publicação". O andamento é escrito direto na tela: a cada quadro,
// refazer os componentes travaria a prévia.
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { daVinheta, trechoVinheta } from '../core/vinheta'
import { Bandeira } from './Bandeira'
import { midiasDoVideo, videoPronto, type CenaPronta, type MidiasNaCena } from './cenaFinal'
import { useTrechos } from './agora'
import { AvisoImagem } from './AvisoImagem'
import { Traco } from './ControleVoz'
import { useDublagens } from './dubEstado'
import { quadroFinal } from './enquadramento'
import { relogio } from './formato'
import { GraficosNoClipe, type Graficos } from './graficosClipe'
import { IconeTocar } from './IconeTocar'
import { useLegendas } from './legendas'
import { idiomaDe, useTraducoes } from './legendasIdiomas'
import { prontoPrevia } from './previa'
import { capitulosAgora, usePublicar } from './publicar'
import { guardarQuadro, segurarQuadro } from './quadroPreso'
import { olharRostos, useRostos } from './rostos'
import { ehVertical, useEditor } from './store'
import { useTela, vinhetasNoIdioma } from './telaTraduzida'
import { TocadorFinal } from './tocadorFinal'
import { useVideoTocando } from './videoTocando'
import './playerFinal.css'

const TELA = 'M4 9V6.5A2.5 2.5 0 0 1 6.5 4H9M15 4h2.5A2.5 2.5 0 0 1 20 6.5V9M20 15v2.5a2.5 2.5 0 0 1-2.5 2.5H15M9 20H6.5A2.5 2.5 0 0 1 4 17.5V15'
const VOLTAR = 'M5 5.5v13M19 6.2v11.6L9 12z'

export interface Montada {
  cena: CenaPronta
  midias: MidiasNaCena
}
/** Tocar, pausar e ir a um ponto por fora. */
export interface Comando {
  tocar: () => void
  pausar: () => void
  irPara: (x: number) => void
}
interface Props {
  ref?: Ref<Comando>
  /** De que vídeo é a cena: quando muda, o tocador para e volta para o começo. */
  id?: string
  /** null = ainda montando. */
  m: Montada | null
  rotulo: string
  emPe: boolean
  /** Onde ele fica parado antes de a pessoa tocar pela primeira vez (s): um quadro bonito. O play começa do zero. */
  capa?: number
  marcas?: { x: number; n: string }[]
  /** Enquanto não há o que tocar. */
  espera?: ReactNode
  /** Parado e sem ouvir as teclas: outra coisa está na frente dele. */
  parado?: boolean
  /** Os gráficos podem ser mexidos na própria tela: quem guarda os lugares deles. */
  graficos?: Graficos
  /** Começou a tocar ou parou. */
  aoTocar?: (toca: boolean) => void
  /** Na barra de baixo, antes da tela cheia. */
  botoes?: ReactNode
  /** Por cima do vídeo, no alto. */
  children?: ReactNode
}
export function Tocador({ ref, id = '', m, rotulo, emPe, capa = 0, marcas = [], espera, parado = false, graficos, aoTocar, botoes, children }: Props) {
  const tela = useRef<HTMLDivElement>(null)
  const caixa = useRef<HTMLDivElement>(null)
  const barra = useRef<HTMLInputElement>(null)
  const hora = useRef<HTMLSpanElement>(null)
  const parte = useRef<HTMLSpanElement>(null)
  const toc = useRef<TocadorFinal | null>(null)
  const [tocando, setTocando] = useState(false)
  /** A pessoa ainda não tocou nem mexeu na agulha. */
  const intocado = useRef(true)
  const onde = useRef(0)
  const agora = useRef({ m, capa, marcas, graficos })
  useLayoutEffect(() => {
    agora.current = { m, capa, marcas, graficos }
  })
  // (com os mesmos arquivos ele segue o mesmo; a abertura e a janela em pé pedem outro)
  const chave = m ? m.cena.fontes.map((f) => f.url).join('|') + (m.cena.enqEm ? ' janela' : '') + (m.cena.ranges.some(daVinheta) ? ' abertura' : '') : ''

  const andou = useCallback((x: number, toca: boolean) => {
    const { m: a, marcas: ms } = agora.current
    const dur = a?.cena.edDur || 1
    onde.current = x
    const b = barra.current
    if (b) {
      const v = x.toFixed(2)
      if (b.value !== v) b.value = v
      b.style.setProperty('--p', ((x / dur) * 100).toFixed(2) + '%')
      const t = relogio(x)
      if (hora.current && hora.current.textContent !== t) {
        hora.current.textContent = t
        b.setAttribute('aria-valuetext', t + ' de ' + relogio(dur))
      }
    }
    const c = ms.findLast((y) => y.x <= x + 0.05)?.n ?? ''
    if (parte.current && parte.current.textContent !== c) parte.current.textContent = c
    setTocando(toca)
  }, [])

  useLayoutEffect(() => {
    if (!chave || !caixa.current) return
    const soltar = segurarQuadro(caixa.current, agora.current.m!.cena.fontes, () => toc.current?.video)
    return () => {
      const v = toc.current?.video
      guardarQuadro(v, v?.dataset.src)
      soltar()
    }
  }, [chave])
  useEffect(() => {
    if (!chave || !caixa.current) return
    const { cena, midias } = agora.current.m!
    const t = new TocadorFinal(caixa.current, cena, midias, andou)
    toc.current = t
    const g = agora.current.graficos && new GraficosNoClipe(caixa.current, t, () => agora.current.graficos!)
    const x = intocado.current ? agora.current.capa : onde.current
    if (x > 0) t.irPara(x)
    return () => {
      g?.destruir()
      t.destruir()
      toc.current = null
      setTocando(false)
    }
  }, [chave, andou])
  const dono = useRef(id)
  useEffect(() => {
    const t = toc.current
    if (!m || !t) return
    const outro = dono.current !== id
    if (outro) t.pausar()
    t.trocar(m.cena, m.midias)
    if (!outro) return
    dono.current = id
    intocado.current = true
    t.irPara(agora.current.capa)
  }, [m, id])
  useEffect(() => {
    if (parado) toc.current?.pausar()
  }, [parado])

  const irPara = useCallback((x: number) => {
    intocado.current = false
    toc.current?.irPara(x)
  }, [])
  /** Na primeira vez, do começo. */
  const tocar = useCallback((t: TocadorFinal, seguir: () => void) => {
    if (!intocado.current) return seguir()
    intocado.current = false
    t.doComeco()
  }, [])
  const alternar = useCallback(() => {
    const t = toc.current
    if (t) tocar(t, () => t.alternar())
  }, [tocar])
  useImperativeHandle(ref, () => ({ tocar: () => toc.current && tocar(toc.current, () => toc.current!.tocar()), pausar: () => toc.current?.pausar(), irPara }), [tocar, irPara])
  useEffect(() => aoTocar?.(tocando), [tocando, aoTocar])
  // tocando com o mouse parado, os controles saem da frente: a legenda aparece inteira
  useEffect(() => {
    const el = tela.current
    if (!el || !tocando) return
    let id: ReturnType<typeof setTimeout>
    const mexeu = () => {
      delete el.dataset.quieto
      clearTimeout(id)
      id = setTimeout(() => (el.dataset.quieto = ''), 2200)
    }
    mexeu()
    const sinais = ['pointermove', 'pointerdown', 'keydown'] as const
    for (const s of sinais) el.addEventListener(s, mexeu)
    return () => {
      clearTimeout(id)
      delete el.dataset.quieto
      for (const s of sinais) el.removeEventListener(s, mexeu)
    }
  }, [tocando])
  const cheia = () => void (document.fullscreenElement ? document.exitFullscreen() : tela.current?.requestFullscreen())?.catch(() => {})

  // espaço toca e pausa; as setas andam 5 s. Com uma janela aberta, só valem para o vídeo que está nela
  useEffect(() => {
    if (parado) return
    const tecla = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement
      if (t.isContentEditable || /^(TEXTAREA|SELECT)$/.test(t.tagName) || (t.tagName === 'INPUT' && t !== barra.current && !['checkbox', 'radio', 'button'].includes((t as HTMLInputElement).type))) return
      const janela = [...document.querySelectorAll('dialog[open]')].pop()
      if (janela && !janela.contains(tela.current)) return
      if (e.key === ' ') {
        // (num botão, o espaço é do botão)
        if (t.closest('button,a,[role=switch],[role=radio],[role=button]') && !tela.current?.contains(t)) return
        e.preventDefault()
        if (!e.repeat) alternar()
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && (t === document.body || tela.current?.contains(t))) {
        e.preventDefault()
        irPara(onde.current + (e.key === 'ArrowLeft' ? -5 : 5))
      }
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [alternar, irPara, parado])

  const dur = m?.cena.edDur ?? 0
  return (
    <div className={'fptela' + (emPe ? ' em-pe' : '') + (tocando ? ' toca' : '')} ref={tela} role="group" aria-label={rotulo}>
      <div className="fpquadro">
        <div className="fpcx" ref={caixa} onClick={alternar} onDoubleClick={cheia} />
        <AvisoImagem fundo={m?.cena.fontes[0]?.thumb} />
        {!m && espera}
        {m && (
          <>
            <button type="button" className="fpplay" aria-label={tocando ? 'Pausar' : 'Assistir ao vídeo'} title={tocando ? 'Pausar (espaço)' : 'Assistir (espaço)'} onClick={alternar}>
              <IconeTocar tocando={tocando} />
            </button>
            {children}
            <div className="fpctl">
              <div className="fpfaixa">
                <input ref={barra} type="range" aria-label="Posição no vídeo" min={0} max={dur} step={0.01} defaultValue={0} onChange={(e) => irPara(+e.target.value)} />
                {marcas.map((y) => y.x > 0.5 && <i key={y.x} style={{ left: (y.x / dur) * 100 + '%' }} aria-hidden="true" />)}
              </div>
              <button type="button" className="fpbt" aria-label="Voltar ao começo" title="Voltar ao começo" onClick={() => irPara(0)}>
                <Traco d={VOLTAR} />
              </button>
              <p>
                <span ref={hora}>0:00</span> / {relogio(dur)}
              </p>
              <span className="fpparte" ref={parte} />
              {botoes}
              <button type="button" className="fpbt" aria-label="Tela cheia" title="Tela cheia (dois cliques no vídeo)" onClick={cheia}>
                <Traco d={TELA} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

const anotar = (toca: boolean) => useVideoTocando.setState({ toca })
/** O vídeo inteiro. legendas = elas saem desenhadas nele. */
export function PlayerFinal({ legendas, parado, botoes }: { legendas: boolean; parado?: boolean; botoes?: ReactNode }) {
  const { items, fontes, ranges, edDur } = useTrechos()
  const motions = useEditor((s) => s.motions)
  const vinhetas = useEditor((s) => s.vinhetas)
  const cfg = useLegendas()
  const { noVideo, lista: trads } = useTraducoes()
  const { lista: dubs, ouvir, preparando } = useDublagens()
  const tela = useTela()
  const rostos = useRostos((s) => s.v)
  const r = usePublicar((s) => s.r)
  const pronto = prontoPrevia(fontes)
  const emPe = ehVertical(fontes)

  // aparece logo com o vídeo e as mídias; os motions, a legenda e o som da voz dublada entram assim que ficam prontos
  const base = useMemo<Montada | null>(
    () => (pronto ? { cena: { fontes, ranges, edDur, Q: quadroFinal(ehVertical(fontes)), motions: [], vinhetas: vinhetasNoIdioma(ouvir), legenda: null, gancho: null }, midias: midiasDoVideo() } : null),
    // (as mídias moram nas falas; a abertura já aparece no idioma escolhido)
    [pronto, items, fontes, ranges, edDur, vinhetas, noVideo, ouvir, tela], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const [feita, setFeita] = useState<(Montada & { dub: string | null }) | null>(null)
  const primeira = useRef(true)
  const traducao = noVideo && trads.find((t) => t.id === noVideo)
  useEffect(() => {
    if (!pronto) return
    let vale = true
    const id = setTimeout(
      () => {
        primeira.current = false
        videoPronto({ legendas, dub: ouvir }).then((cena) => vale && setFeita({ cena, midias: midiasDoVideo(), dub: ouvir }), (e) => console.error('prévia final', e))
      },
      primeira.current ? 0 : 350,
    )
    return () => {
      vale = false
      clearTimeout(id)
    }
  }, [pronto, items, fontes, ranges, motions, vinhetas, cfg, traducao, dubs, ouvir, tela, legendas, rostos])
  useEffect(() => {
    if (pronto && motions.length) void olharRostos(motions, { fontes, ranges, edDur }).catch(() => {})
  }, [pronto, motions, fontes, ranges, edDur])
  const m = feita && base && feita.cena.ranges === base.cena.ranges && feita.cena.fontes === base.cena.fontes ? feita : base

  // o pedido de quem está fora (a lista de idiomas): toca assim que a voz escolhida está pronta
  const controle = useRef<Comando>(null)
  const pedido = useVideoTocando((s) => s.pedido)
  const comVoz = m !== null && m === feita && feita.dub === ouvir && !preparando
  useEffect(() => {
    const c = controle.current
    if (parado || pedido == null || !c || !m || (pedido === 'tocar' && !comVoz)) return
    if (typeof pedido === 'number') {
      c.pausar()
      c.irPara(pedido)
    } else c[pedido]()
    useVideoTocando.setState({ pedido: null })
  }, [parado, pedido, comVoz, m])
  useEffect(() => {
    if (!parado) return () => useVideoTocando.setState({ toca: false, pedido: null })
  }, [parado])

  // parado, ele mostra o título da abertura (e não o primeiro quadro dela, quase sempre vazio)
  const abre = trechoVinheta(ranges, 'abre')
  const capa = abre ? Math.max(0, (abre.e - abre.s) * 0.6) : 0
  const marcas = useMemo(() => (r ? capitulosAgora(r).map((c) => ({ x: c.x, n: c.titulo })) : []), [r, ranges]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Tocador ref={controle} m={m} rotulo="O vídeo pronto" parado={parado} aoTocar={parado ? undefined : anotar} emPe={emPe} capa={capa} marcas={marcas} botoes={botoes} espera={<div className="fpespera anelvivo pr-local">Abrindo o vídeo…</div>}>
      {dubs.length > 0 && (
        <div className="fpidiomas" role="radiogroup" aria-label="Idioma da voz">
          <button type="button" role="radio" aria-checked={!ouvir} onClick={() => useDublagens.setState({ ouvir: null })}>
            Original
          </button>
          {dubs.map((d) => (
            <button key={d.id} type="button" role="radio" aria-checked={ouvir === d.id} className={ouvir === d.id && preparando ? 'indo' : undefined} onClick={() => useDublagens.setState({ ouvir: d.id })}>
              <Bandeira id={d.id} />
              {idiomaDe(d.id).n}
            </button>
          ))}
        </div>
      )}
    </Tocador>
  )
}
