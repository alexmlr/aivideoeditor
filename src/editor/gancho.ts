// O gancho de um vídeo curto: a frase que segura quem está passando, em caixas brancas no alto da tela, nos primeiros segundos. Ela já
// está no primeiro quadro, que é a capa do Reels e do Shorts. A prévia e a exportação desenham daqui.
import type { LugarNoClipe } from '../core/clipes'
import { carregarFonte, fonteMo, pesoPerto } from './fontesMo'
import type { Caixa } from './motionLugar'

export interface Gancho {
  /** Até quando ele fica (s). */
  ate: number
  caixa: Caixa
  /** Pinta por cima do quadro (px do vídeo) no instante t (s). */
  pintar: (c: CanvasRenderingContext2D, t: number) => void
}

/** As medidas para um vídeo de 1080 × 1920 (px). */
const LARGURA = 0.86
/** O mais largo que ele fica quando a pessoa o aumenta. */
export const CHEIO = 0.96
const FOLGA = { x: 26, y: 13 }
const ENTRE = 9
/** Os tamanhos de letra que ele tenta: o primeiro em que a frase cabe em três linhas. */
const LETRAS = [64, 56, 48, 42]
const MAX_LINHAS = 3
/** Onde ele começa, se não houver um rosto ali (abaixo dos botões do aplicativo). */
const TOPO = 0.135
/** O mais alto que ele pode subir, e a distância até a cabeça e até a legenda. */
const LIMITE = 112
const LONGE = 30
const [CHEGA, SOME] = [0.28, 0.25]
/** Quanto tempo ele fica, e o mínimo para dar tempo de ler. */
const FICA = 3.4
const MINIMO = 1.6

/** A frase em linhas de até `max`, com o menor número de linhas e, nele, as mais parecidas entre si. */
export function linhasGancho(texto: string, max: number, medir: (t: string) => number): string[] {
  const ps = texto.trim().split(/\s+/).filter(Boolean)
  if (!ps.length) return []
  const larg = (a: number, b: number) => medir(ps.slice(a, b).join(' '))
  let n = 1
  for (let a = 0, b = 1; b < ps.length; b++) if (larg(a, b + 1) > max) [a, n] = [b, n + 1]
  // a divisão em n linhas em que a mais larga é a menor possível
  let melhor: { l: string[]; m: number } | null = null
  const tentar = (a: number, l: string[], m: number) => {
    if (melhor && m >= melhor.m) return
    if (l.length === n - 1) {
      const u = Math.max(m, larg(a, ps.length))
      if (!melhor || u < melhor.m) melhor = { l: [...l, ps.slice(a).join(' ')], m: u }
      return
    }
    for (let b = a + 1; b <= ps.length - (n - 1 - l.length); b++) tentar(b, [...l, ps.slice(a, b).join(' ')], Math.max(m, larg(a, b)))
  }
  tentar(0, [], 0)
  return melhor!.l
}

/** A altura em que ele começa: no alto, ou onde não cubra um rosto. pe = onde a legenda começa (px). */
export function lugarGancho(h: number, rostos: Caixa[], H: number, pe: number): number {
  const livre = (y: number) => y >= LIMITE && y + h <= pe - LONGE && !rostos.some((r) => y < r.y1 + LONGE / 2 && y + h > r.y0 - LONGE / 2)
  const alto = Math.round(H * TOPO)
  if (livre(alto) || !rostos.length) return alto
  // logo acima da cabeça; sem espaço, logo abaixo do queixo
  const [cima, baixo] = [Math.min(...rostos.map((r) => r.y0)) - LONGE - h, Math.max(...rostos.map((r) => r.y1)) + LONGE]
  return [cima, baixo].find(livre) ?? LIMITE
}

/** Quanto ele aparece e o tamanho dele no instante t. */
export function poseGancho(t: number, ate: number): { op: number; z: number } {
  const u = Math.max(0, Math.min(1, t / CHEGA))
  return { op: Math.max(0, Math.min(1, (ate - t) / SOME)), z: 1.05 - 0.05 * (1 - (1 - u) ** 3) }
}
/** Até quando ele fica: até a hora de um motion entrar ou o vídeo acabar. */
export function tempoGancho(dur: number, motions: { inicio: number }[]): number {
  const ate = Math.min(FICA, dur - 0.8, ...motions.map((m) => m.inicio))
  return ate >= MINIMO ? ate : 0
}

