// A abertura e o encerramento do vídeo (aba Abertura): onde cada um entra no vídeo editado e como passa para a fala.
// Eles não existem na gravação. Para a prévia, a linha do tempo, os sons e a exportação continuarem falando em tempo T, cada um
// ganha uma zona só dele em T, bem antes do zero: a abertura a partir de -7200 s e o encerramento a partir de -3600 s. Na lista
// dos trechos que tocam, a vinheta é mais um trecho (com `vazio`), e a fala depois dela já começa mais tarde.
import type { ArteAbertura } from './arteAbertura'
import { quadrosEmS } from './inserts'
import type { Intervalo } from './tipos'
import { durEd, fimEd, ZONA_VINHETA } from './trechos'

export type LadoVinheta = 'abre' | 'fecha'
/** Onde cada uma começa em T. */
export const ZONA: Record<LadoVinheta, number> = ZONA_VINHETA
export const ladoDe = (t: number): LadoVinheta => (t < ZONA.fecha - 0.5 ? 'abre' : 'fecha')

/**
 * Como a vinheta passa para a fala (e a fala para ela). Em dissolve, slide e zoom a fala já começa embaixo, e a vinheta sai por cima;
 * em preto e clarao a tela fecha numa cor e abre na outra imagem.
 */
export type TipoPassagem = 'corte' | 'dissolve' | 'slide' | 'zoom' | 'preto' | 'clarao'
export interface Passagem {
  tipo: TipoPassagem
  /** Duração em quadros (29,97 por segundo), como nas transições das mídias. */
  quadros: number
}
export const PASSA_MIN = 4
export const PASSA_MAX = 60
export const PASSA_PADRAO: Passagem = { tipo: 'dissolve', quadros: 15 }
/** As duas imagens aparecem juntas: a vinheta e a fala dividem esse pedaço do vídeo. */
export const sobrepoe = (t: TipoPassagem) => t === 'dissolve' || t === 'slide' || t === 'zoom'
export const COR_PASSA: Partial<Record<TipoPassagem, string>> = { preto: '#000000', clarao: '#ffffff' }

/** O que o cálculo dos tempos precisa saber de uma vinheta (o desenho e o som dela não mudam o lugar de nada). */
export interface TempoVinheta {
  lado: LadoVinheta
  /** Duração em segundos, com a passagem dentro. */
  dur: number
  passa: Passagem
  /** Abertura depois de um gancho: ela entra quando acaba a fala com este uid. Sem ele: no começo do vídeo. */
  depois?: number
}

/** Uma imagem ou um vídeo da pessoa (o arquivo fica na memória do navegador). */
export interface MidiaVinheta {
  nome: string
  arquivo: Blob
  url: string
  w: number
  h: number
  /** Vídeo: a duração do arquivo e onde ele começa a tocar (s). */
  video?: boolean
  dur?: number
  mi?: number
  /** Um quadro dele, para as miniaturas. */
  thumb?: string
  /** Imagem parada: chega perto bem devagar enquanto está na tela. */
  zoom?: boolean
  /** O título e o subtítulo aparecem por cima dela. */
  titulo?: boolean
  /** De qual mídia de Minhas mídias ela veio. */
  pool?: string
  /** É a logo tirada da arte da pessoa: qual delas (LogoArte). */
  daArte?: string
}
/** Quanto a logo saiu do lugar do modelo (em frações da largura e da altura do quadro) e o tamanho dela (1 = o do modelo). */
export interface LugarLogo {
  x: number
  y: number
  s: number
}
/** Um dos modelos prontos (editor/vinhetaDesenho.ts), com os textos, as cores e as imagens da pessoa. */
export interface ModeloVinheta {
  id: string
  /** Feito a partir da arte da pessoa: a ficha dela vai junto, e o id é o da ficha. */
  arte?: ArteAbertura
  titulo: string
  sub: string
  c1: string
  c2: string
  /** A cor do fundo e a do texto, quando a pessoa as escolhe (sem elas, valem as que o modelo tira das outras duas). */
  cf?: string
  ct?: string
  /** A terciária, dos detalhes (sem ela, vale a da arte ou uma tirada das outras duas). */
  c3?: string
  logo?: MidiaVinheta
  /** A logo fora do lugar do modelo. */
  lugar?: LugarLogo
  /** Foto (ou imagem feita com IA) atrás do desenho. */
  foto?: MidiaVinheta
  /** As palavras que o próprio modelo escreve ("Inscrever-se", "PLAY") e a pessoa trocou: a de sempre → a dela (vazia = tirada). */
  trocas?: Record<string, string>
  /** Traduzida (core/telaIdiomas.ts): o idioma e os textos originais, de onde saem o botão dela e o ritmo, que é o do som. */
  idioma?: string
  de?: { titulo: string; sub: string }
}
/** O som da vinheta (editor/vinhetaSom.ts guarda o áudio). `vol` em dB, a partir do da voz. */
export interface SomVinheta {
  id: string
  nome: string
  vol: number
}
/**
 * O encontro do som da vinheta com a trilha sonora do vídeo.
 *   cruza: a trilha entra (ou, no encerramento, sai) enquanto o som da vinheta sai (ou entra); `s` = quanto dura a troca.
 *   junto: a trilha toca por baixo da vinheta inteira.
 */
