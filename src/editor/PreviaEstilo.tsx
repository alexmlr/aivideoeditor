// A demonstração do estilo, em "Editar o vídeo todo com IA": o quadro do vídeo da pessoa com as imagens, os motions e a legenda escolhidos,
// em movimento. Tudo é desenhado aqui, com as mesmas funções da prévia do editor: não usa a IA nem custa.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AmostraEstilo } from './AmostraEstilo'
import { inicioDe, montarDemo } from './demoEstilo'
import type { Visual } from './escolhasIA'
import { alturaLivre, aplicarJeito, encaixe, fontePx, medirLetra, montarLegenda, palavraDaVez, posicionarLegenda, type CaixaPct } from './legendas'
import { useVertical } from './MiniMotion'
import { carregarKit, moBoxTela, moDesenha, moTEstatico, quadroMo } from './motionDesenho'
import { useEditor } from './store'
import './escolhasEdicao.css'

const calma = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const suave = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
/** Os quadros por segundo da demonstração. */
const QPS = 30

interface Props {
  visual: Visual
  /** Um aviso no canto, para quem vê saber que não é o vídeo pronto. */
  exemplo?: string
  /** Chegou ao fim: quem mostra exemplos passa para o próximo. */
  aoRepetir?: () => void
  /** Por cima dela (o botão de assistir). */
  children?: ReactNode
}

