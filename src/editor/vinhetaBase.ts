// As ferramentas dos modelos de abertura e de encerramento (vinhetaDesenho.ts e os arquivos de cada família): o quadro que eles recebem,
// o ritmo, as cores, o texto que cabe no lugar dele e as peças que se repetem.
import { COLA, daDireita, letrasLigadas, ordemNaTela, prenderDirecao, toques } from '../core/escritas'
import { contraste, legivel, terceiraCor, type Esquema } from '../core/kits'
import type { LadoVinheta, LugarLogo, ModeloVinheta } from '../core/vinheta'
import { altoDaLinha, AUMENTO, fonteMo, fonteNo, pedirLetras, pesoPerto } from './fontesMo'
import { riscar } from './motionBase'

export type C = CanvasRenderingContext2D
/** As imagens da pessoa já carregadas. */
export interface ImagensModelo {
  logo?: HTMLImageElement | null
  foto?: HTMLImageElement | null
}
/** O que cada modelo recebe para desenhar o instante t (s) de uma vinheta de D segundos. */
export interface Quadro {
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
  /** O fundo e o texto: os que a pessoa escolheu ou os do modelo. E se o fundo é claro. */
  fu: string
  tx: string
  claro: boolean
  /** A cor que fica atrás do logo e dos textos soltos: o fundo ou o véu por cima da foto. */
  atras: string
  logo?: HTMLImageElement | null
  foto?: HTMLImageElement | null
}

// ---------- ritmo ----------
export const cl = (x: number) => Math.max(0, Math.min(1, x))
/** Quanto já passou (0 a 1) de algo que começa em `ini` e dura `dur`. */
export const pr = (t: number, ini: number, dur: number) => cl((t - ini) / dur)
export const chega = (x: number) => 1 - Math.pow(1 - cl(x), 3)
export const freia = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * cl(x)))
export const vai = (x: number) => {
  const p = cl(x)
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
}
/** Passa um pouco do ponto e volta. */
export const mola = (x: number) => {
  if (x <= 0) return 0
  const p = cl(x) - 1
  return 1 + 2.7 * p * p * p + 1.7 * p * p
}
/** Um número de 0 a 1 que parece sorteado, sempre o mesmo para o mesmo n. */
export const acaso = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

// ---------- cores ----------
export const rgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16) || 0
  return [n >> 16, (n >> 8) & 255, n & 255]
}
export const mistura = (a: string, b: string, k: number) => {
  const x = rgb(a)
  const y = rgb(b)
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')
}
export const alfa = (h: string, a: number) => 'rgba(' + rgb(h).join(',') + ',' + Math.max(0, a).toFixed(3) + ')'
/** A cor do texto por cima desta. */
export const sobre = (h: string) => {
  const [r, g, b] = rgb(h)
  return 0.299 * r + 0.587 * g + 0.114 * b > 165 ? '#14121d' : '#ffffff'
}
export const NOITE = '#08070f'
/** A cor clareada para um texto em cima do escuro. Uma escura (o preto de uma marca) clareia mais, até se ler. */
export const letreiro = (h: string, k: number) => legivel(mistura(h, '#ffffff', k), NOITE, 7)
/** A mesma ideia sobre o fundo que o modelo tem agora: a cor vai para o lado do texto até se ler. */
export const noTom = (q: Pick<Quadro, 'm' | 'fu' | 'tx' | 'foto'>, h: string, k: number) =>
  q.m.cf || q.m.ct ? legivel(mistura(h, q.tx, k), q.foto ? sobre(q.tx) : q.fu, 4.5) : letreiro(h, k)