export interface TrilhaVinheta {
  modo: 'cruza' | 'junto'
  s: number
}
/** A abertura ou o encerramento, como está no vídeo. */
export interface Vinheta extends TempoVinheta {
  /** Um modelo pronto ou um arquivo da pessoa (com os dois, vale o arquivo). */
  modelo: ModeloVinheta
  midia?: MidiaVinheta
  som?: SomVinheta
  trilha: TrilhaVinheta
}

export interface Trechos {
  ranges: Intervalo[]
  edDur: number
}
/** O que, nas vinhetas, muda o tempo do vídeo: enquanto for igual, os trechos são os mesmos. */
export const chaveTempo = (vs: TempoVinheta[]) => vs.map((v) => [v.lado, v.dur, v.passa.tipo, v.passa.quadros, v.depois ?? ''].join()).join('|')

/** Um trecho dividido em dois no instante t (T): cada metade fica com a parte dela do tempo dos efeitos. */
function partir(r: Intervalo, t: number): [Intervalo, Intervalo] {
  const [a, b] = [{ ...r, e: t }, { ...r, s: t }]
  if (r.fxEm) {
    const m = r.fxEm[0] + ((r.fxEm[1] - r.fxEm[0]) * (t - r.s)) / (r.e - r.s)
    a.fxEm = [r.fxEm[0], m]
    b.fxEm = [m, r.fxEm[1]]
  }
  return [a, b]
}

/**
 * Os trechos do vídeo com a abertura e o encerramento no lugar deles. Sem nenhum, devolve o próprio `base`. `fimDaFala` diz onde acaba
 * (T) o último pedaço mantido de uma fala; sem resposta (fala cortada) ou depois da última fala, a abertura volta para o começo.
 */
export function comVinhetas(base: Trechos, vs: TempoVinheta[], fimDaFala?: (uid: number) => number | null): Trechos {
  const abre = vs.find((v) => v.lado === 'abre')
  const fecha = vs.find((v) => v.lado === 'fecha')
  if (!base.ranges.length || (!abre && !fecha)) return base
  let reais = base.ranges
  let antes = 0
  const t = abre?.depois != null ? fimDaFala?.(abre.depois) : null
  if (t != null) {
    const k = reais.findIndex((r) => t > r.s + 0.01 && t <= r.e + 1e-6)
    if (k >= 0) {
      const r = reais[k]
      // a fala do gancho e a seguinte tocam juntas, sem corte: o trecho se divide entre as duas
      if (r.e - t > 0.05) reais = [...reais.slice(0, k), ...partir(r, t), ...reais.slice(k + 1)]
      if (k + 1 < reais.length) antes = k + 1
    }
  }
  const lista: { r: Omit<Intervalo, 'acc'>; v?: TempoVinheta }[] = reais.map((r) => ({ r }))
  const vazio = (v: TempoVinheta) => ({ r: { s: ZONA[v.lado], e: ZONA[v.lado] + v.dur, he: false, vazio: v.lado }, v })
  if (abre) lista.splice(antes, 0, vazio(abre))
  if (fecha) lista.push(vazio(fecha))
  const ranges: Intervalo[] = []
  let acc = 0
  lista.forEach(({ r, v }, i) => {
    if (!v) {
      ranges.push({ ...r, acc })
      acc += durEd(r)
      return
    }
    // quanto ela divide com cada vizinha: nunca mais que um terço dela nem que metade da fala
    const junto = (viz?: { r: Omit<Intervalo, 'acc'> }) => (viz && sobrepoe(v.passa.tipo) ? Math.max(0, Math.min(quadrosEmS(v.passa.quadros), v.dur / 3, durEd(viz.r) / 2)) : 0)
    const pre = junto(lista[i - 1])
    const pos = junto(lista[i + 1])
    const o: Intervalo = { ...r, acc: acc - pre }
    if (pre) o.pre = pre
    if (pos) o.pos = pos
    ranges.push(o)
    acc = o.acc + (o.e - o.s) - pos
  })
  return { ranges, edDur: acc }
}

