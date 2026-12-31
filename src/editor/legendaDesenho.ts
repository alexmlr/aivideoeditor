// A legenda fora da prévia: no .mov transparente (exportar/legendaMov.ts) e no MP4 final (exportar/mp4.ts). É o desenho do legendas.css
// refeito no canvas, porque um vídeo não é feito de HTML; o que aparece em cada instante é a mesma conta da prévia (linhasDaVez).
// Mudou um estilo lá, muda aqui, e VERSAO_LEG sobe (o arquivo que já está na pasta do projeto não serve mais).
import type { Fonte, Intervalo, ItemRoteiro } from '../core/tipos'
import { carregarFonte } from './fontesMo'
import { blocosDoVideo, type Traducao } from './legendasIdiomas'
import { alturaLivre, ANTES_PALAVRA, blocoEm, blocosNoVideo, encolher, fontePx, larguraLetra, letraDe, letrasDe, limitesLegenda, linhasDaVez, medirLetra, palavraDaVez, passoLetra, type BlocoNoVideo, type CfgLeg, type EstiloLeg, type MotionPct } from './legendas'

export const VERSAO_LEG = 2
/** Os quadros por segundo do MP4 e da sequência do XML. */
const FPS = 30000 / 1001

// ---------- o que aparece em cada quadro ----------

/** A partir do quadro q: o bloco (-1 = sem legenda), a palavra da vez e a hora em que ela entrou (s do vídeo editado). */
export interface PassoLeg {
  q: number
  b: number
  i: number
  t0: number
}
/** A partir do quadro q, a legenda vai para a altura y (% do quadro): de uma vez ou, se já estava na tela, saindo de `de`. */
export interface AlturaLeg {
  q: number
  y: number
  de: number
}
/** Um motion no vídeo editado (s) e o lugar que ele ocupa: a legenda não fica em cima dele. */
export interface JanelaMotion {
  de: number
  ate: number
  caixa: MotionPct
}
export interface PlanoLeg {
  cfg: CfgLeg
  W: number
  H: number
  /** Quantos quadros tem o vídeo. */
  n: number
  /** No tempo do vídeo editado. */
  blocos: BlocoNoVideo[]
  /** As letras por linha da Letra a letra. */
  porLinha: number
  passos: PassoLeg[]
  alturas: AlturaLeg[]
}

const DESLIZE = 0.28
/** O passo ou a altura que vale no quadro q. */
function valeEm<T extends { q: number }>(l: T[], q: number): number {
  let [a, b] = [0, l.length - 1]
  while (a < b) {
    const m = (a + b + 1) >> 1
    if (l[m].q <= q) a = m
    else b = m - 1
  }
  return a
}
/** A altura da legenda no quadro q (%). */
export function alturaEm(l: AlturaLeg[], q: number): number {
  const { q: q0, y, de } = l[valeEm(l, q)]
  return de + (y - de) * EASE(Math.min(1, (q - q0) / FPS / DESLIZE))
}

/** A legenda do vídeo todo, quadro a quadro, como a prévia mostra: os blocos do roteiro no tempo do vídeo editado. trad = em outro idioma. */
export async function planejarLegenda(o: { items: ItemRoteiro[]; cfg: CfgLeg; W: number; H: number; ranges: Intervalo[]; edDur: number; motions: JanelaMotion[]; fontes?: (Fonte & { id: number })[]; trad?: Traducao }): Promise<PlanoLeg> {
  const { items, cfg, W, H, ranges, edDur, motions } = o
  await medirLetra(cfg)
  const vertical = H > W
  const { bloco, letra } = limitesLegenda(cfg, vertical, larguraLetra(cfg))
  const blocos = blocosNoVideo(blocosDoVideo(items, o.fontes ?? [], cfg, bloco, o.trad), ranges, edDur, !!o.trad?.blocos)
  const n = Math.max(1, Math.round(edDur * FPS))
  const passos: PassoLeg[] = []
  const alturas: AlturaLeg[] = [{ q: 0, y: cfg.y, de: cfg.y }]
  // (nestes dois, a primeira palavra já aparece com o bloco)
  const jaNaPrimeira = cfg.estilo === 'palavra' || cfg.estilo === 'letra'
  for (let q = 0; q < n; q++) {
    const x = q / FPS
    const b = blocoEm(blocos, x)
    const i = b < 0 ? -1 : Math.max(palavraDaVez(blocos[b], x), jaNaPrimeira ? 0 : -1)
    const ant = passos[passos.length - 1]
    if (!ant || ant.b !== b || ant.i !== i) {
      const w = b >= 0 && i >= 0 ? blocos[b].l.flat()[i] : null
      // (a hora certa costuma cair entre dois quadros: o movimento de entrada começa nela)
      passos.push({ q, b, i, t0: w ? Math.min(x, Math.max(x - 1 / FPS, w.s - ANTES_PALAVRA)) : x })
    }
    const alt = alturas[alturas.length - 1]
    const naTela = b >= 0 && motions.length ? motions.filter((m) => x >= m.de && x < m.ate).map((m) => m.caixa) : []
    const y = b < 0 ? alt.y : alturaLivre(cfg, vertical, naTela)
    if (y !== alt.y) alturas.push({ q, y, de: ant && ant.b >= 0 ? alturaEm(alturas, q) : y })
  }
  return { cfg, W, H, n, blocos, porLinha: letra, passos, alturas }
}

