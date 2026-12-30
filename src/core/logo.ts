// A logo dentro da arte da pessoa: achar onde ela está, tirar o fundo e deixá-la grande e nítida, com os pontos dela, sem redesenhar nada. É tudo
// conta sobre os pontos da imagem, no computador da pessoa: quem lê e grava a imagem é o src/editor/logoArte.ts. Aqui também saem os pedaços (as
// letras, o símbolo) e o contorno, que os movimentos da abertura usam (vinhetaLogo.ts).

/** Uma imagem em pontos: RGBA, linha por linha. */
export interface Pontos {
  d: Uint8ClampedArray
  w: number
  h: number
}
/** Um pedaço da imagem, em frações dela. */
export interface Area {
  x: number
  y: number
  w: number
  h: number
}
type Cor3 = [number, number, number]
const prende = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
export const hexDe = (c: readonly number[]) => '#' + c.slice(0, 3).map((v) => Math.round(prende(v, 0, 255)).toString(16).padStart(2, '0')).join('')

// ---------- o retângulo em volta dela ----------
/** O que se arrasta: um lado ou um canto (−1 = o da esquerda ou o de cima, 1 = o da direita ou o de baixo, 0 = aquele eixo fica), ele inteiro, ou um novo. */
export type Puxar = readonly [-1 | 0 | 1, -1 | 0 | 1] | 'inteiro' | 'novo'
/** O retângulo depois de um arrasto, de um ponto a outro da imagem (tudo em frações dela). Puxado para lá do outro lado, ele se vira. */
export function arrastarArea(a: Area, como: Puxar, [x0, y0]: readonly [number, number], [x1, y1]: readonly [number, number]): Area {
  if (como === 'inteiro') return { ...a, x: prende(a.x + x1 - x0, 0, 1 - a.w), y: prende(a.y + y1 - y0, 0, 1 - a.h) }
  const [de, [lx, ly]] = como === 'novo' ? [{ x: x0, y: y0, w: 0, h: 0 }, [1, 1]] : [a, como]
  const eixo = (lado: number, ini: number, tam: number, anda: number): [number, number] => {
    if (!lado) return [ini, tam]
    const [fixo, solto] = lado > 0 ? [ini, ini + tam] : [ini + tam, ini]
    const p = prende(solto + anda, 0, 1)
    return [Math.min(fixo, p), Math.abs(p - fixo)]
  }
  const [x, w] = eixo(lx, de.x, de.w, x1 - x0)
  const [y, h] = eixo(ly, de.y, de.h, y1 - y0)
  return { x, y, w, h }
}

// ---------- o fundo ----------
interface Fundo {
  /** A cor dele neste ponto (posição em pontos da imagem). */
  em: (x: number, y: number, para: Cor3) => void
  cor: Cor3
  /** Quanto os pontos dele variam em volta do modelo. */
  erro: number
  /** Quanto do que se olhou é mesmo fundo. */
  parte: number
}
/** Resolve o sistema A·x = b (A simétrica, n × n; b com 3 colunas). */
function resolver(A: number[][], b: number[][]): number[][] {
  const n = A.length
  for (let i = 0; i < n; i++) {
    let p = i
    for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j
    ;[A[i], A[p]] = [A[p], A[i]]
    ;[b[i], b[p]] = [b[p], b[i]]
    const d = A[i][i] || 1e-9
    for (let j = i + 1; j < n; j++) {
      const f = A[j][i] / d
      if (!f) continue
      for (let k = i; k < n; k++) A[j][k] -= f * A[i][k]
      for (let k = 0; k < 3; k++) b[j][k] -= f * b[i][k]
    }
  }
  for (let i = n - 1; i >= 0; i--)
    for (let k = 0; k < 3; k++) {
      let s = b[i][k]
      for (let j = i + 1; j < n; j++) s -= A[i][j] * b[j][k]
      b[i][k] = s / (A[i][i] || 1e-9)
    }
  return b
}
/** A cor lisa ou o degradê suave que está atrás de tudo, tirado de uma amostra de pontos (índices de `p`). Aguenta que boa parte da amostra não seja fundo. */
function fundoDe(p: Pontos, ids: number[]): Fundo {
  const { d, w, h } = p
  const passo = Math.max(1, Math.floor(ids.length / 5000))
  const am = passo > 1 ? ids.filter((_, i) => i % passo === 0) : ids
  const n = am.length
  // a cor que mais se repete
  const conta = new Map<number, number>()
  for (const i of am) {
    const k = ((d[i * 4] >> 4) << 8) | ((d[i * 4 + 1] >> 4) << 4) | (d[i * 4 + 2] >> 4)
    conta.set(k, (conta.get(k) ?? 0) + 1)
  }
  let [melhor, nota] = [0, -1]
  for (const k of conta.keys()) {
    let s = 0
    for (let r = -1; r <= 1; r++) for (let g = -1; g <= 1; g++) for (let b = -1; b <= 1; b++) s += (conta.get(k + (r << 8) + (g << 4) + b) ?? 0) * (r || g || b ? 0.8 : 1)
    if (s > nota) [melhor, nota] = [k, s]
  }
  const c0: Cor3 = [((melhor >> 8) & 15) * 17, ((melhor >> 4) & 15) * 17, (melhor & 15) * 17]
  const xs = am.map((i) => ((i % w) / Math.max(1, w - 1)) * 2 - 1)
  const ys = am.map((i) => (Math.floor(i / w) / Math.max(1, h - 1)) * 2 - 1)
  const base = (x: number, y: number) => [1, x, y, x * x, x * y, y * y]
  let co: number[][] = [[...c0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]
  const de = (x: number, y: number, para: Cor3) => {
    for (let k = 0; k < 3; k++) para[k] = co[0][k] + co[1][k] * x + co[2][k] * y + co[3][k] * x * x + co[4][k] * x * y + co[5][k] * y * y
  }
  const c: Cor3 = [0, 0, 0]
  const longe = am.map(() => 0)
  let [limite, erro, dentro] = [34, 0, 0]
  for (let volta = 0; volta < 9; volta++) {
    for (let i = 0; i < n; i++) {
      de(xs[i], ys[i], c)
      const j = am[i] * 4
      longe[i] = Math.hypot(d[j] - c[0], d[j + 1] - c[1], d[j + 2] - c[2])
    }
    const boas = longe.filter((v) => v < limite).sort((a, b) => a - b)
    dentro = boas.length / Math.max(1, n)
    erro = boas.length ? boas[Math.floor(boas.length * 0.68)] : 99
    if (volta === 8 || boas.length < 12) break
    // primeiro a média, depois a rampa e, por fim, a curva
    const g = volta < 1 ? 1 : volta < 4 ? 3 : 6
    const A = Array.from({ length: g }, () => new Array<number>(g).fill(0))
    const b = Array.from({ length: g }, () => [0, 0, 0])
    let m = 0
    for (let i = 0; i < n; i++) {
      if (longe[i] >= limite) continue
      m++
      const f = base(xs[i], ys[i])
      const j = am[i] * 4
      for (let r = 0; r < g; r++) {
        for (let s = 0; s < g; s++) A[r][s] += f[r] * f[s]
        for (let k = 0; k < 3; k++) b[r][k] += f[r] * d[j + k]
      }
    }
    // (um pouco de freio nas curvas: onde não há amostra, elas não inventam cor)
    for (let r = 1; r < g; r++) A[r][r] += m * (r < 3 ? 0.004 : 0.03)
    const s = resolver(A, b)
    co = [0, 1, 2, 3, 4, 5].map((r) => s[r] ?? [0, 0, 0])
    limite = prende(erro * 3.2, 15, 34)
  }
  const cor: Cor3 = [0, 0, 0]
  de(0, 0, cor)
  return {
    cor, erro, parte: dentro,
    em(x, y, para) {
      de((x / Math.max(1, w - 1)) * 2 - 1, (y / Math.max(1, h - 1)) * 2 - 1, para)
      for (let k = 0; k < 3; k++) para[k] = prende(para[k], 0, 255)
    },
  }
}
/** Quanto cada ponto se afasta do fundo (0 = é ele). */
function afastados({ d, w, h }: Pontos, f: Fundo): Float32Array {
  const out = new Float32Array(w * h)
  const c: Cor3 = [0, 0, 0]
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      f.em(x, y, c)
      out[i] = Math.hypot(d[i * 4] - c[0], d[i * 4 + 1] - c[1], d[i * 4 + 2] - c[2])
    }
  return out
}
/** Os pontos da beirada da imagem, com `g` pontos de grossura. */
function beirada(w: number, h: number, g: number): number[] {
  const out: number[] = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < g || y < g || x >= w - g || y >= h - g) out.push(y * w + x)
  return out
}

