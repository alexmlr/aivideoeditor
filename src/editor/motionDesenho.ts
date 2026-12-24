// Desenho dos motions (motion.js do protótipo): Canvas 2D em coordenadas 1920×1080, como função do tempo t
// (determinística). A mesma função desenha a miniatura dos templates, o preview por cima do vídeo e, depois, os quadros
// do export. Aqui também ficam os estilos (cores), a posição padrão de cada template e a caixa do desenho (gizmo).
import { MO_H, MO_SAI, MO_TPL, MO_W, moNorm, moUmaPalavra, type Campos, type Motion, type TextoMo, type TplId, type Xf } from '../core/motion'

type C = CanvasRenderingContext2D
type Cor = string | CanvasGradient

export interface Paleta {
  n: string
  bg: string
  tx: string
  ac: string
  ac2: string
  num: string
  onAc: string
  tela: string
}
export type EstiloId = 'pd' | 'mn' | 'de'
export const MO_EST: Record<EstiloId, Paleta> = {
  pd: { n: 'Padrão', bg: '#343c42', tx: '#ffffff', ac: '#2b86bd', ac2: '#8fc6e8', num: '#8fc6e8', onAc: '#ffffff', tela: 'rgba(52,60,66,.95)' },
  mn: { n: 'Minimal', bg: 'rgba(255,255,255,.96)', tx: '#15151a', ac: '#15151a', ac2: '#6b6b78', num: '#15151a', onAc: '#ffffff', tela: 'rgba(255,255,255,.95)' },
  de: { n: 'Destaque', bg: '#6d5ff0', tx: '#ffffff', ac: '#6fd3a0', ac2: '#c9fbe2', num: '#c9fbe2', onAc: '#15151a', tela: 'rgba(109,95,240,.95)' },
}
export const ehEstilo = (k: unknown): k is EstiloId => typeof k === 'string' && Object.prototype.hasOwnProperty.call(MO_EST, k)

const MO_F = '"Poppins","Segoe UI",Arial,sans-serif'

