// Os desenhos pequenos dos motions: a miniatura de um tipo dentro de um template, a capa de um template e a de um motion do vídeo.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { FichaKit } from '../core/kits'
import { MO_TPL, type Campos, type TplId } from '../core/motion'
import type { CenaId } from '../core/motionCena'
import { camposDoDesenho } from '../core/motionLivre'
import { fundoMini, girarMini, imagemDe, ligarMini } from './miniaturas'
import { carregarKit, moEnt, moMini, moTEstatico, quadroMo, type Desenhavel } from './motionDesenho'
import { fichaLivre } from './motionLivre'
import { useQuemFala } from './quemFala'
import { ehVertical, useEditor } from './store'

export const useVertical = () => useEditor((s) => ehVertical(s.fontes))
const useImagem = () => {
  const src = useEditor((s) => s.fontes[0]?.thumb || null)
  const [im, setIm] = useState<HTMLImageElement | null | undefined>(undefined)
  useEffect(() => {
    let vale = true
    void imagemDe(src).then((x) => vale && setIm(x))
    return () => {
      vale = false
    }
  }, [src])
  return im
}
/** true depois que ele chega perto da tela, e dali em diante: com dezenas de capas, só as próximas pedem as suas fontes. */
function usePerto(ref: RefObject<Element | null>): boolean {
  const [perto, setPerto] = useState(false)
  useEffect(() => {
    if (perto || !ref.current) return
    const v = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setPerto(true), { scrollMargin: '240px' } as IntersectionObserverInit)
    v.observe(ref.current)
    return () => v.disconnect()
  }, [perto, ref])
  return perto
}
/** false até as fontes do template chegarem (o desenho espera por elas). ja = false: ainda não é hora de pedir. */
export function useKitPronto(k: FichaKit, ja = true): boolean {
  const [pronto, setPronto] = useState<FichaKit | null>(null)
  useEffect(() => {
    if (!ja) return
    let vale = true
    void carregarKit(k).finally(() => vale && setPronto(k))
    return () => {
      vale = false
    }
  }, [k, ja])
  return pronto === k
}

/** Até o primeiro desenho (que espera as fontes), o fundo dele já está lá: a miniatura não começa num quadro vazio. antes = o último desenho. */
function useFundo(cv: RefObject<HTMLCanvasElement | null>, im: HTMLImageElement | null | undefined, falta: boolean, antes: RefObject<string>, alto = 0) {
  useEffect(() => {
    // (trocando de template, o desenho de antes fica até o novo chegar)
    if (falta && !antes.current && im !== undefined && cv.current) fundoMini(cv.current.getContext('2d')!, im, cv.current.width, cv.current.height)
  }, [cv, im, falta, antes, alto])
}

/** Numa janela de miniaturas: sem o mouse em cima de nenhuma, elas se apresentam uma de cada vez. */
export function useVitrine(grade: RefObject<HTMLElement | null>, tempo = 3800) {
  useEffect(() => {
    const el = grade.current
    if (!el) return
    let i = -1
    let vez: HTMLCanvasElement | null = null
    let t = 0
    const parar = () => {
      clearTimeout(t)
      girarMini(vez, false)
      vez = null
    }
    const proxima = () => {
      parar()
      const cs = el.querySelectorAll('canvas')
      vez = cs[(i = (i + 1) % cs.length)] ?? null
      girarMini(vez, true)
      t = window.setTimeout(proxima, tempo)
    }
    const depois = () => {
      clearTimeout(t)
      t = window.setTimeout(proxima, 900)
    }
    depois()
    el.addEventListener('pointerenter', parar)
    el.addEventListener('pointerleave', depois)
    return () => {
      parar()
      el.removeEventListener('pointerenter', parar)
      el.removeEventListener('pointerleave', depois)
    }
  }, [grade, tempo])
}

/** O exemplo de um tipo num template: no que a pessoa fez do zero, os textos e o tempo são os do desenho dela. */
const exemplo = (kit: FichaKit, tpl: TplId, campos?: Campos): Desenhavel =>
  tpl === 'lv' && kit.livre ? { tpl, kit, campos: campos ?? camposDoDesenho(kit.livre), dur: kit.livre.dur } : { tpl, kit, campos: campos ?? MO_TPL[tpl].demo, dur: MO_TPL[tpl].dur }

interface PropsTipo {
  kit: FichaKit
  tpl: TplId
  pronto: boolean
  campos?: Campos
  larg?: number
  alto?: number
  /** Aparece já parado, sem a entrada. */
  direto?: boolean
  /** Fica parado no meio da entrada (0 a 1 dela), para mostrar como ele chega. */
  noMeio?: number
}
/** Um tipo de motion no visual do template, com o texto de exemplo ou com o da pessoa (campos). larg e alto = os pontos do desenho. */
export const MiniTipo = (p: PropsTipo) => (MO_TPL[p.tpl].cena ? <MiniCena {...p} /> : <MiniComum {...p} />)

