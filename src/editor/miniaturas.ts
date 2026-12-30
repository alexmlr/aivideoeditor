// As miniaturas animadas dos motions e dos templates. Todas andam num laço só, e cada uma se mexe apenas na hora em que entra na tela
// e com o mouse em cima: com dezenas delas abertas, a página continua leve.
import { semMovimento } from './preferencias'

/** Desenha a miniatura w × h no instante t (s). */
export type Pinta = (c: CanvasRenderingContext2D, t: number, w: number, h: number) => void
interface Mini {
  cv: HTMLCanvasElement
  pinta: Pinta
  /** Onde ela para depois de entrar. */
  parada: number
  /** A volta inteira, com o mouse em cima. */
  dur: number
  atraso: number
  ini: number
  /** Só mudou de cor: aparece já parada, sem entrar de novo. */
  direto: boolean
  /** Ao aparecer na tela, dá uma volta inteira sozinha antes de parar. */
  volta: boolean
  modo: 'espera' | 'entra' | 'gira' | 'volta' | 'quieta'
}

const andando = new Set<Mini>()
const porCanvas = new WeakMap<Element, Mini>()
let raf = 0
let ult = 0
const calma = () => semMovimento()

function pintar(m: Mini, t: number) {
  const c = m.cv.getContext('2d')!
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.globalAlpha = 1
  c.clearRect(0, 0, m.cv.width, m.cv.height)
  try {
    m.pinta(c, t, m.cv.width, m.cv.height)
  } catch (e) {
    console.error(e)
  }
}
/** Quanto de cada quadro os desenhos podem ocupar (ms): com muitos entrando juntos, eles se revezam e a rolagem segue lisa. */
const FOLGA = 9
function laco(agora: number) {
  raf = andando.size ? requestAnimationFrame(laco) : 0
  if (agora - ult < 30) return
  ult = agora
  const ini = performance.now()
  for (const m of [...andando]) {
    const t = (agora - m.ini) / 1000 - m.atraso
    if (t < 0) continue
    // quem foi desenhado agora vai para o fim da fila
    andando.delete(m)
    if ((m.modo === 'entra' && t >= m.parada) || (m.modo === 'volta' && t >= m.dur)) parar(m)
    else {
      andando.add(m)
      pintar(m, m.modo === 'gira' ? t % (m.dur + 0.35) : t)
    }
    if (performance.now() - ini > FOLGA) break
  }
}
function andar(m: Mini, modo: 'entra' | 'gira' | 'volta', atraso: number) {
  m.modo = modo
  m.atraso = atraso
  m.ini = performance.now()
  andando.add(m)
  if (!raf) raf = requestAnimationFrame(laco)
}
function parar(m: Mini) {
  m.modo = 'quieta'
  andando.delete(m)
  pintar(m, m.parada)
}

let vigia: IntersectionObserver | null = null
const vigiar = () =>
  (vigia ??= new IntersectionObserver((es) => {
    let fila = 0
    for (const e of es) {
      const m = porCanvas.get(e.target)
      if (!m) continue
      if (!e.isIntersecting) {
        // saiu da tela: para (e, se nem chegou a entrar, espera a próxima vez)
        if (m.modo !== 'espera' && m.modo !== 'quieta') parar(m)
      } else if (m.modo === 'espera') {
        if (m.direto || calma()) parar(m)
        else andar(m, m.volta ? 'volta' : 'entra', 0.05 * fila++)
      }
    }
  }))

/** Liga uma miniatura: ela entra quando aparece na tela (com volta, mostra tudo uma vez) e fica parada. Devolve como desligar. */
export function ligarMini(cv: HTMLCanvasElement, pinta: Pinta, parada: number, dur: number, direto = false, volta = false): () => void {
  const m: Mini = { cv, pinta, parada, dur, atraso: 0, ini: 0, direto, volta, modo: 'espera' }
  porCanvas.set(cv, m)
  const v = vigiar()
  v.observe(cv)
  return () => {
    v.unobserve(cv)
    andando.delete(m)
    porCanvas.delete(cv)
  }
}
/** O mouse em cima faz ela rodar do começo ao fim, sem parar; fora, ela volta a ficar parada. */
export function girarMini(cv: HTMLCanvasElement | null, on: boolean) {
  const m = cv && porCanvas.get(cv)
  if (!m || m.modo === 'espera' || calma()) return
  if (on) andar(m, 'gira', 0)
  else if (m.modo === 'gira') parar(m)
}

// ---------- o vídeo por trás ----------
const imagens = new Map<string, Promise<HTMLImageElement | null>>()
/** A imagem do vídeo (null se ela não abrir). */
export function imagemDe(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null)
  let p = imagens.get(src)
  if (!p) {
    p = new Promise((ok) => {
      const im = new Image()
      im.onload = () => ok(im)
      im.onerror = () => ok(null)
      im.src = src
    })
    if (imagens.size > 6) imagens.clear()
    imagens.set(src, p)
  }
  return p
}
const fundos = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>()
/** O fundo das miniaturas: o vídeo desfocado e escuro (sem vídeo, um degradê), para o motion aparecer. */
export function fundoMini(c: CanvasRenderingContext2D, im: HTMLImageElement | null, w: number, h: number) {
  if (!im) {
    const g = c.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, '#39425c')
    g.addColorStop(1, '#161a26')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    return
  }
  let de = fundos.get(im)
  if (!de) fundos.set(im, (de = new Map()))
  const chave = w + 'x' + h
  let cv = de.get(chave)
  if (!cv) {
    // pequeno e ampliado de volta: desfoca sem custo
    const p = document.createElement('canvas')
    p.width = 18
    p.height = Math.max(8, Math.round((18 * h) / w))
    const k = Math.max(p.width / im.width, p.height / im.height)
    const g = p.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    g.drawImage(im, (p.width - im.width * k) / 2, (p.height - im.height * k) / 2, im.width * k, im.height * k)
    cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const f = cv.getContext('2d')!
    f.imageSmoothingQuality = 'high'
    f.drawImage(p, -w * 0.06, -h * 0.06, w * 1.12, h * 1.12)
    f.fillStyle = 'rgba(18,21,32,.42)'
    f.fillRect(0, 0, w, h)
    de.set(chave, cv)
  }
  c.drawImage(cv, 0, 0)
}
