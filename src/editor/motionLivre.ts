// O desenho de um motion feito do zero: cada camada (texto, forma ou imagem) entra na hora e do jeito que a pessoa escolheu. As contas do
// desenho estão em core/motionLivre.ts; o texto usa as mesmas letras, entradas e destaques dos templates (motionEscrita.ts).
import { brilho, mistura, sobreCor, type FichaKit } from '../core/kits'
import { chaveDito, type Campos } from '../core/motion'
import type { Dito } from '../core/motionFala'
import {
  barrasDo, caixaDoDesenho, camposDoDesenho, ehTexto, espacoDoTexto, fichaDoDesenho, folgaDoFundo, juntas, caixaDaCamada, quadroDoDesenho,
  type Caixa, type CamadaForma, type CamadaImagem, type CamadaLivre, type CamadaTexto, type DesenhoLivre, type EntradaForma, type Vivo,
} from '../core/motionLivre'
import { IDS_FONTES, versaoFontes } from './fontesMo'
import { acaso, cl, degrade, freia, mola, pincelSeco, pr, quica, rasgado, semente, vai, type C } from './motionBase'
import { compor, fazCtx, fimEnf, pintarTexto, sombra, tempoDe, type Bloco, type Ctx, type OpTexto, type Quadro, type Tempo } from './motionEscrita'
import { peca, sonsTexto, type Peca, type Som } from './motionPecas'

// ---------- as imagens ----------
const imagens = new Map<string, HTMLImageElement>()
/** A imagem de uma camada, já pronta para desenhar (null = ainda não abriu). */
export function imagemLivre(src: string): HTMLImageElement | null {
  let im = imagens.get(src)
  if (!im) {
    if (imagens.size > 60) imagens.clear()
    imagens.set(src, (im = new Image()))
    // (quando ela chega, o que está parado na tela é desenhado de novo)
    im.onload = () => void versaoFontes.v++
    im.src = src
  }
  return im.complete && im.naturalWidth ? im : null
}
/** Antes de exportar (e nas miniaturas): as imagens do desenho já abertas. */
export async function imagensProntas(d: DesenhoLivre | undefined): Promise<void> {
  await Promise.all(
    (d?.camadas ?? []).map((c) => {
      if (c.tipo !== 'imagem' || imagemLivre(c.img)) return
      return imagens.get(c.img)!.decode().catch(() => undefined)
    }),
  )
}

// ---------- a ficha ----------
const fichas = new WeakMap<DesenhoLivre, FichaKit>()
/** O template com a cara de um desenho: é dele que vêm a saída e o som. */
export function fichaLivre(d: DesenhoLivre): FichaKit {
  let k = fichas.get(d)
  if (!k) fichas.set(d, (k = fichaDoDesenho(d, 'livre', 'Meu motion', IDS_FONTES)))
  return k
}