// ---------- os pedaços ----------
export interface Pedaco {
  /** Quantos pontos ele tem. */
  n: number
  x0: number
  y0: number
  x1: number
  y1: number
}
/** Os pedaços soltos de uma máscara (1 = desenho). `mapa` diz de qual é cada ponto (0 = nenhum; o primeiro é o 1). */
export function pedacosDe(m: Uint8Array, w: number, h: number): { mapa: Int32Array; ps: Pedaco[] } {
  const mapa = new Int32Array(w * h)
  const pilha = new Int32Array(w * h)
  const ps: Pedaco[] = []
  for (let s = 0; s < m.length; s++) {
    if (!m[s] || mapa[s]) continue
    const id = ps.length + 1
    const p: Pedaco = { n: 0, x0: w, y0: h, x1: 0, y1: 0 }
    let topo = 0
    pilha[topo++] = s
    mapa[s] = id
    while (topo) {
      const i = pilha[--topo]
      const x = i % w
      const y = (i - x) / w
      p.n++
      if (x < p.x0) p.x0 = x
      if (x >= p.x1) p.x1 = x + 1
      if (y < p.y0) p.y0 = y
      if (y >= p.y1) p.y1 = y + 1
      for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++)
        for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) {
          const j = b * w + a
          if (m[j] && !mapa[j]) {
            mapa[j] = id
            pilha[topo++] = j
          }
        }
    }
    ps.push(p)
  }
  return { mapa, ps }
}
/** Junta os que passam na prova `junto`, até não sobrar par: devolve os grupos (posições em `ps`). */
function grupos<T>(ps: readonly T[], junto: (a: T, b: T) => boolean): number[][] {
  const pai = ps.map((_, i) => i)
  const raiz = (i: number): number => (pai[i] === i ? i : (pai[i] = raiz(pai[i])))
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (raiz(i) !== raiz(j) && junto(ps[i], ps[j])) pai[raiz(j)] = raiz(i)
  const out = new Map<number, number[]>()
  ps.forEach((_, i) => out.set(raiz(i), [...(out.get(raiz(i)) ?? []), i]))
  return [...out.values()]
}
const unir = (ps: readonly Pedaco[]): Pedaco =>
  ps.reduce((a, b) => ({ n: a.n + b.n, x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }))
const [largo, alto] = [(p: Pedaco) => p.x1 - p.x0, (p: Pedaco) => p.y1 - p.y0]
/** Quanto há entre os dois em cada sentido (negativo = se sobrepõem). */
const vaoX = (a: Pedaco, b: Pedaco) => Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1)
const vaoY = (a: Pedaco, b: Pedaco) => Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1)
/** Fazem parte do mesmo desenho: letras de uma palavra, o símbolo e o nome ao lado, o nome e a linha pequena embaixo. */
function mesmoDesenho(a: Pedaco, b: Pedaco): boolean {
  const [x, y] = [vaoX(a, b), vaoY(a, b)]
  if (x <= 0 && y <= 0) return true
  const [baixo, alta] = [Math.min(alto(a), alto(b)), Math.max(alto(a), alto(b))]
  // (letras do mesmo tamanho na mesma linha podem estar bem espaçadas)
  if (y < 0 && -y >= baixo * 0.3) return x <= Math.max(alta * (baixo > alta * 0.5 ? 1.9 : 0.9), baixo * 1.4)
  if (x < 0 && -x >= Math.min(largo(a), largo(b)) * 0.3) return y <= Math.max(alta * 0.6, baixo * 1.1)
  return Math.hypot(Math.max(0, x), Math.max(0, y)) <= alta * 0.4
}