// ---------- os estilos (as medidas são em em, como no legendas.css) ----------

interface Sombra {
  y: number
  borrao: number
  cor: string
}
interface Tinta {
  cor: string
  op: number
  sombras: Sombra[]
  contorno: number
  /** A caixa colorida atrás da palavra. */
  caixa?: string
}
const preto = (a: number) => 'rgba(0,0,0,' + a + ')'
const FAIXA = 'rgba(8,8,8,.75)'
const COM_FAIXA: EstiloLeg[] = ['classica', 'maquina']
const LINHA = (e: EstiloLeg) => (e === 'letra' ? 1.08 : 1.3)
/** A folga dos lados e de cima e de baixo de cada linha, e a da caixa da palavra. */
const [FOLGA_X, FOLGA_Y, FOLGA_CAIXA] = [0.3, 0.06, 0.14]
/** O cursor da Máquina de escrever: a distância da palavra, a largura e quanto ele sobe e desce da linha de base. */
const CURSOR = { longe: 0.06, w: 0.08, sobe: 0.8, desce: 0.1, pisca: 0.7 }

function sombrasDe(e: EstiloLeg, ac: string): Sombra[] {
  switch (e) {
    case 'karaoke':
      return [{ y: 0.07, borrao: 0.2, cor: preto(0.75) }, { y: 0, borrao: 0.07, cor: preto(0.9) }]
    case 'destaque':
      return [{ y: 0.07, borrao: 0.2, cor: preto(0.7) }]
    case 'pop':
      return [{ y: 0.06, borrao: 0, cor: preto(0.85) }, { y: 0, borrao: 0.18, cor: preto(0.8) }]
    case 'palavra':
      return [{ y: 0.05, borrao: 0, cor: preto(0.85) }, { y: 0, borrao: 0.2, cor: preto(0.75) }]
    case 'letra':
      return [{ y: 0.06, borrao: 0, cor: '#000' }, { y: 0.1, borrao: 0.22, cor: preto(0.5) }]
    case 'minimal':
      return [{ y: 0.035, borrao: 0.14, cor: preto(0.85) }]
    case 'neon':
      return [{ y: 0, borrao: 0.08, cor: '#fff' }, { y: 0, borrao: 0.3, cor: ac }, { y: 0, borrao: 0.7, cor: ac }]
    default:
      return []
  }
}
/** As cores de uma palavra (null = ela ainda não aparece, mas guarda o lugar). forte = palavra-chave, na cor de destaque. */
function tintaDe({ estilo: e, cor, ac }: CfgLeg, est: 'dita' | 'agora' | 'vem', forte = false): Tinta | null {
  const t: Tinta = { cor: forte ? ac : cor, op: 1, sombras: sombrasDe(e, ac), contorno: e === 'letra' ? 0.06 : 0 }
  if (est === 'vem') {
    if (e === 'pop' || e === 'letra' || e === 'maquina') return null
    if (e === 'karaoke') t.op = 0.6
    if (e === 'neon') Object.assign(t, { op: 0.55, sombras: [{ y: 0, borrao: 0.25, cor: ac }] })
  } else if (est === 'agora') {
    if (e === 'karaoke' || e === 'pop' || e === 'letra') t.cor = ac
    if (e === 'destaque') Object.assign(t, { cor: '#111', sombras: [], caixa: ac })
  }
  return t
}

/** Quantas letras aparecem na tela neste passo (é o que faz o arquivo pesar). */
export const letrasNaTela = ({ cfg, blocos, porLinha }: PlanoLeg, s: PassoLeg) =>
  s.b < 0
    ? 0
    : linhasDaVez(blocos[s.b].l, s.i, cfg.estilo, porLinha)
        .flat()
        .reduce((a, x) => a + (tintaDe(cfg, x.est) ? x.w.t.length + 1 : 0), 0)