// ---------- os textos ----------
/** O que o motor de texto precisa saber para escrever uma camada. */
function ctxDo(c: CamadaTexto, Q: Quadro, n: number, dito?: Dito | null, idioma?: string): Ctx {
  const fundo = c.fundo?.cor ?? (brilho(c.cor) < 0.2 ? '#ffffff' : '#0b0a12')
  const k: FichaKit = {
    ...BASE, id: c.id, cores: { fundo, tinta: c.cor, destaque: c.efeito, destaque2: c.efeito, extra: c.realce }, fontes: { titulo: c.fonte, texto: c.fonte, detalhe: c.fonte },
    pesos: { titulo: c.peso, texto: c.peso, detalhe: c.peso }, caixa: c.caixa, esp: c.esp, acabamento: c.estilo, enfase: c.enf, entrada: c.ent,
  }
  const X = fazCtx(k, Q, n, undefined, dito, idioma)
  // (as cores escolhidas valem como estão)
  const cores = { ...X.c, destaque: c.realce, destaque2: c.efeito, realce: c.realce, realce2: c.realce, sobre: sobreCor(c.realce), gradTexto: [c.realce, mistura(c.realce, '#ffffff', 0.55)] }
  return { ...X, c: cores, borda: c.efeito, nu: true, solto: !!c.sombra && !c.fundo }
}
const BASE: FichaKit = {
  id: 'livre', n: '', desc: '', cores: { fundo: '#0b0a12', tinta: '#ffffff', destaque: '#ffffff', destaque2: '#ffffff', extra: '#ffffff' }, fontes: { titulo: 'inter', texto: 'inter', detalhe: 'inter' },
  pesos: { titulo: 700, texto: 700, detalhe: 700 }, caixa: false, acabamento: 'liso', esp: 0, raio: 14, traco: 0, opaco: 1, placa: 'nada', entrada: 'sobe', enfase: 'cor', selo: 'pilula', marca: 'disco',
  grafico: 'macio', letra: 'recorte', textura: 'nenhuma', saida: 'some', som: 'suave', tiras: false, soltos: false, quadros: 0,
}
const opTexto = (c: CamadaTexto, px: number, larg: number, solta: boolean): OpTexto => ({ papel: 'titulo', px, larg: larg + 1.5, linhas: 40, min: 0.3, lh: c.lh, alinha: c.alinha, solta, d: 0 })
/** O tamanho de um texto escrito nesta largura (px), na letra escolhida: uma palavra mais larga que isso passa dela. É a medida do estúdio. */
export function medirTexto(c: CamadaTexto, larg: number, pe: boolean): { w: number; h: number } {
  const X = ctxDo(c, quadroDoDesenho(pe), 0)
  const s = c.s.trim() || 'A'
  let B = compor(X, s, opTexto(c, c.px, larg, true))
  if (B.coube < 0.999) B = compor(X, s, opTexto(c, c.px, compor(X, s.replace(/\s+/g, '\n'), opTexto(c, c.px, 1e5, true)).w, true))
  return { w: Math.ceil(B.w), h: Math.round(B.h) }
}

/** Um texto como no desenho já vem arrumado: no estúdio, cada passo de um arrasto muda uma camada só. */
const arrumados = new WeakMap<CamadaTexto, { chave: string; X: Ctx; B: Bloco }>()
function comoNoDesenho(c: CamadaTexto, Q: Quadro, n: number): { X: Ctx; B: Bloco } {
  const chave = [versaoFontes.v, n, Q.w].join()
  let x = arrumados.get(c)
  if (x?.chave !== chave) {
    const X = ctxDo(c, Q, n)
    arrumados.set(c, (x = { chave, X, B: compor(X, c.s, opTexto(c, c.px, c.w, true)) }))
  }
  return x
}

interface Posto {
  c: CamadaLivre
  /** Onde ela ficou, com o texto que tem agora. */
  x: number
  y: number
  w: number
  h: number
  /** Num texto: o que ele escreve, já nas linhas. */
  s?: string
  X?: Ctx
  B?: Bloco
}
/**
 * Cada camada no lugar dela, com os textos do motion: o que foi trocado se arruma no espaço que há (a forma justa em volta dele cresce junto)
 * e só diminui quando não cabe. Um texto vazio não aparece.
 */