// ---------- fontes dos motions (Google Fonts) e o texto ajustado de cada motion ----------
/** As categorias da lista de fontes, na ordem em que aparecem. */
export const MO_FONTE_CATS = [
  ['sans', 'Modernas'],
  ['impacto', 'Impacto e condensadas'],
  ['serif', 'Com serifa'],
  ['mao', 'Manuscritas'],
  ['display', 'Decorativas'],
  ['mono', 'Monoespaçadas'],
] as const
export type CatFonte = (typeof MO_FONTE_CATS)[number][0]
export interface FonteMo {
  id: string
  /** Nome na lista. */
  n: string
  /** Família no Google Fonts (e no CSS). */
  fam: string
  c: CatFonte
  /** Os pesos que ela tem (100 a 900). */
  pesos: number[]
}
/** O nome de cada peso (variação da fonte). */
export const NOMES_PESO: Record<number, string> = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' }
/** O peso que a fonte tem mais perto do pedido (no empate, o mais grosso). */
export function pesoPerto(f: FonteMo, w: number): number {
  return f.pesos.reduce((a, b) => (Math.abs(b - w) <= Math.abs(a - w) ? b : a))
}
// [id, família, categoria, nome na lista (se diferente da família)] — os 9 primeiros ids não mudam (já gravados em motions)
const LISTA: [string, string, CatFonte, string?][] = [
  ['poppins', 'Poppins', 'sans'],
  ['inter', 'Inter', 'sans'],
  ['montserrat', 'Montserrat', 'sans'],
  ['jakarta', 'Plus Jakarta Sans', 'sans', 'Jakarta'],
  ['space', 'Space Grotesk', 'sans'],
  ['oswald', 'Oswald', 'impacto'],
  ['bebas', 'Bebas Neue', 'impacto'],
  ['playfair', 'Playfair Display', 'serif', 'Playfair'],
  ['caveat', 'Caveat', 'mao'],
  // modernas
  ['dmsans', 'DM Sans', 'sans'],
  ['manrope', 'Manrope', 'sans'],
  ['outfit', 'Outfit', 'sans'],
  ['sora', 'Sora', 'sans'],
  ['urbanist', 'Urbanist', 'sans'],
  ['lexend', 'Lexend', 'sans'],
  ['figtree', 'Figtree', 'sans'],
  ['rubik', 'Rubik', 'sans'],
  ['nunito', 'Nunito', 'sans'],
  ['worksans', 'Work Sans', 'sans'],
  ['raleway', 'Raleway', 'sans'],
  ['lato', 'Lato', 'sans'],
  ['opensans', 'Open Sans', 'sans'],
  ['roboto', 'Roboto', 'sans'],
  ['archivo', 'Archivo', 'sans'],
  ['redhat', 'Red Hat Display', 'sans'],
  ['kanit', 'Kanit', 'sans'],
  ['barlow', 'Barlow', 'sans'],
  ['josefin', 'Josefin Sans', 'sans'],
  ['quicksand', 'Quicksand', 'sans'],
  ['mulish', 'Mulish', 'sans'],
  ['syne', 'Syne', 'sans'],
  ['spartan', 'League Spartan', 'sans'],
  ['epilogue', 'Epilogue', 'sans'],
  ['onest', 'Onest', 'sans'],
  // impacto e condensadas
  ['anton', 'Anton', 'impacto'],
  ['archivoblack', 'Archivo Black', 'impacto'],
  ['barlowcond', 'Barlow Condensed', 'impacto'],
  ['teko', 'Teko', 'impacto'],
  ['fjalla', 'Fjalla One', 'impacto'],
  ['bigshoulders', 'Big Shoulders Display', 'impacto', 'Big Shoulders'],
  ['staatliches', 'Staatliches', 'impacto'],
  ['russo', 'Russo One', 'impacto'],
  ['passion', 'Passion One', 'impacto'],
  ['titan', 'Titan One', 'impacto'],
  ['luckiest', 'Luckiest Guy', 'impacto'],
  ['alfaslab', 'Alfa Slab One', 'impacto'],
  ['robotocond', 'Roboto Condensed', 'impacto'],
  ['sairacond', 'Saira Condensed', 'impacto'],
  // com serifa
  ['merriweather', 'Merriweather', 'serif'],
  ['lora', 'Lora', 'serif'],
  ['dmserif', 'DM Serif Display', 'serif', 'DM Serif'],
  ['abril', 'Abril Fatface', 'serif'],
  ['baskerville', 'Libre Baskerville', 'serif', 'Baskerville'],
  ['cormorant', 'Cormorant Garamond', 'serif', 'Cormorant'],
  ['bodoni', 'Bodoni Moda', 'serif'],
  ['fraunces', 'Fraunces', 'serif'],
  ['cinzel', 'Cinzel', 'serif'],
  ['prata', 'Prata', 'serif'],
  ['robotoslab', 'Roboto Slab', 'serif'],
  ['zillaslab', 'Zilla Slab', 'serif'],
  ['ebgaramond', 'EB Garamond', 'serif'],
  ['crimson', 'Crimson Pro', 'serif'],
  // manuscritas
  ['pacifico', 'Pacifico', 'mao'],
  ['dancing', 'Dancing Script', 'mao'],
  ['greatvibes', 'Great Vibes', 'mao'],
  ['satisfy', 'Satisfy', 'mao'],
  ['kaushan', 'Kaushan Script', 'mao'],
  ['marker', 'Permanent Marker', 'mao'],
  ['shadows', 'Shadows Into Light', 'mao'],
  ['sacramento', 'Sacramento', 'mao'],
  ['amatic', 'Amatic SC', 'mao'],
  ['indie', 'Indie Flower', 'mao'],
  ['gochi', 'Gochi Hand', 'mao'],
  ['patrick', 'Patrick Hand', 'mao'],
  ['yellowtail', 'Yellowtail', 'mao'],
  ['rocksalt', 'Rock Salt', 'mao'],
  ['homemade', 'Homemade Apple', 'mao'],
  // decorativas
  ['lobster', 'Lobster', 'display'],
  ['righteous', 'Righteous', 'display'],
  ['bungee', 'Bungee', 'display'],
  ['orbitron', 'Orbitron', 'display'],
  ['audiowide', 'Audiowide', 'display'],
  ['chakra', 'Chakra Petch', 'display'],
  ['monoton', 'Monoton', 'display'],
  ['pressstart', 'Press Start 2P', 'display', 'Press Start'],
  ['fredoka', 'Fredoka', 'display'],
  ['bowlby', 'Bowlby One', 'display'],
  ['rubikmono', 'Rubik Mono One', 'display'],
  ['blackops', 'Black Ops One', 'display'],
  // monoespaçadas
  ['jetbrains', 'JetBrains Mono', 'mono'],
  ['spacemono', 'Space Mono', 'mono'],
  ['plexmono', 'IBM Plex Mono', 'mono', 'Plex Mono'],
  ['firacode', 'Fira Code', 'mono'],
  ['robotomono', 'Roboto Mono', 'mono'],
  ['courier', 'Courier Prime', 'mono'],
]
/** Os pesos de cada família no Google Fonts (de 100 a 900; "a-b" = todos de a a b). Sem nome aqui: só o 400. */
const PESOS_FAM: Record<string, string> = {
  poppins: '100-900',
  inter: '100-900',
  montserrat: '100-900',
  jakarta: '200-800',
  space: '300-700',
  oswald: '200-700',
  playfair: '400-900',
  caveat: '400-700',
  dmsans: '100-900',
  manrope: '200-800',
  outfit: '100-900',
  sora: '100-800',
  urbanist: '100-900',
  lexend: '100-900',
  figtree: '300-900',
  rubik: '300-900',
  nunito: '200-900',
  worksans: '100-900',
  raleway: '100-900',
  lato: '100,300,400,700,900',
  opensans: '300-800',
  roboto: '100-900',
  archivo: '100-900',
  redhat: '300-900',
  kanit: '100-900',
  barlow: '100-900',
  josefin: '100-700',
  quicksand: '300-700',
  mulish: '200-900',
  syne: '400-800',
  spartan: '100-900',
  epilogue: '100-900',
  onest: '100-900',
  barlowcond: '100-900',
  teko: '300-700',
  bigshoulders: '100-900',
  passion: '400,700,900',
  robotocond: '100-900',
  sairacond: '100-900',
  merriweather: '300-900',
  lora: '400-700',
  baskerville: '400-700',
  cormorant: '300-700',
  bodoni: '400-900',
  fraunces: '100-900',
  cinzel: '400-900',
  robotoslab: '100-900',
  zillaslab: '300,400,500,600,700',
  ebgaramond: '400-800',
  crimson: '200-900',
  dancing: '400-700',
  amatic: '400,700',
  orbitron: '400-900',
  chakra: '300,400,500,600,700',
  fredoka: '300-700',
  jetbrains: '100-800',
  spacemono: '400,700',
  plexmono: '100,200,300,400,500,600,700',
  firacode: '300-700',
  robotomono: '100-700',
  courier: '400,700',
}
/** Os pesos que a família tem (para escolher a variação e pedir só esses ao Google). */
function pesosDe(id: string): number[] {
  const s = PESOS_FAM[id]
  if (!s) return [400]
  const ab = s.split('-')
  if (ab.length === 2) {
    const out: number[] = []
    for (let w = +ab[0]; w <= +ab[1]; w += 100) out.push(w)
    return out
  }
  return s.split(',').map(Number)
}
export const MO_FONTES: FonteMo[] = LISTA.map(([id, fam, c, n]) => ({ id, fam, c, n: n || fam, pesos: pesosDe(id) }))
export const fonteMo = (id: string | undefined) => MO_FONTES.find((f) => f.id === id) || MO_FONTES[0]
const pedidas = new Set<string>()
/** A família pronta para o canvas: na primeira vez, pede o arquivo (quando chega, as medidas guardadas são refeitas). */
function familia(id: string | undefined) {
  const f = fonteMo(id)
  if (typeof document !== 'undefined' && document.fonts && !pedidas.has(f.fam)) {
    pedidas.add(f.fam)
    void ligarFonte(f).then(() => Promise.all([400, 600, 700].map((p) => document.fonts.load(p + ' 40px "' + f.fam + '"').catch(() => undefined))))
  }
  return '"' + f.fam + '",' + MO_F
}
// cada família na sua própria folha: uma que falhe não derruba as outras. Pede os pesos que ela tem (PESOS_FAM); se o
// Google recusar, só 400 e 700, e por fim o peso padrão dela.
const folhas = new Map<string, Promise<void>>()
const pesosUrl = (f: FonteMo) => [...(f.pesos.length > 1 ? [':wght@' + f.pesos.join(';')] : []), ':wght@400;700', '']
/** Liga a folha do Google Fonts de uma família (uma vez só); resolve quando ela chega (ou desiste). */
export function ligarFonte(f: FonteMo): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve()
  let p = folhas.get(f.id)
  if (!p) {
    p = new Promise<void>((ok) => {
      const urls = pesosUrl(f)
      const tenta = (i: number) => {
        const l = document.createElement('link')
        l.rel = 'stylesheet'
        l.dataset.moFonte = f.id
        l.href = 'https://fonts.googleapis.com/css2?family=' + f.fam.replace(/ /g, '+') + urls[i] + '&display=swap'
        l.onload = () => ok()
        l.onerror = () => {
          l.remove()
          if (i + 1 < urls.length) tenta(i + 1)
          else ok()
        }
        document.head.appendChild(l)
      }
      tenta(0)
    })
    folhas.set(f.id, p)
  }
  return p
}
/** Liga as folhas de todas as fontes (a lista de fontes mostra cada nome na própria fonte). */
export function ligarFontes() {
  for (const f of MO_FONTES) void ligarFonte(f)
}
/** O texto em uso enquanto um motion é desenhado (moFont lê daqui). k entra na chave das medidas guardadas. */
let TX = { fam: MO_F, dp: 0, esp: 0, k: '' }
function txDe(t: TextoMo | undefined) {
  if (!t || (!t.fonte && !t.peso && !t.esp)) return { fam: MO_F, dp: 0, esp: 0, k: '' }
  return { fam: t.fonte ? familia(t.fonte) : MO_F, dp: t.peso || 0, esp: t.esp || 0, k: (t.fonte || '') + '/' + (t.peso || 0) + '/' + (t.esp || 0) }
}
const claro = (cor: string) => {
  const m = String(cor).match(/^#([0-9a-f]{6})$/i)
  if (!m) return false
  const n = parseInt(m[1], 16)
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 160
}
/** A paleta do estilo com as cores ajustadas no motion. */
function paletaCom(P: Paleta, t: TextoMo | undefined): Paleta {
  if (!t || (!t.cor && !t.ac && !t.bg)) return P
  const o = { ...P }
  if (t.cor) o.tx = t.cor
  if (t.ac) {
    o.ac = t.ac
    o.ac2 = t.ac
    o.num = t.ac
    o.onAc = claro(t.ac) ? '#15151a' : '#ffffff'
  }
  if (t.bg === 'none') {
    o.bg = 'rgba(0,0,0,0)'
    o.tela = 'rgba(0,0,0,0)'
  } else if (t.bg) {
    o.bg = t.bg
    o.tela = moAlfa(t.bg, 0.95)
  }
  return o
}
/** Tudo maiúsculo: os textos do motion (a posição esq/dir não é texto). */
function maiusculas(f: Campos): Campos {
  const o: Campos = {}
  for (const k in f) o[k] = k === 'pos' ? f[k] : String(f[k] ?? '').toLocaleUpperCase('pt-BR')
  return o
}
let medidor: C | null = null
/** Contexto só para medir texto. */
export function moMed(): C {
  if (!medidor) medidor = document.createElement('canvas').getContext('2d')!
  return medidor
}

// ---------- ajudantes de desenho ----------
const moCl = (x: number) => Math.min(1, Math.max(0, x))
const moEase = (x: number) => 1 - Math.pow(1 - moCl(x), 3)
const moIn = (t: number, d: number, L: number) => moEase((t - d) / L)
function moFont(c: C, px: number, peso?: number) {
  c.font = Math.min(900, Math.max(100, (peso || 600) + TX.dp)) + ' ' + px + 'px ' + TX.fam
  c.letterSpacing = TX.esp ? TX.esp + 'px' : '0px'
}
function moWrap(c: C, s: unknown, maxW: number, px: number, peso?: number): string[] {
  moFont(c, px, peso)
  const out: string[] = []
  for (const par of String(s || '').split('\n')) {
    if (!par.trim()) {
      if (out.length) out.push('')
      continue
    }
    let ln = ''
    for (const w of par.trim().split(/\s+/)) {
      const tt = ln ? ln + ' ' + w : w
      if (ln && c.measureText(tt).width > maxW) {
        out.push(ln)
        ln = w
      } else ln = tt
    }
    out.push(ln)
  }
  while (out.length && out[out.length - 1] === '') out.pop()
  return out
}
function moTw(c: C, s: unknown, px: number, peso?: number) {
  moFont(c, px, peso)
  return c.measureText(String(s || '')).width
}
function moCirc(c: C, x: number, y: number, r: number, cor: Cor) {
  if (r <= 0) return
  c.fillStyle = cor
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
function moRR(c: C, x: number, y: number, w: number, h: number, r: number | number[], cor: Cor) {
  if (w <= 0 || h <= 0) return
  c.fillStyle = cor
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
function moClip(c: C, x: number, y: number, w: number, h: number) {
  c.beginPath()
  c.rect(x, y, Math.max(0, w), Math.max(0, h))
  c.clip()
}
function moText(c: C, s: string, x: number, y: number, px: number, peso: number, cor: Cor, al?: CanvasTextAlign, alpha?: number) {
  if (alpha != null && alpha <= 0) return
  c.save()
  if (alpha != null) c.globalAlpha *= alpha
  moFont(c, px, peso)
  c.fillStyle = cor
  c.textAlign = al || 'left'
  c.textBaseline = 'alphabetic'
  c.fillText(s, x, y)
  c.restore()
}
/** Entrada com "passada" (passa um pouco do ponto e volta). */
const moBack = (x: number) => {
  x = moCl(x)
  const k = 1.70158
  return 1 + (k + 1) * Math.pow(x - 1, 3) + k * Math.pow(x - 1, 2)
}
const moInB = (t: number, d: number, L: number) => moBack((t - d) / L)
const moInOut = (t: number, d: number, L: number) => {
  const x = moCl((t - d) / L)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}
function moAlfa(cor: string, a: number) {
  const m = String(cor).match(/^#([0-9a-f]{6})$/i)
  if (m) {
    const n = parseInt(m[1], 16)
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'
  }
  const r = String(cor).match(/^rgba?\(([^)]+)\)$/)
  if (r) return 'rgba(' + r[1].split(',').slice(0, 3).join(',') + ',' + a + ')'
  return cor
}
function moTraco(c: C, pts: [number, number][], k: number, cor: Cor, lw: number) {
  if (k <= 0 || pts.length < 2) return
  let tot = 0
  const seg: number[] = []
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    seg.push(l)
    tot += l
  }
  let r = tot * moCl(k)
  c.save()
  c.strokeStyle = cor
  c.lineWidth = lw
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length && r > 0; i++) {
    const f = Math.min(1, r / seg[i - 1])
    c.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f)
    r -= seg[i - 1]
  }
  c.stroke()
  c.restore()
}
export function moItens(f: Campos, max?: number) {
  return String(f.itens || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max || 5)
}
/** Marcador gráfico neutro: barra arredondada que cresce a partir do centro (entra antes do texto no Lettering, Nome e
 *  Encerramento). Ocupa a mesma área do marcador antigo (de x até x+100, centrado em y). Vertical ao lado do texto;
 *  horizontal (horiz) acima do título. */
