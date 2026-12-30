// O desenho dos efeitos do vídeo base que mudam ou cobrem a imagem (a lista é de core/efeitosVideo.ts). É um só para a prévia, os cartões do painel, o MP4
// e os clipes tratados do projeto do Premiere: tudo sai do instante, sem sorte de verdade, e o mesmo instante dá sempre o mesmo quadro. As medidas
// são em `u` (1/1080 do lado menor), para sair igual numa prévia pequena e no Full HD.
// Nenhum efeito pisca: o Flash é um clarão só por bloco, e o Glitch treme sem mudar a luz (imagem que pisca faz mal a quem tem epilepsia).
import { centroDe, forcaFx, poseDosEfeitos, type MomentoFx, type PoseCamera } from '../core/efeitosVideo'

type G = CanvasRenderingContext2D
type Tela = HTMLCanvasElement
/** Sobe quando o desenho muda: os clipes tratados que já estão na pasta do projeto são feitos de novo. */
export const VERSAO_FX = 1

/** Uma "sorte" que é sempre a mesma para o mesmo número (0 a 1). */
const acaso = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
const entre = (n: number, a: number, b: number) => a + (b - a) * acaso(n)
const cl = (x: number) => Math.max(0, Math.min(1, x))
const macio = (p: number) => p * p * (3 - 2 * p)
const solta = (p: number) => 1 - (1 - p) ** 4

const novaTela = (w: number, h: number): Tela => Object.assign(document.createElement('canvas'), { width: w, height: h })
/** A tela pronta para desenhar: sem nada do que ficou do desenho anterior. */
function limpo(t: Tela): G {
  const g = t.getContext('2d', { alpha: false }) as G
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
  g.filter = 'none'
  g.imageSmoothingEnabled = true
  return g
}

const GRAO = 256
let grao: Tela | null = null
/** Um ladrilho de grão de filme: pontos claros e escuros em volta do cinza do meio. */
function ladrilho(): Tela {
  if (grao) return grao
  grao = novaTela(GRAO, GRAO)
  const g = grao.getContext('2d')!
  const im = g.createImageData(GRAO, GRAO)
  let s = 20261229
  const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < im.data.length; i += 4) {
    im.data[i] = im.data[i + 1] = im.data[i + 2] = 128 + (r() + r() + r() - 1.5) * 96
    im.data[i + 3] = 255
  }
  g.putImageData(im, 0, 0)
  return grao
}
const bolinhas = new Map<string, Tela>()
/** Um ponto de luz fora de foco: um disco macio com a beirada mais clara. */
function bolinha(cor: string): Tela {
  const ja = bolinhas.get(cor)
  if (ja) return ja
  const t = novaTela(128, 128)
  const g = t.getContext('2d')!
  const k = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [p, a] of [[0, 0.42], [0.62, 0.5], [0.8, 0.78], [0.9, 0.5], [1, 0]]) k.addColorStop(p, `rgba(${cor},${a})`)
  g.fillStyle = k
  g.fillRect(0, 0, 128, 128)
  bolinhas.set(cor, t)
  return t
}

/** O que cada efeito recebe para desenhar. */
interface Obra {
  W: number
  H: number
  u: number
  t: number
  dur: number
  x: number
  /** A força. */
  f: number
  /** O que fica o bloco todo entra e sai macio, a não ser que continue no bloco vizinho (0 a 1). */
  v: number
  entra: number
  sai: number
  centro: [number, number]
  /** Refaz a imagem: desenha em `g` a partir da que está pronta até aqui. */
  passo: (fn: (g: G, de: Tela) => void) => void
  /** Desenha por cima da imagem. */
  topo: () => G
  /** Uma tela de rascunho. */
  rascunho: () => G
}