function arrumar(d: DesenhoLivre, campos: Campos, n: number, dito?: Dito | null): Posto[] {
  const Q = quadroDoDesenho(d.pe)
  const formas = new Map<string, { x: number; y: number; w: number; h: number }>()
  const out = d.camadas.flatMap((c, i): Posto[] => {
    if (!ehTexto(c)) return [{ c, x: c.x, y: c.y, w: c.w, h: c.h }]
    const s = campos[c.campo] ?? c.s
    if (!s.replace(/\*/g, '').trim()) return []
    if (s === c.s && !dito && !campos['@']) return [{ c, x: c.x, y: c.y, w: c.w, h: c.h, s, ...comoNoDesenho(c, Q, n + i * 7.3) }]
    const X = ctxDo(c, Q, n + i * 7.3, dito, campos['@'])
    if (s === c.s) return [{ c, x: c.x, y: c.y, w: c.w, h: c.h, s, X, B: compor(X, s, opTexto(c, c.px, c.w, true)) }]
    const e = espacoDoTexto(d, c)
    const [larg, alto] = [e.x1 - e.x0, e.y1 - e.y0]
    let B: Bloco
    for (let px = c.px; ; px *= 0.94) {
      // (na largura que a pessoa escolheu, as linhas quebram como no estúdio; nas outras, elas ficam parecidas)
      B = compor(X, s, opTexto(c, px, larg, !!c.fixa))
      if ((B.h <= alto + 1 && B.w <= larg + 2) || px < c.px * 0.3) break
    }
    const w = c.fixa ? c.w : B.w
    const x = c.fixa || c.alinha === 'esq' ? c.x : c.alinha === 'dir' ? c.x + c.w - w : Math.max(e.x0, Math.min(e.x1 - w, c.x + (c.w - w) / 2))
    // (do meio para fora, sem passar do espaço dele)
    const y = Math.max(e.y0, Math.min(e.y1 - B.h, c.y + (c.h - B.h) / 2))
    const f = e.abraca && d.camadas.find((o) => o.id === e.abraca)
    if (f) formas.set(f.id, { x: x - (c.x - f.x), y: y - (c.y - f.y), w: f.w + w - c.w, h: f.h + B.h - c.h })
    const fy = folgaDoFundo(c.fundo).y
    for (const b of barrasDo(d, c)) {
      const a = formas.get(b.id) ?? b
      const topo = Math.min(a.y, y - fy)
      formas.set(b.id, { x: b.x, y: topo, w: b.w, h: Math.max(a.y + a.h, y + B.h + fy) - topo })
    }
    return [{ c, x, y, w, h: B.h, s, X, B }]
  })
  return formas.size ? out.map((p) => ({ ...p, ...formas.get(p.c.id) })) : out
}
/** O desenho com cada camada onde ela está na tela: a posição, o tamanho e a letra que os textos do motion pediram. É assim que ele volta ao estúdio. */
export function comoEsta(d: DesenhoLivre, campos: Campos): DesenhoLivre {
  const ps = new Map(arrumar(d, campos, 0).map((p) => [p.c.id, p]))
  return {
    ...d,
    camadas: d.camadas.flatMap((c) => {
      const p = ps.get(c.id)
      if (!p) return []
      const { x, y, w, h } = p
      if (!ehTexto(c)) return x === c.x && y === c.y && w === c.w && h === c.h ? c : { ...c, x, y, w, h }
      return p.s === c.s ? c : { ...c, s: p.s!, x, y, w, h, px: Math.round(c.px * (p.B!.lh / (c.lh * c.px)) * 100) / 100 }
    }),
  }
}

