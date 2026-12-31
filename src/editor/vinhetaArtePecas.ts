// As peças da abertura feita a partir da arte da pessoa (core/arteAbertura.ts): os elementos gráficos dela vestidos no material do template, os
// cenários e o bloco com o logo, o título e o subtítulo. Como eles se movem está em vinhetaArte.ts.
import type { CenarioArte, TemposArte } from '../core/arteAbertura'
import type { FormaKit } from '../core/formasKit'
import { alfa, contraste, mistura, rgbDe, vazada, type CoresKit, type FichaKit } from '../core/kits'
import { caixa, chega, cl, degrade, freia, malha, mancha, mola, pr, texturizar, vai, type C } from './motionBase'
import { raios } from './motionCenasArte'
import { compor, fazCtx, noTom, semSombra, sombra, type Ctx, type Tom } from './motionEscrita'
import { escalaDe, guardado } from './motionEstilo'
import { estiloDe } from './motionEstilos'
import { FUNDOS } from './motionLetras'
import type { Caixa } from './motionLugar'
import { cartao, peca, pilha, texto, titulo, type Peca } from './motionPecas'
import { aurora, tecer } from './motionPlacas'
import { fixas, poeLogo, type Quadro } from './vinhetaBase'

export type Pinta = (c: C, t: number) => void
/** O que cada movimento recebe para montar a cena dele. */
export interface Mesa {
  X: Ctx
  T: TemposArte
  D: number
  W: number
  H: number
  /** O menor lado: os tamanhos dos elementos saem dele. */
  M: number
  v: boolean
  formas: FormaKit[]
  tit: string
  sub: string
  logo?: HTMLImageElement | null
  /** A cor que há atrás de um ponto (a média num raio). */
  chao: (x: number, y: number, r: number) => string
}

/** O contexto em que a ficha dela desenha. As palavras que o template escreve são contadas, e trocadas, como as dos outros modelos (fixa). */
export const ctxDaArte = (m: Quadro['m'], kit: FichaKit, w: number, h: number, n: number): Ctx => ({
  ...fazCtx(kit, { w, h }, n, undefined, null, m.idioma, Object.fromEntries(Object.entries(m.trocas ?? {}).map(([k, v]) => ['#' + k, v]))),
  fixas,
})

// ---------- as cores ----------
/** Um elemento de uma cor aparece sobre a outra: pela luz ou pela cor. */
const separa = (a: string, b: string) => {
  const y = rgbDe(b)
  return contraste(a, b) >= 1.5 || Math.hypot(...rgbDe(a).map((x, i) => x - y[i])) >= 150
}
const TONS: Tom[] = ['destaque', 'destaque2', 'extra', 'tinta', 'fundo']
/** A cor da ficha com que o elemento aparece ali: a dele ou, se ela some no que há atrás, uma das que não somem (cada `n` pega outra). */
export function tomNo(cs: CoresKit, cor: Tom, chao: string, n = 0): Tom {
  if (separa(cs[cor], chao)) return cor
  const servem = TONS.filter((k) => separa(cs[k], chao))
  return servem.length ? servem[n % servem.length] : 'tinta'
}
/** A tela inteira numa das cores da ficha. (As placas vazadas, como o néon, continuam escuras: a cor só tinge.) */
export const telaNo = (X: Ctx, tom: Tom): string => (tom === 'fundo' ? X.k.cores.fundo : vazada(X.k.placa) ? mistura(X.k.cores.fundo, X.k.cores[tom], 0.24) : X.k.cores[tom])
const PRINCIPAIS = ['destaque', 'destaque2', 'extra'] as const
/** A cor que toma um pedaço grande da tela: a mais viva das que aparecem sobre o fundo. */
export const tomGrande = (X: Ctx, chao = X.k.cores.fundo, menos?: Tom): Tom => PRINCIPAIS.find((k) => k !== menos && separa(X.k.cores[k], chao)) ?? 'tinta'
/** Quanto uma cor é viva (0 = cinza). */
const viva = (cor: string) => Math.max(...rgbDe(cor)) - Math.min(...rgbDe(cor))
/** Duas cores opostas, misturadas, dão um cinza sujo: aqui, só as que continuam limpas quando se misturam com o fundo. */
function limpas(cs: CoresKit): string[] {
  const nota = (k: (typeof PRINCIPAIS)[number]) => (viva(cs[k]) < 30 ? 0.9 : (viva(mistura(cs.fundo, cs[k], 0.5)) * 2) / Math.max(viva(cs[k]), viva(cs.fundo)))
  const boas = PRINCIPAIS.filter((k) => separa(cs[k], cs.fundo) && nota(k) >= 0.8)
  return (boas.length ? boas : [...PRINCIPAIS].sort((a, b) => nota(b) - nota(a)).slice(0, 1)).map((k) => cs[k])
}