/** Um momento de impacto, com a imagem de quem fala no vídeo da pessoa. */
function MiniCena({ kit, tpl, pronto, campos, larg = 320, alto = 240, direto = false }: PropsTipo) {
  const cv = useRef<HTMLCanvasElement>(null)
  const im = useImagem()
  const quem = useQuemFala()
  const pe = useVertical()
  const antes = useRef('')
  useFundo(cv, im, !pronto || !quem, antes)
  useEffect(() => {
    if (!pronto || !quem || im === undefined || !cv.current) return
    const mesmo = antes.current === kit.id + tpl
    antes.current = kit.id + tpl
    const m: Desenhavel = { ...exemplo(kit, tpl, campos), rostos: quem.rostos }
    return ligarMini(
      cv.current,
      (c, t, w, h) => {
        fundoMini(c, im, w, h)
        moMini(c, m, t, w, h, pe, 0, quem.pinta)
      },
      moTEstatico(m, quadroMo(pe)),
      m.dur,
      mesmo || direto,
    )
  }, [kit, tpl, campos, pronto, im, quem, pe, direto])
  return <canvas ref={cv} width={larg} height={alto} onMouseEnter={(e) => girarMini(e.currentTarget, true)} onMouseLeave={(e) => girarMini(e.currentTarget, false)} aria-hidden="true" />
}

function MiniComum({ kit, tpl, pronto, campos, larg = 320, alto = 240, direto = false, noMeio }: PropsTipo) {
  const cv = useRef<HTMLCanvasElement>(null)
  const im = useImagem()
  const pe = useVertical()
  const antes = useRef('')
  useFundo(cv, im, !pronto, antes, alto)
  useEffect(() => {
    if (!pronto || im === undefined || !cv.current) return
    const mesmo = antes.current === kit.id + tpl
    antes.current = kit.id + tpl
    const m = exemplo(kit, tpl, campos)
    return ligarMini(
      cv.current,
      (c, t, w, h) => {
        fundoMini(c, im, w, h)
        moMini(c, m, t, w, h, pe)
      },
      noMeio == null ? moTEstatico(m, quadroMo(pe)) : moEnt(m, quadroMo(pe)) * noMeio,
      m.dur,
      mesmo || direto,
    )
  }, [kit, tpl, campos, pronto, im, pe, direto, noMeio, larg, alto])
  return <canvas ref={cv} width={larg} height={alto} onMouseEnter={(e) => girarMini(e.currentTarget, true)} onMouseLeave={(e) => girarMini(e.currentTarget, false)} aria-hidden="true" />
}

/** A capa de um template com o texto da pessoa, num tipo. (as fontes só são pedidas quando ela chega perto da tela) */
export function CapaDoTexto({ kit, tpl, campos }: { kit: FichaKit; tpl: TplId; campos: Campos }) {
  const ref = useRef<HTMLElement>(null)
  const pronto = useKitPronto(kit, usePerto(ref))
  return (
    <i className="mekcapa" ref={ref}>
      <MiniTipo kit={kit} tpl={tpl} pronto={pronto} campos={campos} larg={352} alto={220} />
    </i>
  )
}