function moMarcador(c: C, x: number, y: number, k: number, P: Paleta, esc?: number, horiz?: boolean) {
  esc = esc || 1
  const a = moCl(k)
  if (a <= 0) return
  const cx = x + 50 * esc
  const e = 18 * esc // espessura
  const L = (horiz ? 110 : 120) * esc * moIn(a, 0, 0.8) // comprimento
  if (L <= 0) return
  c.save()
  c.globalAlpha *= moIn(a, 0, 0.3)
  if (horiz) moRR(c, cx - L / 2, y - e / 2, L, e, e / 2, P.ac)
  else moRR(c, cx + 30 * esc - e / 2, y - L / 2, e, L, e / 2, P.ac)
  c.restore()
}

// ---------- layouts calculados (guardados por conteúdo) ----------
const memoM = new Map<string, unknown>()
function moMemo<T>(nome: string, k: string, fn: () => T): T {
  const kk = nome + '|' + TX.k + '|' + k
  if (memoM.has(kk)) return memoM.get(kk) as T
  const v = fn()
  if (memoM.size > 300) memoM.clear()
  memoM.set(kk, v)
  return v
}
interface PalHl {
  s: string
  w: number
  hl: boolean
  x: number
  y: number
  fa?: number[]
  fx: number
  fw: number
}
export function moHl(c: C, f: Campos) {
  return moMemo('hl', JSON.stringify([f.texto, f.destaque]), () => {
    const px = 72
    const maxW = 1200
    const lh = 100
    const sp = moTw(c, ' ', px, 700)
    const ws = String(f.texto || '').trim().split(/\s+/).filter(Boolean)
    const nz = ws.map(moNorm)
    // destaca a sequência exata do campo "destaque"; sem achar, as palavras (com mais de 2 letras) que aparecem nele
    const al = String(f.destaque || '').split(/\s+/).map(moNorm).filter(Boolean)
    const hl = ws.map(() => false)
    if (al.length) {
      let ok = false
      for (let a = 0; a + al.length <= ws.length && !ok; a++)
        if (al.every((x, j) => nz[a + j] === x)) {
          for (let j = 0; j < al.length; j++) hl[a + j] = true
          ok = true
        }
      if (!ok)
        nz.forEach((x, i) => {
          if (x.length > 2 && al.includes(x)) hl[i] = true
        })
    }
    const lin: PalHl[][] = [[]]
    let lw = 0
    ws.forEach((w, i) => {
      const ww = moTw(c, w, px, 700)
      if (lin[lin.length - 1].length && lw + sp + ww > maxW) {
        lin.push([])
        lw = 0
      }
      const L = lin[lin.length - 1]
      lw += (L.length ? sp : 0) + ww
      L.push({ s: w, w: ww, hl: hl[i], x: 0, y: 0, fx: 0, fw: 0 })
    })
    const W = Math.max(200, ...lin.map((L) => L.reduce((a, p, i) => a + p.w + (i ? sp : 0), 0))) + 110
    const H = lin.length * lh + 70
    const x0 = (MO_W - W) / 2
    const y0 = 760 - H
    const pal: PalHl[] = []
    const faixas: number[][] = []
    lin.forEach((L, li) => {
      let x = x0 + 55
      let fa: number[] | null = null
      let ult = -2
      const y = y0 + 35 + li * lh + px * 0.82
      L.forEach((p, i) => {
        if (i) x += sp
        p.x = x
        p.y = y
        if (p.hl) {
          if (fa && ult === i - 1) fa[2] = x + p.w - fa[0]
          else {
            fa = [x, y, p.w]
            faixas.push(fa)
          }
          ult = i
          p.fa = fa
        }
        pal.push(p)
        x += p.w
      })
    })
    pal.forEach((p) => {
      if (p.fa) {
        p.fx = p.fa[0]
        p.fw = p.fa[2]
      }
    })
    return { px, pal, faixas, x0, y0, W, H, tH: 0.2 + pal.length * 0.09 + 0.15 }
  })
}
function moQt(f: Campos) {
  return moMemo('qt', String(f.texto || ''), () => {
    const m = moMed()
    m.font = 'italic 500 54px Georgia,"Times New Roman",serif'
    const out: string[] = []
    let ln = ''
    for (const w of String(f.texto || '').trim().split(/\s+/).filter(Boolean)) {
      const tt = ln ? ln + ' ' + w : w
      if (ln && m.measureText(tt).width > 1000) {
        out.push(ln)
        ln = w
      } else ln = tt
    }
    if (ln) out.push(ln)
    return out.slice(0, 4)
  })
}
export function moTwT(f: Campos) {
  const s = String(f.titulo || '').trim().slice(0, 40)
  return { s, ini: 0.3, pc: 0.06, fim: 0.3 + s.length * 0.06 }
}
function moCxLinhas(f: Campos) {
  const tit = moWrap(moMed(), f.titulo, 620, 56).slice(0, 2)
  let px = 40
  let lh = 58
  let ln: string[]
  for (;;) {
    ln = moWrap(moMed(), f.texto, 620, px, 400)
    const caber = Math.floor((780 - (tit.length ? tit.length * 68 + 150 : 150) - 40) / lh)
    if (ln.length <= caber || px <= 28) {
      ln = ln.slice(0, Math.max(1, caber))
      break
    }
    px -= 4
    lh = Math.round(px * 1.45)
  }
  return { tit, ln, px, lh }
}
function moLsItens(f: Campos) {
  return String(f.itens || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 6)
}