/** O trecho de uma vinheta. */
export const trechoVinheta = (ranges: Intervalo[], lado: LadoVinheta) => ranges.find((r) => r.vazio === lado)
/** O trecho é da abertura ou do encerramento (e não da gravação nem de um espaço em branco). */
export const daVinheta = (r: Intervalo): r is Intervalo & { vazio: LadoVinheta } => r.vazio === 'abre' || r.vazio === 'fecha'
/** O pedaço do vídeo editado que é só da vinheta (fora da passagem): ali não entra mídia nem motion. */
export const soDela = (r: Intervalo): [number, number] => [r.acc + (r.pre ?? 0), r.acc + (r.e - r.s) - (r.pos ?? 0)]
/** Os pedaços do vídeo editado tomados pelas vinhetas, no formato das faixas de mídia (i = -2: não é de nenhuma fala). */
export const tomados = (ranges: Intervalo[]) => ranges.flatMap((r) => (daVinheta(r) ? [{ i: -2, a: soDela(r)[0], b: soDela(r)[1] }] : []))
/** O ponto x do vídeo editado, ou o ponto da gravação mais perto, se ele cai dentro de uma vinheta. */
export function foraDaVinheta(ranges: Intervalo[], x: number): number {
  for (const r of ranges) {
    if (!daVinheta(r)) continue
    const [a, b] = soDela(r)
    // no começo do vídeo: a fala que vem depois; no fim: a que veio antes; no meio (gancho): a mais perto
    const primeira = r === ranges[0]
    const ultima = r === ranges[ranges.length - 1]
    if ((x <= a && !primeira) || (x >= b && !ultima)) continue
    if (primeira) return b
    if (ultima) return a
    return x - a < b - x ? a : b
  }
  return x
}

/** O ponto x do vídeo contado sem a abertura e o encerramento (é o tempo da montagem). Dentro de um deles, é a emenda. */
export function semVinhetas(ranges: Intervalo[], x: number): number {
  let tira = 0
  for (const r of ranges) {
    if (!daVinheta(r)) continue
    const [a, b] = soDela(r)
    if (x > a) tira += Math.min(x, b) - a
  }
  return x - tira
}

/** O contrário: o ponto m da montagem no vídeo inteiro. Na emenda com uma vinheta, o que começa ali vem depois dela, e o que acaba, antes. */
export function comAsVinhetas(ranges: Intervalo[], m: number, comeca = true): number {
  let x = m
  for (const r of ranges) {
    if (!daVinheta(r)) continue
    const [a, b] = soDela(r)
    if (comeca ? x >= a - 1e-6 : x > a + 1e-6) x += b - a
  }
  return x
}