export function PreviaEstilo({ visual, exemplo, aoRepetir, children }: Props) {
  const thumb = useEditor((s) => s.fontes[0]?.thumb || null)
  const pe = useVertical()
  const caixa = useRef<HTMLDivElement>(null)
  const rosto = useRef<HTMLDivElement>(null)
  const midia = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const leg = useRef<HTMLDivElement>(null)
  const [tam, setTam] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = caixa.current!
    const ver = new ResizeObserver(() => setTam((a) => (Math.abs(a.w - el.clientWidth) < 1 && Math.abs(a.h - el.clientHeight) < 1 ? a : { w: el.clientWidth, h: el.clientHeight })))
    ver.observe(el)
    return () => ver.disconnect()
  }, [])
  // o visual novo só entra com as fontes dele carregadas: até lá, continua o de antes
  const [v, setV] = useState<Visual | null>(null)
  useEffect(() => {
    let vale = true
    void Promise.all([visual.kit && carregarKit(visual.kit), visual.legenda && medirLetra(visual.legenda)]).finally(() => vale && setV(visual))
    return () => {
      vale = false
    }
  }, [visual])
  const demo = useMemo(() => v && montarDemo(v, pe), [v, pe])

  /** O instante da demonstração, e o que ela mostrava antes de mudar. */
  const rel = useRef({ t: 0, zera: false, antes: null as Visual | null })
  const repetir = useRef(aoRepetir)
  useEffect(() => {
    repetir.current = aoRepetir
  }, [aoRepetir])

  useEffect(() => {
    const cvs = cv.current
    if (!v || !demo || !cvs || !tam.w) return
    const c = cvs.getContext('2d')!
    const Q = quadroMo(pe)
    const r = rel.current
    // o que acabou de mudar aparece logo: um template, no motion; um estilo de imagem, na imagem; o resto, na cena em que está
    const a = r.antes
    if (r.zera || !a || a.motions !== v.motions || a.ritmo !== v.ritmo) r.t = 0
    else if (a.kit !== v.kit || !igual(a.cores, v.cores)) r.t = inicioDe(demo, 'm')
    else if (a.midia !== v.midia || a.video !== v.video) r.t = inicioDe(demo, 'i')
    else if (!igual(a.legenda, v.legenda)) r.t = demo.cenas.find((x) => r.t < x.fim)?.ini ?? 0
    r.zera = false
    r.antes = v

    const el = leg.current!
    if (v.legenda) aplicarJeito(el, v.legenda, 'esleg', true)
    el.replaceChildren()
    let palavra = ''
    let limpo = false

    const pintar = (t: number) => {
      const n = Math.max(0, demo.cenas.findIndex((x) => t < x.fim))
      const { k, ini, fim, motion } = demo.cenas[n]
      const u = (t - ini) / (fim - ini)
      // a pessoa: no ritmo acelerado, cada corte muda o enquadramento; no calmo, um movimento só
      const corte = v.ritmo === 'muitos' ? (n % 2 ? 1.16 : 1) : v.ritmo === 'medida' ? (n % 2 ? 1.07 : 1) : 1 + (0.09 * t) / demo.dur
      rosto.current!.style.transform = 'scale(' + (corte + 0.02 * u).toFixed(4) + ')'
      // a imagem entra e sai numa dissolução curta e nunca fica parada
      const passa = v.ritmo === 'muitos' ? 0.14 : 0.3
      const op = k === 'i' ? Math.min(suave((t - ini) / passa), suave((fim - t) / passa)) : 0
      const m = midia.current!
      m.style.opacity = op.toFixed(3)
      if (op) m.style.transform = v.video ? 'scale(1.22) translateX(' + (6 - 12 * u).toFixed(2) + '%)' : 'scale(' + (1.02 + 0.1 * u).toFixed(4) + ')'
      if (motion || !limpo) {
        c.setTransform(1, 0, 0, 1, 0, 0)
        c.clearRect(0, 0, cvs.width, cvs.height)
        limpo = !motion
        if (motion) {
          c.setTransform(cvs.width / Q.w, 0, 0, cvs.height / Q.h, 0, 0)
          moDesenha(c, motion, t - ini - 0.05, Q)
        }
      }
      if (!v.legenda) return
      const b = demo.blocos.find((x) => t >= x.s - 0.03 && t < x.e)
      const i = b ? palavraDaVez(b, t) : -1
      const agora = b ? b.s + '|' + i : ''
      if (agora === palavra) return
      palavra = agora
      if (!b) return el.replaceChildren()
      const q = motion && moBoxTela(motion, Q)
      const livre: CaixaPct[] = q ? [{ x0: (q.x0 / Q.w) * 100, y0: (q.y0 / Q.h) * 100, x1: (q.x1 / Q.w) * 100, y1: (q.y1 / Q.h) * 100 }] : []
      montarLegenda(el, b.l, i, v.legenda.estilo)
      const fonte = fontePx(v.legenda, tam.w, tam.h)
      el.style.fontSize = fonte.toFixed(1) + 'px'
      const cabe = encaixe(el, v.legenda, tam.w)
      if (cabe < 1) el.style.fontSize = (fonte * cabe).toFixed(1) + 'px'
      posicionarLegenda(el, v.legenda.x, alturaLivre(v.legenda, pe, livre))
    }
    if (calma()) {
      // parada, já com o motion e a legenda no lugar
      const m = demo.cenas.find((x) => x.motion) ?? demo.cenas[0]
      pintar(m.ini + (m.motion ? Math.min(moTEstatico(m.motion, Q) + 0.1, m.fim - m.ini - 0.1) : (m.fim - m.ini) / 2))
      return
    }
    let raf = 0
    let antes = 0
    const laco = (agora: number) => {
      raf = requestAnimationFrame(laco)
      const passou = agora - antes
      if (antes && passou < 1000 / QPS - 4) return
      antes = agora
      // (a aba voltou de trás das outras: segue de onde estava)
      r.t += Math.min(0.1, passou / 1000)
      if (r.t >= demo.dur) {
        r.t = 0
        r.zera = true
        repetir.current?.()
      }
      try {
        pintar(r.t)
      } catch (e) {
        cancelAnimationFrame(raf)
        console.error(e)
      }
    }
    raf = requestAnimationFrame(laco)
    return () => cancelAnimationFrame(raf)
  }, [v, demo, pe, tam])

  const dpr = Math.min(2, window.devicePixelRatio || 1)
  return (
    <div className={'esprevia' + (pe ? ' pe' : '')} aria-hidden={children ? undefined : true}>
      {thumb && <img className="esluz" src={thumb} alt="" draggable={false} />}
      <div className="esquadro" ref={caixa}>
        <div className="esrosto" ref={rosto}>
          {thumb ? <img src={thumb} alt="" draggable={false} /> : <Silhueta />}
        </div>
        <div className="esmidia" ref={midia}>
          {v?.midia && <AmostraEstilo id={v.midia} />}
        </div>
        <canvas ref={cv} width={Math.round(tam.w * dpr)} height={Math.round(tam.h * dpr)} />
        <div ref={leg} className="esleg" />
        {exemplo && <small className="esexemplo">{exemplo}</small>}
        {children}
      </div>
    </div>
  )
}

/** Sem o quadro do vídeo: alguém falando para a câmera. */
const Silhueta = () => (
  <svg viewBox="0 0 160 160" preserveAspectRatio="xMidYMax slice">
    <defs>
      <linearGradient id="es-fundo" x2=".6" y2="1">
        <stop stopColor="#3b4a78" />
        <stop offset="1" stopColor="#1a1d33" />
      </linearGradient>
      <linearGradient id="es-gente" x2="0" y2="1">
        <stop stopColor="#8f9ccf" />
        <stop offset="1" stopColor="#5a67a3" />
      </linearGradient>
    </defs>
    <path d="M0 0h160v160H0z" fill="url(#es-fundo)" />
    <circle cx="80" cy="66" r="25" fill="url(#es-gente)" />
    <path d="M28 160c0-34 22-58 52-58s52 24 52 58z" fill="url(#es-gente)" />
  </svg>
)
