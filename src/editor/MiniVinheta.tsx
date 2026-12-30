// A abertura (ou o encerramento) desenhada num quadro pequeno: os cartões dos modelos, a amostra grande do painel e as passagens.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { ModeloVinheta, Vinheta } from '../core/vinheta'
import { ehVertical, useEditor } from './store'
import { desenharModelo, fontesDoModelo, instanteBom } from './vinhetaDesenho'
import { imagensDo } from './vinhetaPrevia'

/** Quanto a amostra espera, pronta, antes de recomeçar (s). */
const RESPIRO = 1.3
/** Quadros por segundo da amostra: bastam estes. */
const PASSO_MS = 31
/** Escrevendo o texto, a amostra fica parada no ponto em que ele aparece inteiro (ms). */
const ESPERA_TEXTO = 1300

// ---------- a fila dos cartões da galeria: um pouco a cada quadro da tela, para ela abrir sem travar ----------
const fila = new Set<() => void>()
/** Quanto de cada quadro da tela os cartões podem tomar (ms). */
const VEZ = 7
let raf = 0
function andar() {
  raf = 0
  const t0 = performance.now()
  for (const f of fila) {
    fila.delete(f)
    f()
    if (performance.now() - t0 > VEZ) break
  }
  if (fila.size) raf = requestAnimationFrame(andar)
}
function naFila(f: () => void) {
  fila.add(f)
  raf ||= requestAnimationFrame(andar)
  return () => void fila.delete(f)
}
/** O cartão está à vista (ou quase: o que vai aparecer ao rolar já fica pronto). */
function useVisto(ref: RefObject<HTMLElement | null>, so: boolean): boolean {
  const [visto, setVisto] = useState(!so)
  useEffect(() => {
    if (!so || !ref.current) return
    const io = new IntersectionObserver((es) => setVisto(es[es.length - 1].isIntersecting), { rootMargin: '160px', scrollMargin: '160px' } as IntersectionObserverInit)
    io.observe(ref.current)
    return () => io.disconnect()
  }, [ref, so])
  return visto
}

let conta = 0
/** As fontes e as imagens do modelo chegam depois do primeiro desenho: o número muda, e quem depende dele se refaz. */
function useChegadas(modelo: ModeloVinheta, visto = true): number {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!visto) return
    let vivo = true
    const chegou = () => vivo && setN((x) => x + 1)
    void fontesDoModelo(modelo).then(chegou)
    const ims = Object.values(imagensDo({ modelo })).filter((im): im is HTMLImageElement => !!im && !im.complete)
    ims.forEach((im) => im.addEventListener('load', chegou))
    return () => {
      vivo = false
      ims.forEach((im) => im.removeEventListener('load', chegou))
    }
  }, [modelo.id, modelo.arte?.kit, modelo.logo, modelo.foto, visto]) // eslint-disable-line react-hooks/exhaustive-deps
  return n
}

interface PropsMini {
  modelo: ModeloVinheta
  dur: number
  anda?: boolean
  /** Um entre muitos: espera estar à vista e a vez dele. */
  naGaleria?: boolean
  /** O instante que aparece com ele parado (s). */
  quando?: number
}
/** Um modelo: parado num instante em que tudo já entrou (ou em `quando`) ou, com `anda`, em loop. */
export function MiniVinheta({ modelo, dur, anda, naGaleria = false, quando }: PropsMini) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [tam, setTam] = useState<[number, number]>([0, 0])
  const visto = useVisto(ref, naGaleria)
  const chegadas = useChegadas(modelo, visto)
  /** O que está desenhado, parado: voltar à vista não desenha de novo. */
  const feito = useRef('')
  const versoes = useRef(new WeakMap<ModeloVinheta, number>())
  // o relógio da amostra segue de um texto para o outro (recomeçar a cada letra não deixaria ler o que se escreve)
  const relogio = useRef({ ini: 0, segura: 0, id: '', texto: '' })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const mede = () => {
      const k = Math.min(2, devicePixelRatio || 1)
      setTam([Math.round(el.clientWidth * k), Math.round(el.clientHeight * k)])
    }
    mede()
    const ro = new ResizeObserver(mede)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const cv = ref.current
    if (!cv || !visto || !tam[0] || !tam[1]) return
    if (!versoes.current.has(modelo)) versoes.current.set(modelo, ++conta)
    const chave = [versoes.current.get(modelo), tam, dur, chegadas, quando].join()
    if (!anda && feito.current === chave) return
    if (cv.width !== tam[0]) cv.width = tam[0]
    if (cv.height !== tam[1]) cv.height = tam[1]
    // (desenha fora da página e copia, como na prévia: ver vinhetaPrevia.ts)
    const folha = document.createElement('canvas')
    ;[folha.width, folha.height] = tam
    const c = folha.getContext('2d')!
    const tela = cv.getContext('2d')!
    const img = imagensDo({ modelo })
    const pinta = (t: number) => {
      desenharModelo(c, folha.width, folha.height, t, dur, modelo, img)
      tela.drawImage(folha, 0, 0)
    }
    const bom = instanteBom(modelo, dur)
    if (!anda) {
      relogio.current.id = ''
      const parado = () => {
        pinta(quando ?? bom)
        feito.current = chave
      }
      return naGaleria ? naFila(parado) : parado()
    }
    feito.current = ''
    const agora = performance.now()
    const r = relogio.current
    const texto = modelo.titulo + '\n' + modelo.sub
    if (r.id !== modelo.id) relogio.current = { ini: agora, segura: 0, id: modelo.id, texto }
    else if (r.texto !== texto) relogio.current = { ...r, segura: agora + ESPERA_TEXTO, texto }
    let raf = 0
    let ult = 0
    const laco = (now: number) => {
      raf = requestAnimationFrame(laco)
      if (now - ult < PASSO_MS) return
      ult = now
      const q = relogio.current
      if (now < q.segura) return pinta(bom)
      if (q.segura) {
        // solta de onde o texto está inteiro
        q.ini = now - bom * 1000
        q.segura = 0
      }
      pinta(Math.min(dur, Math.max(0, (now - q.ini) / 1000) % (dur + RESPIRO)))
    }
    laco(agora)
    return () => cancelAnimationFrame(raf)
  }, [modelo, dur, anda, tam, chegadas, visto, naGaleria, quando])
  return <canvas ref={ref} aria-hidden="true" />
}

/** Um quadro da vinheta como endereço de imagem (as amostras das passagens). */
export function useQuadroVinheta(v: Vinheta): string | null {
  const vert = useEditor((s) => ehVertical(s.fontes))
  const { modelo, midia, dur } = v
  const chegadas = useChegadas(modelo)
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (midia) return setSrc(midia.thumb || midia.url)
    // (escrevendo o título, ele muda a cada letra: espera um instante)
    const h = setTimeout(() => {
      const cv = document.createElement('canvas')
      ;[cv.width, cv.height] = vert ? [180, 320] : [320, 180]
      desenharModelo(cv.getContext('2d')!, cv.width, cv.height, instanteBom(modelo, dur), dur, modelo, imagensDo({ modelo }))
      setSrc(cv.toDataURL('image/jpeg', 0.85))
    }, 120)
    return () => clearTimeout(h)
  }, [modelo, midia, dur, vert, chegadas])
  return src
}