// ---------- texto ----------
export interface Letra {
  id: string
  peso: number
  /** Espaço entre as letras (em frações do tamanho). */
  esp?: number
  caixa?: boolean
}
export interface Texto {
  px: number
  /** A letra em que ele saiu: em outro idioma, pode ser uma parecida. */
  f: Letra
  /** Altura de cada linha, do bloco e de uma maiúscula. */
  lh: number
  alt: number
  cap: number
  w: number
  /** As palavras de cada linha, na ordem da leitura (cola = escrita junto da de trás). */
  linhas: { w: number; ps: { s: string; x: number; w: number; cola?: boolean }[] }[]
  /** Em árabe ou hebraico: a linha começa na direita. */
  dir: boolean
  /** Em outro idioma: quanto as letras passam da linha de base, para cima e para baixo, e quanto sobem na linha (as do árabe descem mais). */
  asc: number
  desc: number
  ergue: number
}
/** O idioma dos textos do quadro que está sendo desenhado, na vinheta traduzida (noQuadro). */
export let idioma: string | undefined
export const usarIdioma = (id?: string) => {
  idioma = id
}
/** As palavras que o modelo escreve por conta própria, e como cada uma aparece (quem as lê é o vinhetaEscrito). */
export const fixas = new Map<string, string>()
/** Uma delas: a que a pessoa pôs no lugar (vazia = ela a tirou) ou a de sempre. `no` = como ela sai aqui, quando não é ela mesma. */
export function fixa(m: Pick<ModeloVinheta, 'trocas'>, base: string, no = base): string {
  fixas.set(base, no)
  return m.trocas?.[base] ?? no
}
export const familia = (id: string) => '"' + fonteMo(id).fam + '","Poppins","Segoe UI",Arial,sans-serif'
/** Como o canvas devolve cada letra que já recebeu: trocar a letra é caro, e quem já está com ela não troca. */
const posta = new Map<string, [string, string]>()
export function usar(c: C, f: Letra, px: number) {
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
/** A letra em que este texto sai no idioma: uma parecida, quando a do modelo não tem aquela escrita, e sem espaço entre letras que se ligam. */
export function letraNo(f: Letra, s: string, id: string | undefined): Letra {
  if (!id) return f
  const n = fonteNo(f.id, f.peso, id, s)
  return { ...f, id: n.id, peso: n.id === f.id ? f.peso : pesoPerto(fonteMo(n.id), n.peso), esp: letrasLigadas(s) ? 0 : f.esp }
}
export const pedir = (f: Letra, s: string) => pedirLetras(f.peso + ' 40px ' + familia(f.id), s)
const ARABE = /\p{Script=Arabic}/u
/** Uma linha letra por letra, para ser digitada. */
export const porLetras = (l: Texto['linhas'][number]): string[] => {
  const s = l.ps.map((p, i) => (i && !p.cola ? ' ' : '') + p.s).join('')
  return idioma ? toques(s.replaceAll('\u200f', '')) : [...s]
}
/** Da direita para a esquerda: cada palavra vai para o lugar dela. A ordem da lista continua a da leitura, que é a da entrada. */
export function daDireitaParaEsquerda(l: Texto['linhas'][number]): Texto['linhas'][number] {
  const vao = l.ps.length > 1 ? l.ps[1].x - l.ps[0].w : 0
  const ps = [...l.ps]
  let x = 0
  for (const i of ordemNaTela(l.ps.map((p) => p.s))) {
    ps[i] = { ...ps[i], x }
    x += ps[i].w + vao
  }
  return { w: l.w, ps }
}
const memo = new Map<string, Texto>()
/** Medidas feitas antes de a fonte chegar não valem. */
export const esquecerMedidas = () => {
  memo.clear()
  posta.clear()
}
if (typeof document !== 'undefined') document.fonts?.addEventListener?.('loadingdone', esquecerMedidas)

/** O texto no maior tamanho (até px) em que cabe na largura, no número de linhas e na altura (maxA), com as linhas parecidas entre si. */
export function texto(c: C, bruto: string, letra: Letra, maxW: number, maxL: number, maior: number, linha = 1.08, maxA = Infinity): Texto {
  const s = letra.caixa ? bruto.toLocaleUpperCase(idioma ?? 'pt-BR') : bruto
  const k = [s, letra.id, letra.peso, letra.esp, maxW, maxL, maior, linha, maxA, idioma].join('|')
  const feito = memo.get(k)
  if (feito) return feito
  const f = letraNo(letra, s, idioma)
  if (idioma) pedir(f, s)
  const px = maior * (f.id === letra.id ? 1 : (AUMENTO[f.id] ?? 1))
  const lh = linha * altoDaLinha(idioma)
  let pals = s.trim().split(/\s+/).flatMap((junta) => junta.split(COLA).map((p, i) => ({ s: p, ...(i && { cola: true }) }))).filter((p) => p.s)
  const dir = !!idioma && daDireita(s)
  if (dir) {
    const presas = prenderDirecao(pals.map((p) => p.s))
    pals = pals.map((p, i) => ({ ...p, s: presas[i] }))
  }
  const quebra = (tam: number, larg: number) => {
    usar(c, f, tam)
    const esp = c.measureText(' ').width
    const out: Texto['linhas'] = []
    for (const p of pals) {
      const w = c.measureText(p.s).width
      const u = out[out.length - 1]
      const vao = p.cola ? 0 : esp
      if (u && u.w + vao + w <= larg) {
        u.ps.push({ ...p, x: u.w + vao, w })
        u.w += vao + w
      } else out.push({ w, ps: [{ s: p.s, x: 0, w }] })
    }
    return out
  }
  const cabe = (ini: number, max: number, min: number) => {
    let tam = ini
    let ls = quebra(tam, maxW)
    while (tam > min && (ls.length > max || ls.some((l) => l.w > maxW))) ls = quebra((tam *= 0.94), maxW)
    if (ls.length > 1) {
      // a menor largura que ainda dá o mesmo número de linhas
      let a = Math.max(...pals.map((p) => c.measureText(p.s).width))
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
    return { tam: tam * z, alto, ls: z < 1 ? ls.map((l) => ({ w: l.w * z, ps: l.ps.map((p) => ({ ...p, x: p.x * z, w: p.w * z })) })) : ls }
  }
  let r = monta(maxL)
  // quem manda é a altura: com uma linha a menos a letra pode ficar maior
  if (maxA < Infinity)
    for (let n = r.ls.length - 1; n > 0; n--) {
      const o = monta(n)
      if (o.tam > r.tam) r = o
    }
  const { tam, alto, ls } = r
  const linhas = dir ? ls.map(daDireitaParaEsquerda) : ls
  usar(c, f, tam)
  const med = idioma ? c.measureText(s) : null
  const cap = c.measureText('H').actualBoundingBoxAscent
  const T: Texto = {
    px: tam, f, lh: tam * alto, alt: linhas.length * tam * alto, cap, w: Math.max(0, ...linhas.map((l) => l.w)), linhas, dir,
    asc: med?.actualBoundingBoxAscent ?? 0, desc: med?.actualBoundingBoxDescent ?? 0, ergue: idioma && ARABE.test(s) ? cap * 0.15 : 0,
  }
  if (memo.size > 400) memo.clear()
  memo.set(k, T)
  return T
}
export interface Jeito {
  al?: 'esq' | 'meio' | 'dir'
  /** Cada palavra sobe de trás de uma linha invisível: quanto já subiu (0 a 1), pela ordem dela. */
  sobe?: (i: number) => number
  op?: (i: number) => number
  /** Só o contorno, desta espessura. */
  traco?: number
}
/** Escreve o bloco com o topo em y; x = a borda esquerda, a direita ou o meio. */
export function escreve(c: C, T: Texto, x: number, y: number, cor: string | CanvasGradient, { al = 'meio', sobe, op, traco }: Jeito = {}) {
  usar(c, T.f, T.px)
  c.fillStyle = cor
  c.strokeStyle = cor
  let i = 0
  const ga = c.globalAlpha
  T.linhas.forEach((l, n) => {
    const x0 = al === 'meio' ? x - l.w / 2 : al === 'dir' ? x - l.w : x
    const y0 = y + n * T.lh
    // (as maiúsculas ficam no meio da linha)
    const base = y0 + T.lh * 0.5 + T.cap * 0.5 - T.ergue
    if (sobe) {
      const topo = Math.min(y0 - T.px * 0.12, base - T.asc)
      const pe = Math.max(y0 + T.lh + T.px * 0.08, base + T.desc)
      c.save()
      c.beginPath()
      c.rect(x0 - T.px * 0.2, topo, l.w + T.px * 0.4, pe - topo)
      c.clip()
    }
    for (const p of l.ps) {
      const dy = sobe ? (1 - sobe(i)) * T.lh * 1.25 : 0
      if (op) c.globalAlpha = ga * cl(op(i))
      if (traco) {
        c.lineWidth = traco
        riscar(c, p.s, x0 + p.x, base + dy)
      } else c.fillText(p.s, x0 + p.x, base + dy)
      i++
    }
    if (sobe) c.restore()
  })
  c.globalAlpha = ga
}

// ---------- peças ----------
export const caixa = (c: C, x: number, y: number, w: number, h: number, r: number) => {
  c.beginPath()
  c.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, r))
}
export function cheio(q: Quadro, cor: string | CanvasGradient) {
  q.c.fillStyle = cor
  q.c.fillRect(0, 0, q.L, q.A)
}
/** Uma luz redonda que some nas bordas. */
export function bolha(c: C, x: number, y: number, r: number, cor: string, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, alfa(cor, a))
  g.addColorStop(0.45, alfa(cor, a * 0.5))
  g.addColorStop(1, alfa(cor, 0))
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
export const degrade = (c: C, x0: number, y0: number, x1: number, y1: number, ...cs: string[]) => {
  const g = c.createLinearGradient(x0, y0, x1, y1)
  cs.forEach((k, i) => g.addColorStop(cs.length > 1 ? i / (cs.length - 1) : 0, k))
  return g
}
/** A imagem preenchendo a caixa, sem deformar. */
export function cobre(c: C, im: HTMLImageElement, x: number, y: number, w: number, h: number, z = 1) {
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
export function luzDaFoto(im: HTMLImageElement): number {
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
/** A foto de fundo, chegando perto bem devagar, e a cor por cima dela para o texto se ler (com o texto escuro, um véu claro). */
export function deFoto(q: Quadro, peso = 0.62) {
  const { c, L, A, t, D, foto, m } = q
  cobre(c, foto!, 0, 0, L, A, 1 + 0.08 * (t / D))
  if (sobre(q.tx) === '#ffffff') return cheio(q, alfa(q.claro ? q.fu : '#ffffff', Math.max(0.72, peso)))
  if (m.cf) return cheio(q, alfa(m.cf, veuDaFoto(peso, luzDaFoto(foto!))))
  cheio(q, alfa(mistura(m.c1, NOITE, 0.72), veuDaFoto(peso, luzDaFoto(foto!))))
  cheio(q, degrade(c, 0, 0, 0, A, alfa(NOITE, 0.25), alfa(NOITE, 0), alfa(NOITE, 0.5)))
}
/** A terciária: a dos detalhes. Todo modelo pinta alguma coisa com ela. */
export const terceira = (m: Pick<ModeloVinheta, 'c1' | 'c2' | 'c3'>) => terceiraCor([m.c1, m.c2, m.c3])
/** O caminho da primária à secundária, passando pela terciária (k de 0 a 1). */
export const entre = (m: Pick<ModeloVinheta, 'c1' | 'c2' | 'c3'>, k: number) => (k < 0.5 ? mistura(m.c1, terceira(m), k * 2) : mistura(terceira(m), m.c2, k * 2 - 1))
/** Cores que se movem devagar atrás de tudo. */
export function luzes(q: Quadro, base: string, forca = 0.75) {
  const { c, L, A, t, m } = q
  cheio(q, base)
  c.save()
  // (a luz não aparece somada a um fundo claro: ali, as cores entram por cima dele)
  const claro = sobre(base) !== '#ffffff'
  if (!claro) c.globalCompositeOperation = 'screen'
  const cores = [m.c1, m.c2, terceira(m), mistura(m.c1, NOITE, 0.25)]
  cores.slice(0, claro ? 3 : 4).forEach((cor, i) => {
    const x = L * (0.5 + 0.42 * Math.cos(t * 0.33 + i * 1.7))
    const y = A * (0.5 + 0.46 * Math.sin(t * 0.41 + i * 2.4))
    bolha(c, x, y, Math.max(L, A) * (0.4 + 0.07 * Math.sin(t * 0.5 + i)), cor, forca * (claro ? 0.62 : i === 3 ? 0.6 : 1))
  })
  c.restore()
}
/** O escuro nas bordas. */
export function bordas(q: Quadro, a = 0.5) {
  const { c, L, A, cx, cy } = q
  const g = c.createRadialGradient(cx, cy, Math.min(L, A) * 0.35, cx, cy, Math.hypot(L, A) * 0.56)
  const cor = q.claro && !q.foto ? mistura(q.fu, NOITE, 0.6) : NOITE
  g.addColorStop(0, alfa(cor, 0))
  g.addColorStop(1, alfa(cor, cor === NOITE ? a : a * 0.3))
  cheio(q, g)
}
// ---------- o logo da pessoa ----------
type Cor3 = [number, number, number]
/** As cores do contorno de um logo recortado: os pontos cheios vizinhos de um transparente. `d` = os pontos dele (RGBA). */
export function beiraDosPontos(d: ArrayLike<number>, w: number, h: number): Cor3[] {
  const vazio = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] < 60
  const ps: Cor3[] = []
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if (d[i + 3] > 200 && (vazio(x - 1, y) || vazio(x + 1, y) || vazio(x, y - 1) || vazio(x, y + 1))) ps.push([d[i], d[i + 1], d[i + 2]])
    }
  return ps
}
/** Quanto do contorno (0 a 1) se confunde com esta cor. (`pede` = o contraste e a distância que contam como diferentes.) */
export function someNela(ps: Cor3[], cor: string, [pede, longe]: readonly [number, number] = [1.5, 130]): number {
  if (ps.length < 12) return 0
  const f = rgb(cor)
  const hex = (p: Cor3) => '#' + p.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')
  return ps.filter((p) => Math.hypot(p[0] - f[0], p[1] - f[1], p[2] - f[2]) < longe && contraste(hex(p), cor) < pede).length / ps.length
}
const beiras = new WeakMap<HTMLImageElement, { ps: Cor3[]; some: Map<string, number> }>()
function some(im: HTMLImageElement, cor: string, bem = false): number {
  let b = beiras.get(im)
  if (!b) {
    b = { ps: [], some: new Map() }
    try {
      const k = Math.min(1, 110 / Math.max(im.naturalWidth, im.naturalHeight))
      const [w, h] = [im.naturalWidth, im.naturalHeight].map((n) => Math.max(1, Math.round(n * k)))
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true })!
      c.drawImage(im, 0, 0, w, h)
      b.ps = beiraDosPontos(c.getImageData(0, 0, w, h).data, w, h)
    } catch {
      /* sem como medir: vai como é */
    }
    beiras.set(im, b)
  }
  const chave = cor + (bem ? '!' : '')
  let q = b.some.get(chave)
  if (q == null) b.some.set(chave, (q = someNela(b.ps, cor, bem ? [2.2, 220] : undefined)))
  return q
}
const SOME = 0.25
/** O logo aparece inteiro sobre esta cor (`bem` = com folga, sem forçar a vista). */
export const apareceEm = (im: HTMLImageElement, cor: string, bem = false) => some(im, cor, bem) <= SOME
/** A primeira destas cores em que o logo aparece inteiro (ou a em que ele mais aparece). */
export const fundoPara = (im: HTMLImageElement, ...cores: string[]) =>
  cores.find((k) => some(im, k) <= SOME) ?? cores.reduce((a, b) => (some(im, b) < some(im, a) ? b : a))