// ---------- os elementos ----------
const feitos = new Map<string, Path2D>()
const caminho = (d: string) => {
  let p = feitos.get(d)
  if (!p) {
    if (feitos.size > 200) feitos.clear()
    feitos.set(d, (p = new Path2D(d)))
  }
  return p
}
/** O elemento no jeito do material: recortado no papel, com o contorno grosso, aceso, de vidro… `g` já está na caixa de 100 × 100. */
function veste(g: C, X: Ctx, f: FormaKit, px: number, cor: string) {
  const P = caminho(f.d)
  const linha = f.tipo === 'linha'
  const { k, p } = X
  const cs = k.cores
  /** 1 px do quadro na caixa dele. */
  const u = 100 / px
  const cheia = (z: string | CanvasGradient) => {
    if (linha) {
      g.strokeStyle = z
      g.lineWidth = 9
      g.stroke(P)
    } else {
      g.fillStyle = z
      g.fill(P)
    }
  }
  /** Uma borda por fora, de `lw` px do quadro. */
  const borda = (z: string, lw: number) => {
    g.strokeStyle = z
    g.lineWidth = (linha ? 9 : 0) + lw * 2 * u
    g.stroke(P)
  }
  g.lineJoin = g.lineCap = 'round'
  if (vazada(k.placa) || k.grafico === 'neon' || k.acabamento === 'neon') {
    // o tubo aceso
    g.save()
    sombra(g, cor, 9)
    if (!linha) {
      g.fillStyle = alfa(cor, 0.16)
      g.fill(P)
    }
    g.strokeStyle = cor
    g.lineWidth = Math.max(3.4, 7 * u)
    g.stroke(P)
    g.stroke(P)
    g.restore()
    g.strokeStyle = mistura(cor, '#ffffff', 0.72)
    g.lineWidth = Math.max(1.3, 2.6 * u)
    g.stroke(P)
    return
  }
  if (p === 'papel') {
    // recortado: a beirada branca do papel e a sombra dele na mesa
    g.save()
    sombra(g, 'rgba(0,0,0,.42)', 18 * u, 0, 9 * u)
    borda('#fffdf6', 11)
    g.restore()
    if (!linha) {
      g.fillStyle = '#fffdf6'
      g.fill(P)
    }
    cheia(cor)
  } else if (p === 'contorno' || k.traco >= 4) {
    // a sombra dura e o contorno grosso
    const lw = Math.max(5, k.traco || 0)
    g.save()
    g.translate(11 * u, 11 * u)
    if (!linha) cheia(cs.tinta)
    borda(cs.tinta, lw)
    g.restore()
    borda(cs.tinta, lw)
    cheia(cor)
  } else if (p === 'rabisco') {
    // a tinta um pouco fora do traço da caneta
    g.save()
    g.translate(9 * u, 7 * u)
    cheia(cor)
    g.restore()
    g.strokeStyle = cs.tinta
    g.lineWidth = Math.max(1.6, 5 * u)
    g.stroke(P)
  } else if (p === 'vidro' || p === 'degrade' || k.acabamento === 'relevo' || k.placa === 'relevo') {
    g.save()
    sombra(g, alfa(mistura(cor, '#000000', 0.35), 0.5), 34 * u, 0, 16 * u)
    cheia(cor)
    g.restore()
    semSombra(g)
    cheia(degrade(g, 12, 0, 88, 100, [mistura(cor, '#ffffff', 0.38), cor, mistura(cor, cs.destaque2 === cor ? cs.destaque : cs.destaque2, 0.42)]))
  } else cheia(cor)
  if (linha || k.textura === 'nenhuma') return
  g.save()
  g.clip(P)
  g.scale(u, u)
  if (p === 'papel') texturizar(g, 'papel', 0, 0, px, px, 0.85)
  else tecer(g, X, 0, 0, px, px)
  g.restore()
}
export interface Elemento {
  px: number
  cor: string
  /** Pinta com o meio em (0, 0). `z` = o tamanho dele agora (1 = parado). */
  des: (c: C, z?: number) => void
}
/** Um elemento com `px` no lado maior, na cor que aparece ali. É pintado uma vez, e depois só é copiado. */
export function elemento(X: Ctx, f: FormaKit, px: number, chao: string, n = 0, cor = X.k.cores[tomNo(X.k.cores, f.cor, chao, n)]): Elemento {
  const p = guardado(px, px, px * 0.16 + 36, (g) => {
    g.scale(px / 100, px / 100)
    veste(g, X, f, px, cor)
  })
  return {
    px, cor,
    des(c, z = 1) {
      if (z <= 0.004) return
      const s = escalaDe(c)
      c.save()
      if (z !== 1) c.scale(z, z)
      c.translate(-px / 2, -px / 2)
      p(c, s)
      c.restore()
    },
  }
}