// ---------- achar ----------
export interface Achado {
  area: Area
  /** sim = a arte é a logo num fundo; talvez = vale perguntar à pessoa. */
  certeza: 'sim' | 'talvez'
}
/** Uma foto (ou uma ilustração cheia de detalhes), e não um desenho de cores limpas: por dentro, o brilho muda o tempo todo e sem regra. (Numa luz de
 *  néon em volta das letras ele também muda, mas aos poucos.) */
function ehFoto({ d, w, h }: Pontos, m: Uint8Array, q: Pedaco): boolean {
  let [dentro, mexe, salta] = [0, 0, 0]
  const luz = (i: number) => 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]
  for (let y = Math.max(2, q.y0); y < Math.min(h - 2, q.y1); y++)
    for (let x = Math.max(2, q.x0); x < Math.min(w - 2, q.x1); x++) {
      const i = y * w + x
      if (!m[i] || !m[i - 2] || !m[i + 2] || !m[i - 2 * w] || !m[i + 2 * w]) continue
      dentro++
      const g = Math.hypot(luz(i + 1) - luz(i - 1), luz(i + w) - luz(i - w))
      if (g > 6 && g < 70) mexe++
      if (Math.abs(4 * luz(i) - luz(i - 1) - luz(i + 1) - luz(i - w) - luz(i + w)) > 9) salta++
    }
  return dentro > 300 && mexe / dentro > 0.36 && salta / dentro > 0.26
}
/** Quantas linhas de letras (ou de coisas pequenas) há ali, uma embaixo da outra. */
function linhasDe(ps: readonly Pedaco[], q: Pedaco): number {
  let [n, fim] = [0, -1]
  for (const p of ps.filter((x) => alto(x) < alto(q) * 0.34).sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1)) {
    if ((p.y0 + p.y1) / 2 > fim) {
      n++
      fim = p.y1
    } else fim = Math.max(fim, (p.y0 + p.y1) / 2 + alto(p) * 0.4)
  }
  return n
}
const TRANSPARENTE = 40
/** A imagem tem o fundo transparente. */
export function semFundo({ d, w, h }: Pontos): boolean {
  let n = 0
  for (let i = 3; i < d.length; i += 4) if (d[i] < TRANSPARENTE) n++
  const canto = (x: number, y: number) => d[(y * w + x) * 4 + 3] < TRANSPARENTE
  return n > w * h * 0.03 && [canto(0, 0), canto(w - 1, 0), canto(0, h - 1), canto(w - 1, h - 1)].filter(Boolean).length >= 2
}
/** Onde está a logo, se a arte é uma logo num fundo limpo. Uma arte cheia (uma foto, um cartaz) devolve null: ali, quem mostra é a pessoa ou a IA.
 *  A imagem vem reduzida: uns 200 mil pontos bastam. */