// ---------- as formas ----------
type P2 = [number, number]
/** Um polígono, com os cantos arredondados. */
function poligono(ps: P2[], r: number): Path2D {
  const p = new Path2D()
  if (r < 0.5) ps.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)))
  else {
    const n = ps.length
    const meio = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    p.moveTo(...meio(ps[n - 1], ps[0]))
    ps.forEach((q, i) => {
      const [a, b] = [ps[(i + n - 1) % n], ps[(i + 1) % n]]
      const max = Math.min(Math.hypot(q[0] - a[0], q[1] - a[1]), Math.hypot(q[0] - b[0], q[1] - b[1])) * 0.48
      p.arcTo(...q, ...meio(q, b), Math.min(r, max))
    })
  }
  p.closePath()
  return p
}
function caminho(f: CamadaForma, w: number, h: number, dentro: number, n: number): Path2D {
  const p = new Path2D()
  const r = f.raio ?? 0
  // (o contorno fica do lado de dentro da caixa)
  const [x0, y0, W, H] = [dentro, dentro, Math.max(1, w - dentro * 2), Math.max(1, h - dentro * 2)]
  const em = (ps: P2[]): P2[] => ps.map(([x, y]) => [x0 + x * W, y0 + y * H])
  switch (f.qual) {
    case 'elipse':
      p.ellipse(w / 2, h / 2, W / 2, H / 2, 0, 0, Math.PI * 2)
      return p
    case 'linha':
      p.roundRect(x0, y0, W, H, Math.min(W, H) / 2)
      return p
    case 'tri':
      return poligono(em([[0.5, 0], [1, 1], [0, 1]]), r)
    case 'estrela':
      return poligono(em(Array.from({ length: 10 }, (_, i): P2 => {
        const a = -Math.PI / 2 + (i * Math.PI) / 5
        const k = i % 2 ? 0.42 : 1
        return [0.5 + (Math.cos(a) * k) / 1.902, (1.0 + Math.sin(a) * k) / 1.809]
      })), r)
    case 'seta': {
      const ponta = Math.min(0.55, (H * 0.95) / W)
      return poligono(em([[0, 0.32], [1 - ponta, 0.32], [1 - ponta, 0], [1, 0.5], [1 - ponta, 1], [1 - ponta, 0.68], [0, 0.68]]), r)
    }
    case 'fita': {
      const bico = Math.min(0.2, (H * 0.36) / W)
      return poligono(em([[0, 0], [1, 0], [1 - bico, 0.5], [1, 1], [0, 1], [bico, 0.5]]), 0)
    }
    case 'balao': {
      // o corpo e o biquinho embaixo, à esquerda
      const corpo = H * 0.8
      const q = Math.min(r || H * 0.18, corpo / 2, W / 2)
      const [a, b] = [x0 + Math.max(q, W * 0.14), x0 + Math.max(q, W * 0.14) + Math.min(W * 0.2, H * 0.3)]
      p.moveTo(x0 + q, y0)
      p.arcTo(x0 + W, y0, x0 + W, y0 + corpo, q)
      p.arcTo(x0 + W, y0 + corpo, x0, y0 + corpo, q)
      p.lineTo(b, y0 + corpo)
      p.lineTo(a - Math.min(W * 0.03, H * 0.06), y0 + H)
      p.lineTo(a, y0 + corpo)
      p.arcTo(x0, y0 + corpo, x0, y0, q)
      p.arcTo(x0, y0, x0 + W, y0, q)
      p.closePath()
      return p
    }
    case 'rasgo':
      return rasgado(w, h, n, Math.min(9, 3 + h * 0.02))
    default:
      p.roundRect(x0, y0, W, H, Math.min(r, W / 2, H / 2))
      return p
  }
}
/** Uma forma no canto (0, 0), com o tamanho dela. k = quanto da pincelada já foi dada. */
export function pintarForma(c: C, f: CamadaForma, w: number, h: number, n: number, k = 1) {
  const tinta = f.cor && f.cor2 ? degrade(c, 0, 0, w, h * 0.6, [f.cor, f.cor2]) : f.cor
  if (f.sombra) sombra(c, 'rgba(0,0,0,.42)', Math.min(34, 12 + h * 0.1), 0, Math.min(14, 4 + h * 0.04))
  if (f.qual === 'pincel') return pincelSeco(c, w, h, n, tinta ?? f.contorno ?? '#ffffff', k)
  const traco = f.contorno ? Math.min(f.traco ?? 0, Math.min(w, h) / 2) : 0
  const p = caminho(f, w, h, traco && f.qual !== 'rasgo' ? traco / 2 : 0, n)
  if (tinta) {
    c.fillStyle = tinta
    c.fill(p)
    if (traco) c.shadowColor = 'transparent'
  }
  if (traco) {
    c.strokeStyle = f.contorno!
    c.lineWidth = traco
    c.lineJoin = 'round'
    c.stroke(p)
  }
}
function pintarImagem(c: C, { img, raio, sombra: s }: CamadaImagem, w: number, h: number) {
  const im = imagemLivre(img)
  if (!im) return
  if (s) sombra(c, 'rgba(0,0,0,.42)', Math.min(34, 12 + h * 0.06), 0, Math.min(14, 4 + h * 0.03))
  if (raio) {
    const p = new Path2D()
    p.roundRect(0, 0, w, h, Math.min(raio, w / 2, h / 2))
    if (s) {
      c.fillStyle = '#00000001'
      c.fill(p)
    }
    c.shadowColor = 'transparent'
    c.clip(p)
  }
  // (numa caixa de outra proporção, ela a cobre toda)
  const k = Math.max(w / im.naturalWidth, h / im.naturalHeight)
  const [sw, sh] = [w / k, h / k]
  c.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, 0, 0, w, h)
}