// ---------- os movimentos de entrada (os @keyframes do legendas.css) ----------

/** cubic-bezier(x1, y1, x2, y2) do CSS. */
export function curva(x1: number, y1: number, x2: number, y2: number) {
  const em = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3
  return (p: number) => {
    if (p <= 0 || p >= 1) return p <= 0 ? 0 : 1
    let [a, b] = [0, 1]
    for (let k = 0; k < 24; k++) {
      const m = (a + b) / 2
      if (em(x1, x2, m) < p) a = m
      else b = m
    }
    return em(y1, y2, (a + b) / 2)
  }
}
const EASE = curva(0.25, 0.1, 0.25, 1)
const EASE_OUT = curva(0, 0, 0.58, 1)
const PULO = curva(0.3, 1.6, 0.5, 1)
const PULO_LETRA = curva(0.2, 1.5, 0.4, 1)

interface Pose {
  op: number
  /** Quanto desce (em), o tamanho, o giro (graus) e o borrão (em). */
  y: number
  z: number
  giro: number
  borrao: number
}
const mix = (a: number, b: number, e: number) => a + (b - a) * e
const pose = (op: number, y: number, z: number, giro = 0, borrao = 0): Pose => ({ op: Math.min(1, Math.max(0, op)), y, z, giro, borrao: Math.max(0, borrao) })
/** Quanto dura a entrada da palavra da vez (na Letra a letra, a de cada letra). */
const ENTRA: Partial<Record<EstiloLeg, number>> = { karaoke: 0.18, destaque: 0.16, pop: 0.22, palavra: 0.2, letra: 0.32 }
/** Como está a palavra (ou a letra) s segundos depois de começar a entrar; null = já parada. */
function entrada(e: EstiloLeg, s: number): Pose | null {
  const dur = ENTRA[e]
  if (!dur || s >= dur) return null
  const p = Math.max(0, s) / dur
  if (e === 'karaoke') return pose(mix(0.6, 1, EASE_OUT(p)), 0, mix(0.96, 1, EASE_OUT(p)))
  if (e === 'destaque') return pose(mix(0.4, 1, EASE_OUT(p)), 0, mix(0.85, 1, EASE_OUT(p)))
  if (e === 'letra') {
    if (p < 0.7) {
      const k = PULO_LETRA(p / 0.7)
      return pose(k, mix(0.55, -0.06, k), mix(0.3, 1.12, k), mix(-12, 0, k), mix(0.07, 0, k))
    }
    const k = PULO_LETRA((p - 0.7) / 0.3)
    return pose(1, mix(-0.06, 0, k), mix(1.12, 1, k))
  }
  const k = PULO(p)
  return pose(k, mix(0.25, 0, k), mix(0.6, 1, k))
}

// ---------- o desenho ----------

type Tela2D = CanvasRenderingContext2D
interface Ret {
  x0: number
  y0: number
  x1: number
  y1: number
}
/** Uma palavra (ou uma letra) no lugar dela, com (0, 0) no centro da legenda. */
interface Peca {
  tx: string
  tinta: Tinta
  /** Onde o texto começa, a linha de base e o centro da caixa (em volta dele ela cresce e gira). */
  x: number
  base: number
  cx: number
  cy: number
  /** Quanto espera para entrar (s); null = já está parada. */
  atraso: number | null
}
interface Arranjo {
  px: number
  faixas: Ret[]
  pecas: Peca[]
  cursor: Ret | null
  /** Tudo o que pode ser pintado, com as sombras e os movimentos. */
  area: Ret
}
/** Um texto já pintado, com as sombras: (dx, dy) = do começo do texto até o canto da imagem. */
interface Carimbo {
  cv: HTMLCanvasElement
  dx: number
  dy: number
}

export interface LegendaPronta {
  n: number
  /** Pinta a legenda do quadro q por cima do que já está na tela. */
  pintar: (c: Tela2D, q: number) => void
  /** Onde ela está no quadro q (px); null = não há legenda nele. */
  area: (q: number) => Ret | null
  /** O ponto em volta do qual ela é escrita no quadro q (px). */
  centro: (q: number) => { x: number; y: number }
  /** O quadro q é igual ao anterior. */
  igual: (q: number) => boolean
}

