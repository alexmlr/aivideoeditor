// As cenas dos momentos de impacto: motions de tela cheia em que a imagem de quem fala também se mexe. Ela encolhe até uma moldura, com o
// fundo do template e os enfeites por trás, ou o quadro chega mais perto do rosto; no fim, volta a ocupar a tela.
// Aqui ficam a conta de onde a imagem está em cada instante (uma só, para a prévia, o MP4 e os movimentos do clipe no XML) e a ordem em que
// a cena é pintada. Cada cena está em motionCenasTipos.ts; as molduras e os enfeites, em motionCenasArte.ts.
import type { Quadro } from './motionEscrita'
import { cl, mola, pr, rr, vai, type C } from './motionBase'
import type { Caixa } from './motionLugar'

/** Onde a imagem da câmera vai parar: um ponto p do quadro aparece em (x + s·p). */
export interface Pose {
  s: number
  x: number
  y: number
}
/** Onde a gravação aparece (px do quadro). */
export interface Janela {
  x: number
  y: number
  w: number
  h: number
  r: number
  /** Uma borda torta: quanto cada canto sai do lugar, a partir do de cima, à esquerda, no sentido do relógio. */
  torta?: [number, number][]
}
/** O rosto de quem fala, no quadro da câmera (px): o meio dele e a altura da cabeça. */
export interface Rosto {
  x: number
  y: number
  h: number
  /** Ninguém de perto (uma tela gravada, por exemplo): vale o meio do quadro. */
  achou: boolean
}
export interface Cena {
  /** Onde a imagem fica depois de entrar. null = ela continua no quadro todo, e só o zoom muda. */
  janela: Janela | null
  /** Quando a janela começa a se formar e quanto leva (s). */
  entra?: [number, number]
  /** Quanto ela passa do ponto ao chegar (0 = nada). */
  salto?: number
  /** O zoom a mais, em volta do rosto, no instante t (1 = nenhum). */
  zoom?: (t: number, R: Rosto) => number
  /** Quanto a câmera anda além do zoom (px do quadro): o tranco de um impacto ou o rosto indo para um lado. Nunca descobre a janela. */
  treme?: (t: number, R: Rosto) => [number, number]
  /** Em que altura da janela fica o rosto e que parte dela a cabeça ocupa, no mínimo (0 a 1). */
  alto?: number
  perto?: number
  /** Por baixo da imagem: o fundo e os enfeites. */
  atras?: (c: C, t: number, j: Janela, R: Rosto) => void
  /** Em volta e por cima da imagem. a = quanto a janela já se formou (0 a 1). */
  borda?: (c: C, t: number, j: Janela, a: number, parte: 'atras' | 'frente') => void
  /** Por cima de tudo: os textos. */
  frente?: (c: C, t: number, j: Janela, R: Rosto) => void
  /** Onde estão os textos dela: a legenda não passa por cima. */
  caixa: Caixa | ((R: Rosto) => Caixa)
  /** Anda aos saltos, tantas vezes por segundo (colagem). */
  quadros?: number
  /** Na saída, o que está na frente some junto com o fundo, e não antes dele. */
  junto?: boolean
}

const entre = (a: number, b: number, u: number) => a + (b - a) * u

/** Os rostos que aparecem durante a cena viram um só ponto: o de quem está mais perto ou, com mais gente do mesmo tamanho, o meio deles. */
export function rostoDe(rostos: Caixa[] | undefined, Q: Quadro): Rosto {
  const area = (b: Caixa) => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0)
  const maior = Math.max(0, ...(rostos ?? []).map(area))
  const bons = (rostos ?? []).filter((b) => maior > 0 && area(b) >= maior * 0.45)
  if (!bons.length) return { x: Q.w / 2, y: Q.h * (Q.h > Q.w ? 0.4 : 0.42), h: Math.min(Q.w, Q.h) * 0.36, achou: false }
  const [x0, x1] = [Math.min(...bons.map((b) => b.x0)), Math.max(...bons.map((b) => b.x1))]
  const [y0, y1] = [Math.min(...bons.map((b) => b.y0)), Math.max(...bons.map((b) => b.y1))]
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, h: Math.max(...bons.map((b) => b.y1 - b.y0)), achou: true }
}