// ---------- os cenários ----------
/** O corte inclinado das duas cores: a outra metade entra de lado (em pé, de baixo). u = quanto já entrou. */
export function metade(c: C, W: number, H: number, u: number) {
  c.beginPath()
  if (H > W) {
    const d = (1 - u) * H * 0.58
    c.moveTo(0, H * 0.535 + d)
    c.lineTo(W, H * 0.465 + d)
    c.lineTo(W, H * 1.6)
    c.lineTo(0, H * 1.6)
  } else {
    const d = (1 - u) * W * 0.6
    c.moveTo(W * 0.565 + d, 0)
    c.lineTo(W * 1.7, 0)
    c.lineTo(W * 1.7, H)
    c.lineTo(W * 0.435 + d, H)
  }
  c.closePath()
}
export const corteEm = (t: number, k: number) => vai(pr(t, 0, 0.6 * k))
/** Quanto das manchas cabe atrás das letras sem elas sumirem. */
const forcaQueLe = (cs: CoresKit) => [1, 0.8, 0.6, 0.45, 0.32].find((a) => [cs.destaque, cs.destaque2, cs.extra].every((k) => contraste(cs.tinta, mistura(cs.fundo, k, a * 0.6)) >= 3.2)) ?? 0.22
type Cenario = (X: Ctx, W: number, H: number, formas: FormaKit[], k: number) => Pinta
export const CENARIOS: Record<CenarioArte, Cenario> = {
  liso(X, W, H) {
    const cs = X.k.cores
    const [a, b = a] = limpas(cs)
    const R = Math.max(W, H)
    return (c, t) => {
      caixa(c, 0, 0, W, H, 0, cs.fundo)
      mancha(c, W * (0.86 + 0.04 * Math.sin(t * 0.5)), H * 0.08, R * 0.5, a, 0.13)
      mancha(c, W * (0.1 - 0.04 * Math.sin(t * 0.4)), H * 0.96, R * 0.46, b, 0.11)
    }
  },
  material(X, W, H) {
    const f = (estiloDe(X.k.placa)?.fundo ?? FUNDOS[X.p])(X, W, H)
    // (já montado: a abertura começa com ele na tela)
    return (c, t) => {
      caixa(c, 0, 0, W, H, 0, X.k.cores.fundo)
      c.save()
      f(c, t + 2)
      c.restore()
    }
  },
  duas(X, W, H, _formas, k) {
    const cor = telaNo(X, tomGrande(X))
    return (c, t) => {
      caixa(c, 0, 0, W, H, 0, X.k.cores.fundo)
      metade(c, W, H, corteEm(t, k))
      c.fillStyle = cor
      c.fill()
    }
  },
  degrade(X, W, H) {
    const [destaque, destaque2 = destaque, extra = destaque] = limpas(X.k.cores)
    const cores = { ...X.k.cores, destaque, destaque2, extra }
    const Y: Ctx = { ...X, k: { ...X.k, cores } }
    const forca = forcaQueLe(cores)
    return (c, t) => {
      caixa(c, 0, 0, W, H, 0, cores.fundo)
      aurora(c, Y, 0, 0, W, H, t * 2.4, X.n, forca)
    }
  },
  raios(X, W, H) {
    const cs = X.k.cores
    const cor = mistura(cs.fundo, limpas(cs)[0], 0.22)
    return (c, t) => {
      caixa(c, 0, 0, W, H, 0, cs.fundo)
      raios(c, W / 2, H / 2, Math.hypot(W, H) * 0.6, 14, cor, t * 0.16)
      mancha(c, W / 2, H / 2, Math.min(W, H) * 0.62, cs.fundo, 0.85)
    }
  },
  estampa(X, W, H, formas) {
    const cs = X.k.cores
    const passo = Math.min(W, H) * 0.21
    const es = formas.map((f) => elemento({ ...X, p: 'solida', k: { ...X.k, placa: 'solida', grafico: 'macio', acabamento: 'liso', traco: 0, textura: 'nenhuma' } }, f, passo * 0.46, cs.fundo, 0, mistura(cs.fundo, cs[tomNo(cs, f.cor, cs.fundo)], 0.26)))
    return (c, t) => {
      caixa(c, 0, 0, W, H, 0, cs.fundo)
      const anda = t * 22
      const [dx, dy] = [anda % (passo * es.length), (anda * 0.55) % (passo * 2)]
      for (let b = -2; b * passo < H + passo; b++)
        for (let a = -es.length; a * passo < W + passo; a++) {
          const i = (((a + b * 2) % es.length) + es.length) % es.length
          c.save()
          c.translate(a * passo + dx + (b % 2 ? passo / 2 : 0), b * passo + dy)
          c.rotate((i - es.length / 2) * 0.16)
          es[i].des(c)
          c.restore()
        }
      // (mais limpo atrás das letras)
      mancha(c, W / 2, H / 2, Math.min(W, H) * 0.6, cs.fundo, 0.75)
    }
  },
  grade(X, W, H) {
    const cs = X.k.cores
    const passo = 72
    const pontos = X.k.textura === 'pontos' || X.k.textura === 'reticula' || X.k.grafico === 'pontos'
    const luz = limpas(cs)[0]
    return (c, t) => {
      caixa(c, 0, 0, W, H, 0, cs.fundo)
      mancha(c, W / 2, H * 1.05, Math.max(W, H) * 0.62, luz, 0.2)
      const d = (t * 20) % passo
      malha(c, pontos ? 'pontos' : 'grade', d - passo * 2, d - passo * 2, W + passo * 3, H + passo * 3, passo, alfa(cs.tinta, pontos ? 0.3 : 0.13))
    }
  },
}
/** A textura do template por cima do cenário inteiro (o do material já tem a dele). */
export const texturaTela = (X: Ctx, cenario: CenarioArte): boolean => cenario !== 'material' && !['nenhuma', 'grade', 'pontos', 'pautado'].includes(X.k.textura)
/** As cores do cenário, lidas num quadro pequeno. */
export function lerCores(q: Quadro, pinta: (q: Quadro, t: number) => void): Mesa['chao'] {
  const k = 64 / Math.max(q.L, q.A)
  const cv = document.createElement('canvas')
  const [w, h] = [(cv.width = Math.round(q.L * k)), (cv.height = Math.round(q.A * k))]
  const c = cv.getContext('2d', { willReadFrequently: true })
  if (!c) return () => q.fu
  c.scale(k, k)
  pinta({ ...q, c }, 1.2)
  const d = c.getImageData(0, 0, w, h).data
  const prende = (n: number, max: number) => Math.max(0, Math.min(max, Math.round(n * k)))
  return (x, y, r) => {
    const soma = [0, 0, 0]
    let n = 0
    for (let b = prende(y - r, h - 1); b <= prende(y + r, h - 1); b++)
      for (let a = prende(x - r, w - 1); a <= prende(x + r, w - 1); a++, n++) for (let i = 0; i < 3; i++) soma[i] += d[(b * w + a) * 4 + i]
    return '#' + soma.map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('')
  }
}

