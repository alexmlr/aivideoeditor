// Os desenhos pequenos dos motions: a miniatura de um tipo dentro de um template, a capa de um template e a de um motion do vídeo.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { FichaKit } from '../core/kits'
import { MO_TPL, type Campos, type TplId } from '../core/motion'
import { fundoMini, girarMini, imagemDe, ligarMini } from './miniaturas'
import { carregarKit, moMini, moTEstatico, quadroMo, type Desenhavel } from './motionDesenho'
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
function useFundo(cv: RefObject<HTMLCanvasElement | null>, im: HTMLImageElement | null | undefined, falta: boolean, antes: RefObject<string>) {
  useEffect(() => {
    // (trocando de template, o desenho de antes fica até o novo chegar)
    if (falta && !antes.current && im !== undefined && cv.current) fundoMini(cv.current.getContext('2d')!, im, cv.current.width, cv.current.height)
  }, [cv, im, falta, antes])
}

/** Um tipo de motion no visual do template, com o texto de exemplo ou com o da pessoa (campos). alto = a altura, para 320 de largura. */
export function MiniTipo({ kit, tpl, pronto, campos = MO_TPL[tpl].demo, alto = 240 }: { kit: FichaKit; tpl: TplId; pronto: boolean; campos?: Campos; alto?: number }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const im = useImagem()
  const pe = useVertical()
  const antes = useRef('')
  useFundo(cv, im, !pronto, antes)
  useEffect(() => {
    if (!pronto || im === undefined || !cv.current) return
    const mesmo = antes.current === kit.id + tpl
    antes.current = kit.id + tpl
    const m: Desenhavel = { tpl, campos, dur: MO_TPL[tpl].dur, kit }
    return ligarMini(
      cv.current,
      (c, t, w, h) => {
        fundoMini(c, im, w, h)
        moMini(c, m, t, w, h, pe)
      },
      moTEstatico(m, quadroMo(pe)),
      m.dur,
      mesmo,
    )
  }, [kit, tpl, campos, pronto, im, pe])
  return <canvas ref={cv} width={320} height={alto} onMouseEnter={(e) => girarMini(e.currentTarget, true)} onMouseLeave={(e) => girarMini(e.currentTarget, false)} aria-hidden="true" />
}

/** A capa de um template: um título; com o mouse em cima, ela passa por alguns dos outros tipos. */
const DESFILE: TplId[] = ['tt', 'nb', 'ls', 'let', 'nc', 'gb']
/** viva = grande e em destaque: mostra todos eles uma vez, sozinha, assim que aparece. */
export function CapaKit({ kit, parada = false, viva = false }: { kit: FichaKit; parada?: boolean; viva?: boolean }) {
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
    const ms = DESFILE.map((tpl): Desenhavel => ({ tpl, campos: MO_TPL[tpl].demo, dur: 2.6, kit }))
    return ligarMini(
      cv.current,
      (c, t, w, h) => {
        fundoMini(c, im, w, h)
        const i = Math.min(ms.length - 1, Math.floor(t / 2.6))
        moMini(c, ms[i], t - i * 2.6, w, h, false, 0.07)
      },
      moTEstatico(ms[0], Q),
      2.6 * ms.length,
      mesmo,
      viva,
    )
  }, [kit, pronto, im, viva])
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

/** Um motion do vídeo (ou o rascunho de um), já parado, como ele fica no quadro. */
export function MiniDoVideo({ m, kit, w, h }: { m: Desenhavel; kit: FichaKit; w: number; h: number }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const im = useImagem()
  const pe = useVertical()
  const pronto = useKitPronto(kit)
  // (antes de aparecer na tela: mudar o tamanho apaga o desenho, e ele não pode piscar)
  useLayoutEffect(() => {
    const el = cv.current
    if (!el || !pronto || im === undefined) return
    const c = el.getContext('2d')!
    c.setTransform(1, 0, 0, 1, 0, 0)
    fundoMini(c, im, w, h)
    const x: Desenhavel = { tpl: m.tpl, campos: m.campos, dur: m.dur, kit, xf: m.xf, tx: m.tx }
    try {
      // (embaixo ficam o nome e a duração: o desenho sobe um pouco; a tela cheia cobre a caixa inteira)
      moMini(c, x, moTEstatico(x, quadroMo(pe)), w, MO_TPL[m.tpl].cheia ? h : Math.max(h * 0.7, h - 36), pe)
    } catch (e) {
      console.error(e)
    }
  }, [m.tpl, m.campos, m.dur, m.xf, m.tx, kit, pronto, im, pe, w, h])
  return <canvas ref={cv} width={w} height={h} aria-hidden="true" />
}