/** O logo que sai de dentro de uma peça do desenho: os eixos e a transparência com que ele vai, no fim, por cima de tudo. */
export type LogoSolto = { T: DOMMatrix; a: number; pinta: () => void }
/** Onde a pessoa pôs o logo, no quadro que está sendo desenhado (noQuadro). T = os eixos do quadro. */
let lugar: (LugarLogo & { L: number; A: number; T: DOMMatrix; fila?: LogoSolto[] }) | null = null
export const usarLugar = (l: typeof lugar = null) => {
  lugar = l
}
/** Desenha o logo, e o que vai preso a ele, onde a pessoa o pôs: (x, y) é o centro dele no lugar do modelo. */
export function noLugar(c: C, x: number, y: number, pinta: () => void) {
  const l = lugar
  if (!l) return pinta()
  // (o quanto ele andou, nos eixos em que o modelo está desenhando agora)
  const T = c.getTransform()
  const [a, b] = [l.x * l.L, l.y * l.A]
  const [X, Y] = [l.T.a * a + l.T.c * b, l.T.b * a + l.T.d * b]
  const det = T.a * T.d - T.b * T.c
  if (!det) return
  lugar = null
  c.save()
  try {
    c.translate(x + (T.d * X - T.c * Y) / det, y + (T.a * Y - T.b * X) / det)
    c.scale(l.s, l.s)
    c.translate(-x, -y)
    // (dentro de um cartão ou de uma janela ele sairia cortado: espera o fim do quadro)
    if (l.fila) l.fila.push({ T: c.getTransform(), a: c.globalAlpha, pinta })
    else pinta()
  } finally {
    c.restore()
    lugar = l
  }
}
/** O logo dentro de uma caixa centrada em (x, y). Se ele some na cor que fica atrás (um logo branco no papel claro), ganha uma placa. */
export const poeLogo = (c: C, im: HTMLImageElement, x: number, y: number, w: number, h: number, z = 1, atras?: string) => noLugar(c, x, y, () => pintaLogo(c, im, x, y, w, h, z, atras))
function pintaLogo(c: C, im: HTMLImageElement, x: number, y: number, w: number, h: number, z: number, atras?: string) {
  const placa = atras && some(im, atras) > SOME ? fundoPara(im, '#ffffff', '#17151f') : ''
  const borda = placa && some(im, placa) < some(im, atras!) ? h * 0.16 : 0
  const k = Math.min((w - borda * 2.6) / (im.naturalWidth || 1), (h - borda * 2) / (im.naturalHeight || 1)) * z
  const a = im.naturalWidth * k
  const b = im.naturalHeight * k
  c.save()
  if (borda) {
    const u = borda * z
    caixa(c, x - a / 2 - u * 1.3, y - b / 2 - u, a + u * 2.6, b + u * 2, u * 1.5)
    c.fillStyle = placa
    c.fill()
    c.shadowColor = 'transparent'
  }
  c.drawImage(im, x - a / 2, y - b / 2, a, b)
  c.restore()
}
/** Tudo o que vem depois cresce bem devagar em volta do centro. */
export function respira(q: Quadro, quanto = 0.04) {
  const z = 1 + quanto * (q.t / q.D)
  q.c.translate(q.cx, q.cy)
  q.c.scale(z, z)
  q.c.translate(-q.cx, -q.cy)
}
/** Uma coluna centrada (logo, título, texto menor): devolve o topo de cada peça. */
export function coluna(q: Quadro, hs: number[], vao: number): number[] {
  const tem = hs.filter((h) => h > 0)
  let y = q.cy - (tem.reduce((a, b) => a + b, 0) + vao * Math.max(0, tem.length - 1)) / 2
  return hs.map((h) => {
    const y0 = y
    if (h > 0) y += h + vao
    return y0
  })
}
/** Um traço que se desenha por um caminho de comprimento n. */
export function tracar(c: C, n: number, k: number) {
  c.setLineDash([n * cl(k), n])
}