// ---------- os textos ----------
export interface OpBloco {
  larg: number
  px: number
  linhas: number
  /** A maior altura que ele pode ter. */
  alto: number
  al?: 'esq' | 'centro'
  /** Dentro de uma placa do template, sobre esta cor. */
  placa?: Tom
  giro?: number
  /** A altura do logo (sem ela, a que combina com o título). */
  logo?: number
  /** Um título curto não cresce: há outra coisa maior na tela. */
  fixo?: boolean
}
/** O título do tamanho certo. Curtinho: a letra cresce até encher um bom pedaço da largura. Com uma palavrinha sozinha na última linha: uma linha
 *  a menos (e um pouco mais larga), se a letra não encolher demais. */
function noTamanho(X: Ctx, s: string, o: Pick<OpBloco, 'larg' | 'px' | 'linhas'>): Pick<OpBloco, 'larg' | 'px' | 'linhas'> {
  const mede = (q: typeof o) => compor(X, s, { papel: 'titulo', d: 0, min: 0.5, ...q })
  const B = mede(o)
  const n = B.ls.length
  if (n < 2) return { ...o, px: o.px * Math.max(1, Math.min(2, (o.larg * 0.62) / Math.max(1, B.w))) }
  const sobra = B.ls[n - 1].w / B.w
  if (sobra >= 0.42) return o
  const q = { larg: o.larg * 1.14, px: o.px, linhas: n - 1 }
  const C = mede(q)
  return C.ls.length < n && C.px >= B.px * (sobra < 0.3 ? 0.64 : 0.74) ? { ...q, px: (o.px * C.px) / B.px } : o
}
/** O logo, o título e o subtítulo, um embaixo do outro. Eles entram a partir de zero (quem põe na hora é `entrando`). */
export function bloco(m: Mesa, o: OpBloco): Peca {
  const { T, X, M } = m
  const { e } = X
  const al = o.al ?? 'centro'
  // (por cima da cena, a placa é sempre cheia; os templates sem placa ganham uma lisa, com um fio em volta)
  const nua = X.p === 'nada' && !estiloDe(X.k.placa)
  const XP: Ctx = { ...X, ...(nua && { p: 'solida' as const }), k: { ...X.k, opaco: 1, ...(nua && { placa: 'solida' as const, traco: 2 }) } }
  const Y: Ctx = o.placa ? noTom(XP, o.placa) : { ...X, solto: false }
  const atras = o.placa ? (vazada(X.k.placa) ? X.k.cores.fundo : X.k.cores[o.placa]) : m.chao(m.W / 2, m.H / 2, M * 0.2)
  const im = m.logo
  const comeco = im ? 0.16 : 0
  const linhas = m.tit && !o.fixo ? noTamanho(Y, m.tit, o) : o
  const monta = (px: number): Peca => {
    // (sozinho na tela, ele é o assunto)
    const h0 = o.logo ?? (m.tit || m.sub ? Math.min(M * 0.17, Math.min(px, o.px) * 1.15) : M * 0.34)
    const w = im ? Math.min(o.larg, (h0 * im.naturalWidth) / Math.max(1, im.naturalHeight)) : 0
    const h = im && w ? (w * im.naturalHeight) / Math.max(1, im.naturalWidth) : h0
    const { entrada } = X.k
    return pilha([
      im && peca(w, h, 0.5, (c, x, y, t) => { const u = pr(t, 0, 0.5); if (u > 0) poeLogo(c, im, x + w / 2, y + h / 2, w, h, Math.max(0.01, mola(u, 1.5)), atras) }),
      26 * e,
      titulo(Y, m.tit, { d: comeco, px, larg: linhas.larg, linhas: linhas.linhas, alinha: al }),
      22 * e,
      texto(Y, m.sub, {
        papel: 'texto', px: Math.min(46 * e, Math.min(px, o.px) * 0.42), larg: o.larg, linhas: 2, d: (T.sub - T.tit) / T.k, alinha: al, cor: Y.c.suave,
        ent: ['mascara', 'escreve', 'digita', 'embaralha'].includes(entrada) ? undefined : 'sobe',
      }),
    ], al)
  }
  let P = monta(linhas.px)
  for (let px = linhas.px * 0.92; P.h > o.alto && px > 44; px *= 0.92) P = monta(px)
  if (!P.h || !o.placa) return P
  return cartao(XP, P, { d: -0.2, al, n: 1, tom: o.placa, giro: o.giro, barra: 'titulo.exe', pad: [46 * e, 70 * e] })
}
/** Os textos na hora deles, no ritmo da abertura. Numa curta, eles correm para sobrar tempo de ler. */
export function entrando(m: Mesa, P: Peca): (c: C, x: number, y: number, t: number) => void {
  const { T, D } = m
  const k = Math.min(T.k, Math.max(0.22, (D * 0.8 - T.tit) / Math.max(0.4, P.fim)))
  return (c, x, y, t) => {
    const s = (t - T.tit) / k
    if (s > -0.2) P.des(c, x, y, s)
  }
}
export const caixaNo = (P: Pick<Peca, 'w' | 'h'>, x: number, y: number, folga = 0): Caixa => ({ x0: x - P.w / 2 - folga, y0: y - P.h / 2 - folga, x1: x + P.w / 2 + folga, y1: y + P.h / 2 + folga })
/** Uma letra desta cor se lê no cenário, de ponta a ponta do lugar dela. */
export function leBem(m: Mesa, b: Caixa, cor: string): boolean {
  const cs: number[] = []
  for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++) cs.push(contraste(cor, m.chao(b.x0 + ((b.x1 - b.x0) * (i + 0.5)) / 10, b.y0 + ((b.y1 - b.y0) * (j + 0.5)) / 4, 24)))
  cs.sort((p, q) => p - q)
  return cs[4] >= 3
}
/** O bloco no meio da tela: direto no cenário, se ele se lê ali, ou numa placa. */
export function noMeio(m: Mesa, o: OpBloco, y = m.H / 2): Peca {
  const P = bloco(m, o)
  return leBem(m, caixaNo(P, m.W / 2, y), m.X.c.tinta) ? P : bloco(m, { ...o, placa: 'fundo' })
}