// ---------- templates: fim da entrada (ent) e desenho ----------
interface Desenho {
  /** Fim da entrada (segundos): depois dele o motion fica parado até a saída. */
  ent: (f: Campos) => number
  draw: (c: C, t: number, d: number, f: Campos, P: Paleta) => void
}

const DESENHO: Record<TplId, Desenho> = {
  // Lettering de UMA palavra só (o desenho também corta, por garantia)
  let: {
    ent: () => 0.9,
    draw(c, t, _d, f, P) {
      const txt = moUmaPalavra(f.texto)
      const px = 54
      const tw = Math.min(1250, moTw(c, txt, px))
      const W = tw + 96
      const G = W + 130
      const X = f.pos === 'dir' ? MO_W - 140 - G : 140
      const y = 840
      moMarcador(c, X + 10, y, moIn(t, 0, 0.4), P)
      const b = moIn(t, 0.2, 0.5)
      const L = X + 130
      moRR(c, L, y - 50, W * b, 100, 50, P.bg)
      c.save()
      moClip(c, L, y - 60, W * b, 120)
      moText(c, txt, L + 48, y + 19, px, 600, P.tx, 'left', moIn(t, 0.4, 0.4))
      c.restore()
    },
  },
  cx: {
    ent: (f) => Math.min(1.8, 0.6 + 0.07 * moCxLinhas(f).ln.length + 0.35),
    draw(c, t, _d, f, P) {
      const W = 760
      const Y = 150
      const H = 780
      const X = MO_W - W * moIn(t, 0, 0.6)
      moRR(c, X, Y, W + 60, H, [0, 0, 0, 110], P.bg)
      for (let k = 0; k < 3; k++) moCirc(c, X + 74 + k * 30, Y + 72, 9, P.ac)
      const L = moCxLinhas(f)
      let y = Y + 170
      L.tit.forEach((s, i) => moText(c, s, X + 70, y + i * 68, 56, 600, P.tx, 'left', moIn(t, 0.35, 0.4)))
      y += L.tit.length * 68 - 30
      if (L.tit.length) {
        c.fillStyle = P.ac
        c.fillRect(X + 70, y, 90 * moIn(t, 0.5, 0.4), 6)
        y += 70
      } else y = Y + 150
      L.ln.forEach((s, i) => moText(c, s, X + 70, y + i * L.lh, L.px, 400, P.tx, 'left', 0.94 * moIn(t, 0.55 + i * 0.07, 0.35)))
    },
  },
  tt: {
    ent: () => 0.95,
    draw(c, t, _d, f, P) {
      const rt = String(f.rotulo || '').toUpperCase()
      const ti = moWrap(c, f.titulo, 1250, 84)
      c.save()
      c.letterSpacing = '6px'
      const rw = moTw(c, rt, 32)
      c.restore()
      const tw = Math.max(rw, ...ti.map((s) => moTw(c, s, 84)), 200)
      const W = tw + 150
      const H = 150 + ti.length * 96
      const X = 140
      const Y = (MO_H - H) / 2
      const a = moIn(t, 0, 0.35)
      const b = moIn(t, 0.15, 0.5)
      const k = moIn(t, 0.4, 0.45)
      c.fillStyle = P.ac
      c.fillRect(X, Y + H / 2 - (H / 2) * a, 14, H * a)
      c.save()
      moClip(c, X + 14, Y, W * b, H)
      moRR(c, X + 14, Y, W, H, [0, 24, 24, 0], P.bg)
      c.translate(0, 22 * (1 - k))
      c.save()
      c.letterSpacing = '6px'
      moText(c, rt, X + 74, Y + 92, 32, 600, P.ac2, 'left', k)
      c.restore()
      ti.forEach((s, i) => moText(c, s, X + 70, Y + 178 + i * 96, 84, 600, P.tx, 'left', k))
      c.restore()
    },
  },
  nb: {
    ent: () => 1.15,
    draw(c, t, _d, f, P) {
      const W = 560
      const H = 460
      const Y = 280
      const X = MO_W - 120 - W + 80 * (1 - moIn(t, 0, 0.55))
      c.save()
      c.globalAlpha *= moIn(t, 0, 0.35)
      moRR(c, X, Y, W, H, 40, P.bg)
      for (let k = 0; k < 3; k++) moCirc(c, X + 56 + k * 28, Y + 56, 8, P.ac)
      const s = String(f.numero || '')
      const m = s.match(/^(\D*?)(\d+(?:[.,]\d+)?)(.*)$/)
      let txt = s
      if (m) {
        const dec = (m[2].split(/[.,]/)[1] || '').length
        const v = parseFloat(m[2].replace(',', '.')) * moIn(t, 0.2, 0.85)
        txt = m[1] + v.toFixed(dec).replace('.', m[2].includes(',') ? ',' : '.') + m[3]
      }
      let px = 190
      while (px > 70 && moTw(c, s, px) > W - 80) px -= 10
      moText(c, txt, X + W / 2, Y + 90 + px * 0.85, px, 600, P.num, 'center')
      moWrap(c, f.legenda, W - 90, 40, 400)
        .slice(0, 3)
        .forEach((l, i) => moText(c, l, X + W / 2, Y + 150 + px * 0.85 + i * 54, 40, 400, P.tx, 'center', moIn(t, 0.5, 0.4)))
      c.restore()
    },
  },
  ls: {
    ent: (f) => Math.min(2.2, 0.5 + 0.18 * moLsItens(f).length + 0.4),
    draw(c, t, _d, f, P) {
      const W = 820
      const X = 120 - 60 * (1 - moIn(t, 0, 0.55))
      const its = moLsItens(f).map((s) => moWrap(c, s, W - 170, 42, 400))
      const nl = its.reduce((a, l) => a + l.length, 0)
      const H = Math.min(820, 170 + nl * 56 + its.length * 22)
      const Y = (MO_H - H) / 2
      c.save()
      c.globalAlpha *= moIn(t, 0, 0.35)
      moRR(c, X, Y, W, H, [0, 0, 90, 0], P.bg)
      moText(c, f.titulo || '', X + 70, Y + 100, 54, 600, P.tx, 'left', moIn(t, 0.25, 0.4))
      let y = Y + 186
      its.forEach((ls, k) => {
        const a = moIn(t, 0.45 + k * 0.18, 0.35)
        moCirc(c, X + 82, y - 14, 13 * a, P.ac)
        moCirc(c, X + 82, y - 14, 5 * a, P.ac2)
        ls.forEach((s, i) => moText(c, s, X + 120 + 20 * (1 - a), y + i * 56, 42, 400, P.tx, 'left', a))
        y += ls.length * 56 + 22
      })
      c.restore()
    },
  },
  nc: {
    ent: () => 0.95,
    draw(c, t, _d, f, P) {
      const nw = moTw(c, f.nome, 58)
      const cw = moTw(c, f.cargo, 36, 400)
      const W1 = nw + 90
      const W2 = cw + 70
      const G = 130 + Math.max(W1, W2)
      const X = f.pos === 'dir' ? MO_W - 140 - G : 140
      const y = 800
      const L = X + 130
      moMarcador(c, X + 10, y + 48, moIn(t, 0, 0.4), P)
      const b = moIn(t, 0.2, 0.5)
      const b2 = moIn(t, 0.35, 0.5)
      moRR(c, L, y, W1 * b, 96, [18, 18, 18, 0], P.bg)
      c.save()
      moClip(c, L, y, W1 * b, 96)
      moText(c, f.nome || '', L + 45, y + 66, 58, 600, P.tx, 'left', moIn(t, 0.4, 0.4))
      c.restore()
      if (f.cargo) {
        moRR(c, L, y + 96, W2 * b2, 64, [0, 0, 18, 18], P.ac)
        c.save()
        moClip(c, L, y + 96, W2 * b2, 64)
        moText(c, f.cargo, L + 35, y + 141, 36, 400, P.onAc, 'left', moIn(t, 0.55, 0.4))
        c.restore()
      }
    },
  },
  en: {
    ent: () => 1.0,
    draw(c, t, _d, f, P) {
      c.save()
      c.globalAlpha *= moIn(t, 0, 0.45)
      c.fillStyle = P.tela
      c.fillRect(0, 0, MO_W, MO_H)
      c.restore()
      moMarcador(c, MO_W / 2 - 80, 470, moIn(t, 0.2, 0.5), P, 1.6, true)
      const k = moIn(t, 0.4, 0.5)
      c.save()
      c.translate(0, 26 * (1 - k))
      moText(c, f.titulo || '', MO_W / 2, 600, 96, 600, P.tx, 'center', k)
      moText(c, f.subtitulo || '', MO_W / 2, 680, 46, 400, P.ac2, 'center', moIn(t, 0.55, 0.45))
      c.restore()
    },
  },
  // marca-texto: faixa levemente inclinada atrás das palavras destacadas; as palavras entram uma a uma, subindo
  hl: {
    ent: (f) => moHl(moMed(), f).tH + 0.45,
    draw(c, t, _d, f, P) {
      const L = moHl(c, f)
      const a = moIn(t, 0, 0.3)
      const hk = moIn(t, L.tH, 0.4)
      c.save()
      c.globalAlpha *= a
      moRR(c, L.x0, L.y0 + 16 * (1 - a), L.W, L.H, 26, P.bg)
      c.restore()
      if (hk > 0)
        L.faixas.forEach(([x, y, w]) => {
          c.save()
          c.translate(x, y)
          c.rotate(-0.014)
          moRR(c, -10, -L.px * 0.84, (w + 20) * hk, L.px * 1.1, 8, P.ac)
          c.restore()
        })
      L.pal.forEach((p, i) => {
        const k = moIn(t, 0.2 + i * 0.09, 0.32)
        if (k <= 0) return
        c.save()
        c.translate(0, 24 * (1 - k))
        moText(c, p.s, p.x, p.y, L.px, 700, P.tx, 'left', k)
        if (p.hl && hk > 0) {
          c.save()
          moClip(c, p.fx - 10, p.y - L.px * 1.1, (p.fw + 20) * hk, L.px * 1.5)
          moText(c, p.s, p.x, p.y, L.px, 700, P.onAc, 'left', k)
          c.restore()
        }
        c.restore()
      })
    },
  },
  co: {
    ent: () => 1.05,
    draw(c, t, _d, f, P) {
      const s = f.pos === 'esq' ? -1 : 1
      const X = s > 0 ? 620 : 1300
      const Y = 660
      const ex = X + s * 120
      const ey = Y - 120
      const hx = ex + s * 150
      const tit = String(f.rotulo || '')
      const lin = moWrap(c, f.texto, 520, 36, 400).slice(0, 3)
      const W = Math.max(moTw(c, tit, 50, 700), ...lin.map((l) => moTw(c, l, 36, 400)), 120) + 72
      const H = lin.length ? 114 + lin.length * 48 : 100
      const bx = s > 0 ? hx : hx - W
      const by = ey - 48
      // ponto com pulso contínuo (o único template que segue animando depois de entrar)
      if (t > 0.3) {
        const ph = ((t - 0.3) % 1.4) / 1.4
        c.save()
        c.globalAlpha *= (1 - ph) * 0.85
        c.strokeStyle = P.ac
        c.lineWidth = 5
        c.beginPath()
        c.arc(X, Y, 18 + 40 * ph, 0, Math.PI * 2)
        c.stroke()
        c.restore()
      }
      const kp = moInB(t, 0, 0.35)
      moCirc(c, X, Y, 30 * kp, P.bg)
      moCirc(c, X, Y, 17 * kp, P.ac)
      moTraco(c, [[X, Y], [ex, ey], [hx, ey]], moInOut(t, 0.2, 0.42), P.ac, 6)
      const kb = moIn(t, 0.55, 0.35)
      if (kb <= 0) return
      c.save()
      moClip(c, s > 0 ? bx : bx + W * (1 - kb), by, W * kb, H)
      moRR(c, bx, by, W, H, 18, P.bg)
      moText(c, tit, bx + 36, by + 66, 50, 700, P.tx, 'left', moIn(t, 0.68, 0.3))
      lin.forEach((l, i) => moText(c, l, bx + 36, by + 120 + i * 48, 36, 400, P.ac2, 'left', moIn(t, 0.75 + i * 0.06, 0.3)))
      c.restore()
    },
  },
  pb: {
    ent: () => 1.85,
    draw(c, t, _d, f, P) {
      const W = 820
      const H = 240
      const X = (MO_W - W) / 2
      const Y = 600 + 40 * (1 - moIn(t, 0, 0.45))
      const s = String(f.numero || '')
      const m = s.match(/(\d+(?:[.,]\d+)?)/)
      const v = m ? parseFloat(m[1].replace(',', '.')) : 100
      const pct = /%/.test(s) || v <= 100 ? Math.min(100, v) / 100 : 1
      const k = moInOut(t, 0.4, 1.2)
      c.save()
      c.globalAlpha *= moIn(t, 0, 0.35)
      moRR(c, X, Y, W, H, 30, P.bg)
      let px = 42
      while (px > 26 && moTw(c, f.legenda, px, 600) > W - 300) px -= 2
      moText(c, f.legenda || '', X + 44, Y + 88, px, 600, P.tx, 'left', moIn(t, 0.2, 0.35))
      // o número conta junto com a barra
      let txt = s || '100%'
      if (m) {
        const dec = (m[1].split(/[.,]/)[1] || '').length
        txt = s.replace(m[1], (v * k).toFixed(dec).replace('.', m[1].includes(',') ? ',' : '.'))
      }
      let pn = 76
      while (pn > 44 && moTw(c, s, pn, 700) > 250) pn -= 4
      moText(c, txt, X + W - 44, Y + 94, pn, 700, P.num, 'right')
      const bx = X + 44
      const by = Y + 150
      const bw = W - 88
      const bh = 34
      moRR(c, bx, by, bw, bh, 17, moAlfa(P.tx, 0.16))
      const fw = Math.max(bh * moCl(k * 8), bw * pct * k)
      if (k > 0) {
        const g = c.createLinearGradient(bx, 0, bx + bw, 0)
        g.addColorStop(0, P.ac)
        g.addColorStop(1, P.ac2)
        moRR(c, bx, by, fw, bh, 17, g)
      }
      const br = moCl((t - 1.6) / 0.35)
      if (br > 0 && br < 1) {
        c.save()
        c.globalAlpha *= 1 - br
        moCirc(c, bx + fw, by + bh / 2, 18 + 30 * br, P.ac2)
        c.restore()
      }
      c.restore()
    },
  },
  vs: {
    ent: () => 1.0,
    draw(c, t, _d, f, P) {
      const CW = 560
      const G = 130
      const X1 = (MO_W - 2 * CW - G) / 2
      const X2 = X1 + CW + G
      const l1 = moWrap(c, f.texto, CW - 90, 40, 400).slice(0, 4)
      const l2 = moWrap(c, f.texto2, CW - 90, 40, 400).slice(0, 4)
      const H = 150 + Math.max(l1.length, l2.length, 1) * 54 + 20
      const Y = 540 - H / 2
      const card = (x: number, k: number, dx: number, bg: string, cr: string, cr2: string, rot: string, lin: string[]) => {
        if (k <= 0) return
        c.save()
        c.globalAlpha *= moCl(k * 1.4)
        c.translate(dx * (1 - k), 0)
        moRR(c, x, Y, CW, H, 28, bg)
        c.save()
        c.letterSpacing = '4px'
        moText(c, String(rot || '').toUpperCase(), x + 45, Y + 76, 30, 700, cr2)
        c.restore()
        c.fillStyle = cr2
        c.fillRect(x + 45, Y + 96, 60, 5)
        lin.forEach((l, i) => moText(c, l, x + 45, Y + 162 + i * 54, 40, 400, cr))
        c.restore()
      }
      card(X1, moIn(t, 0, 0.5), -90, P.bg, P.tx, P.ac2, f.rotulo, l1)
      card(X2, moIn(t, 0.15, 0.5), 90, P.ac, P.onAc, P.onAc, f.rotulo2, l2)
      const kv = moInB(t, 0.55, 0.4)
      const cx = X1 + CW + G / 2
      if (kv > 0) {
        moCirc(c, cx, 540, 60 * kv, P.tx)
        moText(c, 'VS', cx, 540 + 14 * kv, Math.max(1, 40 * kv), 700, moAlfa(P.bg, 1), 'center')
      }
    },
  },
  et: {
    ent: (f) => 0.45 + 0.32 * Math.max(0, moItens(f, 5).length - 1) + 0.5,
    draw(c, t, _d, f, P) {
      const its = moItens(f, 5)
      const n = Math.max(1, its.length)
      const Wl = n > 1 ? Math.min(1400, (n - 1) * 380) : 0
      const X0 = (MO_W - Wl) / 2
      const lw = n > 1 ? Math.min(330, Wl / (n - 1) - 24) : 420
      const labs = its.map((s) => moWrap(c, s, lw, 34, 500).slice(0, 3))
      const nl = Math.max(1, ...labs.map((l) => l.length))
      const PW = Math.max(Wl + lw + 80, moTw(c, f.titulo, 50, 700) + 120)
      const PH = 270 + nl * 44
      const PX = (MO_W - PW) / 2
      const PY = 520 - PH / 2
      const Yc = PY + 168
      const a = moIn(t, 0, 0.35)
      c.save()
      c.globalAlpha *= a
      moRR(c, PX, PY + 20 * (1 - a), PW, PH, 30, P.bg)
      c.restore()
      moText(c, f.titulo || '', PX + 50, PY + 82, 50, 700, P.tx, 'left', moIn(t, 0.15, 0.35))
      if (n > 1) {
        c.save()
        c.globalAlpha *= a
        c.strokeStyle = moAlfa(P.tx, 0.22)
        c.lineWidth = 8
        c.lineCap = 'round'
        c.beginPath()
        c.moveTo(X0, Yc)
        c.lineTo(X0 + Wl, Yc)
        c.stroke()
        c.restore()
        moTraco(c, [[X0, Yc], [X0 + Wl, Yc]], moCl((t - 0.45) / (0.32 * (n - 1))), P.ac, 8)
      }
      its.forEach((_s, k) => {
        const tk = 0.45 + k * 0.32
        const x = X0 + (n > 1 ? (k * Wl) / (n - 1) : 0)
        const kp = moInB(t, tk - 0.05, 0.32)
        moCirc(c, x, Yc, 44 * kp, P.ac)
        if (kp > 0) moText(c, String(k + 1), x, Yc + 15 * kp, Math.max(1, 42 * kp), 700, P.onAc, 'center')
        labs[k].forEach((l, i) => moText(c, l, x, Yc + 96 + i * 44, 34, 500, P.tx, 'center', moIn(t, tk + 0.08, 0.3)))
      })
    },
  },
  qt: {
    ent: (f) => 0.55 + moQt(f).length * 0.12 + 0.45,
    draw(c, t, _d, f, P) {
      const lin = moQt(f)
      const FQ = 'italic 500 54px Georgia,"Times New Roman",serif'
      const lh = 74
      c.font = FQ
      const tw = Math.max(...lin.map((l) => c.measureText(l).width), f.nome ? moTw(c, String(f.nome).toUpperCase(), 30, 600) + 110 : 0, 300)
      const W = tw + 220
      const H = 110 + lin.length * lh + (f.nome ? 80 : 20)
      const X = (MO_W - W) / 2
      const Y = 540 - H / 2
      const kb = moIn(t, 0, 0.5)
      c.save()
      moClip(c, X, Y, W * kb, H)
      moRR(c, X, Y, W, H, [0, 28, 28, 0], P.bg)
      c.fillStyle = P.ac
      c.fillRect(X, Y, 12, H)
      c.restore()
      const kq = moInB(t, 0.2, 0.4)
      if (kq > 0) {
        c.save()
        c.translate(X + 96, Y + 176)
        c.scale(kq, kq)
        c.font = '700 230px Georgia,serif'
        c.fillStyle = P.ac
        c.textAlign = 'center'
        c.fillText('“', 0, 0)
        c.restore()
      }
      lin.forEach((l, i) => {
        const k = moIn(t, 0.55 + i * 0.12, 0.4)
        if (k <= 0) return
        const yb = Y + 70 + i * lh
        c.save()
        moClip(c, X + 150, yb, W, lh + 8)
        c.globalAlpha *= k
        c.font = FQ
        c.fillStyle = P.tx
        c.textBaseline = 'alphabetic'
        c.fillText(l, X + 156, yb + 62 + 30 * (1 - k))
        c.restore()
      })
      if (f.nome) {
        const k = moIn(t, 0.6 + lin.length * 0.12, 0.4)
        const yy = Y + 110 + lin.length * lh + 30
        c.save()
        c.globalAlpha *= k
        c.fillStyle = P.ac2
        c.fillRect(X + 156, yy - 11, 50 * k, 4)
        c.restore()
        c.save()
        c.letterSpacing = '3px'
        moText(c, String(f.nome).toUpperCase(), X + 226, yy, 30, 600, P.ac2, 'left', k)
        c.restore()
      }
    },
  },
  ck: {
    ent: (f) => 0.75 + 0.38 * Math.max(0, moItens(f, 5).length - 1) + 0.4,
    draw(c, t, _d, f, P) {
      const W = 780
      const its = moItens(f, 5).map((s) => moWrap(c, s, W - 190, 40, 500).slice(0, 2))
      const nl = its.reduce((a, l) => a + l.length, 0)
      const H = 164 + nl * 54 + Math.max(0, its.length - 1) * 26
      const X = (MO_W - W) / 2 + 70 * (1 - moIn(t, 0, 0.45))
      const Y = 540 - H / 2
      c.save()
      c.globalAlpha *= moIn(t, 0, 0.35)
      moRR(c, X, Y, W, H, 28, P.bg)
      moText(c, f.titulo || '', X + 50, Y + 90, 50, 700, P.tx, 'left', moIn(t, 0.2, 0.3))
      let y = Y + 168
      its.forEach((ls, k) => {
        const ka = moIn(t, 0.4 + k * 0.12, 0.3)
        const tk = 0.75 + k * 0.38
        const kc = moIn(t, tk, 0.22)
        const bx = X + 50
        const by = y - 36
        c.save()
        c.globalAlpha *= ka
        c.strokeStyle = P.ac2
        c.lineWidth = 4
        c.beginPath()
        c.roundRect(bx, by, 46, 46, 11)
        c.stroke()
        if (kc > 0) {
          c.save()
          c.globalAlpha *= moCl(kc * 2)
          moRR(c, bx - 2, by - 2, 50, 50, 12, P.ac)
          c.restore()
          moTraco(c, [[bx + 11, by + 24], [bx + 20, by + 33], [bx + 36, by + 13]], moIn(t, tk + 0.06, 0.2), P.onAc, 6)
        }
        ls.forEach((s, i) => moText(c, s, bx + 76, y + i * 54, 40, 500, P.tx, 'left', 0.55 + 0.45 * kc))
        c.restore()
        y += ls.length * 54 + 26
      })
      c.restore()
    },
  },
  // cores fixas de sinalização (amarelo/preto), em qualquer estilo
  al: {
    ent: () => 1.0,
    draw(c, t, _d, f, P) {
      void P
      const AM = '#ffc21a'
      const ES = '#1b1b1f'
      const S = 200
      const lin = moWrap(c, f.texto, 760, 38, 400).slice(0, 3)
      const tit = String(f.titulo || '').toUpperCase()
      c.save()
      c.letterSpacing = '4px'
      const tw = moTw(c, tit, 52, 700)
      c.restore()
      const W = Math.max(tw, ...lin.map((l) => moTw(c, l, 38, 400)), 300) + 100
      const H = Math.max(S, 132 + lin.length * 52)
      const X = (MO_W - (S + W)) / 2
      const Y = 540 - H / 2
      const kp = moIn(t, 0.3, 0.4)
      if (kp > 0) {
        c.save()
        moClip(c, X + S - 20, Y, (W + 20) * kp, H)
        moRR(c, X + S - 20, Y, W + 20, H, [0, 22, 22, 0], ES)
        c.save()
        moClip(c, X + S, Y, W, 14)
        c.fillStyle = AM
        c.fillRect(X + S, Y, W, 14)
        c.fillStyle = ES
        for (let x = X + S - 20; x < X + S + W; x += 36) {
          c.beginPath()
          c.moveTo(x, Y + 14)
          c.lineTo(x + 14, Y)
          c.lineTo(x + 30, Y)
          c.lineTo(x + 16, Y + 14)
          c.fill()
        }
        c.restore()
        c.save()
        c.letterSpacing = '4px'
        moText(c, tit, X + S + 50, Y + 90, 52, 700, AM, 'left', moIn(t, 0.55, 0.3))
        c.restore()
        lin.forEach((l, i) => moText(c, l, X + S + 50, Y + 144 + i * 52, 38, 400, '#ffffff', 'left', moIn(t, 0.65 + i * 0.06, 0.3)))
        c.restore()
      }
      // ícone: quadrado amarelo com o triângulo, entra com passada e treme
      const ks = moInB(t, 0, 0.38)
      const sh = t > 0.3 && t < 0.85 ? Math.sin((t - 0.3) * 40) * 0.09 * (1 - (t - 0.3) / 0.55) : 0
      if (ks > 0) {
        c.save()
        c.translate(X + S / 2, Y + H / 2)
        c.rotate(sh)
        c.scale(ks, ks)
        moRR(c, -S / 2, -S / 2, S, S, 26, AM)
        c.fillStyle = ES
        c.strokeStyle = ES
        c.lineWidth = 14
        c.lineJoin = 'round'
        c.beginPath()
        c.moveTo(0, -60)
        c.lineTo(66, 52)
        c.lineTo(-66, 52)
        c.closePath()
        c.stroke()
        c.fill()
        moRR(c, -7, -22, 14, 44, 7, AM)
        moCirc(c, 0, 36, 8, AM)
        c.restore()
      }
    },
  },
  qz: {
    ent: (f) => 0.6 + Math.min(5, moWrap(moMed(), f.texto, 610, 40, 400).length) * 0.08 + 0.3,
    draw(c, t, _d, f, P) {
      const W = 760
      const lin = moWrap(c, f.texto, W - 150, 40, 400).slice(0, 5)
      const H = 154 + lin.length * 56
      const X = (MO_W - W) / 2
      const Y = 540 - H / 2
      // cartão "estoura" a partir do selo (passada), selo gira entrando
      const kc = moInB(t, 0, 0.45)
      const ox = X + 50
      const oy = Y + 20
      if (kc > 0) {
        c.save()
        c.translate(ox, oy)
        c.scale(kc, kc)
        c.translate(-ox, -oy)
        moRR(c, X, Y, W, H, 30, P.bg)
        c.restore()
      }
      const kb = moInB(t, 0.12, 0.5)
      if (kb > 0) {
        c.save()
        c.translate(ox, oy)
        c.rotate((1 - kb) * -Math.PI)
        c.scale(kb, kb)
        moCirc(c, 0, 0, 64, P.ac)
        moText(c, '?', 0, 30, 84, 700, P.onAc, 'center')
        c.restore()
      }
      moText(c, f.rotulo || '', X + 140, Y + 80, 46, 700, P.ac2, 'left', moIn(t, 0.4, 0.3))
      lin.forEach((l, i) => moText(c, l, X + 60, Y + 160 + i * 56, 40, 400, P.tx, 'left', moIn(t, 0.6 + i * 0.08, 0.3)))
    },
  },
  tw: {
    ent: (f) => moTwT(f).fim + 0.75,
    draw(c, t, _d, f, P) {
      const T = moTwT(f)
      const MF = '700 76px "Consolas","Courier New",monospace'
      c.font = MF
      const termW = c.measureText(T.s).width
      const lin = moWrap(c, f.texto, 900, 38, 400).slice(0, 4)
      const W = Math.max(termW + 60, ...lin.map((l) => moTw(c, l, 38, 400)), 360) + 110
      const H = lin.length ? 184 + lin.length * 54 : 150
      const X = (MO_W - W) / 2
      const Y = 540 - H / 2
      const a = moIn(t, 0, 0.25)
      c.save()
      c.globalAlpha *= a
      moRR(c, X, Y, W, H, 22, P.bg)
      c.fillStyle = P.ac
      c.fillRect(X, Y + 26, 8, H - 52)
      c.restore()
      // digita letra por letra; o cursor pisca no fim e some antes do quadro parado
      const nc = t < T.ini ? 0 : Math.min(T.s.length, Math.floor((t - T.ini) / T.pc) + 1)
      const vis = T.s.slice(0, nc)
      c.save()
      c.font = MF
      c.fillStyle = P.tx
      c.textBaseline = 'alphabetic'
      c.fillText(vis, X + 55, Y + 108)
      const cw = c.measureText(vis).width
      c.restore()
      if (t > T.ini - 0.25 && t < T.fim + 0.4 && (t < T.fim || Math.floor(t * 5) % 2 === 0)) moRR(c, X + 62 + cw, Y + 46, 30, 70, 3, P.ac)
      const ku = moIn(t, T.fim, 0.35)
      if (ku > 0) {
        c.fillStyle = P.ac
        c.fillRect(X + 55, Y + 128, termW * ku, 5)
      }
      lin.forEach((l, i) => moText(c, l, X + 55, Y + 192 + i * 54, 38, 400, P.tx, 'left', 0.92 * moIn(t, T.fim + 0.1 + i * 0.07, 0.3)))
    },
  },
}