export function acharLogo(p: Pontos): Achado | null {
  const { d, w, h } = p
  if (w < 24 || h < 16) return null
  const m = new Uint8Array(w * h)
  // quanto cada ponto se destaca do fundo
  let salta: ArrayLike<number> = m
  const vaza = semFundo(p)
  if (vaza) for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] >= TRANSPARENTE ? 1 : 0
  else {
    const f = fundoDe(p, beirada(w, h, 2))
    if (f.parte < 0.38 || f.erro > 9) return null
    const t = Math.max(26, f.erro * 4.5)
    const longe = afastados(p, f)
    longe.forEach((v, i) => void (m[i] = v > t ? 1 : 0))
    salta = longe
  }
  const cisco = Math.max(4, w * h * 0.00004)
  const { mapa, ps } = pedacosDe(m, w, h)
  const todos = ps.filter((q) => q.n >= cisco)
  if (!todos.length) return null
  // o que sai pela borda é cenário (ondas, faixas), e uma moldura em volta de tudo também
  const naBorda = (q: Pedaco) => q.x0 <= 1 || q.y0 <= 1 || q.x1 >= w - 1 || q.y1 >= h - 1
  const moldura = (q: Pedaco) => largo(q) > w * 0.86 && alto(q) > h * 0.8 && q.n < largo(q) * alto(q) * 0.35
  const area: Desenhos = { m, w, h, p, vaza, mapa, ps, salta, todos }
  if (vaza) return escolher(area, () => false, moldura, false)
  // cortada rente, um selo ou um símbolo só encosta na borda: o contato é pequeno, e o desenho, cheio. Vale se nada mais passa por ela
  const contato = (id: number, de: number, passo: number, n: number) => {
    let c = 0
    for (let k = 0; k < n; k++) if (mapa[de + k * passo] === id) c++
    return c
  }
  const so = new Set<Pedaco>()
  for (const q of todos) {
    if (!naBorda(q) || q.n < largo(q) * alto(q) * 0.35) continue
    const id = ps.indexOf(q) + 1
    const lados: [number, number][] = []
    if (q.x0 <= 1) lados.push([contato(id, q.x0, w, h), alto(q)])
    if (q.x1 >= w - 1) lados.push([contato(id, q.x1 - 1, w, h), alto(q)])
    if (q.y0 <= 1) lados.push([contato(id, q.y0 * w, 1, w), largo(q)])
    if (q.y1 >= h - 1) lados.push([contato(id, (q.y1 - 1) * w, 1, w), largo(q)])
    // (uma curva que só encosta: quanto dela ficaria do lado de fora)
    if (lados.every(([c, n]) => c * c < n * 10)) so.add(q)
  }
  return (so.size ? escolher(area, (q) => naBorda(q) && !so.has(q), moldura, true, naBorda) : null) ?? escolher(area, naBorda, moldura, false)
}
interface Desenhos {
  m: Uint8Array
  w: number
  h: number
  p: Pontos
  vaza: boolean
  mapa: Int32Array
  ps: Pedaco[]
  salta: ArrayLike<number>
  todos: Pedaco[]
}
/** Dos desenhos que há na imagem, quais são a logo. `sai` = o que é cenário por passar pela borda; `rente` = tudo o que encosta nela tem que ser da logo. */
function escolher({ m, w, h, p, vaza, mapa, ps, salta, todos }: Desenhos, sai: (q: Pedaco) => boolean, moldura: (q: Pedaco) => boolean, rente: boolean, naBorda = sai): Achado | null {
  let livres = vaza ? todos : todos.filter((q) => !sai(q) && !moldura(q))
  let certo = true
  if (rente && !livres.length) return null
  if (!livres.length) {
    // cortada rente à logo: as letras encostam na borda, dos dois lados. Vale perguntar
    livres = todos.filter((q) => !moldura(q))
    certo = false
    if (!livres.length) return null
    const u = unir(livres)
    if (!(u.x0 <= 1 && u.x1 >= w - 1) && !(u.y0 <= 1 && u.y1 >= h - 1)) return null
    // uma forma grande que passa por um dos cantos é o cenário de um cartaz: o selo e a letra cortados rente deixam os cantos livres
    if ([0, w - 1, m.length - w, m.length - 1].some((i) => mapa[i] && largo(ps[mapa[i] - 1]) > w * 0.5 && alto(ps[mapa[i] - 1]) > h * 0.5)) return null
  }
  livres = livres.sort((a, b) => b.n - a.n).slice(0, 260)
  const total = livres.reduce((s, x) => s + x.n, 0)
  let dela = grupos(livres, mesmoDesenho).map((g) => g.map((i) => livres[i])).sort((a, b) => unir(b).n - unir(a).n)[0]
  let q = unir(dela)
  const parte = q.n / total
  // cortada rente: tudo o que encosta na borda são letras da mesma linha das outras (num cartaz, há mais coisa ali)
  const bordas = vaza || !certo ? [] : todos.filter((x) => sai(x) && !moldura(x))
  if (bordas.every((b) => dela.some((x) => alto(b) <= alto(x) * 1.6 && alto(b) >= alto(x) * 0.5 && -vaoY(x, b) >= Math.min(alto(x), alto(b)) * 0.85 && vaoX(x, b) <= w * 0.3))) {
    dela = [...dela, ...bordas]
    q = unir(dela)
  }
  if (rente) {
    if (!todos.every((x) => !naBorda(x) || moldura(x) || dela.includes(x))) return null
    certo = false
  }
  const [fx, fy] = [largo(q) / w, alto(q) / h]
  if (fx * fy < 0.002 || Math.max(largo(q), alto(q)) < 12 || parte < 0.6 || ehFoto(p, m, q)) return null
  // um detalhe pequeno no meio de uma cena grande
  if (q.n < w * h * 0.012 && todos.reduce((s, x) => s + x.n, 0) > q.n * 9) return null
  // muita coisa, em muitas linhas: é um cartaz, uma tela, uma página
  if (dela.length > 48 || linhasDe(dela, q) > 4 || (dela.length < 6 && q.n < largo(q) * alto(q) * 0.05)) return null
  if (!vaza && fx * fy > 0.6 && dela.length > 8) certo = false
  // o que há em volta dela: quanto isso chama a atenção e se encosta nela dos lados (um título que passa por cima de uma figura sai cortado)
  const minhas = new Set(dela.map((x) => ps.indexOf(x) + 1))
  const letra = alto([...dela].sort((a, b) => alto(b) - alto(a))[Math.floor(dela.length / 3)])
  const volta = Math.max(3, letra * 0.4)
  let [eu, resto, encosta] = [0, 0, 0]
  for (let i = 0; i < mapa.length; i++) {
    if (!mapa[i]) continue
    if (minhas.has(mapa[i])) {
      eu += salta[i]
      continue
    }
    resto += salta[i]
    const x = i % w
    const y = (i - x) / w
    if (y >= q.y0 && y < q.y1 && ((x < q.x0 && x >= q.x0 - volta) || (x >= q.x1 && x < q.x1 + volta))) encosta++
  }
  if (encosta > volta * alto(q) * 0.08) return null
  // uma cena mais forte do que ela: pode ser só um título. Vale perguntar
  if (resto > eu * 2) certo = false
  const g = 1
  const [x0, y0, x1, y1] = [Math.max(0, q.x0 - g), Math.max(0, q.y0 - g), Math.min(w, q.x1 + g), Math.min(h, q.y1 + g)]
  return { area: { x: x0 / w, y: y0 / h, w: (x1 - x0) / w, h: (y1 - y0) / h }, certeza: certo && parte >= 0.85 ? 'sim' : 'talvez' }
}