// ---------- os efeitos ----------
/** Um anel de tracinhos que salta de uma batida. t conta desde ela. */
export function respingo(c: C, x: number, y: number, r: number, t: number, k: number, cor: string, n: number) {
  const u = pr(t, 0, 0.34 * k)
  if (t <= 0 || u >= 1) return
  c.save()
  c.translate(x, y)
  c.strokeStyle = cor
  c.lineCap = 'round'
  c.lineWidth = 9 * (1 - u) + 1
  c.beginPath()
  for (let i = 0; i < 12; i++) {
    const a = ((i + (n % 1)) / 12) * Math.PI * 2
    const [p, q] = [r * (0.62 + 0.5 * vai(u)), r * (0.7 + 0.62 * Math.sqrt(u))]
    c.moveTo(Math.cos(a) * p, Math.sin(a) * p)
    c.lineTo(Math.cos(a) * q, Math.sin(a) * q)
  }
  c.stroke()
  c.restore()
}
/** Um anel que se abre a partir de um ponto. */
export function onda(c: C, x: number, y: number, R: number, t: number, L: number, cor: string, lw: number) {
  const u = pr(t, 0, L)
  if (t <= 0 || u >= 1) return
  c.save()
  c.beginPath()
  c.arc(x, y, R * Math.sqrt(u), 0, Math.PI * 2)
  c.strokeStyle = cor
  c.lineWidth = lw * (1 - u)
  c.stroke()
  c.restore()
}
/** O tremor do quadro depois de cada batida (px). */
export function tremor(t: number, batidas: readonly number[], forca: number): [number, number] {
  let [x, y] = [0, 0]
  for (const b of batidas) {
    const u = (t - b) / 0.26
    if (u <= 0 || u >= 1) continue
    const f = forca * (1 - u) ** 2
    x += Math.sin(t * 92) * f
    y += Math.cos(t * 77) * f
  }
  return [x, y]
}