/** O que basta para desenhar (motion, rascunho ou o exemplo do template). */
export type Desenhavel = Pick<Motion, 'tpl' | 'campos' | 'dur'> & { xf?: Xf; tx?: TextoMo }

export function moEnt(m: Desenhavel) {
  return DESENHO[m.tpl].ent(m.campos || {})
}
/** Quadro parado (entre a entrada e a saída): no export vira cópia do anterior. */
export function moEstatico(m: Desenhavel, t: number) {
  if (MO_TPL[m.tpl].vivo) return false
  return t >= moEnt(m) + 0.02 && t <= m.dur - MO_SAI - 0.02
}
/** Um instante com o motion já parado (preview pausado, caixa do gizmo). */
export function moTEstatico(m: Desenhavel) {
  return Math.max(0.05, Math.min(m.dur - MO_SAI - 0.05, moEnt(m) + 0.05))
}

// medidas guardadas valem para a fonte carregada: quando o Poppins termina de carregar, mede de novo
if (typeof document !== 'undefined' && document.fonts && document.fonts.addEventListener)
  document.fonts.addEventListener('loadingdone', () => {
    memoM.clear()
    bboxCache.clear()
  })
/** Carrega os pesos do Poppins usados nos motions. */
export function carregarFontes() {
  if (!document.fonts || !document.fonts.load) return Promise.resolve()
  return ligarFonte(MO_FONTES[0]).then(() => Promise.all([400, 500, 600, 700].map((p) => document.fonts.load(p + ' 40px Poppins')))).then(
    () => undefined,
    () => undefined,
  )
}