// ---------- recortar ----------
export interface Recorte extends Pontos {
  /** A cor que havia atrás dela. */
  fundo: string
  /** O fundo saiu: sobrou só o desenho dela. */
  solta: boolean
  /** Tem uma luz ou uma sombra que some aos poucos em volta. */
  difusa: boolean
}
/** O maior (ou o menor) valor num quadrado de raio r em volta de cada ponto. */
function janela(v: Float32Array, w: number, h: number, r: number, max: boolean): Float32Array {
  const passa = (de: Float32Array, n: number, m: number, sn: number, sm: number) => {
    const out = new Float32Array(de.length)
    const fila = new Int32Array(n + 1)
    for (let l = 0; l < m; l++) {
      let [ini, fim] = [0, 0]
      for (let i = 0, j = 0; i < n; i++) {
        for (; j < n && j <= i + r; j++) {
          const x = de[l * sm + j * sn]
          while (fim > ini && (max ? de[l * sm + fila[fim - 1] * sn] <= x : de[l * sm + fila[fim - 1] * sn] >= x)) fim--
          fila[fim++] = j
        }
        while (fila[ini] < i - r) ini++
        out[l * sm + i * sn] = de[l * sm + fila[ini] * sn]
      }
    }
    return out
  }
  return passa(passa(v, w, h, 1, w), h, w, w, 1)
}
/** Quanto do contorno é um corte seco: nos primeiros `r` pontos para dentro já se chega à cor dela. O resto some aos poucos. */
function corteSeco(dist: Float32Array, m: Uint8Array, w: number, h: number, r: number, R: number): number {
  const [perto, longe] = [janela(dist, w, h, r, true), janela(dist, w, h, R, true)]
  let [n, seco] = [0, 0]
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      if (!m[i] || (m[i - 1] && m[i + 1] && m[i - w] && m[i + w])) continue
      n++
      if (perto[i] >= longe[i] * 0.42) seco++
    }
  return n ? seco / n : 1
}
/** Os vãos fechados dentro do desenho (o miolo de um "o", as letras vazadas de um selo). `cheia` = 1 onde há desenho. */
function vaos(cheia: Uint8Array, w: number, h: number): { mapa: Int32Array; ps: Pedaco[] } {
  const v = cheia.map((x) => (x ? 0 : 1))
  const r = pedacosDe(v, w, h)
  // (os que chegam à borda são o lado de fora)
  const fora = new Set(r.ps.flatMap((q, i) => (q.x0 === 0 || q.y0 === 0 || q.x1 === w || q.y1 === h ? [i + 1] : [])))
  r.mapa.forEach((id, i) => {
    if (fora.has(id)) r.mapa[i] = 0
  })
  return { mapa: r.mapa, ps: r.ps.filter((_, i) => !fora.has(i + 1)) }
}
/** Tira os ciscos: pontinhos soltos e apagados que sobraram perto do contorno. */
function varrer(d: Uint8ClampedArray, dist: Float32Array, w: number, h: number, maior: number, forte: number): void {
  const { mapa, ps } = pedacosDe(dist.map((_, i) => (d[i * 4 + 3] > 12 ? 1 : 0)) as unknown as Uint8Array, w, h)
  const auge = new Float32Array(ps.length + 1)
  for (let i = 0; i < mapa.length; i++) if (mapa[i] && dist[i] > auge[mapa[i]]) auge[mapa[i]] = dist[i]
  for (let i = 0; i < mapa.length; i++) if (mapa[i] && ps[mapa[i] - 1].n < maior * 0.012 && auge[mapa[i]] < forte * 0.3) d[i * 4 + 3] = 0
}
/** Tira os grãos da compressão das áreas lisas, sem borrar os contornos. */
function limpar(d: Uint8ClampedArray, w: number, h: number): void {
  const de = d.slice()
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if (de[i + 3] < 250) continue
      let [r, g, b, n] = [0, 0, 0, 0]
      for (let v = Math.max(0, y - 2); v <= Math.min(h - 1, y + 2); v++)
        for (let u = Math.max(0, x - 2); u <= Math.min(w - 1, x + 2); u++) {
          const j = (v * w + u) * 4
          if (de[j + 3] < 250) continue
          const q = Math.abs(de[j] - de[i]) + Math.abs(de[j + 1] - de[i + 1]) + Math.abs(de[j + 2] - de[i + 2])
          if (q > 42) continue
          const p = 1 - q / 43
          r += de[j] * p
          g += de[j + 1] * p
          b += de[j + 2] * p
          n += p
        }
      d[i] = r / n
      d[i + 1] = g / n
      d[i + 2] = b / n
    }
}
/** Só a caixa em que há desenho, com 2 pontos de folga. */
function aparar({ d, w, h }: Pontos, min = 13): Pontos | null {
  let [x0, y0, x1, y1] = [w, h, 0, 0]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (d[(y * w + x) * 4 + 3] >= min) {
        if (x < x0) x0 = x
        if (x >= x1) x1 = x + 1
        if (y < y0) y0 = y
        if (y >= y1) y1 = y + 1
      }
  if (x1 <= x0) return null
  return pedacoDe({ d, w, h }, x0 - 2, y0 - 2, x1 + 2, y1 + 2)
}
/** Um retângulo da imagem (o que sobra fora dela fica transparente). */
export function pedacoDe({ d, w, h }: Pontos, x0: number, y0: number, x1: number, y1: number): Pontos {
  const [W, H] = [x1 - x0, y1 - y0]
  const out = new Uint8ClampedArray(W * H * 4)
  for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) {
    const a = Math.max(0, x0)
    out.set(d.subarray((y * w + a) * 4, (y * w + Math.min(w, x1)) * 4), ((y - y0) * W + a - x0) * 4)
  }
  return { d: out, w: W, h: H }
}
/** A logo sozinha. `p` é o pedaço da arte com ela e um pouco do que há em volta, e `area` é onde ela está nesse pedaço. Num fundo cheio (uma foto), ou
 *  com `tirar` desligado, volta o retângulo como ele é. null = não há nada ali. */