// ---------- como cada forma chega ----------
const TEMPO: Record<EntradaForma, number> = { sobe: 0.5, mola: 0.55, corre: 0.5, abre: 0.45, desliza: 0.55, foco: 0.45, pisca: 0.5, cai: 0.7, zoom: 0.4, gira: 0.6, corte: 0.02 }
/** Põe o canvas no ponto u (0 a 1) da entrada de uma peça w × h que está no canto (0, 0). false = ela ainda não aparece. */
function entrar(c: C, ent: EntradaForma, u: number, w: number, h: number): boolean {
  if (u <= 0) return false
  if (u >= 1) return true
  const noMeio = (sx: number, sy = sx, giro = 0) => {
    c.translate(w / 2, h / 2)
    c.rotate(giro)
    c.scale(Math.max(0.001, sx), Math.max(0.001, sy))
    c.translate(-w / 2, -h / 2)
  }
  const e = freia(u)
  switch (ent) {
    case 'sobe':
      c.globalAlpha *= cl(u * 1.8)
      c.translate(0, (1 - e) * Math.min(120, 40 + h * 0.3))
      break
    case 'mola':
      c.globalAlpha *= cl(u * 4)
      noMeio(mola(u, 1.9))
      break
    case 'corre':
      c.beginPath()
      c.rect(-60, -60, (w + 120) * vai(u), h + 120)
      c.clip()
      break
    case 'abre':
      noMeio(e, 1)
      break
    case 'desliza':
      c.globalAlpha *= cl(u * 2)
      c.translate(-(1 - e) * Math.min(420, 120 + w * 0.5), 0)
      break
    case 'foco':
      c.globalAlpha *= vai(u)
      noMeio(1.07 - 0.07 * e)
      break
    case 'pisca':
      c.globalAlpha *= u < 0.12 ? 0.75 : u < 0.24 ? 0.06 : u < 0.36 ? 0.9 : u < 0.5 ? 0.16 : u < 0.6 ? 0.7 : 1
      break
    case 'cai':
      c.globalAlpha *= cl(u * 5)
      c.translate(0, -(1 - quica(u)) * Math.min(460, 180 + h))
      break
    case 'zoom':
      c.globalAlpha *= cl(u * 2.2)
      noMeio(1 + 0.8 * (1 - e))
      break
    case 'gira':
      c.globalAlpha *= cl(u * 3)
      noMeio(mola(u, 1.3), undefined, (1 - e) * -1.9)
      break
  }
  return true
}
/** O que ela continua fazendo, `t` s depois de ter entrado: começa devagar, sem um tranco. */
function mexer(c: C, v: Vivo, t: number, w: number, h: number) {
  if (t <= 0) return
  const a = vai(t / 0.9)
  const onda = (s: number) => Math.sin((t * Math.PI * 2) / s) * a
  if (v === 'flutua') return c.translate(0, onda(3.4) * 12)
  c.translate(w / 2, h / 2)
  if (v === 'pulsa') {
    const s = 1 + onda(1.5) * 0.035
    c.scale(s, s)
  } else c.rotate(v === 'gira' ? (t - Math.min(t, 0.9) * 0.5) * 0.7 : onda(2.6) * 0.055)
  c.translate(-w / 2, -h / 2)
}

// ---------- o fundo dos textos ----------
/** As caixas atrás de um texto que está em (0, 0): uma só ou uma em cada linha. */
function fundosDo(c: CamadaTexto, B: Bloco, w: number): { x: number; y: number; w: number; h: number; lin: number }[] {
  const f = c.fundo!
  const { x: fx, y: fy } = folgaDoFundo(f)
  const de = (l: number) => (c.alinha === 'centro' ? (w - l) / 2 : c.alinha === 'dir' || B.dir ? w - l : 0)
  if (f.jeito === 'caixa') {
    // (com a largura escolhida por ela, a caixa é essa largura)
    const l = c.fixa ? Math.max(w, B.w) : B.w
    return [{ x: de(l) - fx, y: -fy, w: l + fx * 2, h: B.h + fy * 2, lin: 0 }]
  }
  // (cada tira tem a altura da letra e a folga: linhas bem juntas se encostam)
  const alto = B.cap + fy * 2 + B.px * 0.16
  return B.ls.map((l, lin) => ({ x: de(l.w) - fx, y: lin * B.lh + (B.lh - alto) / 2, w: l.w + fx * 2, h: alto, lin }))
}
const SECO: ReadonlySet<string> = new Set(['corte', 'pisca', 'glitch', 'digita', 'embaralha'])
const DE_MOLA: ReadonlySet<string> = new Set(['mola', 'cai', 'estica', 'zoom'])
/** Quanto o fundo sai na frente das letras (s). */
const FRENTE = 0.12
function pintarFundo(c: C, k: CamadaTexto, B: Bloco, T: Tempo, w: number, t: number) {
  const ini = Math.max(0, T.d - FRENTE)
  for (const f of fundosDo(k, B, w)) {
    // (junto com a fala, a tira de cada linha espera a primeira palavra dela)
    const d = f.lin ? (T.ws ? Math.max(ini, T.ws[B.ls[f.lin].ps[0].i] - FRENTE) : ini + f.lin * 0.09) : ini
    const u = pr(t, d, SECO.has(k.ent) ? 0.06 : 0.42)
    if (u <= 0) continue
    c.save()
    c.fillStyle = k.fundo!.cor
    let [x, y, W, H] = [f.x, f.y, f.w, f.h]
    if (DE_MOLA.has(k.ent)) {
      const s = Math.max(0.01, mola(u, 1.5))
      ;[x, y, W, H] = [x + (W * (1 - s)) / 2, y + (H * (1 - s)) / 2, W * s, H * s]
    } else {
      const s = freia(u)
      x += k.alinha === 'centro' ? (W * (1 - s)) / 2 : k.alinha === 'dir' ? W * (1 - s) : 0
      W *= s
    }
    if (k.sombra) sombra(c, 'rgba(0,0,0,.36)', 26, 0, 8)
    c.beginPath()
    c.roundRect(x, y, W, H, Math.max(0, Math.min(k.fundo!.raio, W / 2, H / 2)))
    c.fill()
    c.restore()
  }
}