const cantos = ({ x, y, w, h, torta }: Janela): [number, number][] =>
  ([[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as [number, number][]).map(([a, b], i) => [a + (torta?.[i][0] ?? 0), b + (torta?.[i][1] ?? 0)])
/** A caixa que a janela ocupa, com as bordas tortas. */
export function caixaDaJanela(j: Janela): Caixa {
  const ps = cantos(j)
  return { x0: Math.min(...ps.map((p) => p[0])), y0: Math.min(...ps.map((p) => p[1])), x1: Math.max(...ps.map((p) => p[0])), y1: Math.max(...ps.map((p) => p[1])) }
}
/** O contorno da janela, com `mais` px de sobra em volta. */
export function contornoJanela(c: C, j: Janela, mais = 0) {
  if (!j.torta) return rr(c, j.x - mais, j.y - mais, j.w + mais * 2, j.h + mais * 2, j.r > 0 ? j.r + mais : 0)
  c.beginPath()
  cantos(j).forEach(([x, y], i) => c.lineTo(x + (i === 0 || i === 3 ? -mais : mais), y + (i < 2 ? -mais : mais)))
  c.closePath()
}

/** A janela no caminho entre o quadro todo (u = 0) e o lugar dela (1). */
function janelaEm(j: Janela | null, Q: Quadro, u: number): Janela {
  if (!j || !u) return { x: 0, y: 0, w: Q.w, h: Q.h, r: 0 }
  return { x: j.x * u, y: j.y * u, w: entre(Q.w, j.w, u), h: entre(Q.h, j.h, u), r: Math.max(0, j.r * u), ...(j.torta && { torta: j.torta.map(([a, b]) => [a * u, b * u] as [number, number]) }) }
}
/** A imagem parada na janela: ela a cobre inteira, com o rosto no lugar certo e, se ele estava longe, um pouco mais perto. */
function poseNaJanela(j: Janela, R: Rosto, Q: Quadro, alto: number, perto: number): Pose {
  const b = caixaDaJanela(j)
  const [bw, bh] = [b.x1 - b.x0, b.y1 - b.y0]
  const cobre = Math.max(bw / Q.w, bh / Q.h)
  const s = R.achou ? Math.max(cobre, Math.min(cobre * 1.7, (perto * bh) / R.h)) : cobre
  return naBorda({ s, x: (b.x0 + b.x1) / 2 - s * R.x, y: b.y0 + alto * bh - s * R.y }, b, Q)
}
/** Sem nenhuma parte da janela descoberta. */
function naBorda({ s, x, y }: Pose, b: Caixa, Q: Quadro): Pose {
  return { s, x: Math.min(b.x0, Math.max(b.x1 - s * Q.w, x)), y: Math.min(b.y0, Math.max(b.y1 - s * Q.h, y)) }
}

/** Quanto a janela já se formou: 0 = o quadro todo, 1 = no lugar dela. Na saída, ela volta. */
function formada(cena: Cena, t: number, sai: number): number {
  if (!cena.janela) return 0
  const [d, L] = cena.entra ?? [0, 0.6]
  const k = pr(t, d, L)
  return (cena.salto === 0 ? vai(k) : mola(k, cena.salto ?? 0.7)) * (1 - vai(sai))
}
export interface Momento {
  j: Janela
  pose: Pose
  /** Quanto a janela já se formou (0 a 1, sem passar do ponto). */
  a: number
  /** O rosto, onde ele aparece agora. */
  R: Rosto
}
/**
 * A cena num instante. T = o tempo do desenho (num template de colagem, ele anda aos saltos); t = o de verdade: o zoom lento não pode
 * andar aos saltos. sai = quanto da saída já passou (0 a 1).
 */
export function momentoDa(cena: Cena, R: Rosto, Q: Quadro, T: number, t: number, sai: number): Momento {
  const u = formada(cena, T, sai)
  const j = janelaEm(cena.janela, Q, u)
  let pose: Pose = { s: 1, x: 0, y: 0 }
  if (cena.janela && u) {
    // (as duas pontas cobrem a janela, e tudo anda em linha reta entre elas: no caminho a imagem também cobre)
    const p = poseNaJanela(cena.janela, R, Q, cena.alto ?? 0.44, cena.perto ?? 0.4)
    pose = { s: entre(1, p.s, u), x: p.x * u, y: p.y * u }
  }
  const volta = 1 - vai(sai)
  const z = 1 + Math.max(0, (cena.zoom?.(t, R) ?? 1) - 1) * volta
  if (z > 1) {
    const [fx, fy] = [pose.x + pose.s * R.x, pose.y + pose.s * R.y]
    const [dx, dy] = cena.treme?.(t, R) ?? [0, 0]
    pose = naBorda({ s: pose.s * z, x: fx + (pose.x - fx) * z + dx * volta, y: fy + (pose.y - fy) * z + dy * volta }, caixaDaJanela(j), Q)
  }
  return { j, pose, a: cl(u), R: { ...R, x: pose.x + pose.s * R.x, y: pose.y + pose.s * R.y, h: R.h * pose.s } }
}
export const parada = ({ s, x, y }: Pose) => Math.abs(s - 1) < 1e-4 && Math.abs(x) < 0.05 && Math.abs(y) < 0.05

/** Pinta o quadro da câmera já na pose (o recorte da janela já está feito). Sem ele, a cena deixa um furo: a imagem está por baixo. */
export type Pintor = (c: C, p: Pose) => void

/** A cena toda, no quadro Q. folha = pinta com transparência numa folha à parte (motionDesenho.ts). */
export function desenharCena(c: C, cena: Cena, M: Momento, T: number, sai: number, video: Pintor | undefined, folha: (c: C, a: number, f: (g: C) => void) => void) {
  const { j, a, pose, R } = M
  if (a > 0) {
    cena.atras?.(c, T, j, R)
    cena.borda?.(c, T, j, a, 'atras')
  }
  c.save()
  if (video) {
    // (o quadro da câmera cobre o que já estava ali: num insert, a cena mostra a pessoa)
    if (a > 0) {
      contornoJanela(c, j)
      c.clip()
    }
    video(c, pose)
  } else {
    c.globalCompositeOperation = 'destination-out'
    c.fillStyle = '#000000'
    contornoJanela(c, j)
    c.fill()
  }
  c.restore()
  if (a > 0) cena.borda?.(c, T, j, a, 'frente')
  const some = cena.junto ? 1 - vai(sai) : 1 - cl(sai * 2.1)
  if (cena.frente && some > 0) folha(c, some, (g) => cena.frente!(g, T, j, R))
}