/** A imagem borrada, um pouco maior que o quadro: a beirada do borrão fica fora dele. */
function borrada(g: G, de: Tela, W: number, H: number, r: number, mais = '') {
  g.filter = `blur(${r.toFixed(2)}px)${mais}`
  g.drawImage(de, -2 * r, (-2 * r * H) / W, W + 4 * r, H + (4 * r * H) / W)
  g.filter = 'none'
}
/** O grão por cima da imagem. (Ponto maior e poucas trocas por segundo: grão fino que muda a cada quadro triplica o tamanho do arquivo.) */
function granular(g: G, W: number, H: number, op: number, q: number, u: number) {
  const p = g.createPattern(ladrilho(), 'repeat')!
  const z = Math.max(0.8, 2.2 * u)
  p.setTransform(new DOMMatrix([z, 0, 0, z, -acaso(q) * GRAO * z, -acaso(q + 0.5) * GRAO * z]))
  g.save()
  g.globalCompositeOperation = 'overlay'
  g.globalAlpha = op
  g.fillStyle = p
  g.fillRect(0, 0, W, H)
  g.restore()
}
function vinheta(g: G, W: number, H: number, op: number) {
  g.save()
  g.translate(W / 2, H / 2)
  g.scale(W / 2, H / 2)
  const k = g.createRadialGradient(0, 0, 0.5, 0, 0, 1.42)
  k.addColorStop(0, 'rgba(0,0,0,0)')
  k.addColorStop(0.5, `rgba(0,0,0,${op * 0.36})`)
  k.addColorStop(1, `rgba(0,0,0,${op})`)
  g.fillStyle = k
  g.fillRect(-1, -1, 2, 2)
  g.restore()
}
/** O vermelho, o verde e o azul em lugares um pouco diferentes: z = quanto um cresce mais que o outro, dx = quanto cada um anda (px). */
function separar({ passo, rascunho, W, H }: Obra, z: number, dx: number) {
  passo((g, de) => {
    g.fillStyle = '#000'
    g.fillRect(0, 0, W, H)
    const p = rascunho()
    // (cada cor cobre o quadro todo, mesmo fora do lugar)
    const e0 = 1 + (2 * Math.abs(dx)) / W
    for (const [cor, k] of [['#f00', 1], ['#0f0', 0], ['#00f', -1]] as const) {
      p.globalCompositeOperation = 'source-over'
      p.drawImage(de, 0, 0)
      p.globalCompositeOperation = 'multiply'
      p.fillStyle = cor
      p.fillRect(0, 0, W, H)
      const e = e0 + z * (1 + k)
      g.globalCompositeOperation = 'lighter'
      g.drawImage(p.canvas, (W - W * e) / 2 + k * dx, (H - H * e) / 2, W * e, H * e)
    }
  })
}
/** Uma faixa da imagem fora do lugar: o que sai de um lado volta do outro. */
function faixa(g: G, de: Tela, W: number, y: number, h: number, d: number) {
  if (h <= 0) return
  g.drawImage(de, 0, y, W, h, d, y, W, h)
  g.drawImage(de, 0, y, W, h, d - Math.sign(d) * W, y, W, h)
}
const relogio = (x: number) => {
  const q = Math.floor(x * 30 + 1e-6)
  return [q / 108000, (q / 1800) % 60, (q / 30) % 60, q % 30].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':')
}

