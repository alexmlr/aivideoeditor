// Os modelos de abertura e de encerramento (aba Abertura): Canvas 2D, como função do tempo. A mesma função desenha a miniatura do
// painel, a prévia e os quadros da exportação. As contas são num quadro de 1920×1080 (em pé, 1080×1920); o destino só muda a escala.
import { contraste, legivel } from '../core/kits'
import type { LadoVinheta, ModeloVinheta, Vinheta } from '../core/vinheta'
import { fonteMo, ligarFonte } from './fontesMo'

type C = CanvasRenderingContext2D
/** As imagens da pessoa já carregadas. */
export interface ImagensModelo {
  logo?: HTMLImageElement | null
  foto?: HTMLImageElement | null
}
/** O que cada modelo recebe para desenhar o instante t (s) de uma vinheta de D segundos. */
interface Quadro {
  c: C
  /** O quadro (largura e altura) e o centro dele. */
  L: number
  A: number
  cx: number
  cy: number
  /** Em pé (9:16). */
  v: boolean
  t: number
  D: number
  /** O tempo das entradas: numa vinheta curta, elas andam mais rápido. */
  e: number
  m: ModeloVinheta
  logo?: HTMLImageElement | null
  foto?: HTMLImageElement | null
}

// ---------- ritmo ----------
const cl = (x: number) => Math.max(0, Math.min(1, x))
/** Quanto já passou (0 a 1) de algo que começa em `ini` e dura `dur`. */
const pr = (t: number, ini: number, dur: number) => cl((t - ini) / dur)
const chega = (x: number) => 1 - Math.pow(1 - cl(x), 3)
const freia = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * cl(x)))
const vai = (x: number) => {
  const p = cl(x)
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
}
/** Passa um pouco do ponto e volta. */
const mola = (x: number) => {
  const p = cl(x) - 1
  return 1 + 2.7 * p * p * p + 1.7 * p * p
}
/** Um número de 0 a 1 que parece sorteado, sempre o mesmo para o mesmo n. */
const acaso = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

// ---------- os tempos que o som também usa (vinhetaSintese.ts) ----------
/** Tipografia: os grupos de palavras (a de uma ou duas letras anda com a seguinte), quanto cada um fica e quando entra o título. */
export function tempoTipografia(titulo: string, D: number) {
  const gs: string[] = []
  for (const p of titulo.trim().split(/\s+/).filter(Boolean)) {
    const u = gs[gs.length - 1]
    if (u && u.length <= 2) gs[gs.length - 1] = u + ' ' + p
    else gs.push(p)
  }
  const passo = Math.min(0.46, (D * 0.56) / Math.max(1, gs.length))
  return { gs, passo, fimA: passo * gs.length }
}
/** Digitação: quando a primeira letra entra e quanto a frase leva. */
export const tempoDigita = (letras: number, D: number) => ({ ini: 0.5 * Math.min(1, D / 4), dura: Math.min(D * 0.5, letras / 15) })
/** Contagem: quantos números e quanto cada um fica. */
export function tempoContagem(D: number) {
  const n = Math.max(2, Math.min(5, Math.round(D)))
  return { n, passo: D / n }
}
/** Inscreva-se: em que ponto da duração vem o clique. */
export const CLICA_INSCREVA = 0.46
/** O botão dela, antes e depois do clique: "Seguir", quando o texto convida a seguir o perfil. */
export const botaoDe = (texto: string): [string, string] => (!/inscrev/i.test(texto) && /\b(siga|sigam|segue|seguir|perfil)\b/i.test(texto) ? ['Seguir', 'Seguindo'] : ['Inscrever-se', 'Inscrito'])
/** A cor dele depois do clique. */
const CLICADO = '#f3f2f8'

// ---------- cores ----------
const rgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16) || 0
  return [n >> 16, (n >> 8) & 255, n & 255]
}
const mistura = (a: string, b: string, k: number) => {
  const x = rgb(a)
  const y = rgb(b)
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')
}
const alfa = (h: string, a: number) => 'rgba(' + rgb(h).join(',') + ',' + Math.max(0, a).toFixed(3) + ')'
/** A cor do texto por cima desta. */
const sobre = (h: string) => {
  const [r, g, b] = rgb(h)
  return 0.299 * r + 0.587 * g + 0.114 * b > 165 ? '#14121d' : '#ffffff'
}
const NOITE = '#08070f'
/** A cor clareada para um texto em cima do escuro. Uma escura (o preto de uma marca) clareia mais, até se ler. */
const letreiro = (h: string, k: number) => legivel(mistura(h, '#ffffff', k), NOITE, 7)

// ---------- texto ----------
interface Letra {
  id: string
  peso: number
  /** Espaço entre as letras (em frações do tamanho). */
  esp?: number
  caixa?: boolean
}
interface Texto {
  px: number
  /** Altura de cada linha, do bloco e de uma maiúscula. */
  lh: number
  alt: number
  cap: number
  w: number
  linhas: { w: number; ps: { s: string; x: number; w: number }[] }[]
}
const familia = (id: string) => '"' + fonteMo(id).fam + '","Poppins","Segoe UI",Arial,sans-serif'
/** Como o canvas devolve cada letra que já recebeu: trocar a letra é caro, e quem já está com ela não troca. */
const posta = new Map<string, [string, string]>()
function usar(c: C, f: Letra, px: number) {
  const letra = f.peso + ' ' + px + 'px ' + familia(f.id)
  const esp = (f.esp || 0) * px + 'px'
  const ja = posta.get(letra + esp)
  if (!ja || c.font !== ja[0] || c.letterSpacing !== ja[1]) {
    c.font = letra
    c.letterSpacing = esp
    if (posta.size > 300) posta.clear()
    posta.set(letra + esp, [c.font, c.letterSpacing])
  }
  c.textBaseline = 'alphabetic'
  c.textAlign = 'left'
}
const memo = new Map<string, Texto>()
// medidas feitas antes de a fonte chegar não valem
if (typeof document !== 'undefined')
  document.fonts?.addEventListener?.('loadingdone', () => {
    memo.clear()
    posta.clear()
  })

/** O texto no maior tamanho (até px) em que cabe na largura, no número de linhas e na altura (maxA), com as linhas parecidas entre si. */
function texto(c: C, bruto: string, f: Letra, maxW: number, maxL: number, px: number, lh = 1.08, maxA = Infinity): Texto {
  const s = f.caixa ? bruto.toLocaleUpperCase('pt-BR') : bruto
  const k = [s, f.id, f.peso, f.esp, maxW, maxL, px, lh, maxA].join('|')
  const feito = memo.get(k)
  if (feito) return feito
  const pals = s.trim().split(/\s+/).filter(Boolean)
  const quebra = (tam: number, larg: number) => {
    usar(c, f, tam)
    const esp = c.measureText(' ').width
    const out: Texto['linhas'] = []
    for (const p of pals) {
      const w = c.measureText(p).width
      const u = out[out.length - 1]
      if (u && u.w + esp + w <= larg) {
        u.ps.push({ s: p, x: u.w + esp, w })
        u.w += esp + w
      } else out.push({ w, ps: [{ s: p, x: 0, w }] })
    }
    return out
  }
  const cabe = (ini: number, max: number, min: number) => {
    let tam = ini
    let ls = quebra(tam, maxW)
    while (tam > min && (ls.length > max || ls.some((l) => l.w > maxW))) ls = quebra((tam *= 0.94), maxW)
    if (ls.length > 1) {
      // a menor largura que ainda dá o mesmo número de linhas
      let a = Math.max(...pals.map((p) => c.measureText(p).width))
      let b = maxW
      for (let i = 0; i < 9; i++) {
        const meio = (a + b) / 2
        if (quebra(tam, meio).length <= ls.length) b = meio
        else a = meio
      }
      ls = quebra(tam, b)
    }
    return { tam, ls }
  }
  const monta = (max: number) => {
    let { tam, ls } = cabe(px, max, px * 0.25)
    // uma palavrinha sozinha na última linha: com uma linha a menos fica melhor, se a letra não encolher demais
    if (ls.length > 1 && ls[ls.length - 1].w < 0.4 * Math.max(...ls.map((l) => l.w))) {
      const n = cabe(tam, ls.length - 1, tam * 0.7)
      if (n.ls.length < ls.length) ({ tam, ls } = n)
    }
    // o acento de uma linha não encosta na de cima: elas se afastam o que for preciso
    usar(c, f, tam)
    const med = ls.map((l) => c.measureText(l.ps.map((p) => p.s).join(' ')))
    const alto = med.reduce((h, m, i) => (i ? Math.max(h, (med[i - 1].actualBoundingBoxDescent + m.actualBoundingBoxAscent) / tam + 0.06) : h), lh)
    // passou da altura: encolhe tudo por igual
    const z = Math.min(1, maxA / Math.max(1, ls.length * tam * alto))
    return { tam: tam * z, alto, ls: z < 1 ? ls.map((l) => ({ w: l.w * z, ps: l.ps.map((p) => ({ s: p.s, x: p.x * z, w: p.w * z })) })) : ls }
  }
  let r = monta(maxL)
  // quem manda é a altura: com uma linha a menos a letra pode ficar maior
  if (maxA < Infinity)
    for (let n = r.ls.length - 1; n > 0; n--) {
      const o = monta(n)
      if (o.tam > r.tam) r = o
    }
  const { tam, alto, ls: linhas } = r
  usar(c, f, tam)
  const T: Texto = { px: tam, lh: tam * alto, alt: linhas.length * tam * alto, cap: c.measureText('H').actualBoundingBoxAscent, w: Math.max(0, ...linhas.map((l) => l.w)), linhas }
  if (memo.size > 400) memo.clear()
  memo.set(k, T)
  return T
}
interface Jeito {
  al?: 'esq' | 'meio'
  /** Cada palavra sobe de trás de uma linha invisível: quanto já subiu (0 a 1), pela ordem dela. */
  sobe?: (i: number) => number
  op?: (i: number) => number
  /** Só o contorno, desta espessura. */
  traco?: number
}
/** Escreve o bloco com o topo em y; x = a borda esquerda, ou o meio. */
function escreve(c: C, T: Texto, f: Letra, x: number, y: number, cor: string | CanvasGradient, { al = 'meio', sobe, op, traco }: Jeito = {}) {
  usar(c, f, T.px)
  c.fillStyle = cor
  c.strokeStyle = cor
  let i = 0
  const ga = c.globalAlpha
  T.linhas.forEach((l, n) => {
    const x0 = al === 'meio' ? x - l.w / 2 : x
    const y0 = y + n * T.lh
    // (as maiúsculas ficam no meio da linha)
    const base = y0 + T.lh * 0.5 + T.cap * 0.5
    if (sobe) {
      c.save()
      c.beginPath()
      c.rect(x0 - T.px * 0.2, y0 - T.px * 0.12, l.w + T.px * 0.4, T.lh + T.px * 0.2)
      c.clip()
    }
    for (const p of l.ps) {
      const dy = sobe ? (1 - sobe(i)) * T.lh * 1.25 : 0
      if (op) c.globalAlpha = ga * cl(op(i))
      if (traco) {
        c.lineWidth = traco
        c.strokeText(p.s, x0 + p.x, base + dy)
      } else c.fillText(p.s, x0 + p.x, base + dy)
      i++
    }
    if (sobe) c.restore()
  })
  c.globalAlpha = ga
}

