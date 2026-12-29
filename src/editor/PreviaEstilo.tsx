// A demonstração do estilo, em "Editar o vídeo todo com Zivo IA": o quadro do vídeo da pessoa com as mídias, os motions e a legenda escolhidos,
// em movimento. Tudo é desenhado aqui, com as mesmas funções da prévia do editor: não usa a IA nem custa.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AmostraEstilo } from './AmostraEstilo'
import { CenaGravada } from './CenaGravada'
import { inicioDe, montarDemo, temMidia } from './demoEstilo'
import type { Visual } from './escolhasIA'
import { alturaLivre, aplicarJeito, encaixe, fontePx, medirLetra, montarLegenda, palavraDaVez, posicionarLegenda } from './legendas'
import { useVertical } from './MiniMotion'
import { carregarKit, moDesenha, moTEstatico, quadroMo } from './motionDesenho'
import { caixaDoMotion } from './motionPrevia'
import { carregarPool, usePool } from './pool'
import { useQuemFala } from './quemFala'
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
  // (no momento de impacto, a pessoa entra na cena: ele precisa saber onde está o rosto dela)
  const quem = useQuemFala()
  const demo = useMemo(() => {
    const d = v && montarDemo(v, pe)
    return d && { ...d, cenas: d.cenas.map((x) => (x.k === 'x' && x.motion ? { ...x, motion: { ...x.motion, rostos: quem?.rostos } } : x)) }
  }, [v, pe, quem])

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
    if (r.zera || !a) r.t = 0
    else if (a.motions !== v.motions || a.ritmo !== v.ritmo || a.cobre !== v.cobre) r.t = v.cobre ? inicioDe(demo, 'midia') : 0
    else if (a.impacto !== v.impacto) r.t = inicioDe(demo, 'impacto')
    else if (a.kit !== v.kit || !igual(a.cores, v.cores)) r.t = inicioDe(demo, 'motion')
    else if (a.midia !== v.midia || a.video !== v.video || !igual(a.minhas, v.minhas)) r.t = inicioDe(demo, 'midia')
    else if (!igual(a.legenda, v.legenda)) r.t = demo.cenas.find((x) => r.t < x.fim)?.ini ?? 0
    r.zera = false
    r.antes = v

    const el = leg.current!
    if (v.legenda) aplicarJeito(el, v.legenda, 'esleg', true)
    el.replaceChildren()
    let palavra = ''
    let limpo = false
    let vista = ''

    const pintar = (t: number) => {
      const n = Math.max(0, demo.cenas.findIndex((x) => t < x.fim))
      const { ini, fim, motion, k } = demo.cenas[n]
      const u = (t - ini) / (fim - ini)
      // a pessoa: no ritmo acelerado, cada corte muda o enquadramento; no calmo, um movimento só
      const corte = k === 'x' ? 1 : v.ritmo === 'muitos' ? (n % 2 ? 1.16 : 1) : v.ritmo === 'medida' ? (n % 2 ? 1.07 : 1) : 1 + (0.09 * t) / demo.dur
      rosto.current!.style.transform = 'scale(' + (corte + (k === 'x' ? 0 : 0.02 * u)).toFixed(4) + ')'
      // a mídia entra e sai numa dissolução curta (de uma para outra, num corte) e nunca fica parada
      const passa = v.ritmo === 'muitos' ? 0.14 : 0.3
      const [antes, depois] = [demo.cenas[n - 1], demo.cenas[n + 1]].map(temMidia)
      const op = temMidia(demo.cenas[n]) ? Math.min(antes ? 1 : suave((t - ini) / passa), depois ? 1 : suave((fim - t) / passa)) : 0
      const m = midia.current!
      m.style.opacity = op.toFixed(3)
      // (uma mídia em cada cena; as da pessoa podem chegar depois)
      if (vista !== n + '|' + m.childElementCount) {
        vista = n + '|' + m.childElementCount
        const vez = demo.cenas.slice(0, n).filter(temMidia).length
        for (const [i, x] of [...m.children].entries()) (x as HTMLElement).style.visibility = i === vez % m.childElementCount ? '' : 'hidden'
      }
      if (op) m.style.transform = v.cena ? '' : v.video && !v.minhas.length ? 'scale(1.22) translateX(' + (6 - 12 * u).toFixed(2) + '%)' : 'scale(' + (1.02 + 0.1 * u).toFixed(4) + ')'
      if (motion || !limpo) {
        c.setTransform(1, 0, 0, 1, 0, 0)
        c.clearRect(0, 0, cvs.width, cvs.height)
        limpo = !motion
        if (motion) {
          c.setTransform(cvs.width / Q.w, 0, 0, cvs.height / Q.h, 0, 0)
          moDesenha(c, motion, t - ini - 0.05, Q, false, k === 'x' ? quem?.pinta : undefined)
        }
      }
      if (!v.legenda) return
      const b = demo.blocos.find((x) => t >= x.s - 0.03 && t < x.e)
      const i = b ? palavraDaVez(b, t) : -1
      const agora = b ? b.s + '|' + i : ''
      if (agora === palavra) return
      palavra = agora
      if (!b) return el.replaceChildren()
      montarLegenda(el, b.l, i, v.legenda.estilo)
      const fonte = fontePx(v.legenda, tam.w, tam.h)
      el.style.fontSize = fonte.toFixed(1) + 'px'
      const cabe = encaixe(el, v.legenda, tam.w)
      if (cabe < 1) el.style.fontSize = (fonte * cabe).toFixed(1) + 'px'
      posicionarLegenda(el, v.legenda.x, alturaLivre(v.legenda, pe, motion ? [caixaDoMotion(motion, Q)] : []))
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
  }, [v, demo, pe, tam, quem])

  const dpr = Math.min(2, window.devicePixelRatio || 1)
  return (
    <div className={'esprevia' + (pe ? ' pe' : '')} aria-hidden={children ? undefined : true}>
      {thumb && <img className="esluz" src={thumb} alt="" draggable={false} />}
      <div className="esquadro" ref={caixa}>
        <div className="esrosto" ref={rosto}>
          {thumb ? <img src={thumb} alt="" draggable={false} /> : <Silhueta />}
        </div>
        <div className="esmidia" ref={midia}>
          {v && <Midias v={v} />}
        </div>
        <canvas ref={cv} width={Math.round(tam.w * dpr)} height={Math.round(tam.h * dpr)} />
        <div ref={leg} className="esleg" />
        {exemplo && <small className="esexemplo">{exemplo}</small>}
        {children}
      </div>
    </div>
  )
}

/** As que aparecem, uma por cena: as da pessoa, a gravação que o tipo de vídeo pede e o estilo das criadas com IA. */
function Midias({ v }: { v: Visual }) {
  const midias = usePool((s) => s.midias)
  const dela = v.minhas.length > 0
  useEffect(() => {
    if (dela) void carregarPool()
  }, [dela])
  // (a mesma mídia enviada duas vezes aparece uma só)
  const fotos = [...new Set(v.minhas.flatMap((id) => midias.find((m) => m.id === id)?.thumb || []))].slice(0, v.midia ? 1 : 4)
  return (
    <>
      {fotos.map((f) => (
        <img key={f} src={f} alt="" draggable={false} />
      ))}
      {v.cena ? <CenaGravada k={v.cena} /> : v.midia && <AmostraEstilo id={v.midia} />}
    </>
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
