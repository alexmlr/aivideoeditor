// Os efeitos de uma mídia inserida, só a conta: onde a câmera deles a põe em cada instante e o tamanho da pintura dos que mudam ou cobrem a imagem. É a
// mesma na prévia, no MP4 e no projeto do Premiere e do DaVinci. Quem desenha é o pincel do vídeo gravado (efeitosDesenho.ts), pelo pintorMidia.ts.
import type { MomentoFx, PoseCamera } from '../core/efeitosVideo'
import type { EfeitoFala } from '../core/tipos'
import { geoMidia, girarPonto, type EnqMidia } from './enquadramento'

/** A mídia que preenche o quadro. */
export const INTEIRA: EnqMidia = { z: 1, ox: 0, oy: 0 }
/** Os que se montam enquanto ela entra. O resto já está nela no primeiro quadro e fica até o último: uma foto em preto e branco não ganha cor no fim. */
const NA_ENTRADA = ['cinema', 'trio']

/** O instante t (s, contado do começo dela) de uma mídia que dura `dur`. null = sem efeitos. */
export function momentoDaMidia(fx: EfeitoFala[] | undefined, t: number, dur: number): MomentoFx | null {
  if (!fx?.length) return null
  const x = Math.max(0, t)
  return { fx, t: x, dur, x, antes: fx.filter((e) => !NA_ENTRADA.includes(e.id)), depois: fx }
}

type Lado = number | undefined
/** O que aparece da mídia no quadro W×H: o meio (já girado), o tamanho e o canto (antes do giro). */
function parte(e: EnqMidia, w: Lado, h: Lado, W: number, H: number) {
  const g = geoMidia(e, w, h, W, H)
  const { l, t, r, b } = g.vis
  // (girada, vai inteira: a beirada do quadro a cortaria na diagonal)
  if (g.r) {
    const [x, y] = girarPonto((l + r) / 2, (t + b) / 2, g.cx, g.cy, g.r)
    return { g, x, y, w: r - l, h: b - t, l, t }
  }
  const [x0, y0, x1, y1] = [Math.max(0, l), Math.max(0, t), Math.min(W, r), Math.min(H, b)]
  return { g, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, l: x0, t: y0 }
}

/**
 * O enquadramento da mídia com a câmera na pose p: ela cresce e anda em volta do meio do que aparece dela. (A pose nunca mostra a beirada: o lugar em
 * que a mídia está parada continua todo coberto. Cobrindo o quadro inteiro, é a mesma câmera do vídeo gravado.)
 */
export function enqComCamera(e: EnqMidia, w: Lado, h: Lado, W: number, H: number, p: PoseCamera | null): EnqMidia {
  if (!p) return e
  const m = parte(e, w, h, W, H)
  const [dx, dy] = girarPonto(p.x * m.w, p.y * m.h, 0, 0, m.g.r)
  return { ...e, z: e.z * p.s, ox: (m.x + p.s * (m.g.cx - m.x) + dx) / W - 0.5, oy: (m.y + p.s * (m.g.cy - m.y) + dy) / H - 0.5 }
}

/** A pintura de uma mídia com efeitos: um clipe do tamanho do que aparece dela, que fica no lugar dela no quadro. */
export interface CaixaFx {
  /** O tamanho da pintura (px dela). */
  W: number
  H: number
  /** Ela é o quadro inteiro: a câmera dos efeitos anda dentro dela. Senão, quem anda é a pintura (enqComCamera). */
  cheia: boolean
  /** Onde a pintura fica no quadro. */
  enq: EnqMidia
  /** A mídia inteira dentro da pintura (px dela). */
  x: number
  y: number
  w: number
  h: number
}
/** A pintura não passa muito do tamanho do quadro, por maior que a mídia esteja, nem fica menor do que um arquivo de vídeo aguenta (px). */
const TETO = 1.25
const MENOR = 144

/**
 * k = quantos px a pintura tem para cada px do quadro W×H. alfa = a mídia tem partes transparentes. arquivo = a pintura vai virar um arquivo de vídeo (os
 * lados são pares). null = nada dela aparece no quadro.
 */
export function caixaDaPintura(e: EnqMidia, w: Lado, h: Lado, W: number, H: number, { k = 1, alfa = false, arquivo = false } = {}): CaixaFx | null {
  const m = parte(e, w, h, W, H)
  if (m.w < W * 1e-3 || m.h < H * 1e-3) return null
  const { vis, full } = m.g
  const [fx, fy] = [W * 1e-3, H * 1e-3]
  const cheia = !alfa && !m.g.r && vis.l < fx && vis.t < fy && vis.r > W - fx && vis.b > H - fy
  const c = cheia ? { l: 0, t: 0, w: W, h: H } : m
  let kp = Math.min(k, (k * TETO * Math.max(W, H)) / Math.max(c.w, c.h))
  if (arquivo) kp = Math.max(kp, MENOR / Math.min(c.w, c.h))
  const lado = (n: number) => Math.max(2, arquivo ? 2 * Math.round((n * kp) / 2) : Math.round(n * kp))
  const [pw, ph] = [lado(c.w), lado(c.h)]
  const [kx, ky] = [pw / c.w, ph / c.h]
  return {
    W: pw, H: ph, cheia, x: (full.left - c.l) * kx, y: (full.top - c.t) * ky, w: full.width * kx, h: full.height * ky,
    enq: cheia ? INTEIRA : { z: c.w / (pw * Math.max(W / pw, H / ph)), ox: m.x / W - 0.5, oy: m.y / H - 0.5, ...(m.g.r && { r: m.g.r }) },
  }
}