// ---------- a peça ----------
let folha: HTMLCanvasElement | null = null
/** Uma camada transparente com partes que se cobrem é pintada à parte: senão uma apareceria por baixo da outra. */
function comTransparencia(c: C, a: number, f: (g: C) => void) {
  const { width: w, height: h } = c.canvas
  folha ??= document.createElement('canvas')
  if (folha.width !== w || folha.height !== h) {
    folha.width = w
    folha.height = h
  }
  const g = folha.getContext('2d')!
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.clearRect(0, 0, w, h)
  g.setTransform(c.getTransform())
  g.save()
  f(g)
  g.restore()
  c.save()
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.globalAlpha *= a
  c.drawImage(folha, 0, 0)
  c.restore()
}

export interface PecaLivre extends Peca {
  /** O que ele ocupa de verdade, com os textos de agora, contado do canto do desenho. */
  caixa: Caixa
  /** As horas em que algo entra por conta própria (s). */
  marcas: number[]
  /** Alguma camada continua se mexendo. */
  viva: boolean
  /** Quando cada camada acaba de entrar (s). */
  entram: ReadonlyMap<string, number>
  /** O desenho no lugar dele no quadro, com tudo já na tela e parado: é como ele aparece no estúdio. so = só esta camada se mexe, e está no instante t. */
  parado: (c: C, so?: { id: string; t: number } | null) => void
}
/** O motion inteiro. O canto (0, 0) dele é o do desenho como foi feito: trocar um texto não tira nada do lugar. */
export function pecaLivre(d: DesenhoLivre, campos: Campos, dito?: Dito | null): PecaLivre {
  const b = caixaDoDesenho(d)
  const ps = arrumar(d, campos, 1, dito)
  const sons: Som[] = []
  const chegadas: number[] = []
  const entram = new Map<string, number>()
  let fim = 0
  const cx: Caixa[] = []
  const pintores = ps.map((p) => {
    const { c, x, y, w, h } = p
    const n = semente(c.id)
    let desenha: (g: C, t: number) => void
    let entrou: number
    let d0 = c.quando
    if (c.tipo === 'texto') {
      const [X, B] = [p.X!, p.B!]
      const quando = dito?.[chaveDito(p.s!)]
      const T = tempoDe(X, B, { d: c.quando + (c.fundo ? FRENTE : 0), ent: c.ent, quando })
      entrou = fimEnf(X, B, T)
      d0 = T.d
      sons.push(...sonsTexto(X, B, opTexto(c, c.px, w, true), T))
      // (o texto fica no meio da altura dele e encosta no lado escolhido)
      const dx = c.alinha === 'centro' ? (w - B.w) / 2 : c.alinha === 'dir' || B.dir ? w - B.w : 0
      desenha = (g, t) => {
        g.translate(0, (h - B.h) / 2)
        if (c.fundo) pintarFundo(g, c, B, T, w, t)
        pintarTexto(g, X, B, T, dx, 0, t, c.cor, c.alinha)
      }
      const f = folgaDoFundo(c.fundo)
      cx.push(caixaDaCamada({ x: x + dx - f.x, y: y + (h - B.h) / 2 - f.y, w: B.w + f.x * 2, h: B.h + f.y * 2, giro: c.giro }))
    } else {
      entrou = c.quando + TEMPO[c.ent]
      const corre = c.tipo === 'forma' && c.qual === 'pincel' && c.ent === 'corre'
      desenha = (g, t) => {
        const u = pr(t, c.quando, TEMPO[c.ent])
        if (corre ? u <= 0 : !entrar(g, c.ent, u, w, h)) return
        if (c.tipo === 'forma') pintarForma(g, c, w, h, n, corre ? vai(u) : 1)
        else pintarImagem(g, c, w, h)
      }
      cx.push(caixaDaCamada({ x, y, w, h, giro: c.giro }))
    }
    fim = Math.max(fim, entrou)
    entram.set(c.id, entrou)
    chegadas.push(d0)
    const junto = (c.tipo === 'texto' && (!!c.fundo || c.estilo !== 'liso' || !!c.sombra)) || (c.tipo === 'forma' && !!c.cor && !!c.contorno) || (c.tipo !== 'texto' && !!c.sombra)
    return (g: C, t: number, parada = false) => {
      if (t < Math.min(c.quando, d0) - FRENTE) return
      const a = c.opaco ?? 1
      if (a <= 0) return
      g.save()
      g.translate(x, y)
      if (c.giro) {
        g.translate(w / 2, h / 2)
        g.rotate((c.giro * Math.PI) / 180)
        g.translate(-w / 2, -h / 2)
      }
      if (c.vivo && !parada) mexer(g, c.vivo, t - entrou, w, h)
      if (a < 1 && junto) comTransparencia(g, a, (z) => desenha(z, t))
      else {
        g.globalAlpha *= a
        desenha(g, t)
      }
      g.restore()
    }
  })
  // um som para cada chegada: o que entra junto soa como um só
  let antes = -1
  let i = 0
  for (const t of chegadas.toSorted((x, y) => x - y)) {
    if (antes >= 0 && t - antes < 0.16) continue
    sons.push([t, i ? 'item' : 'entra', 1 + Math.min(i, 8) * 0.06])
    antes = t
    i++
  }
  const caixa = juntas(cx) ?? { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 }
  return {
    ...peca(b.x1 - b.x0, b.y1 - b.y0, fim, (g, x, y, t) => {
      g.save()
      g.translate(x - b.x0, y - b.y0)
      for (const p of pintores) p(g, t)
      g.restore()
    }, sons.sort((x, y) => x[0] - y[0])),
    caixa: { x0: caixa.x0 - b.x0, y0: caixa.y0 - b.y0, x1: caixa.x1 - b.x0, y1: caixa.y1 - b.y0 },
    marcas: chegadas,
    viva: d.camadas.some((c) => !!c.vivo),
    entram,
    parado(g, so) {
      pintores.forEach((p, i) => (so?.id === ps[i].c.id ? p(g, so.t) : p(g, fim + 2, true)))
    },
  }
}
const pecas = new WeakMap<DesenhoLivre, { v: number; p: PecaLivre }>()
/** A peça de um desenho com os textos dele. (No estúdio, o palco e a linha do tempo a pedem a cada mudança.) */
export function pecaDo(d: DesenhoLivre): PecaLivre {
  let x = pecas.get(d)
  if (x?.v !== versaoFontes.v) pecas.set(d, (x = { v: versaoFontes.v, p: pecaLivre(d, camposDoDesenho(d)) }))
  return x.p
}
/** Os pesos de cada letra que o desenho usa. */
export const letrasDoDesenho = (d: DesenhoLivre): [string, number][] => d.camadas.filter(ehTexto).map((c) => [c.fonte, c.peso])
/** Um motion com este desenho, para uma miniatura ou para o palco do estúdio. */
export const motionDe = (d: DesenhoLivre, texto?: string) => ({ tpl: 'lv' as const, campos: camposDoDesenho(d, texto), dur: d.dur, livre: d })
/** Um número qualquer, sempre o mesmo, para os traços à mão de uma forma. */
export const sorteDa = (id: string) => acaso(semente(id)) * 100