/** Com a fonte carregada, a legenda pronta para pintar. */
export async function prepararLegenda(p: PlanoLeg): Promise<LegendaPronta> {
  const { cfg, W, H, blocos, passos, alturas } = p
  const e = cfg.estilo
  const { f, peso, familia } = letraDe(cfg)
  await carregarFonte(f, peso)
  const usa = cfg.caixa ? (t: string) => t.toUpperCase() : (t: string) => t
  // (as letras que não estão no arquivo principal da fonte vêm em outro)
  const letras = [...new Set(blocos.flatMap((b) => b.l.flat().flatMap((w) => [...usa(w.t)])))].join('')
  if (letras) await document.fonts.load(peso + ' 40px "' + f.fam + '"', letras).catch(() => undefined)

  const telinha = (w: number, h: number) => {
    const cv = document.createElement('canvas')
    cv.width = Math.max(1, Math.ceil(w))
    cv.height = Math.max(1, Math.ceil(h))
    return [cv, cv.getContext('2d')!] as const
  }
  const escrita = (c: Tela2D, px: number) => {
    c.font = peso + ' ' + px + 'px ' + familia
    c.letterSpacing = cfg.caixa ? 0.01 * px + 'px' : '0px'
  }

  // as medidas do texto, em em
  const M = 100
  const [, regua] = telinha(1, 1)
  escrita(regua, M)
  const medidas = new Map<string, { w: number; esq: number; dir: number; sobe: number; desce: number }>()
  const medir = (tx: string) => {
    let m = medidas.get(tx)
    if (!m) {
      const r = regua.measureText(tx)
      m = { w: r.width / M, esq: r.actualBoundingBoxLeft / M, dir: r.actualBoundingBoxRight / M, sobe: r.actualBoundingBoxAscent / M, desce: r.actualBoundingBoxDescent / M }
      medidas.set(tx, m)
    }
    return m
  }
  const alto = regua.measureText('Ág')
  const [SOBE, DESCE] = [alto.fontBoundingBoxAscent / M, alto.fontBoundingBoxDescent / M]
  const espaco = medir(' ').w

  /** Quanto a pintura passa do texto (em): o contorno e as sombras. */
  const sobra = (t: Tinta) => Math.max(t.contorno, ...t.sombras.map((s) => s.y + s.borrao * 1.5)) + 0.02
  const carimbos = new Map<string, Carimbo>()
  const carimbo = (tx: string, t: Tinta, px: number): Carimbo => {
    const chave = px + '|' + t.cor + t.op + (t.caixa ?? '') + t.sombras.length + '|' + tx
    const feito = carimbos.get(chave)
    if (feito) return feito
    const m = medir(tx)
    const g = sobra(t) * px
    const x = Math.ceil(Math.max(m.esq * px, t.caixa ? FOLGA_CAIXA * px : 0) + g) + 1
    const y = Math.ceil(Math.max(m.sobe, t.caixa ? SOBE + 0.2 : 0) * px + g) + 1
    const [w, h] = [x + Math.max(m.dir * px, (m.w + (t.caixa ? FOLGA_CAIXA : 0)) * px) + g + 2, y + Math.max(m.desce, t.caixa ? DESCE + 0.2 : 0) * px + g + 2]
    const [cv, c] = telinha(w, h)
    if (t.caixa) {
      const l = LINHA(e) * px
      c.fillStyle = t.caixa
      c.beginPath()
      c.roundRect(x - FOLGA_CAIXA * px, y - subida(px), (m.w + 2 * FOLGA_CAIXA) * px, l, 0.2 * px)
      c.fill()
    }
    const escreve = (d: Tela2D, cor: string) => {
      escrita(d, px)
      d.fillStyle = cor
      d.fillText(tx, x, y)
    }
    // (como no navegador: o contorno fica por baixo de tudo e não faz sombra)
    if (t.contorno) {
      escrita(c, px)
      c.lineWidth = t.contorno * px
      c.miterLimit = 4
      c.strokeStyle = '#000'
      c.strokeText(tx, x, y)
    }
    if (t.sombras.length) {
      // o texto é pintado fora da tela, e só a sombra dele cai dentro
      const [so, d] = telinha(w, h)
      escreve(d, '#000')
      const longe = cv.width + 64
      c.save()
      c.shadowOffsetX = longe
      for (const s of [...t.sombras].reverse()) {
        c.shadowOffsetY = s.y * px
        c.shadowBlur = s.borrao * px
        c.shadowColor = s.cor
        c.drawImage(so, -longe, 0)
      }
      c.restore()
    }
    escreve(c, t.cor)
    if (carimbos.size > 400) carimbos.clear()
    const novo = { cv, dx: -x, dy: -y }
    carimbos.set(chave, novo)
    return novo
  }
  /** Do alto da linha até a linha de base (px, arredondado como no navegador). */
  const subida = (px: number) => {
    const [a, d] = [Math.round(SOBE * px), Math.round(DESCE * px)]
    return Math.floor((LINHA(e) * px - a - d) / 2) + a
  }

  const largPalavra = (tx: string, letraALetra: boolean) => (letraALetra ? [...tx].reduce((a, l) => a + medir(usa(l)).w, 0) : medir(usa(tx)).w)
  /** As linhas de um bloco com a palavra i na vez, e a largura de cada uma (em). */
  const linhasDe = (b: number, i: number) =>
    linhasDaVez(blocos[b].l, i, e, p.porLinha).map((ln) => {
      const ws = ln.map((x) => ({ ...x, larg: largPalavra(x.w.t, e === 'letra' && x.est === 'agora') + (e === 'maquina' && x.est === 'agora' ? CURSOR.longe + CURSOR.w : 0) }))
      return { ws, w: ws.reduce((a, x) => a + x.larg, 0) + espaco * Math.max(0, ws.length - 1) + 2 * FOLGA_X }
    })

  const PX = fontePx(cfg, W, H)
  /** O tamanho da letra: uma linha que passaria da borda encolhe até caber e, no mesmo bloco, não volta a crescer. */
  const tamanhos = new Map<number, number[]>()
  const tamanho = (b: number, i: number) => {
    let l = tamanhos.get(b)
    if (!l) {
      let k = 1
      l = Array.from({ length: Math.max(1, blocos[b].l.flat().length) }, (_, j) => {
        const cabe = encolher(Math.max(0, ...linhasDe(b, j).map((x) => x.w)) * PX, cfg, W)
        k = e === 'palavra' ? cabe : Math.min(k, cabe)
        return PX * k
      })
      tamanhos.set(b, l)
    }
    return l[Math.max(0, i)]
  }

  const arranjar = (b: number, i: number): Arranjo => {
    const px = tamanho(b, i)
    const linhas = linhasDe(b, i)
    const alt = LINHA(e) * px
    const sobe = subida(px)
    const [a, d] = [Math.round(SOBE * px), Math.round(DESCE * px)]
    const faixas: Ret[] = []
    const pecas: Peca[] = []
    let cursor: Ret | null = null
    linhas.forEach(({ ws, w }, k) => {
      const topo = (k - linhas.length / 2) * alt
      const base = topo + sobe
      const cy = topo + alt / 2
      const x0 = (-w / 2) * px
      if (COM_FAIXA.includes(e) && ws.length) faixas.push({ x0, x1: x0 + w * px, y0: base - a - FOLGA_Y * px, y1: base + d + FOLGA_Y * px })
      let x = x0 + FOLGA_X * px
      for (const { w: pal, est, larg } of ws) {
        const tinta = tintaDe(cfg, est, pal.f)
        if (tinta && e === 'letra' && est === 'agora') {
          const passo = passoLetra(pal)
          let lx = x
          letrasDe(pal.t).forEach((l, j) => {
            const lw = medir(usa(l)).w * px
            pecas.push({ tx: usa(l), tinta, x: lx, base, cx: lx + lw / 2, cy, atraso: j * passo })
            lx += lw
          })
        } else if (tinta) pecas.push({ tx: usa(pal.t), tinta, x, base, cx: x + (larg * px) / 2, cy, atraso: est === 'agora' && ENTRA[e] ? 0 : null })
        if (e === 'maquina' && est === 'agora') {
          const cx = x + (larg - CURSOR.w) * px
          cursor = { x0: cx, x1: cx + CURSOR.w * px, y0: base - CURSOR.sobe * px, y1: base + CURSOR.desce * px }
        }
        x += (larg + espaco) * px
      }
    })
    const area: Ret = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
    const junta = (r: Ret) => {
      area.x0 = Math.min(area.x0, r.x0)
      area.y0 = Math.min(area.y0, r.y0)
      area.x1 = Math.max(area.x1, r.x1)
      area.y1 = Math.max(area.y1, r.y1)
    }
    faixas.forEach(junta)
    if (cursor) junta(cursor)
    for (const x of pecas) {
      const m = medir(x.tx)
      // (entrando, ela passa um pouco do tamanho e do lugar)
      const g = (sobra(x.tinta) + (x.atraso == null ? 0 : 0.2)) * px + 2
      const c = x.tinta.caixa ? FOLGA_CAIXA * px : 0
      junta({ x0: x.x - Math.max(c, m.esq * px) - g, x1: x.x + Math.max(m.w * px + c, m.dir * px) + g, y0: Math.min(x.base - m.sobe * px, c ? x.cy - alt / 2 : Infinity) - g, y1: Math.max(x.base + m.desce * px, c ? x.cy + alt / 2 : -Infinity) + g })
    }
    return { px, faixas, pecas, cursor, area }
  }
  let ult: { b: number; i: number; a: Arranjo } | null = null
  const arranjo = (s: PassoLeg) => {
    if (ult?.b !== s.b || ult.i !== s.i) ult = { b: s.b, i: s.i, a: arranjar(s.b, s.i) }
    return ult.a
  }

  const X = (cfg.x / 100) * W
  const passoEm = (q: number) => passos[valeEm(passos, q)]
  const aceso = (s: PassoLeg, q: number) => (((q / FPS - s.t0) % CURSOR.pisca) + CURSOR.pisca) % CURSOR.pisca < CURSOR.pisca / 2
  /** Quando a palavra da vez termina de entrar (s do vídeo editado). */
  const fim = (s: PassoLeg) => {
    if (s.i < 0 || !ENTRA[e]) return s.t0
    const w = blocos[s.b].l.flat()[s.i]
    return s.t0 + ENTRA[e] + (e === 'letra' ? (letrasDe(w.t).length - 1) * passoLetra(w) : 0)
  }

  return {
    n: p.n,
    area(q) {
      const s = passoEm(q)
      if (s.b < 0) return null
      const { area: r } = arranjo(s)
      const y = (alturaEm(alturas, q) / 100) * H
      return r.x1 > r.x0 ? { x0: X + r.x0, x1: X + r.x1, y0: y + r.y0, y1: y + r.y1 } : null
    },
    centro: (q) => ({ x: X, y: (alturaEm(alturas, q) / 100) * H }),
    igual(q) {
      if (q <= 0) return false
      const s = passoEm(q)
      if (s.q === q) return false
      if (s.b < 0) return true
      const alt = alturas[valeEm(alturas, q)]
      if (alt.de !== alt.y && (q - 1 - alt.q) / FPS < DESLIZE) return false
      if (e === 'maquina' && s.i >= 0 && aceso(s, q) !== aceso(s, q - 1)) return false
      return alt.q !== q && (q - 1) / FPS >= fim(s)
    },
    pintar(c, q) {
      const s = passoEm(q)
      if (s.b < 0) return
      const { px, faixas, pecas, cursor } = arranjo(s)
      const Y = (alturaEm(alturas, q) / 100) * H
      const desde = q / FPS - s.t0
      c.save()
      c.fillStyle = FAIXA
      for (const r of faixas) c.fillRect(X + r.x0, Y + r.y0, r.x1 - r.x0, r.y1 - r.y0)
      // (a palavra da vez por cima das vizinhas)
      for (const vez of [false, true])
        for (const x of pecas) {
          if ((x.atraso != null) !== vez) continue
          const m = carimbo(x.tx, x.tinta, px)
          const v = x.atraso == null ? null : entrada(e, desde - x.atraso)
          if (!v) {
            // (parada, em pixels inteiros: o texto sai nítido)
            c.globalAlpha = x.tinta.op
            c.drawImage(m.cv, Math.round(X + x.x) + m.dx, Math.round(Y + x.base) + m.dy)
            continue
          }
          if (v.op <= 0) continue
          c.save()
          c.globalAlpha = v.op * x.tinta.op
          c.translate(X + x.cx, Y + x.cy + v.y * px)
          c.scale(v.z, v.z)
          if (v.giro) c.rotate((v.giro * Math.PI) / 180)
          const borrao = v.borrao * px * v.z
          if (borrao > 0.4) c.filter = 'blur(' + borrao.toFixed(2) + 'px)'
          c.drawImage(m.cv, x.x - x.cx + m.dx, x.base - x.cy + m.dy)
          c.restore()
        }
      if (cursor && aceso(s, q)) {
        c.globalAlpha = 1
        c.fillStyle = cfg.ac
        c.fillRect(Math.round(X + cursor.x0), Math.round(Y + cursor.y0), Math.max(1, Math.round(cursor.x1 - cursor.x0)), Math.round(cursor.y1 - cursor.y0))
      }
      c.restore()
    },
  }
}