// ---------- o lugar dos elementos, e como eles chegam ----------
/** Em frações da tela, com o tamanho em frações do menor lado, e o giro. */
export type Lugar = readonly [x: number, y: number, tam: number, giro: number]
export type DoisJeitos = Record<'deitado' | 'pe', readonly Lugar[]>
export interface Posto {
  x: number
  y: number
  g: number
  E: Elemento
}
/** O que encosta nas letras vai para fora e encolhe, até soltar delas. */
export function solta({ W, H }: Mesa, x: number, y: number, px: number, b: Caixa | null): [number, number, number] {
  const a = Math.atan2((y - H / 2) / H, (x - W / 2) / W)
  for (let j = 0; b && j < 60; j++) {
    if (Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1)) >= px * 0.46) break
    x += Math.cos(a) * 11
    y += Math.sin(a) * 11
    px *= 0.985
  }
  return [x, y, px]
}
/** Cada elemento no lugar dele. */
export function colocar(m: Mesa, dois: DoisJeitos, b: Caixa | null, de = 0): Posto[] {
  const { W, H, M } = m
  return dois[m.v ? 'pe' : 'deitado'].map(([fx, fy, tam, g], i) => {
    const [x, y, px] = solta(m, W * fx, H * fy, M * tam, b)
    return { x, y, g, E: elemento(m.X, m.formas[(i + de) % m.formas.length], px, m.chao(x, y, px * 0.3), i) }
  })
}
/** De onde eles vêm: de fora da tela, do meio, do próprio lugar ou de cima dele, batendo. */
export type Vinda = 'fora' | 'meio' | 'lugar' | 'bate'
export const LEVA: Record<Vinda, number> = { fora: 0.8, meio: 0.85, lugar: 0.5, bate: 0.17 }
/** Eles entram, cada um na sua hora, e ficam boiando. */
export function emVolta(m: Mesa, ps: Posto[], quando: number[], vinda: Vinda): Pinta {
  const { W, H, M, T } = m
  const L = LEVA[vinda] * T.k
  // (os maiores por baixo)
  const ordem = ps.map((p, i) => ({ ...p, i, d: quando[i] ?? quando[quando.length - 1] })).sort((a, b) => b.E.px - a.E.px)
  return (c, t) => {
    for (const { x, y, g, E, i, d } of ordem) {
      if (t < d) continue
      const u = cl((t - d) / L)
      const lado = i % 2 ? -1 : 1
      const solto = cl((t - d - L * 0.7) / 0.8)
      let [px, py, z, giro] = [x, y, 1, g]
      if (u < 1) {
        if (vinda === 'fora') {
          const a = Math.atan2(y - H / 2, x - W / 2)
          const f = 1 - mola(u, 1.15)
          px += Math.cos(a) * M * 0.62 * f
          py += Math.sin(a) * M * 0.62 * f
          z = 0.72 + 0.28 * chega(u)
          giro += lado * 1.9 * (1 - freia(u))
        } else if (vinda === 'meio') {
          const f = freia(u)
          px = W / 2 + (x - W / 2) * f
          py = H / 2 + (y - H / 2) * f
          z = 0.3 + 0.7 * mola(u, 1.4)
          giro += lado * 2.6 * (1 - f)
        } else if (vinda === 'lugar') {
          z = mola(u, 2.2)
          giro += lado * 1.1 * (1 - chega(u))
        } else {
          z = 1 + 1.5 * (1 - u) ** 1.7
          giro += lado * 0.3 * (1 - u)
        }
      }
      c.save()
      if (vinda === 'bate') c.globalAlpha *= cl(u * 4)
      c.translate(px + Math.sin(t * 0.9 + i * 2.1) * M * 0.007 * solto, py + Math.cos(t * 0.8 + i * 1.7) * M * 0.009 * solto)
      c.rotate(giro + Math.sin(t * 0.7 + i * 1.3) * 0.07 * solto)
      E.des(c, z)
      c.restore()
    }
  }
}

export const poe = (m: Mesa, P: Peca, x = m.W / 2, y = m.H / 2) => {
  const f = entrando(m, P)
  return (c: C, t: number) => f(c, x - P.w / 2, y - P.h / 2, t)
}
/** Tudo o que se pinta com `f` cresce ou encolhe em volta do meio da tela. */
export const deTamanho = (m: Mesa, c: C, z: number, f: () => void) => {
  c.save()
  c.translate(m.W / 2, m.H / 2)
  c.scale(z, z)
  c.translate(-m.W / 2, -m.H / 2)
  f()
  c.restore()
}