/** O gancho pronto para pintar (null = sem frase, ou sem tempo de ler). fonte = a da legenda, para os dois combinarem. em = onde a pessoa o pôs. */
export async function prepararGancho(texto: string, o: { W: number; H: number; ate: number; rostos: Caixa[]; pe: number; fonte?: string; em?: LugarNoClipe }): Promise<Gancho | null> {
  const frase = texto.trim()
  if (!frase || o.ate <= 0) return null
  const { W, H, ate } = o
  const f = fonteMo(o.fonte ?? 'montserrat')
  const peso = pesoPerto(f, 800)
  await carregarFonte(f, peso)
  await document.fonts.load(peso + ' 40px "' + f.fam + '"', frase).catch(() => undefined)
  let k = W / 1080
  const regua = document.createElement('canvas').getContext('2d')!
  const comFonte = (c: CanvasRenderingContext2D, px: number) => {
    c.font = peso + ' ' + px + 'px "' + f.fam + '","Montserrat","Segoe UI",Arial,sans-serif'
    c.textBaseline = 'alphabetic'
  }
  const cabe = W * LARGURA - 2 * FOLGA.x * k
  let px = 0
  let linhas: string[] = []
  for (const l of LETRAS) {
    px = l * k
    comFonte(regua, px)
    linhas = linhasGancho(frase, cabe, (t) => regua.measureText(t).width)
    if (linhas.length <= MAX_LINHAS) break
  }
  // (no tamanho que a pessoa escolheu, com as mesmas linhas, sem passar da largura da tela)
  comFonte(regua, px)
  const z0 = Math.min(o.em?.s ?? 1, (W * CHEIO) / Math.min(W * LARGURA, Math.max(...linhas.map((l) => regua.measureText(l).width)) + 2 * FOLGA.x * k))
  k *= z0
  px *= z0
  comFonte(regua, px)
  const m = regua.measureText('Ágj')
  const [sobe, desce] = [m.actualBoundingBoxAscent, m.actualBoundingBoxDescent]
  const alt = sobe + desce + 2 * FOLGA.y * k
  const larg = linhas.map((l) => Math.min(W * LARGURA * z0, regua.measureText(l).width + 2 * FOLGA.x * k))
  const h = linhas.length * alt + (linhas.length - 1) * ENTRE * k
  const w = Math.max(...larg)
  const beira = ((1 - CHEIO) / 2) * W
  const dentro = (v: number, meia: number, tam: number) => Math.max(meia + beira, Math.min(tam - meia - beira, v))
  const xm = o.em ? dentro(o.em.x * W, w / 2, W) : W / 2
  const y0 = o.em ? dentro(o.em.y * H, h / 2, H) - h / 2 : lugarGancho(h, o.rostos, H, o.pe)

  // as caixas são pintadas uma vez só, com a sombra
  const sobra = Math.ceil(46 * k)
  const cv = document.createElement('canvas')
  cv.width = Math.ceil(w) + 2 * sobra
  cv.height = Math.ceil(h) + 2 * sobra
  const c = cv.getContext('2d')!
  const cx = cv.width / 2
  const caixas = linhas.map((l, i) => ({ l, x: cx - larg[i] / 2, y: sobra + i * (alt + ENTRE * k), w: larg[i] }))
  c.shadowColor = 'rgba(6,10,24,.34)'
  c.shadowBlur = 30 * k
  c.shadowOffsetY = 10 * k
  c.fillStyle = '#fff'
  c.beginPath()
  for (const b of caixas) c.roundRect(b.x, b.y, b.w, alt, 18 * k)
  c.fill()
  c.shadowColor = 'transparent'
  c.fillStyle = '#10131f'
  c.textAlign = 'center'
  comFonte(c, px)
  for (const b of caixas) c.fillText(b.l, cx, b.y + FOLGA.y * k + sobe)
  return {
    ate,
    caixa: { x0: xm - w / 2, x1: xm + w / 2, y0, y1: y0 + h },
    pintar(d, t) {
      if (t < 0 || t >= ate) return
      const { op, z } = poseGancho(t, ate)
      d.save()
      d.globalAlpha = op
      d.translate(xm, y0 + h / 2)
      d.scale(z, z)
      d.drawImage(cv, -cv.width / 2, -cv.height / 2)
      d.restore()
    },
  }
}