/** Na ordem em que entram na imagem: primeiro o que a refaz, por último o que fica por cima dela. */
const DESENHOS: [string, (o: Obra) => void][] = [
  ['foco', ({ t, f, u, W, H, passo }) => {
    const r = (10 + 50 * f) * u * (1 - macio(cl(t / (0.4 + 0.7 * f))))
    if (r < 0.4) return
    passo((g, de) => {
      g.drawImage(de, 0, 0)
      borrada(g, de, W, H, r)
    })
  }],
  ['pixel', ({ t, f, u, W, H, passo, rascunho }) => {
    const d = 0.5 + 0.8 * f
    // cinco tamanhos, cada um a metade do anterior
    const lado = (40 + 110 * f) * u * 2 ** -Math.floor((t / d) * 5)
    if (t >= d || lado < 1.5) return
    const [w, h] = [Math.max(2, Math.round(W / lado)), Math.max(2, Math.round(H / lado))]
    passo((g, de) => {
      const p = rascunho()
      p.imageSmoothingQuality = 'high'
      p.drawImage(de, 0, 0, w, h)
      g.imageSmoothingEnabled = false
      g.drawImage(p.canvas, 0, 0, w, h, 0, 0, W, H)
    })
  }],
  ['trio', ({ f, u, W, H, centro, entra, passo }) => passo((g, de) => {
    const deitado = W >= H
    const [w, h] = deitado ? [W / 3, H] : [W, H / 3]
    const [x, y] = [Math.max(0, Math.min(W - w, centro[0] * W - w / 2)), Math.max(0, Math.min(H - h, centro[1] * H - h / 2))]
    // as de fora entram uma de cada lado, por cima da imagem inteira
    g.drawImage(de, 0, 0)
    g.drawImage(de, x, y, w, h, deitado ? w : 0, deitado ? 0 : h, w, h)
    const falta = 1 - solta(entra)
    g.filter = `brightness(${1 - 0.5 * f}) saturate(${1 - 0.75 * f})`
    for (const k of [0, 2]) g.drawImage(de, x, y, w, h, deitado ? k * w : (k - 1) * falta * W, deitado ? (k - 1) * falta * H : k * h, w, h)
    g.filter = 'none'
    g.fillStyle = '#000'
    const fio = 5 * u
    for (const k of [1, 2]) {
      if (deitado) g.fillRect(k * w - fio / 2, 0, fio, H)
      else g.fillRect(0, k * h - fio / 2, W, fio)
    }
  })],
  ['pb', ({ f, passo }) => passo((g, de) => {
    g.filter = `grayscale(${f}) contrast(${1 + 0.18 * f})`
    g.drawImage(de, 0, 0)
  })],
  ['filme', ({ f, u, x, W, H, passo, topo }) => {
    const q = Math.floor(x * 12)
    passo((g, de) => {
      g.filter = `sepia(${0.3 + 0.5 * f}) saturate(${1.1 - 0.35 * f}) contrast(${1 + 0.08 * f}) brightness(${1 + (acaso(q + 0.7) - 0.5) * 0.06 * f})`
      // (a película treme um pouco na janela do projetor)
      const z = 1.008
      g.drawImage(de, (W - W * z) / 2 + entre(q, -1.6, 1.6) * u, (H - H * z) / 2 + entre(q + 0.3, -2.6, 2.6) * u, W * z, H * z)
      g.filter = 'none'
      g.globalCompositeOperation = 'screen'
      g.fillStyle = `rgba(78,52,26,${0.45 * f})`
      g.fillRect(0, 0, W, H)
    })
    const g = topo()
    granular(g, W, H, 0.16 + 0.3 * f, q * 2 + 1, u)
    // riscos que ficam uns quadros no mesmo lugar
    for (let i = 0; i < 3; i++) {
      const s = Math.floor(q / (5 + i * 3)) + i * 97
      if (acaso(s) > 0.3 + 0.45 * f) continue
      g.fillStyle = i % 2 ? 'rgba(20,12,6,.32)' : 'rgba(255,240,215,.26)'
      g.fillRect(acaso(s + 0.2) * W + entre(q + i, -2, 2) * u, 0, Math.max(1, 1.8 * u), H)
    }
    // poeira e, de vez em quando, um fiapo
    for (let i = 0; i < 3 + 10 * f; i++) {
      const s = q * 17 + i * 5
      if (acaso(s) > 0.55) continue
      g.fillStyle = acaso(s + 0.1) < 0.6 ? 'rgba(18,10,4,.55)' : 'rgba(255,246,228,.6)'
      g.beginPath()
      g.ellipse(acaso(s + 0.2) * W, acaso(s + 0.3) * H, entre(s + 0.4, 1.5, 6) * u, entre(s + 0.5, 1.2, 4) * u, acaso(s + 0.6) * 3, 0, 7)
      g.fill()
    }
    if (acaso(q * 3 + 0.9) < 0.1 + 0.18 * f) {
      const [a, b] = [acaso(q + 0.11) * W, acaso(q + 0.22) * H]
      const p = (n: number) => entre(q + n, -90, 90) * u
      g.strokeStyle = 'rgba(18,10,4,.5)'
      g.lineWidth = Math.max(1, 2 * u)
      g.beginPath()
      g.moveTo(a, b)
      g.bezierCurveTo(a + p(0.3), b + p(0.4), a + p(0.5), b + p(0.6), a + p(0.7), b + p(0.8))
      g.stroke()
    }
    vinheta(g, W, H, 0.35 + 0.4 * f)
  }],
  ['brilho', ({ f, u, W, H, passo }) => passo((g, de) => {
    g.filter = `brightness(${1 - 0.12 * f}) saturate(${1 + 0.1 * f})`
    g.drawImage(de, 0, 0)
    g.globalCompositeOperation = 'screen'
    g.globalAlpha = 0.2 + 0.5 * f
    borrada(g, de, W, H, (10 + 26 * f) * u, ' contrast(1.35) brightness(.92)')
  })],
  ['rgb', (o) => separar(o, 0.0016 + 0.0105 * o.f, (1.5 + 7 * o.f) * o.u)],
  ['glitch', (o) => {
    const { t, f, u, W, H, passo } = o
    // golpes curtos, o primeiro logo no começo do bloco
    const T = 1.6 - 0.7 * f
    const i = Math.floor(t / T)
    const p = t - i * T - (i ? acaso(i) * T * 0.5 : 0)
    if (p < 0 || p >= 0.16 + 0.2 * acaso(i + 0.4) + 0.08 * f) return
    const q = Math.floor(t * 15)
    separar(o, 0, (10 + 34 * f) * u * entre(q + 0.2, 0.5, 1) * (acaso(q + 0.1) < 0.5 ? -1 : 1))
    passo((g, de) => {
      g.drawImage(de, 0, 0)
      for (let k = 0; k < 4 + 9 * f; k++) {
        const s = q * 31 + k * 7
        const h = entre(s, 0.012, 0.11) * H
        faixa(g, de, W, acaso(s + 0.3) * (H - h), h, entre(s + 0.6, -1, 1) * (30 + 130 * f) * u)
      }
      g.globalCompositeOperation = 'screen'
      for (const [k, cor] of ['rgba(0,240,230,.42)', 'rgba(255,0,110,.42)', 'rgba(255,255,255,.2)'].entries()) {
        const s = q * 13 + k * 3
        if (acaso(s) > 0.65) continue
        g.fillStyle = cor
        g.fillRect(acaso(s + 0.2) * W * 0.8, acaso(s + 0.4) * H, entre(s + 0.6, 0.06, 0.34) * W, entre(s + 0.8, 0.008, 0.035) * H)
      }
    })
  }],
  ['vhs', ({ f, u, x, W, H, passo, topo }) => {
    const q = Math.floor(x * 15)
    passo((g, de) => {
      g.filter = `contrast(${1 - 0.08 * f}) brightness(1.03)`
      g.drawImage(de, 0, 0)
      // a cor é mais mole que o brilho, e escorre para a direita
      g.globalCompositeOperation = 'color'
      g.globalAlpha = 0.55 + 0.4 * f
      g.filter = `blur(${((4 + 8 * f) * u).toFixed(2)}px) saturate(${1.25 + 0.55 * f})`
      g.drawImage(de, (4 + 10 * f) * u, 1.5 * u, W, H)
      g.filter = 'none'
      g.globalAlpha = 1
      g.globalCompositeOperation = 'screen'
      g.fillStyle = `rgba(24,28,54,${0.4 + 0.4 * f})`
      g.fillRect(0, 0, W, H)
    })
    // o rastreio da fita: uma faixa que sobe devagar e entorta as linhas, e a beirada de baixo sempre solta
    const alt = H * (0.05 + 0.07 * f)
    const y0 = H * (1.05 - ((x * 0.1 + 0.25) % 1) * 1.2)
    passo((g, de) => {
      g.drawImage(de, 0, 0)
      for (let i = 0; i < 12; i++) {
        const y = y0 + (i * alt) / 12
        if (y > -alt / 12 && y < H) faixa(g, de, W, Math.max(0, y), alt / 12 + 1, Math.sin((i / 12) * Math.PI) * (14 + 62 * f) * u * entre(q * 13 + i, 0.6, 1.2))
      }
      const hb = Math.max(2, H * 0.016)
      faixa(g, de, W, H - hb, hb, (40 + 90 * f) * u * entre(q, 0.5, 1))
    })
    const g = topo()
    g.fillStyle = 'rgba(255,255,255,.5)'
    for (let i = 0; i < 10 + 16 * f; i++) {
      const s = q * 19 + i
      const y = i % 4 ? y0 + acaso(s) * alt : acaso(s) * H
      if (y > 0 && y < H) g.fillRect(acaso(s + 0.3) * W, y, entre(s + 0.6, 12, 90) * u, Math.max(1, 1.6 * u))
    }
    const linha = Math.max(1, Math.round(2 * u))
    g.fillStyle = `rgba(0,0,0,${0.07 + 0.13 * f})`
    for (let y = 0; y < H; y += linha * 2) g.fillRect(0, y, W, linha)
    granular(g, W, H, 0.12 + 0.22 * f, q, u)
  }],
  ['granulado', ({ f, u, x, W, H, topo }) => granular(topo(), W, H, 0.14 + 0.5 * f, Math.floor(x * 12), u)],
  ['vazamento', ({ f, x, v, W, H, topo }) => {
    const g = topo()
    g.globalCompositeOperation = 'screen'
    for (const [i, cor] of ['255,122,40', '255,190,90', '255,54,96'].entries()) {
      const a = x * (0.42 + 0.13 * i) + i * 2.1
      const [cx, cy] = [W * ([-0.02, 0.5, 1.02][i] + (i === 1 ? 0.62 : 0.16) * Math.sin(a)), H * (0.5 + 0.55 * Math.cos(a * 0.8 + i))]
      const r = Math.max(W, H) * (0.34 + 0.1 * Math.sin(a * 1.3))
      const k = g.createRadialGradient(cx, cy, 0, cx, cy, r)
      const op = f * 0.85 * (0.62 + 0.38 * Math.sin(a * 1.7 + i)) * v
      for (const [p, z] of [[0, 1], [0.4, 0.52], [1, 0]]) k.addColorStop(p, `rgba(${cor},${op * z})`)
      g.fillStyle = k
      g.fillRect(cx - r, cy - r, 2 * r, 2 * r)
    }
  }],
  ['particulas', ({ f, u, x, v, W, H, topo }) => {
    const g = topo()
    g.globalCompositeOperation = 'screen'
    for (let i = 0; i < 26; i++) {
      const r = entre(i, 14, 78) * u * (0.7 + 0.6 * f)
      const y = 1.1 - ((acaso(i + 0.4) + x * entre(i + 0.2, 0.012, 0.05)) % 1) * 1.2
      const cx = acaso(i + 0.6) + 0.02 * Math.sin(x * 0.5 + i)
      g.globalAlpha = cl(entre(i + 0.8, 0.1, 0.46) * (0.4 + 0.9 * f) * (0.65 + 0.35 * Math.sin(x * entre(i + 0.9, 0.7, 1.9) + i)) * v)
      g.drawImage(bolinha(['255,236,204', '255,190,112', '196,216,255'][i % 3]), cx * W - r, y * H - r, 2 * r, 2 * r)
    }
  }],
  ['bordas', ({ f, v, W, H, topo }) => vinheta(topo(), W, H, (0.4 + 0.6 * f) * v)],
  ['flash', ({ t, f, W, H, topo }) => {
    const k = 1 - cl(t / (0.28 + 0.34 * f))
    if (!k) return
    const g = topo()
    g.fillStyle = `rgba(255,252,244,${(k * k * (0.55 + 0.45 * f)).toFixed(3)})`
    g.fillRect(0, 0, W, H)
  }],
  ['cinema', ({ f, entra, sai, W, H, topo }) => {
    const h = H * (0.05 + 0.11 * f) * solta(entra) * solta(sai)
    const g = topo()
    g.fillStyle = '#000'
    g.fillRect(0, 0, W, h)
    g.fillRect(0, H - h, W, h)
  }],
  ['gravando', ({ f, u, x, v, W, H, topo }) => {
    const g = topo()
    const [m, l] = [56 * u, 66 * u]
    g.globalAlpha = (0.35 + 0.65 * f) * v
    g.shadowColor = 'rgba(0,0,0,.5)'
    g.shadowBlur = 8 * u
    g.strokeStyle = g.fillStyle = '#fff'
    g.lineWidth = 3.5 * u
    g.beginPath()
    for (const [cx, cy, a, b] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
      g.moveTo(cx + a * l, cy)
      g.lineTo(cx, cy)
      g.lineTo(cx, cy + b * l)
    }
    g.moveTo(W / 2 - 16 * u, H / 2)
    g.lineTo(W / 2 + 16 * u, H / 2)
    g.moveTo(W / 2, H / 2 - 16 * u)
    g.lineTo(W / 2, H / 2 + 16 * u)
    // a bateria
    const [bx, by] = [W - m - 118 * u, m + 30 * u]
    g.roundRect(bx, by, 72 * u, 34 * u, 6 * u)
    g.stroke()
    g.fillRect(bx + 72 * u, by + 10 * u, 6 * u, 14 * u)
    for (const k of [0, 1, 2]) g.fillRect(bx + (8 + 20 * k) * u, by + 8 * u, 15 * u, 18 * u)
    g.font = `600 ${36 * u}px Consolas, "SF Mono", Menlo, monospace`
    g.textBaseline = 'middle'
    g.textAlign = 'left'
    g.fillText('REC', m + 78 * u, m + 48 * u)
    g.textAlign = 'center'
    g.fillText(relogio(x), W / 2, H - m - 40 * u)
    // (a luz acende e apaga uma vez por segundo, como na câmera)
    if (x % 1 < 0.6) {
      g.fillStyle = '#ff3040'
      g.beginPath()
      g.arc(m + 50 * u, m + 46 * u, 13 * u, 0, 7)
      g.fill()
    }
    g.shadowBlur = 0
    g.shadowColor = 'transparent'
  }],
]