/** Antes de exportar: as fontes de todos os motions já carregadas (senão os primeiros quadros saem na fonte reserva). */
export async function prepararFontesMo(ms: { tx?: TextoMo }[]) {
  await carregarFontes()
  if (typeof document === 'undefined' || !document.fonts) return
  const fams = new Set(ms.map((m) => m.tx?.fonte).filter((f): f is string => !!f))
  await Promise.all(
    [...fams].map(async (id) => {
      familia(id)
      const f = fonteMo(id)
      await ligarFonte(f)
      await Promise.all([400, 500, 600, 700, 800].map((p) => document.fonts.load(p + ' 40px "' + f.fam + '"').catch(() => undefined)))
    }),
  )
}

/** Desenha o motion no tempo local t (0..dur), já com a saída (fade) e a posição (xf ou a padrão do template). */
export function moDesenha(c: C, m: Desenhavel, t: number, est: EstiloId, semPosicao = false) {
  const T = DESENHO[m.tpl]
  if (!T || t < 0 || t > m.dur) return
  const P = paletaCom(MO_EST[est] || MO_EST.pd, m.tx)
  const o = 1 - moEase((t - (m.dur - MO_SAI)) / MO_SAI)
  if (o <= 0) return
  const campos = m.tx?.caixa ? maiusculas(m.campos || {}) : m.campos || {}
  const ant = TX
  TX = txDe(m.tx)
  c.save()
  c.globalAlpha = o
  try {
    const x = semPosicao ? null : moXfEf(m, est)
    if (x) {
      c.translate(x.x || 0, x.y || 0)
      c.scale(x.s || 1, x.s || 1)
    }
    T.draw(c, t, m.dur, campos, P)
  } finally {
    c.restore()
    TX = ant
  }
}