/** A capa de um template: um título; com o mouse em cima, ela passa por alguns dos outros tipos. */
const DESFILE: TplId[] = ['tt', 'nb', 'ls', 'let', 'nc', 'gb']
/** Num que a pessoa fez do zero, o motion dela vem primeiro. */
const DESFILE_DELA: TplId[] = ['lv', 'tt', 'nb', 'ls', 'let', 'nc']
/** Quanto cada tipo fica na capa (s). */
export const TEMPO_CAPA = 2.6
/** tipos = os que ela mostra; viva = grande e em destaque: passa por eles uma vez, sozinha, assim que aparece. */
export function CapaKit({ kit, tipos = kit.livre ? DESFILE_DELA : DESFILE, parada = false, viva = false }: { kit: FichaKit; tipos?: TplId[]; parada?: boolean; viva?: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const im = useImagem()
  const perto = usePerto(cv)
  const pronto = useKitPronto(kit, perto)
  const antes = useRef('')
  useFundo(cv, im, perto && !pronto, antes)
  useEffect(() => {
    if (!pronto || im === undefined || !cv.current) return
    const mesmo = antes.current === kit.id
    antes.current = kit.id
    const Q = quadroMo(false)
    const ms = tipos.map((tpl): Desenhavel => ({ ...exemplo(kit, tpl), dur: TEMPO_CAPA }))
    return ligarMini(
      cv.current,
      (c, t, w, h) => {
        fundoMini(c, im, w, h)
        const i = Math.min(ms.length - 1, Math.floor(t / TEMPO_CAPA))
        moMini(c, ms[i], t - i * TEMPO_CAPA, w, h, false, 0.07)
      },
      moTEstatico(ms[0], Q),
      TEMPO_CAPA * ms.length,
      mesmo,
      viva,
    )
  }, [kit, tipos, pronto, im, viva])
  return (
    <canvas
      ref={cv}
      width={viva ? 640 : 352}
      height={viva ? 400 : 220}
      onMouseEnter={parada ? undefined : (e) => girarMini(e.currentTarget, true)}
      onMouseLeave={parada ? undefined : (e) => girarMini(e.currentTarget, false)}
      aria-hidden="true"
    />
  )
}

/** Algumas das cenas de impacto (as marcadas pela pessoa ou uma amostra), uma depois da outra, com quem fala no vídeo. */
const AMOSTRA_CENAS: CenaId[] = ['xq', 'xm', 'xh', 'xn']
const TEMPO_CENA = 3.4
export function DesfileCenas({ kit, ids }: { kit: FichaKit; ids: readonly CenaId[] }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const im = useImagem()
  const quem = useQuemFala()
  const pe = useVertical()
  const perto = usePerto(cv)
  const pronto = useKitPronto(kit, perto)
  const antes = useRef('')
  const quais = (ids.length ? ids : AMOSTRA_CENAS).slice(0, 5).join()
  useFundo(cv, im, !pronto || !quem, antes)
  useEffect(() => {
    if (!pronto || !quem || im === undefined || !cv.current) return
    const mesmo = antes.current !== ''
    antes.current = kit.id
    const ms = (quais.split(',') as CenaId[]).map((tpl): Desenhavel => ({ tpl, campos: MO_TPL[tpl].demo, dur: TEMPO_CENA, kit, rostos: quem.rostos }))
    return ligarMini(
      cv.current,
      (c, t, w, h) => {
        fundoMini(c, im, w, h)
        const i = Math.min(ms.length - 1, Math.floor(t / TEMPO_CENA))
        moMini(c, ms[i], t - i * TEMPO_CENA, w, h, pe, 0, quem.pinta)
      },
      moTEstatico(ms[0], quadroMo(pe)),
      TEMPO_CENA * ms.length,
      mesmo,
      true,
    )
  }, [kit, quais, pronto, im, quem, pe])
  return <canvas ref={cv} width={pe ? 90 : 208} height={pe ? 160 : 117} onMouseEnter={(e) => girarMini(e.currentTarget, true)} onMouseLeave={(e) => girarMini(e.currentTarget, false)} aria-hidden="true" />
}

/** Um motion do vídeo (ou o rascunho de um), já parado, como ele fica no quadro. */
export function MiniDoVideo({ m, kit: doTemplate, w, h }: { m: Desenhavel; kit: FichaKit; w: number; h: number }) {
  // (o feito do zero leva o desenho com ele: pode já não ser o do template)
  const kit = m.tpl === 'lv' && m.livre ? fichaLivre(m.livre) : doTemplate
  const cv = useRef<HTMLCanvasElement>(null)
  const im = useImagem()
  const pe = useVertical()
  const quem = useQuemFala()
  const { cena, cheia } = MO_TPL[m.tpl]
  const pronto = useKitPronto(kit) && (!cena || !!quem)
  // (antes de aparecer na tela: mudar o tamanho apaga o desenho, e ele não pode piscar)
  useLayoutEffect(() => {
    const el = cv.current
    if (!el || !pronto || im === undefined) return
    const c = el.getContext('2d')!
    c.setTransform(1, 0, 0, 1, 0, 0)
    fundoMini(c, im, w, h)
    const x: Desenhavel = { tpl: m.tpl, campos: m.campos, dur: m.dur, kit, xf: m.xf, tx: m.tx, ...(cena && { rostos: quem?.rostos }) }
    try {
      // (embaixo ficam o nome e a duração: o desenho sobe um pouco; a tela cheia cobre a caixa inteira)
      moMini(c, x, moTEstatico(x, quadroMo(pe)), w, cheia && !cena ? h : Math.max(h * 0.7, h - 36), pe, undefined, quem?.pinta)
    } catch (e) {
      console.error(e)
    }
  }, [m.tpl, m.campos, m.dur, m.xf, m.tx, kit, pronto, im, pe, w, h, cena, cheia, quem])
  return <canvas ref={cv} width={w} height={h} aria-hidden="true" />
}