export function recortarLogo(p: Pontos, area: Area, tirar = true): Recorte | null {
  const { d, w, h } = p
  const [x0, y0] = [Math.max(0, Math.floor(area.x * w)), Math.max(0, Math.floor(area.y * h))]
  const [x1, y1] = [Math.min(w, Math.ceil((area.x + area.w) * w)), Math.min(h, Math.ceil((area.y + area.h) * h))]
  if (x1 - x0 < 4 || y1 - y0 < 4) return null
  const dentro = (x: number, y: number) => x >= x0 && x < x1 && y >= y0 && y < y1
  if (semFundo(p)) {
    const q = aparar(pedacoDe(p, x0, y0, x1, y1), 24)
    return q && { ...q, fundo: '', solta: true, difusa: false }
  }
  const inteira = (cor: string): Recorte => ({ ...pedacoDe(p, x0, y0, x1, y1), fundo: cor, solta: false, difusa: false })
  const volta: number[] = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!dentro(x, y)) volta.push(y * w + x)
  const f = fundoDe(p, volta.length > (w + h) * 2 ? volta : beirada(w, h, 2))
  const cor = hexDe(f.cor)
  if (!tirar || f.parte < 0.5 || f.erro > 14) return inteira(cor)

  const dist = afastados(p, f)
  const corte = Math.max(24, f.erro * 4.5)
  const m = new Uint8Array(w * h)
  for (let i = 0; i < m.length; i++) m[i] = dist[i] > corte ? 1 : 0
  // o que é dela: os pedaços que estão na área. O que só passa por ali e continua para fora é da arte
  const { mapa, ps } = pedacosDe(m, w, h)
  const la = new Float64Array(ps.length + 1)
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) la[mapa[y * w + x]]++
  la[0] = 0
  const soma = la.reduce((s, n) => s + n, 0)
  if (!soma) return null
  const maior = Math.max(...la)
  // (os grãos da compressão em volta dela são quase da cor do fundo)
  const auge = new Float32Array(ps.length + 1)
  for (let i = 0; i < dist.length; i++) if (mapa[i] && dist[i] > auge[mapa[i]]) auge[mapa[i]] = dist[i]
  const forte = auge[la.indexOf(maior)]
  const fica = ps.map((q, i) => {
    const n = la[i + 1]
    if (!n || n < Math.max(3, maior * 0.0012) || (n < maior * 0.012 && auge[i + 1] < forte * 0.3)) return false
    return n >= q.n * 0.9 || n > soma * 0.5
  })
  if (!fica.some(Boolean)) return inteira(cor)
  // perto de um pedaço que não fica, o contorno também não é dela
  const de = new Float32Array(w * h)
  const alheio = new Float32Array(w * h)
  for (let i = 0; i < m.length; i++) {
    const id = mapa[i]
    if (id && fica[id - 1]) de[i] = 1
    else if (id && ps[id - 1].n > 3) alheio[i] = 1
  }
  const q = unir(ps.filter((_, i) => fica[i]))
  const tam = Math.max(largo(q), alto(q))
  const R = Math.max(12, Math.round(Math.min(largo(q), alto(q)) * 0.14))
  // um corte de 2 pontos é o normal; mais largo = a imagem está borrada; largo demais = é uma luz em volta dela
  const meu = new Uint8Array(w * h)
  for (let i = 0; i < meu.length; i++) meu[i] = de[i]
  const raios = [2, 3, 5].filter((r) => r === 2 || r < tam * 0.05)
  const r = raios.find((k) => corteSeco(dist, meu, w, h, k, R) > 0.62) ?? 0
  const difusa = !r
  const raio = r || 3
  const perto = janela(de, w, h, difusa ? R : raio, true)
  const outro = janela(alheio, w, h, 1, true)
  const [menor, topo] = [janela(dist, w, h, raio, false), difusa ? janela(dist, w, h, R, true) : null]
  const maximo = janela(dist, w, h, raio, true)
  const cheio = janela(dist, w, h, raio + 2, true)
  const piso = Math.max(6, f.erro * 2.2)
  const out = new Uint8ClampedArray(w * h * 4)
  const B: Cor3 = [0, 0, 0]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (!perto[i] || outro[i] || !dentro(x, y)) continue
      const j = i * 4
      f.em(x, y, B)
      if (difusa) {
        // a luz em volta: quanto dela há em cada ponto, sem levar o fundo junto
        const a = prende((dist[i] - piso * 1.5) / Math.max(1, topo![i] * 0.86 - piso), 0, 1)
        if (a <= 0.015) continue
        for (let k = 0; k < 3; k++) out[j + k] = a >= 1 ? d[j + k] : B[k] + (d[j + k] - B[k]) / Math.max(a, 0.05)
        out[j + 3] = a * 255
        continue
      }
      if (menor[i] > corte) {
        out[j] = d[j]
        out[j + 1] = d[j + 1]
        out[j + 2] = d[j + 2]
        out[j + 3] = 255
        continue
      }
      // na beirada, cada ponto é um pouco dela e um pouco do fundo: a cor dela é a dos vizinhos mais cheios
      if (maximo[i] < cheio[i] * 0.4) continue
      let [R0, G0, B0, s] = [0, 0, 0, 0]
      for (let v = Math.max(0, y - raio); v <= Math.min(h - 1, y + raio); v++)
        for (let u = Math.max(0, x - raio); u <= Math.min(w - 1, x + raio); u++) {
          const n = v * w + u
          if (alheio[n]) continue
          const g = (dist[n] / (maximo[i] || 1)) ** 10
          if (g < 0.02) continue
          R0 += d[n * 4] * g
          G0 += d[n * 4 + 1] * g
          B0 += d[n * 4 + 2] * g
          s += g
        }
      if (!s) continue
      const F = [R0 / s, G0 / s, B0 / s]
      let [cima, baixo] = [0, 0]
      for (let k = 0; k < 3; k++) {
        cima += (d[j + k] - B[k]) * (F[k] - B[k])
        baixo += (F[k] - B[k]) ** 2
      }
      const a = baixo ? cima / baixo : 0
      out[j] = F[0]
      out[j + 1] = F[1]
      out[j + 2] = F[2]
      out[j + 3] = a < 0.06 ? 0 : a > 0.94 ? 255 : a * 255
    }
  if (!difusa) varrer(out, dist, w, h, maior, forte)
  // um selo com as letras vazadas: elas continuam da cor que tinham
  const cheia = new Uint8Array(w * h)
  let pintado = 0
  for (let i = 0; i < cheia.length; i++) if (out[i * 4 + 3] > 110) pintado += cheia[i] = 1
  const V = vaos(cheia, w, h)
  const furos = V.ps.filter((v) => v.n > 5)
  const vazio = furos.reduce((s, v) => s + v.n, 0)
  if (furos.length > 1 && (pintado + vazio) / (largo(q) * alto(q)) > 0.55 && vazio / (pintado + vazio) < 0.34) {
    const abre = janela(Float32Array.from(V.mapa, (n) => (n ? 1 : 0)), w, h, raio, true)
    for (let i = 0; i < abre.length; i++) if (abre[i] && (V.mapa[i] || out[i * 4 + 3] < 255)) out.set([d[i * 4], d[i * 4 + 1], d[i * 4 + 2], 255], i * 4)
  }
  if (!difusa) limpar(out, w, h)
  const fim = aparar({ d: out, w, h })
  return fim && { ...fim, fundo: cor, solta: true, difusa }
}