/** Desenha a imagem de quem fala no quadro W×H, com a câmera na pose p (null = parada). */
export type BaseFx = (g: G, p: PoseCamera | null) => void

/** Uma bancada de desenho, com as telas dela: a prévia, os cartões do painel e a exportação têm cada um a sua. */
export class PintorFx {
  private telas: Partial<Record<'a' | 'b' | 'r', Tela>> = {}

  /** O quadro pronto em `c` (do canto, W×H px): a base com a câmera no lugar dela e os outros efeitos por cima. */
  pintar(c: G, W: number, H: number, m: MomentoFx, base: BaseFx) {
    const tela = (k: 'a' | 'b' | 'r') => {
      const t = (this.telas[k] ??= novaTela(W, H))
      if (t.width !== W || t.height !== H) Object.assign(t, { width: W, height: H })
      return t
    }
    let [a, b] = [tela('a'), tela('b')]
    const g = limpo(a)
    g.fillStyle = '#000'
    g.fillRect(0, 0, W, H)
    base(g, poseDosEfeitos(m.fx, m.t, m.dur))
    const { t, dur, x } = m
    const tem = (l: MomentoFx['antes'], id: string) => !!l?.some((e) => e.id === id)
    for (const [id, desenhar] of DESENHOS) {
      const e = m.fx.find((y) => y.id === id)
      if (!e) continue
      const entra = tem(m.antes, id) ? 1 : cl(t / 0.45)
      const sai = tem(m.depois, id) ? 1 : cl((dur - t) / 0.35)
      desenhar({
        W, H, u: Math.min(W, H) / 1080, t, dur, x, f: forcaFx(e), entra, sai, v: macio(entra) * macio(sai), centro: centroDe(m.fx),
        passo: (fn) => {
          fn(limpo(b), a)
          ;[a, b] = [b, a]
        },
        topo: () => limpo(a),
        rascunho: () => limpo(tela('r')),
      })
    }
    c.save()
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(a, 0, 0)
    c.restore()
  }
}