// ---------- a passagem, quadro a quadro ----------
/** Como a vinheta está num instante. */
export interface Pintura {
  /** Opacidade (0 a 1), quanto andou para o lado (em larguras do quadro) e o tamanho (1 = o normal). */
  op: number
  dx: number
  z: number
  /** Quanto a cor da passagem cobre a tela (0 a 1). */
  capa: number
}
const de0a1 = (x: number) => Math.max(0, Math.min(1, x))
/** Sai devagar e acelera (a vinheta indo embora). */
const acelera = (p: number) => p * p * (3 - 2 * p) * 0.4 + p * p * 0.6
/** Quanto o zoom cresce até a vinheta sumir. */
export const ZOOM_PASSA = 0.6
/** Quanto a imagem parada da pessoa cresce, em linha reta, do começo ao fim da vinheta. */
export const ZOOM_IMAGEM = 0.08
/** p = quanto da passagem já passou, com a vinheta indo embora (0 = inteira na tela, 1 = foi). */
export function saindo(tipo: TipoPassagem, p: number): Omit<Pintura, 'capa'> {
  const q = de0a1(p)
  if (tipo === 'dissolve') return { op: 1 - q, dx: 0, z: 1 }
  if (tipo === 'slide') return { op: 1, dx: acelera(q), z: 1 }
  if (tipo === 'zoom') return { op: 1 - q, dx: 0, z: 1 + ZOOM_PASSA * acelera(q) }
  return { op: 1, dx: 0, z: 1 }
}
/** A vinheta x segundos depois do começo dela. Na entrada (depois da fala), é a saída ao contrário, e o slide vem da esquerda. */
function pose(r: Intervalo, tipo: TipoPassagem, x: number): Omit<Pintura, 'capa'> {
  const len = r.e - r.s
  if (r.pos && x > len - r.pos) return saindo(tipo, (x - (len - r.pos)) / r.pos)
  if (!r.pre || x >= r.pre) return { op: 1, dx: 0, z: 1 }
  const s = saindo(tipo, 1 - x / r.pre)
  return { ...s, dx: -s.dx }
}
/** Quanto tempo a cor de preto e clarao leva para cobrir a tela, e depois para sair (s). */
export const meiaCor = (r: Intervalo, passa: Passagem) => (COR_PASSA[passa.tipo] ? Math.min(quadrosEmS(passa.quadros) / 2, (r.e - r.s) / 3) : 0)
/** As divisas da vinheta com a gravação, no vídeo editado: nas pontas do vídeo não há passagem. */
export const divisas = (r: Intervalo, edDur: number) => [r.acc, fimEd(r)].filter((x) => x > 0.001 && x < edDur - 0.001)

/** A vinheta no instante x do vídeo editado; null = ela não está na tela. */
export function pinturaEm(r: Intervalo, edDur: number, passa: Passagem, x: number): Pintura | null {
  const len = r.e - r.s
  const meia = meiaCor(r, passa)
  // (a que termina o vídeo fica na tela com ele parado no fim)
  const fim = r.acc + len < edDur - 0.001 ? r.acc + len : Infinity
  if (x < r.acc - meia || x >= fim + meia) return null
  let capa = 0
  if (meia) for (const d of divisas(r, edDur)) capa = Math.max(capa, 1 - Math.abs(x - d) / meia)
  if (x < r.acc || x >= fim) return { op: 0, dx: 0, z: 1, capa }
  return { ...pose(r, passa.tipo, x - r.acc), capa }
}

/** Um ponto do movimento da vinheta: segundos depois do começo dela, quanto andou para o lado (em larguras do quadro) e o tamanho. */
export interface Pose {
  x: number
  dx: number
  z: number
}
const PONTOS = 8
/**
 * O movimento da vinheta em poucos pontos, para o Premiere e o DaVinci (eles vão em linha reta de um ao outro). `cresce` = quanto a
 * imagem parada aumenta do começo ao fim. Sem movimento, a lista sai vazia.
 */
export function poses(r: Intervalo, tipo: TipoPassagem, cresce = 0): Pose[] {
  const len = r.e - r.s
  const xs: number[] = []
  // (nunca mais de um ponto por quadro)
  const passo = (de: number, dura: number) => {
    const n = Math.max(1, Math.min(PONTOS, Math.floor(dura / quadrosEmS(1) + 1e-6)))
    for (let k = 0; k <= n; k++) xs.push(de + (dura * k) / n)
  }
  if (tipo === 'slide' || tipo === 'zoom') {
    if (r.pre) passo(0, r.pre)
    if (r.pos) passo(len - r.pos, r.pos)
  }
  if (cresce) {
    if (!(xs[0] < 1e-6)) xs.unshift(0)
    if (xs[xs.length - 1] < len - 1e-6) xs.push(len)
  }
  return xs.map((x) => {
    const { dx, z } = pose(r, tipo, x)
    return { x, dx, z: z * (1 + (cresce * x) / len) }
  })
}