// ---------- aumentar ----------
const CUBICA = (t: number): [number, number, number, number] => [((-t + 2) * t - 1) * t * 0.5, ((3 * t - 5) * t * t + 2) * 0.5, (((-3 * t + 4) * t + 1) * t) * 0.5, ((t - 1) * t * t) * 0.5]
/** A logo k vezes maior. Com `nitida`, o contorno continua um corte limpo, em vez de virar um borrão: é o que uma logo pequena precisa para encher a tela. */
export function ampliar({ d, w, h }: Pontos, k: number, nitida = true): Pontos {
  if (k <= 1.02) return { d, w, h }
  const [W, H] = [Math.round(w * k), Math.round(h * k)]
  // as cores passam um pouco do contorno: assim o que é transparente não escurece a beirada
  const cor = sangrar({ d, w, h }, 3)
  if (nitida && k > 1.4) alisar(cor, w, h)
  const out = new Uint8ClampedArray(W * H * 4)
  // na horizontal, e depois na vertical
  const meio = new Float32Array(W * h * 4)
  const peso = (n: number, N: number) =>
    Array.from({ length: N }, (_, i) => {
      const x = ((i + 0.5) * n) / N - 0.5
      const x0 = Math.floor(x)
      return { js: [-1, 0, 1, 2].map((q) => prende(x0 + q, 0, n - 1)), ps: CUBICA(x - x0) }
    })
  const px = peso(w, W)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < W; x++) {
      const { js, ps } = px[x]
      const o = (y * W + x) * 4
      for (let c = 0; c < 4; c++) {
        let s = 0
        for (let q = 0; q < 4; q++) s += cor[(y * w + js[q]) * 4 + c] * ps[q]
        meio[o + c] = s
      }
    }
  const py = peso(h, H)
  // (a beirada de 1 ponto, aumentada, teria k pontos de borrão)
  const forca = nitida ? Math.max(1, k * 0.72) : 1
  for (let y = 0; y < H; y++) {
    const { js, ps } = py[y]
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4
      for (let c = 0; c < 4; c++) {
        let s = 0
        for (let q = 0; q < 4; q++) s += meio[(js[q] * W + x) * 4 + c] * ps[q]
        out[o + c] = c < 3 || forca === 1 ? s : (s - 127.5) * forca + 127.5
      }
    }
  }
  return { d: out, w: W, h: H }
}
/** Tira o serrilhado do contorno antes de aumentar, sem apagar os traços finos (um de 1 ponto continua um traço). */
function alisar(c: Float32Array, w: number, h: number): void {
  const a = new Float32Array(w * h)
  const v = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : c[(y * w + x) * 4 + 3])
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      a[y * w + x] = (v(x, y) * 4 + (v(x - 1, y) + v(x + 1, y) + v(x, y - 1) + v(x, y + 1)) * 2 + v(x - 1, y - 1) + v(x + 1, y - 1) + v(x - 1, y + 1) + v(x + 1, y + 1)) / 16
  const topo = janela(a, w, h, 2, true)
  for (let i = 0; i < a.length; i++) c[i * 4 + 3] = Math.min(255, (a[i] * 255) / prende(topo[i], 90, 255))
}
/** Leva a cor da beirada `n` pontos para dentro do que é transparente (o transparente continua transparente). */
function sangrar({ d, w, h }: Pontos, n: number): Float32Array {
  const out = Float32Array.from(d)
  let tem = new Uint8Array(w * h)
  for (let i = 0; i < tem.length; i++) tem[i] = d[i * 4 + 3] > 8 ? 1 : 0
  for (let volta = 0; volta < n; volta++) {
    const novo = tem.slice()
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        if (tem[i]) continue
        let [r, g, b, s] = [0, 0, 0, 0]
        for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++)
          for (let u = Math.max(0, x - 1); u <= Math.min(w - 1, x + 1); u++) {
            const j = v * w + u
            if (!tem[j]) continue
            r += out[j * 4]
            g += out[j * 4 + 1]
            b += out[j * 4 + 2]
            s++
          }
        if (!s) continue
        out[i * 4] = r / s
        out[i * 4 + 1] = g / s
        out[i * 4 + 2] = b / s
        novo[i] = 1
      }
    tem = novo
  }
  return out
}

// ---------- as partes e o contorno, para os movimentos ----------
/** As partes da logo, da esquerda para a direita: cada letra (com o pingo ou o acento dela) e o símbolo. `mapa` diz de qual parte é cada ponto, também dos
 *  transparentes (o da mais próxima). No máximo `max`: passando disso, as vizinhas se juntam. */