// ---------- posição/tamanho padrão de cada template ----------
// Sem m.xf, vale o padrão do template: tamanho fixo e encostado nas margens, calculado pelo conteúdo real de cada
// motion (todos entram na mesma altura e à mesma distância das bordas, seja qual for o texto). Nenhum fica por padrão
// em cima da legenda nem no centro (o rosto de quem fala): só à esquerda ou à direita.
const MO_LEG = { base: 0.06, fonte: 0.046, linhas: 2, lh: 1.3 }
const MO_LEG_TOPO = Math.ceil(MO_H * (MO_LEG.base + MO_LEG.linhas * MO_LEG.lh * MO_LEG.fonte))
const MO_MARGEM = { lado: 96, topo: 108, base: MO_LEG_TOPO + 24 }
const MO_ANC: Partial<Record<TplId, { s: number; h: 'esq' | 'dir' | 'borda' | 'centro'; v: 'topo' | 'meio' | 'base' }>> = {
  let: { s: 0.76, h: 'esq', v: 'topo' },
  nc: { s: 0.84, h: 'esq', v: 'base' },
  tt: { s: 0.61, h: 'esq', v: 'topo' },
  ls: { s: 0.8, h: 'esq', v: 'topo' },
  nb: { s: 0.82, h: 'dir', v: 'topo' },
  cx: { s: 0.78, h: 'borda', v: 'topo' },
  hl: { s: 0.8, h: 'esq', v: 'topo' },
  co: { s: 0.8, h: 'dir', v: 'meio' },
  pb: { s: 0.86, h: 'dir', v: 'topo' },
  vs: { s: 0.8, h: 'esq', v: 'topo' },
  et: { s: 0.8, h: 'esq', v: 'topo' },
  qt: { s: 0.6, h: 'esq', v: 'topo' },
  ck: { s: 0.74, h: 'dir', v: 'topo' },
  al: { s: 0.82, h: 'dir', v: 'topo' },
  qz: { s: 0.74, h: 'dir', v: 'topo' },
  tw: { s: 0.74, h: 'esq', v: 'topo' },
} // Encerramento: tela cheia, sem ajuste
/** Largura máxima de um motion encostado na lateral: não chega ao centro do quadro. */
const MO_LARG_MAX = 720