// ---------- peças ----------
const caixa = (c: C, x: number, y: number, w: number, h: number, r: number) => {
  c.beginPath()
  c.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, r))
}
function cheio(q: Quadro, cor: string | CanvasGradient) {
  q.c.fillStyle = cor
  q.c.fillRect(0, 0, q.L, q.A)
}
/** Uma luz redonda que some nas bordas. */
function bolha(c: C, x: number, y: number, r: number, cor: string, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, alfa(cor, a))
  g.addColorStop(0.45, alfa(cor, a * 0.5))
  g.addColorStop(1, alfa(cor, 0))
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
const degrade = (c: C, x0: number, y0: number, x1: number, y1: number, ...cs: string[]) => {
  const g = c.createLinearGradient(x0, y0, x1, y1)
  cs.forEach((k, i) => g.addColorStop(cs.length > 1 ? i / (cs.length - 1) : 0, k))
  return g
}
/** A imagem preenchendo a caixa, sem deformar. */
function cobre(c: C, im: HTMLImageElement, x: number, y: number, w: number, h: number, z = 1) {
  const iw = im.naturalWidth || 1
  const ih = im.naturalHeight || 1
  const k = Math.max(w / iw, h / ih) * z
  c.drawImage(im, x + (w - iw * k) / 2, y + (h - ih * k) / 2, iw * k, ih * k)
}
const LUZ_CLARA = 0.85
/** A luz das partes mais claras de uma foto (0 a 1), as que disputam com o texto. `d` = os pontos dela (RGBA). */
export function luzDosPontos(d: ArrayLike<number>): number {
  const ls: number[] = []
  for (let i = 0; i < d.length; i += 4) ls.push((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255)
  ls.sort((a, b) => a - b)
  const em = (p: number) => ls[Math.min(ls.length - 1, Math.floor(p * ls.length))] ?? LUZ_CLARA
  // (uma lâmpada pequena também conta, mas não manda sozinha)
  return Math.max(em(0.9), 0.6 * em(0.99))
}
/** Quanto cobrir a foto: `peso` é o de uma foto clara. Numa mais escura o véu afina, e as partes claras ficam com o mesmo brilho atrás
 *  do texto; assim, um fundo já escuro (como o que a IA cria) não desaparece. */
export const veuDaFoto = (peso: number, luz: number) => Math.max(0.22, Math.min(peso + 0.08, 1 - ((1 - peso) * LUZ_CLARA) / Math.max(0.05, luz)))
const medidas = new WeakMap<HTMLImageElement, number>()
function luzDaFoto(im: HTMLImageElement): number {
  let luz = medidas.get(im)
  if (luz != null) return luz
  luz = LUZ_CLARA
  try {
    const c = Object.assign(document.createElement('canvas'), { width: 32, height: 18 }).getContext('2d', { willReadFrequently: true })!
    c.drawImage(im, 0, 0, 32, 18)
    luz = luzDosPontos(c.getImageData(0, 0, 32, 18).data)
  } catch {
    /* sem como medir: a de uma foto clara */
  }
  medidas.set(im, luz)
  return luz
}
/** A foto de fundo, chegando perto bem devagar, e a cor por cima dela para o texto se ler. */
function deFoto(q: Quadro, peso = 0.62) {
  const { c, L, A, t, D, foto, m } = q
  cobre(c, foto!, 0, 0, L, A, 1 + 0.08 * (t / D))
  cheio(q, alfa(mistura(m.c1, NOITE, 0.72), veuDaFoto(peso, luzDaFoto(foto!))))
  cheio(q, degrade(c, 0, 0, 0, A, alfa(NOITE, 0.25), alfa(NOITE, 0), alfa(NOITE, 0.5)))
}
/** Cores que se movem devagar atrás de tudo. */
function luzes(q: Quadro, base: string, forca = 0.75) {
  const { c, L, A, t, m } = q
  cheio(q, base)
  c.save()
  c.globalCompositeOperation = 'screen'
  const cores = [m.c1, m.c2, mistura(m.c1, m.c2, 0.5), mistura(m.c1, NOITE, 0.25)]
  cores.forEach((cor, i) => {
    const x = L * (0.5 + 0.42 * Math.cos(t * 0.33 + i * 1.7))
    const y = A * (0.5 + 0.46 * Math.sin(t * 0.41 + i * 2.4))
    bolha(c, x, y, Math.max(L, A) * (0.4 + 0.07 * Math.sin(t * 0.5 + i)), cor, forca * (i === 3 ? 0.6 : 1))
  })
  c.restore()
}
/** O escuro nas bordas. */
function bordas(q: Quadro, a = 0.5) {
  const { c, L, A, cx, cy } = q
  const g = c.createRadialGradient(cx, cy, Math.min(L, A) * 0.35, cx, cy, Math.hypot(L, A) * 0.56)
  g.addColorStop(0, alfa(NOITE, 0))
  g.addColorStop(1, alfa(NOITE, a))
  cheio(q, g)
}
/** O logo dentro de uma caixa centrada em (x, y). */
function poeLogo(c: C, im: HTMLImageElement, x: number, y: number, w: number, h: number, z = 1) {
  const k = Math.min(w / (im.naturalWidth || 1), h / (im.naturalHeight || 1)) * z
  const a = im.naturalWidth * k
  const b = im.naturalHeight * k
  c.drawImage(im, x - a / 2, y - b / 2, a, b)
}
/** Tudo o que vem depois cresce bem devagar em volta do centro. */
function respira(q: Quadro, quanto = 0.04) {
  const z = 1 + quanto * (q.t / q.D)
  q.c.translate(q.cx, q.cy)
  q.c.scale(z, z)
  q.c.translate(-q.cx, -q.cy)
}
/** Uma coluna centrada (logo, título, texto menor): devolve o topo de cada peça. */
function coluna(q: Quadro, hs: number[], vao: number): number[] {
  const tem = hs.filter((h) => h > 0)
  let y = q.cy - (tem.reduce((a, b) => a + b, 0) + vao * Math.max(0, tem.length - 1)) / 2
  return hs.map((h) => {
    const y0 = y
    if (h > 0) y += h + vao
    return y0
  })
}
/** Um traço que se desenha por um caminho de comprimento n. */
function tracar(c: C, n: number, k: number) {
  c.setLineDash([n * cl(k), n])
}

// ---------- os modelos ----------
interface Modelo {
  id: string
  n: string
  lado: LadoVinheta
  /** O que ele tem de próprio, numa frase curta. */
  dica: string
  fontes: Letra[]
  /** Duas cores que combinam com ele. */
  cores: [string, string]
  /** Precisa de um logo para mostrar o melhor dele. */
  logo?: boolean
  desenha: (q: Quadro) => void
}
const SORA: Letra = { id: 'sora', peso: 700, esp: -0.025 }
const SORA_LEVE: Letra = { id: 'sora', peso: 400, esp: 0.005 }
const ANTON: Letra = { id: 'anton', peso: 400, esp: 0.005, caixa: true }
const OUTFIT: Letra = { id: 'outfit', peso: 600, esp: -0.01 }
const OUTFIT_LEVE: Letra = { id: 'outfit', peso: 400, esp: 0.02 }
const SPACE: Letra = { id: 'space', peso: 700, esp: -0.03, caixa: true }
const MONO: Letra = { id: 'jetbrains', peso: 500, esp: 0.02 }
const JAKARTA: Letra = { id: 'jakarta', peso: 800, esp: -0.025 }
const JAKARTA_LEVE: Letra = { id: 'jakarta', peso: 500, esp: 0 }
const JAKARTA_CAMPO: Letra = { id: 'jakarta', peso: 600, esp: -0.015 }
const JAKARTA_BOTAO: Letra = { ...JAKARTA, peso: 700 }
const SORA_MEIO: Letra = { ...SORA_LEVE, peso: 600 }
const SORA_FORTE: Letra = { ...SORA, peso: 800 }

export const MODELOS: Modelo[] = [
  {
    id: 'aurora',
    n: 'Gradiente',
    lado: 'abre',
    dica: 'Cores que se movem e o título subindo palavra por palavra',
    fontes: [SORA, SORA_LEVE],
    cores: ['#7a5cff', '#19b4ff'],
    desenha(q) {
      const { c, L, e, v, m, logo, cx } = q
      if (q.foto) deFoto(q)
      else luzes(q, mistura(m.c1, NOITE, 0.88))
      bordas(q)
      respira(q)
      const T = texto(c, m.titulo, SORA, L * 0.82, v ? 4 : 2, v ? 128 : 156)
      const S = m.sub ? texto(c, m.sub, SORA_LEVE, L * 0.72, 2, v ? 44 : 46, 1.35) : null
      const [y0, y1, y2] = coluna(q, [logo ? 150 : 0, T.alt, S?.alt ?? 0], v ? 44 : 38)
      if (logo) {
        c.globalAlpha = chega(pr(e, 0, 0.6))
        poeLogo(c, logo, cx, y0 + 75, 420, 150, 0.9 + 0.1 * chega(pr(e, 0, 0.8)))
        c.globalAlpha = 1
      }
      escreve(c, T, SORA, cx, y1, degrade(c, cx - T.w / 2, 0, cx + T.w / 2, 0, '#ffffff', letreiro(m.c2, 0.7)), { sobe: (i) => freia(pr(e, 0.2 + i * 0.08, 1)) })
      if (S) {
        c.globalAlpha = 0.86 * chega(pr(e, 0.85, 0.7))
        escreve(c, S, SORA_LEVE, cx, y2 + 26 * (1 - chega(pr(e, 0.85, 0.8))), '#ffffff')
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'cinetica',
    n: 'Tipografia',
    lado: 'abre',
    dica: 'As palavras batem na tela uma a uma, no tamanho dela',
    fontes: [ANTON, JAKARTA_LEVE],
    cores: ['#ff4d2e', '#ffd23f'],
    desenha(q) {
      const { c, L, A, t, D, v, m, cx, cy } = q
      const { gs, passo, fimA } = tempoTipografia(m.titulo, D)
      const pares: [string, string][] = [
        [m.c1, sobre(m.c1)],
        [mistura(m.c1, NOITE, 0.9), m.c2],
        [m.c2, sobre(m.c2)],
      ]
      if (t < fimA) {
        const i = Math.min(gs.length - 1, Math.floor(t / passo))
        const p = (t - i * passo) / passo
        const [fundo, letra] = pares[i % 3]
        cheio(q, fundo)
        const T = texto(c, gs[i], ANTON, L * 0.9, v ? 2 : 1, v ? 520 : 760, 1)
        c.translate(cx, cy)
        const z = 1 + 0.35 * (1 - freia(p * 1.9)) + 0.04 * p
        c.scale(z, z)
        c.rotate((i % 2 ? 1 : -1) * 0.03 * (1 - freia(p * 1.6)))
        escreve(c, T, ANTON, 0, -T.alt / 2, letra)
        return
      }
      const u = t - fimA
      const k = Math.min(1, (D - fimA) / 1.6)
      const [fundo, letra] = pares[0]
      if (q.foto) deFoto(q, 0.7)
      else cheio(q, fundo)
      const claro = q.foto ? '#ffffff' : letra
      // o título repetido no fundo, só no contorno, andando para os lados
      const F = texto(c, m.titulo, ANTON, 1e6, 1, v ? 210 : 230, 1)
      if (F.w > 0) {
        c.save()
        c.globalAlpha = 0.14 * chega(pr(u, 0, 0.5))
        const largo = F.w + 110
        for (let n = 0, y = -30; y < A; n++, y += F.lh * 1.04)
          for (let x = ((n % 2 ? 1 : -1) * t * 90 - (n * 340) % largo) % largo - largo; x < L; x += largo) escreve(c, F, ANTON, x, y, claro, { al: 'esq', traco: 3 })
        c.restore()
      }
      respira(q, 0.03)
      const T = texto(c, m.titulo, ANTON, L * 0.86, v ? 5 : 3, v ? 250 : 300, 1.04, A * (m.sub ? 0.64 : 0.76))
      const S = m.sub ? texto(c, m.sub, JAKARTA_LEVE, L * 0.7, 1, v ? 42 : 46, 1.3) : null
      const [y1, y2] = coluna(q, [T.alt, S ? S.alt + 44 : 0], 40)
      T.linhas.forEach((l, n) => {
        const p = freia(pr(u, 0.05 * n * k, 0.7 * k))
        c.save()
        c.translate((n % 2 ? 1 : -1) * (1 - p) * L, 0)
        escreve(c, { ...T, alt: T.lh, linhas: [l] }, ANTON, cx, y1 + n * T.lh, claro)
        c.restore()
      })
      if (S) {
        const p = vai(pr(u, 0.35 * k, 0.55 * k))
        const w = S.w + 84
        c.save()
        c.fillStyle = m.c2
        caixa(c, cx - w / 2, y2, w * p, S.alt + 44, 12)
        c.fill()
        c.clip()
        escreve(c, S, JAKARTA_LEVE, cx, y2 + 22, sobre(m.c2))
        c.restore()
      }
    },
  },
  {
    id: 'vidro',
    n: 'Vidro',
    lado: 'abre',
    dica: 'Um cartão de vidro sobre cores vivas ou sobre a sua foto',
    fontes: [JAKARTA, JAKARTA_LEVE],
    cores: ['#ff5fa2', '#6a5cff'],
    desenha(q) {
      const { c, L, A, t, D, e, v, m, cx, cy, logo, foto } = q
      const ceu = () => {
        if (foto) {
          cobre(c, foto, 0, 0, L, A, 1 + 0.08 * (t / D))
          cheio(q, alfa(NOITE, 0.18))
        } else {
          cheio(q, degrade(c, 0, 0, L, A, mistura(m.c1, '#ffffff', 0.12), mistura(m.c1, m.c2, 0.5), mistura(m.c2, NOITE, 0.15)))
          const r = Math.min(L, A)
          for (let i = 0; i < 3; i++) {
            const x = L * [0.2, 0.84, 0.62][i] + 60 * Math.sin(t * 0.6 + i * 2)
            const y = A * [0.24, 0.3, 0.84][i] + 50 * Math.cos(t * 0.5 + i)
            const R = r * [0.26, 0.19, 0.32][i]
            c.fillStyle = degrade(c, x - R, y - R, x + R, y + R, mistura([m.c2, '#ffffff', m.c1][i], '#ffffff', 0.35), [m.c2, m.c1, m.c2][i])
            c.beginPath()
            c.arc(x, y, R, 0, Math.PI * 2)
            c.fill()
          }
        }
      }
      ceu()
      const w = v ? L * 0.84 : L * 0.62
      const T = texto(c, m.titulo, JAKARTA, w - 150, v ? 4 : 3, v ? 96 : 108)
      const S = m.sub ? texto(c, m.sub, JAKARTA_LEVE, w - 170, 2, v ? 40 : 40, 1.35) : null
      const alto = 150 + (logo ? 150 : 0) + T.alt + (S ? S.alt + 26 : 0)
      const p = freia(pr(e, 0.1, 1.1))
      const x = cx - w / 2
      const y = cy - alto / 2 + 90 * (1 - p)
      c.save()
      c.globalAlpha = cl(p * 1.4)
      c.translate(cx, cy)
      c.scale(0.92 + 0.08 * p, 0.92 + 0.08 * p)
      c.translate(-cx, -cy)
      // o que está atrás do cartão aparece borrado
      c.save()
      caixa(c, x, y, w, alto, 46)
      c.shadowColor = alfa(NOITE, 0.45)
      c.shadowBlur = 70
      c.shadowOffsetY = 34
      c.fillStyle = alfa(NOITE, 0.35)
      c.fill()
      c.shadowColor = 'transparent'
      c.clip()
      c.filter = 'blur(' + Math.round(30 * (c.getTransform().a || 1)) + 'px)'
      ceu()
      c.filter = 'none'
      c.fillStyle = degrade(c, x, y, x + w, y + alto, 'rgba(255,255,255,.34)', 'rgba(255,255,255,.12)')
      c.fillRect(x, y, w, alto)
      c.fillStyle = alfa(NOITE, 0.12)
      c.fillRect(x, y, w, alto)
      // um brilho passa pelo vidro
      const b = x - 300 + (w + 600) * vai(pr(e, 0.7, 1.4))
      c.fillStyle = degrade(c, b - 130, 0, b + 130, 60, 'rgba(255,255,255,0)', 'rgba(255,255,255,.38)', 'rgba(255,255,255,0)')
      c.fillRect(x, y, w, alto)
      c.restore()
      c.strokeStyle = degrade(c, x, y, x + w, y + alto, 'rgba(255,255,255,.9)', 'rgba(255,255,255,.12)', 'rgba(255,255,255,.55)')
      c.lineWidth = 2.5
      caixa(c, x, y, w, alto, 46)
      c.stroke()
      let y1 = y + 75
      if (logo) {
        poeLogo(c, logo, cx, y1 + 52, 380, 105, 0.7 + 0.3 * mola(pr(e, 0.35, 0.7)))
        y1 += 150
      }
      // (o vidro clareia as cores de trás: com duas claras, o texto é escuro e sem sombra)
      const tinta = foto ? '#ffffff' : sobre(mistura(mistura(mistura(m.c1, m.c2, 0.5), '#ffffff', 0.23), NOITE, 0.12))
      if (tinta === '#ffffff') {
        c.shadowColor = alfa(NOITE, 0.35)
        c.shadowBlur = 18
      }
      escreve(c, T, JAKARTA, cx, y1, tinta, { sobe: (i) => freia(pr(e, 0.35 + i * 0.07, 0.9)) })
      if (S) {
        c.globalAlpha *= 0.94 * chega(pr(e, 0.95, 0.6))
        escreve(c, S, JAKARTA_LEVE, cx, y1 + T.alt + 26, tinta)
      }
      c.restore()
    },
  },
  {
    id: 'cortina',
    n: 'Cortina',
    lado: 'abre',
    dica: 'Faixas de cor passam pela tela e revelam o título',
    fontes: [OUTFIT, OUTFIT_LEVE],
    cores: ['#0fb58a', '#c6f23c'],
    desenha(q) {
      const { c, L, A, t, e, v, m, logo, foto } = q
      const fundo = mistura(m.c1, NOITE, 0.86)
      const N = v ? 5 : 7
      const w = L / N
      const cobreTudo = (i: number) => vai(pr(e, 0.05 * i, 0.55))
      const abre = (i: number) => vai(pr(e, 0.62 + 0.05 * i, 0.6))
      if (foto) deFoto(q, 0.55)
      else {
        cheio(q, fundo)
        // um disco grande que gira devagar, cortado pela borda
        const R = Math.min(L, A) * 0.62
        const x = v ? L * 0.8 : L * 0.86
        const y = v ? A * 0.2 : A * 0.52
        c.save()
        c.translate(x, y)
        c.rotate(t * 0.18)
        c.fillStyle = degrade(c, -R, -R, R, R, m.c1, mistura(m.c1, m.c2, 0.75))
        c.beginPath()
        c.arc(0, 0, R * (0.8 + 0.2 * chega(pr(e, 0.7, 0.9))), 0, Math.PI * 2)
        c.fill()
        c.strokeStyle = alfa(m.c2, 0.5)
        c.lineWidth = 3
        c.setLineDash([16, 22])
        c.beginPath()
        c.arc(0, 0, R * 1.12, 0, Math.PI * 2)
        c.stroke()
        c.restore()
        // o texto passa por cima dele: a sombra vem do lado em que a frase começa
        cheio(q, v ? degrade(c, 0, A * 0.62, 0, A * 0.12, alfa(fundo, 0.9), alfa(fundo, 0.42), alfa(fundo, 0)) : degrade(c, L * 0.4, 0, L * 0.94, 0, alfa(fundo, 0.86), alfa(fundo, 0.5), alfa(fundo, 0)))
      }
      const x0 = v ? L * 0.09 : L * 0.085
      const T = texto(c, m.titulo, OUTFIT, L * (v ? 0.82 : 0.7), v ? 5 : 3, v ? 136 : 164, 1.04)
      const S = m.sub ? texto(c, m.sub, OUTFIT_LEVE, L * (v ? 0.78 : 0.6), 2, v ? 46 : 50, 1.35) : null
      const [y0, y1, y2] = coluna(q, [logo ? 130 : 0, T.alt, S?.alt ?? 0], 34)
      if (logo) {
        c.globalAlpha = chega(pr(e, 0.95, 0.5))
        const k = Math.min(340 / (logo.naturalWidth || 1), 130 / (logo.naturalHeight || 1))
        c.drawImage(logo, x0, y0, logo.naturalWidth * k, logo.naturalHeight * k)
        c.globalAlpha = 1
      }
      escreve(c, T, OUTFIT, x0, y1, '#ffffff', { al: 'esq', sobe: (i) => freia(pr(e, 0.95 + i * 0.07, 0.9)) })
      const r = chega(pr(e, 1.1, 0.6))
      c.fillStyle = m.c2
      caixa(c, x0, (S ? y2 + S.alt : y1 + T.alt) + 34, 170 * r, 12, 6)
      c.fill()
      if (S) {
        c.globalAlpha = 0.85 * chega(pr(e, 1.25, 0.6))
        escreve(c, S, OUTFIT_LEVE, x0, y2, '#ffffff', { al: 'esq' })
        c.globalAlpha = 1
      }
      for (let i = 0; i < N; i++) {
        const a = cobreTudo(i)
        const b = abre(i)
        if (a <= 0 || b >= 1) continue
        c.fillStyle = [m.c1, m.c2, mistura(m.c1, '#ffffff', 0.25), mistura(m.c1, NOITE, 0.4)][i % 4]
        // entra por baixo, sai por cima
        c.fillRect(i * w - 1, A * (1 - a), w + 2, A * (a - b))
      }
    },
  },
  {
    id: 'neon',
    n: 'Neon',
    lado: 'abre',
    dica: 'Uma linha de luz desenha a moldura e o nome acende',
    fontes: [OUTFIT, OUTFIT_LEVE],
    cores: ['#ff2bd6', '#21d4fd'],
    desenha(q) {
      const { c, L, t, e, v, m, cx, cy, logo, foto } = q
      if (foto) deFoto(q, 0.8)
      else cheio(q, mistura(m.c1, '#050409', 0.93))
      const T = texto(c, m.titulo, OUTFIT, L * (v ? 0.72 : 0.66), v ? 4 : 2, v ? 124 : 150)
      const S = m.sub ? texto(c, m.sub, OUTFIT_LEVE, L * 0.66, 1, v ? 40 : 42, 1.3) : null
      const hl = logo ? 150 : 0
      const dentro = hl + T.alt + (S ? S.alt + 18 : 0)
      const w = Math.max(T.w, S?.w ?? 0) + (v ? 130 : 190)
      const h = dentro + (v ? 170 : 150)
      const x = cx - w / 2
      const y = cy - h / 2
      const acende = pr(e, 0.95, 0.5)
      // pisca antes de firmar
      const luz = acende >= 1 ? 0.94 + 0.06 * Math.sin(t * 9) : acende > 0 ? (acaso(Math.floor(e * 26)) > 0.45 ? acende : acende * 0.25) : 0
      c.save()
      c.globalCompositeOperation = 'screen'
      bolha(c, cx - w * 0.3, cy, w * 0.75, m.c1, 0.34 * chega(pr(e, 0.2, 1)) * (0.7 + 0.3 * luz))
      bolha(c, cx + w * 0.3, cy, w * 0.75, m.c2, 0.3 * chega(pr(e, 0.2, 1)) * (0.7 + 0.3 * luz))
      c.restore()
      const cor = degrade(c, x, y, x + w, y + h, m.c1, m.c2)
      const r = 56
      const volta = 2 * (w + h) - 8 * r + 2 * Math.PI * r
      const k = vai(pr(e, 0, 1.1))
      const linha = (lw: number, cc: string | CanvasGradient, blur: number, brilho: string) => {
        c.strokeStyle = cc
        c.lineWidth = lw
        c.shadowColor = brilho
        c.shadowBlur = blur
        caixa(c, x, y, w, h, r)
        c.stroke()
      }
      c.save()
      c.lineCap = 'round'
      tracar(c, volta, k)
      linha(11, cor, 60, m.c1)
      linha(5, mistura(m.c2, '#ffffff', 0.75), 18, m.c2)
      // um ponto de luz corre pela moldura
      if (k >= 1) {
        c.setLineDash([volta * 0.07, volta])
        c.lineDashOffset = -((t * 0.16) % 1) * volta
        linha(8, '#ffffff', 46, m.c2)
      }
      c.restore()
      const y0 = cy - dentro / 2
      if (logo) {
        c.globalAlpha = luz
        poeLogo(c, logo, cx, y0 + 58, 360, 116)
        c.globalAlpha = 1
      }
      c.save()
      c.globalAlpha = 0.35 * chega(pr(e, 0.5, 0.5))
      escreve(c, T, OUTFIT, cx, y0 + hl, mistura(m.c1, '#ffffff', 0.3), { traco: 2.5 })
      c.globalAlpha = luz
      c.shadowColor = m.c1
      c.shadowBlur = 46
      escreve(c, T, OUTFIT, cx, y0 + hl, '#ffffff')
      c.restore()
      if (S) {
        c.globalAlpha = 0.9 * chega(pr(e, 1.35, 0.5))
        escreve(c, S, OUTFIT_LEVE, cx, y0 + hl + T.alt + 18, letreiro(m.c2, 0.45))
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'glitch',
    n: 'Glitch',
    lado: 'abre',
    dica: 'O sinal falha, as cores se separam e o nome firma',
    fontes: [SPACE, MONO],
    cores: ['#ff2e63', '#08f7fe'],
    desenha(q) {
      const { c, L, A, t, D, e, v, m, cx, logo, foto } = q
      if (foto) deFoto(q, 0.74)
      else {
        cheio(q, '#0a0a10')
        bolha(c, L * 0.5, A * 0.5, Math.max(L, A) * 0.5, mistura(m.c1, NOITE, 0.45), 0.5)
      }
      const T = texto(c, m.titulo, SPACE, L * 0.84, v ? 5 : 3, v ? 150 : 190, 1)
      const S = m.sub ? texto(c, m.sub, MONO, L * 0.76, 1, v ? 36 : 40, 1.3) : null
      const [yl, y1, y2] = coluna(q, [logo ? 140 : 0, T.alt, S?.alt ?? 0], 40)
      // a falha: forte na entrada e uma recaída no meio
      const f1 = 1 - pr(e, 0.45, 0.65)
      const meio = D * 0.62
      const f2 = t > meio && t < meio + 0.3 ? 1 - (t - meio) / 0.3 : 0
      const falha = Math.max(f1, f2 * 0.8)
      const n = Math.floor(t * 22)
      const some = e < 0.12 || (falha > 0.5 && acaso(n + 3) < 0.16)
      const d = 7 + 40 * falha * (acaso(n) - 0.3)
      if (!some) {
        if (logo) poeLogo(c, logo, cx + d * 0.4, yl + 70, 380, 140)
        const cor = (dx: number, dy: number, k: string) => escreve(c, T, SPACE, cx + dx, y1 + dy, k)
        c.save()
        c.globalCompositeOperation = 'screen'
        cor(-d, 0, m.c1)
        cor(d, falha * 5, m.c2)
        c.restore()
        c.globalAlpha = 1 - 0.35 * falha
        cor(0, 0, '#ffffff')
        c.globalAlpha = 1
        // fatias que escorregam para o lado
        const fatias = Math.round(9 * falha)
        for (let i = 0; i < fatias; i++) {
          const h = 10 + 56 * acaso(n * 7 + i)
          const y = y1 + (T.alt + 20) * acaso(n * 13 + i) - 10
          const dx = (acaso(n * 5 + i) - 0.5) * 260 * falha
          c.save()
          c.beginPath()
          c.rect(0, y, L, h)
          c.clip()
          c.fillStyle = foto ? alfa('#0a0a10', 0.85) : '#0a0a10'
          c.fillRect(0, y, L, h)
          escreve(c, T, SPACE, cx + dx, y1, [m.c1, '#ffffff', m.c2][i % 3])
          c.restore()
        }
      }
      if (S) {
        const cs = [...S.linhas.map((l) => l.ps.map((p) => p.s).join(' ')).join(' ')]
        const quantas = Math.round(cs.length * pr(e, 0.9, 0.8))
        usar(c, MONO, S.px)
        const inteira = c.measureText(cs.join('')).width
        const s = cs.slice(0, quantas).join('')
        c.fillStyle = letreiro(m.c2, 0.3)
        c.fillText(s, cx - inteira / 2, y2 + S.px)
        if (e > 0.8 && Math.floor(t * 2.4) % 2 === 0) c.fillRect(cx - inteira / 2 + c.measureText(s).width + 8, y2 + S.px * 0.22, S.px * 0.5, S.px * 0.92)
      }
      // as linhas da tela, e uma faixa clara que desce
      c.fillStyle = 'rgba(0,0,0,.2)'
      for (let y = 0; y < A; y += 6) c.fillRect(0, y, L, 2)
      const yb = ((t * 0.28) % 1.3) * A - 160
      c.fillStyle = degrade(c, 0, yb, 0, yb + 160, 'rgba(255,255,255,0)', 'rgba(255,255,255,.05)', 'rgba(255,255,255,0)')
      c.fillRect(0, yb, L, 160)
    },
  },
  {
    id: 'digita',
    n: 'Digitação',
    lado: 'abre',
    dica: 'O título é digitado num campo, como um pedido para a IA',
    fontes: [JAKARTA_CAMPO, JAKARTA_LEVE],
    cores: ['#8b5cff', '#1c9bff'],
    desenha(q) {
      const { c, L, t, D, e, v, m, cx, cy, logo, foto } = q
      const F = JAKARTA_CAMPO
      if (foto) deFoto(q, 0.6)
      else luzes(q, mistura(m.c1, NOITE, 0.93), 0.4)
      bordas(q, 0.6)
      const w = L * (v ? 0.86 : 0.68)
      const bt = v ? 104 : 96
      const T = texto(c, m.titulo, F, w - bt - 150, v ? 4 : 2, v ? 66 : 72, 1.22)
      const h = Math.max(bt + 48, T.alt + 84)
      const x = cx - w / 2
      const y = cy - h / 2
      const p = mola(pr(e, 0, 0.7))
      if (logo) {
        c.globalAlpha = chega(pr(e, 0.1, 0.5))
        poeLogo(c, logo, cx, y - 120, 360, 120)
        c.globalAlpha = 1
      }
      const letras = T.linhas.map((l) => [...l.ps.map((z) => z.s).join(' ')])
      const total = letras.reduce((a, l) => a + l.length, 0)
      const { ini, dura } = tempoDigita(total, D)
      const quantas = Math.round(total * pr(t, ini, dura))
      const clique = pr(t, ini + dura + 0.12, 0.35)
      c.save()
      c.translate(cx, cy)
      const z = (0.8 + 0.2 * p) * (1 - 0.018 * Math.sin(Math.PI * clique))
      c.scale(z, z)
      c.translate(-cx, -cy)
      c.globalAlpha = cl(p * 2)
      c.shadowColor = alfa(m.c1, 0.55 + 0.35 * clique)
      c.shadowBlur = 70 + 60 * Math.sin(Math.PI * clique)
      caixa(c, x, y, w, h, Math.min(h / 2, 62))
      c.fillStyle = 'rgba(18,16,30,.94)'
      c.fill()
      c.shadowColor = 'transparent'
      c.lineWidth = 3.5
      c.strokeStyle = degrade(c, x + w * (0.5 + 0.5 * Math.sin(t * 0.9)), y, x + w * (0.5 - 0.5 * Math.sin(t * 0.9)), y + h, m.c1, m.c2)
      c.stroke()
      // o texto e o cursor
      usar(c, F, T.px)
      c.fillStyle = '#ffffff'
      let resta = quantas
      let xc = x + 66
      let yc = cy - T.alt / 2 + T.lh * 0.5
      letras.forEach((l, n) => {
        const s = l.slice(0, Math.max(0, resta)).join('')
        const meio = cy - T.alt / 2 + (n + 0.5) * T.lh
        if (s) {
          c.fillText(s, x + 66, meio + T.px * 0.35)
          xc = x + 66 + c.measureText(s).width + 7
          yc = meio
        }
        resta -= l.length
      })
      if (quantas < total || Math.floor(t * 2.2) % 2 === 0) {
        c.fillStyle = m.c2
        caixa(c, xc, yc - T.px * 0.55, 5, T.px * 1.1, 2.5)
        c.fill()
      }
      // o botão de enviar
      const bx = x + w - bt / 2 - 28
      const rb = (bt / 2) * (1 - 0.16 * Math.sin(Math.PI * clique))
      const aceso = quantas > 0 ? 1 : 0.35
      c.globalAlpha *= aceso
      c.fillStyle = degrade(c, bx - rb, cy - rb, bx + rb, cy + rb, m.c1, m.c2)
      c.beginPath()
      c.arc(bx, cy, rb, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#ffffff'
      c.lineWidth = 7
      c.lineCap = 'round'
      c.lineJoin = 'round'
      c.beginPath()
      c.moveTo(bx, cy + 20)
      c.lineTo(bx, cy - 20)
      c.moveTo(bx - 18, cy - 3)
      c.lineTo(bx, cy - 21)
      c.lineTo(bx + 18, cy - 3)
      c.stroke()
      c.restore()
      // o anel do clique
      if (clique > 0 && clique < 1) {
        c.strokeStyle = alfa(m.c2, 0.8 * (1 - clique))
        c.lineWidth = 5
        c.beginPath()
        c.arc(bx, cy, bt / 2 + 80 * chega(clique), 0, Math.PI * 2)
        c.stroke()
      }
      if (m.sub) {
        const S = texto(c, m.sub, JAKARTA_LEVE, L * 0.7, 2, v ? 42 : 42, 1.35)
        const a = chega(pr(t, ini + dura + 0.3, 0.5))
        c.globalAlpha = 0.88 * a
        escreve(c, S, JAKARTA_LEVE, cx, y + h + 46 + 20 * (1 - a), '#ffffff')
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'marca',
    n: 'Logo',
    lado: 'abre',
    dica: 'O seu logo surge com luz e anéis; o nome entra embaixo',
    fontes: [SORA, SORA_LEVE, SORA_FORTE],
    cores: ['#3d5afe', '#7cf5ff'],
    logo: true,
    desenha: (q) => marca(q),
  },
  {
    id: 'contagem',
    n: 'Contagem',
    lado: 'abre',
    dica: 'Números grandes até o vídeo começar',
    fontes: [ANTON, JAKARTA_BOTAO],
    cores: ['#ffcf33', '#1b1b2f'],
    desenha(q) {
      const { c, L, A, t, D, v, m, cx, cy, foto } = q
      const { n, passo } = tempoContagem(D)
      const i = Math.min(n - 1, Math.floor(t / passo))
      const p = (t - i * passo) / passo
      const [fundo, cor] = i % 2 ? [m.c2, m.c1] : [m.c1, m.c2]
      const tinta = contraste(cor, fundo) >= 2.5 ? cor : sobre(fundo)
      if (foto) deFoto(q, 0.5)
      else cheio(q, fundo)
      const tom = foto ? '#ffffff' : tinta
      // o ponteiro que varre a tela
      c.fillStyle = alfa(tom, 0.14)
      c.beginPath()
      c.moveTo(cx, cy)
      c.arc(cx, cy, Math.hypot(L, A), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p)
      c.fill()
      const R = Math.min(L, A) * 0.36
      c.lineWidth = 12
      c.strokeStyle = alfa(tom, 0.25)
      c.beginPath()
      c.arc(cx, cy, R, 0, Math.PI * 2)
      c.stroke()
      c.strokeStyle = tom
      c.lineCap = 'round'
      c.beginPath()
      c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p)
      c.stroke()
      const T = texto(c, String(n - i), ANTON, L, 1, Math.min(L, A) * 0.46, 1)
      c.save()
      c.translate(cx, cy)
      const z = 1 + 0.5 * (1 - freia(p * 2.4)) - 0.05 * p
      c.scale(z, z)
      escreve(c, T, ANTON, 0, -T.alt / 2, tom)
      c.restore()
      if (m.titulo) {
        const S = texto(c, m.titulo, JAKARTA_BOTAO, L * 0.8, v ? 2 : 1, v ? 52 : 50, 1.3)
        c.globalAlpha = chega(pr(t, 0.15, 0.5))
        escreve(c, S, JAKARTA_BOTAO, cx, cy + R + (v ? 90 : 46), tom)
        c.globalAlpha = 1
      }
    },
  },
  // ---- encerramentos ----
  {
    id: 'inscreva',
    n: 'Inscreva-se',
    lado: 'fecha',
    dica: 'O botão de inscrição (ou de seguir, se for esse o convite) é clicado e o sininho toca',
    fontes: [JAKARTA, JAKARTA_BOTAO, JAKARTA_LEVE],
    cores: ['#ff2d46', '#ffb703'],
    desenha(q) {
      const { c, L, A, t, D, e, v, m, cx, logo, foto } = q
      if (foto) deFoto(q)
      else luzes(q, mistura(m.c1, NOITE, 0.92), 0.42)
      bordas(q)
      const T = texto(c, m.titulo, JAKARTA, L * 0.82, v ? 3 : 2, v ? 104 : 116)
      const S = m.sub ? texto(c, m.sub, JAKARTA_LEVE, L * 0.7, 1, v ? 42 : 44, 1.3) : null
      const bh = v ? 150 : 140
      const [yl, y1, yb, y2] = coluna(q, [logo ? 150 : 0, T.alt, bh, S?.alt ?? 0], v ? 60 : 48)
      if (logo) {
        c.globalAlpha = chega(pr(e, 0, 0.5))
        poeLogo(c, logo, cx, yl + 75, 400, 150)
        c.globalAlpha = 1
      }
      escreve(c, T, JAKARTA, cx, y1, '#ffffff', { sobe: (i) => freia(pr(e, 0.05 + i * 0.06, 0.8)) })
      const clica = D * CLICA_INSCREVA
      const k = pr(t, clica, 0.32)
      const foi = t >= clica + 0.12
      const F = JAKARTA_BOTAO
      const [antes, depois] = botaoDe(m.titulo + ' ' + m.sub)
      const B = texto(c, foi ? depois : antes, F, L * 0.6, 1, v ? 62 : 58, 1)
      const largura = (x: number) => x + (v ? 170 : 160)
      const w0 = largura(texto(c, antes, F, L * 0.6, 1, v ? 62 : 58, 1).w)
      const w1 = largura(texto(c, depois, F, L * 0.6, 1, v ? 62 : 58, 1).w) + 76
      const w = w0 + (w1 - w0) * vai(pr(t, clica + 0.1, 0.35))
      const p = mola(pr(e, 0.4, 0.7))
      const y = yb + bh / 2
      c.save()
      c.translate(cx, y)
      const z = p * (1 - 0.1 * Math.sin(Math.PI * k)) * (foi ? 1 : 1 + 0.018 * Math.sin(t * 5))
      c.scale(Math.max(0.001, z), Math.max(0.001, z))
      c.shadowColor = alfa(foi ? NOITE : m.c1, 0.6)
      c.shadowBlur = 60
      c.shadowOffsetY = 16
      caixa(c, -w / 2, -bh / 2, w, bh, bh / 2)
      c.fillStyle = foi ? CLICADO : degrade(c, -w / 2, 0, w / 2, 0, m.c1, mistura(m.c1, '#ffffff', 0.12))
      c.fill()
      c.shadowColor = 'transparent'
      const cor = foi ? '#191726' : sobre(m.c1)
      escreve(c, B, F, foi ? 38 : 0, -B.alt / 2, cor)
      if (foi) {
        const s = Math.sin((t - clica) * 26) * 0.32 * Math.max(0, 1 - (t - clica - 0.15) / 1)
        c.save()
        c.translate(-w / 2 + 88, -4)
        c.translate(0, -26)
        c.rotate(s)
        c.translate(0, 26)
        // o sininho (numa cor que apareça no botão claro)
        c.fillStyle = [m.c2, m.c1].find((x) => contraste(x, CLICADO) >= 1.25) ?? cor
        c.beginPath()
        c.moveTo(-27, 18)
        c.quadraticCurveTo(-18, 8, -18, -6)
        c.bezierCurveTo(-18, -32, 18, -32, 18, -6)
        c.quadraticCurveTo(18, 8, 27, 18)
        c.closePath()
        c.fill()
        c.beginPath()
        c.arc(0, 24, 9, 0, Math.PI)
        c.fill()
        c.restore()
      }
      c.restore()
      // faíscas no clique
      const q2 = pr(t, clica + 0.05, 0.8)
      if (q2 > 0 && q2 < 1)
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2 + acaso(i) * 0.4
          const r = 90 + (200 + 260 * acaso(i + 9)) * chega(q2)
          c.fillStyle = alfa(i % 3 ? m.c2 : '#ffffff', 1 - q2)
          c.beginPath()
          c.arc(cx + Math.cos(a) * (w / 2 + r - 90), y + Math.sin(a) * r * 0.7, 9 * (1 - q2 * 0.7), 0, Math.PI * 2)
          c.fill()
        }
      // a mão que vem e clica
      const vem = vai(pr(t, clica - 0.8, 0.75))
      const vaiEmbora = vai(pr(t, clica + 0.4, 0.6))
      if (vem > 0 && vaiEmbora < 1) {
        c.save()
        c.globalAlpha = 1 - vaiEmbora
        c.translate(cx + w * 0.26 + (1 - vem) * L * 0.24, y + 20 + (1 - vem) * A * 0.3 + vaiEmbora * 120)
        const s = 1 - 0.14 * Math.sin(Math.PI * k)
        c.scale(2.7 * s, 2.7 * s)
        c.beginPath()
        for (const [px, py] of [[0, 0], [0, 30], [7.5, 23.5], [12.5, 35], [18, 32.5], [13, 21.5], [23, 21.5]]) c.lineTo(px, py)
        c.closePath()
        c.lineJoin = 'round'
        c.lineWidth = 5
        c.strokeStyle = '#14121d'
        c.stroke()
        c.fillStyle = '#ffffff'
        c.fill()
        c.restore()
      }
      if (S) {
        c.globalAlpha = 0.86 * chega(pr(e, 0.8, 0.6))
        escreve(c, S, JAKARTA_LEVE, cx, y2, '#ffffff')
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'proximo',
    n: 'Próximo vídeo',
    lado: 'fecha',
    dica: 'Dois espaços e um círculo para a tela final do YouTube',
    fontes: [SORA, SORA_LEVE],
    cores: ['#6d5ff0', '#36d6ff'],
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, logo, foto } = q
      if (foto) deFoto(q)
      else luzes(q, mistura(m.c1, NOITE, 0.9), 0.5)
      bordas(q, 0.4)
      const T = texto(c, m.titulo, SORA, L * 0.84, v ? 2 : 1, v ? 88 : 92)
      const yt = v ? A * 0.075 : A * 0.085
      escreve(c, T, SORA, cx, yt, '#ffffff', { sobe: (i) => freia(pr(e, i * 0.06, 0.8)) })
      // os espaços dos vídeos (16:9) e o do canal
      const w = v ? L * 0.8 : L * 0.4
      const h = (w * 9) / 16
      const y0 = v ? A * 0.2 : A * 0.27
      const onde = v ? [[cx - w / 2, y0], [cx - w / 2, y0 + h + 60]] : [[L * 0.075, y0], [L - L * 0.075 - w, y0]]
      onde.forEach(([x, y], i) => {
        const p = freia(pr(e, 0.3 + i * 0.14, 0.9))
        c.save()
        c.globalAlpha = cl(p * 1.3)
        c.translate(0, 90 * (1 - p))
        caixa(c, x, y, w, h, 28)
        c.fillStyle = 'rgba(255,255,255,.07)'
        c.fill()
        c.lineWidth = 5
        const g = t * 0.9 + i * 1.6
        c.strokeStyle = degrade(c, x + w * (0.5 + 0.5 * Math.cos(g)), y + h * (0.5 + 0.5 * Math.sin(g)), x + w * (0.5 - 0.5 * Math.cos(g)), y + h * (0.5 - 0.5 * Math.sin(g)), m.c2, alfa(m.c1, 0.15))
        c.stroke()
        // o triângulo do play, bem leve
        c.fillStyle = 'rgba(255,255,255,.3)'
        c.beginPath()
        c.moveTo(x + w / 2 - 26, y + h / 2 - 36)
        c.lineTo(x + w / 2 + 38, y + h / 2)
        c.lineTo(x + w / 2 - 26, y + h / 2 + 36)
        c.closePath()
        c.lineJoin = 'round'
        c.fill()
        c.restore()
      })
      const R = v ? 130 : 105
      const yc = v ? y0 + 2 * h + 60 + 60 + R : A - 66 - R
      const pc = mola(pr(e, 0.7, 0.7))
      c.save()
      c.translate(cx, yc)
      c.scale(Math.max(0.001, pc), Math.max(0.001, pc))
      c.fillStyle = degrade(c, -R, -R, R, R, m.c1, m.c2)
      c.beginPath()
      c.arc(0, 0, R, 0, Math.PI * 2)
      c.fill()
      if (logo) {
        c.save()
        c.beginPath()
        c.arc(0, 0, R - 8, 0, Math.PI * 2)
        c.clip()
        cobre(c, logo, -R, -R, 2 * R, 2 * R)
        c.restore()
      }
      c.strokeStyle = alfa(m.c2, 0.6 * (1 - ((t * 0.7) % 1)))
      c.lineWidth = 5
      c.beginPath()
      c.arc(0, 0, R + 60 * ((t * 0.7) % 1), 0, Math.PI * 2)
      c.stroke()
      c.restore()
      if (m.sub) {
        const S = texto(c, m.sub, SORA_LEVE, v ? L * 0.8 : L * 0.36, 1, v ? 40 : 38, 1.3)
        c.globalAlpha = 0.85 * chega(pr(e, 0.9, 0.6))
        if (v) escreve(c, S, SORA_LEVE, cx, yc + R + 40, '#ffffff')
        else escreve(c, S, SORA_LEVE, cx + R + 46, yc - S.alt / 2, '#ffffff', { al: 'esq' })
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'obrigado',
    n: 'Obrigado',
    lado: 'fecha',
    dica: 'O agradecimento com confete e as suas redes',
    fontes: [SORA, SORA_MEIO],
    cores: ['#ff6a3d', '#ffd23f'],
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, logo, foto } = q
      if (foto) deFoto(q)
      else luzes(q, mistura(m.c1, NOITE, 0.9), 0.55)
      bordas(q)
      // confete caindo
      for (let i = 0; i < 70; i++) {
        const s = t - 0.35 - acaso(i) * 0.5
        if (s < 0) continue
        const x = L * acaso(i + 50) + 90 * Math.sin(s * 1.7 + i)
        const y = -60 + s * (190 + 260 * acaso(i + 20)) * (v ? 1.35 : 1)
        if (y > A + 40) continue
        c.save()
        c.translate(x, y)
        c.rotate(s * (2 + 3 * acaso(i + 7)) + i)
        c.scale(1, Math.cos(s * 5 + i))
        c.fillStyle = alfa([m.c1, m.c2, '#ffffff', mistura(m.c1, '#ffffff', 0.45)][i % 4], 0.9)
        c.fillRect(-13, -7, 26, 14)
        c.restore()
      }
      respira(q, 0.03)
      const T = texto(c, m.titulo, SORA, L * 0.84, v ? 3 : 2, v ? 150 : 200)
      const S = m.sub ? texto(c, m.sub, SORA_MEIO, L * 0.7, 1, 46, 1.2) : null
      const [yl, y1, y2] = coluna(q, [logo ? 150 : 0, T.alt, S ? S.alt + 52 : 0], 44)
      if (logo) poeLogo(c, logo, cx, yl + 75, 420, 150, mola(pr(e, 0, 0.6)))
      escreve(c, T, SORA, cx, y1, degrade(c, cx - T.w / 2, 0, cx + T.w / 2, 0, '#ffffff', letreiro(m.c2, 0.35)), { sobe: (i) => freia(pr(e, 0.1 + i * 0.08, 0.9)) })
      if (S) {
        const p = mola(pr(e, 0.65, 0.6))
        c.save()
        c.translate(cx, y2 + (S.alt + 52) / 2)
        c.scale(Math.max(0.001, p), Math.max(0.001, p))
        caixa(c, -S.w / 2 - 52, -(S.alt + 52) / 2, S.w + 104, S.alt + 52, 99)
        c.fillStyle = m.c2
        c.fill()
        escreve(c, S, SORA_MEIO, 0, -S.alt / 2, sobre(m.c2))
        c.restore()
      }
    },
  },
  {
    id: 'marcafim',
    n: 'Logo',
    lado: 'fecha',
    dica: 'O seu logo assina o vídeo e a luz se apaga',
    fontes: [SORA, SORA_LEVE, SORA_FORTE],
    cores: ['#3d5afe', '#7cf5ff'],
    logo: true,
    desenha(q) {
      marca(q)
      // a luz se apaga no fim
      cheio(q, alfa(NOITE, vai(pr(q.t, q.D - Math.min(0.9, q.D / 4), Math.min(0.85, q.D / 4)))))
    },
  },
]

/** O logo (ou, sem ele, as iniciais do título) no centro de uma luz, com anéis que se abrem. */
function marca(q: Quadro) {
  const { c, L, A, t, e, v, m, cx, logo, foto } = q
  if (foto) deFoto(q)
  else cheio(q, mistura(m.c1, NOITE, 0.9))
  const T = m.titulo ? texto(c, m.titulo, SORA, L * 0.8, 2, v ? 84 : 84, 1.12) : null
  const S = m.sub ? texto(c, m.sub, SORA_LEVE, L * 0.7, 1, v ? 40 : 40, 1.3) : null
  const lado = Math.min(L, A) * (v ? 0.42 : 0.36)
  const [y0, y1, y2] = coluna(q, [lado, T?.alt ?? 0, S?.alt ?? 0], 42)
  const y = y0 + lado / 2
  c.save()
  c.globalCompositeOperation = 'screen'
  bolha(c, cx, y, Math.max(L, A) * 0.55, m.c1, 0.75 * chega(pr(e, 0, 0.9)))
  bolha(c, cx, y, lado * 1.5, m.c2, 0.5 * chega(pr(e, 0.15, 0.7)))
  // raios que giram devagar
  c.translate(cx, y)
  c.rotate(t * 0.12)
  for (let i = 0; i < 12; i++) {
    c.rotate(Math.PI / 6)
    c.fillStyle = degrade(c, 0, 0, 0, -Math.max(L, A) * 0.6, alfa(m.c2, 0.16 * chega(pr(e, 0.2, 1))), alfa(m.c2, 0))
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(-lado * 0.24, -Math.max(L, A) * 0.6)
    c.lineTo(lado * 0.24, -Math.max(L, A) * 0.6)
    c.fill()
  }
  c.restore()
  bordas(q, 0.6)
  for (let i = 0; i < 3; i++) {
    const p = pr(e, 0.25 + i * 0.17, 1.2)
    if (p <= 0 || p >= 1) continue
    c.strokeStyle = alfa(m.c2, 0.6 * (1 - p))
    c.lineWidth = 10 * (1 - p) + 1
    c.beginPath()
    c.arc(cx, y, lado * (0.45 + 1.3 * chega(p)), 0, Math.PI * 2)
    c.stroke()
  }
  const p = mola(pr(e, 0.12, 0.75))
  c.save()
  c.translate(cx, y)
  c.scale(Math.max(0.001, p), Math.max(0.001, p))
  c.rotate(-0.25 * (1 - freia(pr(e, 0.12, 0.8))))
  c.shadowColor = alfa(NOITE, 0.55)
  c.shadowBlur = 50
  c.shadowOffsetY = 20
  if (logo) poeLogo(c, logo, 0, 0, lado * 1.7, lado * 0.92)
  else {
    const k = lado * 0.78
    caixa(c, -k / 2, -k / 2, k, k, k * 0.27)
    c.fillStyle = degrade(c, -k / 2, -k / 2, k / 2, k / 2, m.c1, m.c2)
    c.fill()
    c.shadowColor = 'transparent'
    const ini = m.titulo.trim().split(/\s+/).filter((x) => x.length > 2 || /^\p{Lu}/u.test(x)).slice(0, 2).map((x) => x[0]).join('').toLocaleUpperCase('pt-BR')
    const I = texto(c, ini || '★', SORA_FORTE, k * 0.8, 1, k * 0.44, 1)
    escreve(c, I, SORA_FORTE, 0, -I.alt / 2, sobre(mistura(m.c1, m.c2, 0.5)))
    // o reflexo que passa
    c.save()
    caixa(c, -k / 2, -k / 2, k, k, k * 0.27)
    c.clip()
    const b = -k + 2 * k * vai(pr(e, 0.8, 0.9))
    c.fillStyle = degrade(c, b - k * 0.2, 0, b + k * 0.2, k * 0.1, 'rgba(255,255,255,0)', 'rgba(255,255,255,.45)', 'rgba(255,255,255,0)')
    c.fillRect(-k / 2, -k / 2, k, k)
    c.restore()
  }
  c.restore()
  if (T) escreve(c, T, SORA, cx, y1, '#ffffff', { sobe: (i) => freia(pr(e, 0.65 + i * 0.07, 0.9)) })
  if (S) {
    c.globalAlpha = 0.82 * chega(pr(e, 1.05, 0.6))
    escreve(c, S, SORA_LEVE, cx, y2, '#ffffff')
    c.globalAlpha = 1
  }
}

export const modeloDe = (id: string) => MODELOS.find((x) => x.id === id) ?? MODELOS[0]

/** Prepara o quadro de 1920×1080 (ou 1080×1920) na tela W×H e chama quem desenha nele. */
function noQuadro(c: C, W: number, H: number, t: number, D: number, m: ModeloVinheta, img: ImagensModelo, desenha: (q: Quadro) => void) {
  const v = H > W * 1.05
  const [L, A] = v ? [1080, 1920] : [1920, 1080]
  const T = Math.max(0, Math.min(D, t))
  c.save()
  try {
    // (o quadro de destino pode ter outra proporção: preenche, e o que sobra fica de fora)
    const k = Math.max(W / L, H / A)
    c.translate((W - L * k) / 2, (H - A * k) / 2)
    c.scale(k, k)
    c.beginPath()
    c.rect(0, 0, L, A)
    c.clip()
    const ok = (im?: HTMLImageElement | null) => (im && im.complete && im.naturalWidth ? im : null)
    desenha({ c, L, A, cx: L / 2, cy: A / 2, v, t: T, D, e: T / Math.min(1, D / 4), m, logo: ok(img.logo), foto: ok(img.foto) })
  } finally {
    c.restore()
  }
}
/** Desenha o modelo no instante t (s) de uma vinheta de D segundos, ocupando a tela W×H inteira. */
export function desenharModelo(c: C, W: number, H: number, t: number, D: number, m: ModeloVinheta, img: ImagensModelo = {}) {
  noQuadro(c, W, H, t, D, m, img, modeloDe(m.id).desenha)
}

/** O título por cima do vídeo ou da imagem da pessoa: só ele e um escuro suave atrás (o resto fica transparente). */
export function desenharTitulo(c: C, W: number, H: number, t: number, D: number, m: ModeloVinheta) {
  noQuadro(c, W, H, t, D, m, {}, (q) => {
    const { L, A, cx, e, v } = q
    if (!m.titulo.trim() && !m.sub.trim()) return
    const larg = L * (v ? 0.84 : 0.74)
    const T = texto(c, m.titulo, SORA_FORTE, larg, v ? 4 : 2, v ? 112 : 124, 1.1)
    const S = m.sub.trim() ? texto(c, m.sub, JAKARTA_LEVE, larg, 2, v ? 46 : 48, 1.3) : null
    // em pé, no meio e acima da legenda; deitado, no canto de baixo
    const al = v ? 'meio' : 'esq'
    const x = v ? cx : L * 0.065
    const y2 = A * (v ? 0.8 : 0.91) - (S?.alt ?? 0)
    const y1 = y2 - (S ? 20 : 0) - T.alt
    const k = chega(pr(e, 0, 0.7))
    cheio(q, degrade(c, 0, Math.max(0, y1 - A * 0.24), 0, A, alfa(NOITE, 0), alfa(NOITE, 0.62 * k), alfa(NOITE, 0.84 * k)))
    const w = (v ? 170 : 150) * freia(pr(e, 0.15, 0.8))
    c.fillStyle = degrade(c, v ? x - w / 2 : x, 0, (v ? x - w / 2 : x) + Math.max(1, w), 0, m.c1, m.c2)
    caixa(c, v ? x - w / 2 : x, y1 - 40, w, 11, 6)
    c.fill()
    escreve(c, T, SORA_FORTE, x, y1, '#ffffff', { al, sobe: (i) => freia(pr(e, 0.25 + i * 0.07, 0.95)) })
    if (S) {
      const s = chega(pr(e, 0.75, 0.7))
      c.globalAlpha = 0.9 * s
      escreve(c, S, JAKARTA_LEVE, x, y2 + 22 * (1 - s), '#ffffff', { al })
      c.globalAlpha = 1
    }
  })
}
/** Quando o título acaba de entrar (s): dali em diante ele fica parado. */
export const tituloParado = (v: Pick<Vinheta, 'modelo' | 'dur'>) =>
  Math.max(1.45, 1.2 + 0.07 * v.modelo.titulo.trim().split(/\s+/).length) * Math.min(1, v.dur / 4)
/** O que se desenha da vinheta no instante t: o modelo inteiro ou, com um arquivo da pessoa, só o título por cima dele. */
export function desenharVinheta(c: C, W: number, H: number, t: number, v: Pick<Vinheta, 'modelo' | 'midia' | 'dur'>, img: ImagensModelo = {}) {
  if (!v.midia) desenharModelo(c, W, H, t, v.dur, v.modelo, img)
  else if (v.midia.titulo) desenharTitulo(c, W, H, t, v.dur, v.modelo)
}
/** Tem o que desenhar por cima (ou no lugar) do arquivo. */
export const temDesenho = (v: Pick<Vinheta, 'midia'>) => !v.midia || !!v.midia.titulo
/** Um instante em que tudo já entrou (a miniatura parada). */
export const instanteBom = (id: string, D: number) => (id === 'contagem' ? D * 0.12 : id === 'inscreva' ? D * 0.4 : D * 0.8)

/** As fontes do desenho da vinheta, prontas para o canvas (na exportação, o primeiro quadro já sai com elas). */
export const fontesDaVinheta = (v: Pick<Vinheta, 'modelo' | 'midia'>) => (v.midia ? ligarFontes(v.midia.titulo ? [SORA_FORTE, JAKARTA_LEVE] : []) : fontesDoModelo(v.modelo.id))
export const fontesDoModelo = (id: string) => ligarFontes(modeloDe(id).fontes)
async function ligarFontes(fontes: Letra[]): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return
  await Promise.all(
    fontes.map(async (f) => {
      const fam = fonteMo(f.id)
      await ligarFonte(fam)
      await document.fonts.load(f.peso + ' 40px "' + fam.fam + '"').catch(() => undefined)
    }),
  )
}