export const FAMILIAS = [
  ['moderna', 'Modernas'],
  ['cinema', 'Cinema'],
  ['letras', 'Letras'],
  ['papel', 'Papel e colagem'],
  ['retro', 'Retrô'],
  ['tech', 'Tech e games'],
  ['tema', 'Temas'],
] as const
export type Familia = (typeof FAMILIAS)[number][0]
type DuasCores = Pick<ModeloVinheta, 'c1' | 'c2'>
export interface Modelo {
  id: string
  n: string
  lado: LadoVinheta
  /** Onde ele aparece na galeria (as aberturas) e se é um dos estilos que mais se veem agora. */
  fam?: Familia
  alta?: boolean
  /** O que ele tem de próprio, numa frase curta. */
  dica: string
  fontes: Letra[]
  /** As cores com que ele vem: a primária, a secundária e a terciária (sem ela, sai das outras duas). */
  cores: Esquema
  /** O fundo e o texto por cima dele, enquanto a pessoa não os escolhe: uma cor ou a conta que a tira das duas. */
  fundo: string | ((m: DuasCores) => string)
  tinta?: string | ((m: DuasCores & { cf: string }) => string)
  /** A foto da pessoa entra num quadro dela, e não no fundo inteiro. */
  emoldura?: boolean
  /** Em que ponto da duração tudo já está na tela (a miniatura parada). */
  bom?: number
  /** Precisa de um logo para mostrar o melhor dele. */
  logo?: boolean
  /** O logo fica dentro de uma peça do desenho (um cartão, uma janela): se a pessoa o tira do lugar, ele vai por cima de tudo. */
  solta?: boolean
  desenha: (q: Quadro) => void
}
/** O fundo e o texto do modelo com estas cores, sem as que a pessoa escolheu para os dois. */
export function coresDoFundo({ fundo, tinta }: Pick<Modelo, 'fundo' | 'tinta'>, m: DuasCores & { cf?: string }): { cf: string; ct: string } {
  const cf = m.cf ?? (typeof fundo === 'string' ? fundo : fundo(m))
  return { cf, ct: typeof tinta === 'function' ? tinta({ ...m, cf }) : tinta ? seLe(tinta, cf) : sobre(cf) }
}
/** Esta cor, se ela se lê sobre o fundo; se não, o claro ou o escuro que se lê. */
export const seLe = (cor: string, fundo: string, min = 3) => (contraste(cor, fundo) >= min ? cor : sobre(fundo))
/** O contorno escuro de uma letra; numa letra que já é escura, ele fica claro. */
export const contorno = (letra: string, escuro: string) => (contraste(letra, escuro) >= 2.6 ? escuro : '#ffffff')