export function partesDaLogo(alfa: Uint8Array | Uint8ClampedArray, w: number, h: number, max = 12): { mapa: Uint8Array; ps: Pedaco[] } {
  const m = Uint8Array.from(alfa, (a) => (a > 100 ? 1 : 0))
  const { mapa, ps } = pedacosDe(m, w, h)
  const minimo = Math.max(3, ps.reduce((s, p) => s + p.n, 0) * 0.0008)
  const vale = ps.map((p) => p.n >= minimo)
  const usa = ps.flatMap((p, i) => (vale[i] ? [{ ...p, ids: [i + 1] }] : []))
  type P = (typeof usa)[number]
  // o pingo é da letra de baixo; o acento e a cedilha também
  const daMesma = (a: P, b: P) => {
    const [p, g] = a.n < b.n ? [a, b] : [b, a]
    if (vaoX(p, g) < 0 && vaoY(p, g) < 0) return -vaoX(p, g) > largo(p) * 0.6 && -vaoY(p, g) > alto(p) * 0.6
    return -vaoX(p, g) >= largo(p) * 0.45 && vaoY(p, g) <= alto(g) * 0.42 && p.n < g.n * 0.55
  }
  let gs = grupos(usa, daMesma).map((g) => ({ ...unir(g.map((i) => usa[i])), ids: g.flatMap((i) => usa[i].ids) }))
  // numa logo de duas linhas, a de cima vem primeiro
  const linha = (g: Pedaco) => Math.floor(((g.y0 + g.y1) / 2 / h) * 2.999)
  const emColuna = gs.some((a) => gs.some((b) => a !== b && vaoY(a, b) > 0 && -vaoX(a, b) > Math.min(largo(a), largo(b)) * 0.6))
  gs.sort((a, b) => (emColuna ? linha(a) - linha(b) : 0) || a.x0 + a.x1 - b.x0 - b.x1)
  while (gs.length > max) {
    // junta o par de vizinhas que ocupa menos lugar
    let [onde, menos] = [0, Infinity]
    for (let i = 0; i + 1 < gs.length; i++) {
      const u = unir([gs[i], gs[i + 1]])
      const a = largo(u) * alto(u) - largo(gs[i]) * alto(gs[i]) * 0.5
      if (a < menos) [onde, menos] = [i, a]
    }
    gs = [...gs.slice(0, onde), { ...unir([gs[onde], gs[onde + 1]]), ids: [...gs[onde].ids, ...gs[onde + 1].ids] }, ...gs.slice(onde + 2)]
  }
  const parte = new Uint8Array(ps.length + 1)
  gs.forEach((g, i) => g.ids.forEach((id) => (parte[id] = i + 1)))
  // cada ponto sem dono fica com a parte mais perto
  const dono = new Uint8Array(w * h)
  const fila = new Int32Array(w * h)
  let [ini, fim] = [0, 0]
  for (let i = 0; i < dono.length; i++) if ((dono[i] = parte[mapa[i]])) fila[fim++] = i
  while (ini < fim) {
    const i = fila[ini++]
    const x = i % w
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
      if (j >= 0 && j < dono.length && !dono[j]) {
        dono[j] = dono[i]
        fila[fim++] = j
      }
  }
  return { mapa: dono, ps: gs.map(({ n, x0, y0, x1, y1 }) => ({ n, x0, y0, x1, y1 })) }
}
export type Linha = [number, number][]
/** O contorno do desenho em linhas fechadas (também o dos vãos), as maiores primeiro. As posições vão de 0 a w e de 0 a h. */
export function contornosDe(alfa: Uint8Array | Uint8ClampedArray, w: number, h: number, folga = 0.7): Linha[] {
  // (com um ponto vazio em volta, o que encosta na borda também se fecha)
  const v = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : alfa[y * w + x])
  const L = 128
  const chave = (x: number, y: number, dir: number) => ((y + 1) * (w + 2) + x + 1) * 2 + dir
  // cada quadrado entre 4 pontos dá um ou dois pedacinhos do contorno, sempre com o desenho à direita
  const segue = new Map<number, number>()
  const onde = new Map<number, [number, number]>()
  const corta = (a: number, b: number) => (L - a) / (b - a || 1)
  for (let y = -1; y < h; y++)
    for (let x = -1; x < w; x++) {
      const [a, b, c, d] = [v(x, y), v(x + 1, y), v(x + 1, y + 1), v(x, y + 1)]
      const k = (a >= L ? 8 : 0) | (b >= L ? 4 : 0) | (c >= L ? 2 : 0) | (d >= L ? 1 : 0)
      if (!k || k === 15) continue
      const cima = chave(x, y, 0)
      const baixo = chave(x, y + 1, 0)
      const esq = chave(x, y, 1)
      const dir = chave(x + 1, y, 1)
      const p = (id: number, px: number, py: number) => {
        if (!onde.has(id)) onde.set(id, [px + 0.5, py + 0.5])
        return id
      }
      const [N, S, O, E] = [() => p(cima, x + corta(a, b), y), () => p(baixo, x + corta(d, c), y + 1), () => p(esq, x, y + corta(a, d)), () => p(dir, x + 1, y + corta(b, c))]
      const liga = (de: number, para: number) => void segue.set(de, para)
      if (k === 1) liga(O(), S())
      else if (k === 2) liga(S(), E())
      else if (k === 3) liga(O(), E())
      else if (k === 4) liga(E(), N())
      else if (k === 5) {
        liga(O(), N())
        liga(E(), S())
      } else if (k === 6) liga(S(), N())
      else if (k === 7) liga(O(), N())
      else if (k === 8) liga(N(), O())
      else if (k === 9) liga(N(), S())
      else if (k === 10) {
        liga(N(), E())
        liga(S(), O())
      } else if (k === 11) liga(N(), E())
      else if (k === 12) liga(E(), O())
      else if (k === 13) liga(E(), S())
      else liga(S(), O())
    }
  const linhas: Linha[] = []
  for (const ini of [...segue.keys()]) {
    if (!segue.has(ini)) continue
    const l: Linha = []
    for (let k: number | undefined = ini; k != null && segue.has(k); ) {
      l.push(onde.get(k)!)
      const n: number = segue.get(k)!
      segue.delete(k)
      k = n
    }
    if (l.length > 7) linhas.push(simples(l, folga))
  }
  return linhas.filter((l) => l.length > 3).sort((a, b) => tamanho(b) - tamanho(a))
}
/** O comprimento da linha fechada. */
export const tamanho = (l: Linha) => l.reduce((s, [x, y], i) => s + Math.hypot(x - l[(i + 1) % l.length][0], y - l[(i + 1) % l.length][1]), 0)
/** A mesma linha com menos pontos (Douglas-Peucker), sem sair mais do que `folga` do lugar. */
function simples(l: Linha, folga: number): Linha {
  const fica = new Uint8Array(l.length)
  // (fechada: começa pelos dois pontos mais distantes)
  let longe = 0
  for (let i = 1, m = 0; i < l.length; i++) {
    const q = Math.hypot(l[i][0] - l[0][0], l[i][1] - l[0][1])
    if (q > m) [m, longe] = [q, i]
  }
  fica[0] = fica[longe] = 1
  const pilha: [number, number][] = [[0, longe], [longe, l.length]]
  while (pilha.length) {
    const [a, b] = pilha.pop()!
    const [p, q] = [l[a], l[b % l.length]]
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]]
    const n = Math.hypot(dx, dy) || 1e-6
    let [onde, maior] = [-1, folga]
    for (let i = a + 1; i < b; i++) {
      const e = Math.abs((l[i][0] - p[0]) * dy - (l[i][1] - p[1]) * dx) / n
      if (e > maior) [onde, maior] = [i, e]
    }
    if (onde < 0) continue
    fica[onde] = 1
    pilha.push([a, onde], [onde, b])
  }
  return l.filter((_, i) => fica[i])
}