export function moXfAuto(m: Desenhavel, est: EstiloId): Xf | null {
  const a = MO_ANC[m.tpl]
  if (!a) return null
  return xfAncorado(m, est, a)
}
/**
 * Posição escolhida na grade do editor (h = coluna, v = linha), no tamanho s (sem s, o de agora): encostada nas margens
 * como a posição padrão. Encerramento (tela cheia) não muda.
 */
export function moXfEm(m: Desenhavel, est: EstiloId, h: 'esq' | 'centro' | 'dir', v: 'topo' | 'meio' | 'base', s?: number): Xf | null {
  if (!MO_ANC[m.tpl]) return null
  const s0 = s ?? moXfEf(m, est)?.s ?? 1
  return xfAncorado(m, est, { s: s0, h, v }, true)
}
function xfAncorado(m: Desenhavel, est: EstiloId, a: { s: number; h: 'esq' | 'dir' | 'borda' | 'centro'; v: 'topo' | 'meio' | 'base' }, fixo = false): Xf {
  const b = moBBox(m, est).t
  let s = a.s
  if (!fixo && (a.h === 'esq' || a.h === 'dir')) {
    const w = (b.x1 - b.x0) * s
    if (w > MO_LARG_MAX) s = Math.round(((s * MO_LARG_MAX) / w) * 1000) / 1000
  }
  let h = a.h
  if (!fixo && MO_TPL[m.tpl].pos && m.campos && m.campos.pos === 'dir' && h === 'esq') h = 'dir'
  const x = h === 'esq' ? MO_MARGEM.lado - b.x0 * s : h === 'dir' ? MO_W - MO_MARGEM.lado - b.x1 * s : h === 'centro' ? MO_W / 2 - ((b.x0 + b.x1) / 2) * s : MO_W - b.x1 * s
  const y =
    a.v === 'topo'
      ? MO_MARGEM.topo - b.y0 * s
      : a.v === 'meio'
        ? (MO_MARGEM.topo + MO_H - MO_MARGEM.base) / 2 - ((b.y0 + b.y1) / 2) * s
        : MO_H - MO_MARGEM.base - b.y1 * s
  return { x: Math.round(x), y: Math.round(y), s }
}
export function moXfEf(m: Desenhavel, est: EstiloId): Xf | null {
  return m.xf || moXfAuto(m, est)
}

// ---------- caixa do desenho (sem o xf), achada pelos pixels de um quadro parado; guardada por conteúdo ----------
interface Caixa {
  x0: number
  y0: number
  x1: number
  y1: number
}
const bboxCache = new Map<string, Caixa & { t: Caixa }>()
let bboxCv: HTMLCanvasElement | null = null
export function moBBox(m: Desenhavel, est: EstiloId): Caixa & { t: Caixa } {
  const k = JSON.stringify([m.tpl, m.campos, est, m.tx || null])
  const g = bboxCache.get(k)
  if (g) return g
  const W = 960
  const H = 540
  if (!bboxCv) {
    bboxCv = document.createElement('canvas')
    bboxCv.width = W
    bboxCv.height = H
  }
  const c = bboxCv.getContext('2d', { willReadFrequently: true })!
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, W, H)
  c.setTransform(0.5, 0, 0, 0.5, 0, 0)
  moDesenha(c, { tpl: m.tpl, campos: m.campos, dur: m.dur, tx: m.tx }, moTEstatico(m), est, true)
  const d = c.getImageData(0, 0, W, H).data
  let x0 = W
  let y0 = H
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (d[(y * W + x) * 4 + 3] > 12) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
  // t = caixa justa (alinhamento nas margens); x0..y1 = com folga de 6 px (gizmo)
  const t = x1 < 0 ? { x0: 760, y0: 440, x1: 1160, y1: 640 } : { x0: x0 * 2, y0: y0 * 2, x1: (x1 + 1) * 2, y1: (y1 + 1) * 2 }
  const b = { x0: t.x0 - 6, y0: t.y0 - 6, x1: t.x1 + 6, y1: t.y1 + 6, t }
  if (bboxCache.size > 200) bboxCache.clear()
  bboxCache.set(k, b)
  return b
}
/** Caixa na tela (com o xf), em px de 1920×1080. */
export function moBoxTela(m: Desenhavel, est: EstiloId) {
  const b = moBBox(m, est)
  const x = moXfEf(m, est) || { x: 0, y: 0, s: 1 }
  const s = x.s || 1
  return { x0: b.x0 * s + (x.x || 0), y0: b.y0 * s + (x.y || 0), x1: b.x1 * s + (x.x || 0), y1: b.y1 * s + (x.y || 0), b, s }
}

// ---------- fundo das miniaturas ----------
let bg: HTMLImageElement | null = null
let bgSrc: string | null = null
/** Fundo da miniatura: o frame do vídeo (ou uma silhueta de apresentador). */
export function moFundo(c: C, src: string | null) {
  if (src !== bgSrc) {
    bgSrc = src
    bg = null
    if (src) {
      const im = new Image()
      im.onload = () => {
        if (bgSrc === src) bg = im
      }
      im.src = src
    }
  }
  if (bg) {
    const s = Math.max(MO_W / bg.width, MO_H / bg.height)
    c.drawImage(bg, (MO_W - bg.width * s) / 2, (MO_H - bg.height * s) / 2, bg.width * s, bg.height * s)
    return
  }
  c.fillStyle = '#8f9aa1'
  c.fillRect(0, 0, MO_W, MO_H)
  c.fillStyle = '#7f8a91'
  c.fillRect(0, 820, MO_W, 260)
  moCirc(c, 1000, 430, 150, '#4b5359')
  c.fillStyle = '#4b5359'
  c.beginPath()
  c.moveTo(600, 1080)
  c.bezierCurveTo(620, 770, 800, 640, 1000, 640)
  c.bezierCurveTo(1200, 640, 1380, 770, 1400, 1080)
  c.fill()
}
