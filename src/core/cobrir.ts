// As mídias da própria pessoa na edição com IA: quais entram e, quando elas cobrem quase o vídeo todo (a partida de um jogo, a tela de um
// programa), onde cada uma toca. Quem fala aparece no começo, no fim e, se as gravações não derem para tudo, nos respiros entre elas. Cada
// vídeo continua de onde parou, sem repetir nenhum pedaço. Só faz conta, em segundos do vídeo editado: quem põe é o insercaoPool.ts.
import { FOLGA_CORTE, PERTO_CORTE } from './cortesIA'

export interface MidiaDela {
  id: string
  nome: string
  video: boolean
  /** Segundos do vídeo (imagem: 0). */
  dur: number
}
type Trecho = [number, number]

// ---------- quais entram ----------

/** Um vídeo a partir disto é uma gravação (um jogo, uma tela): cobre a fala em sequência, sem a IA escolher um momento para ela. */
export const GRAVACAO_S = 25
/** O máximo de mídias que a IA põe num vídeo, uma a uma. */
export const MAX_CURTAS = 60

export interface Reparte {
  /** Tocam em sequência, cobrindo a fala. */
  longas: MidiaDela[]
  /** A IA escolhe o momento de cada uma. */
  curtas: MidiaDela[]
}
/** As que entram num vídeo de `dur` segundos. Com mídias demais, ficam as que têm a ver com o que é dito (pelo nome) e, das outras, algumas. */
export function repartir(midias: MidiaDela[], o: { cobrir: boolean; dur: number; vertical: boolean; fala?: string }): Reparte {
  const longas = o.cobrir ? midias.filter((m) => m.video && m.dur >= GRAVACAO_S) : []
  // (uma a cada tantos segundos: coladas, quando são elas que cobrem o vídeo; espalhadas, no resto)
  const cada = longas.length ? 12 : o.cobrir || o.vertical ? 5 : 8
  const cabem = Math.max(2, Math.min(MAX_CURTAS, Math.round(o.dur / cada)))
  return { longas, curtas: maisLigadas(midias.filter((m) => !longas.includes(m)), cabem, o.fala ?? '') }
}

/** Palavras que qualquer arquivo tem no nome: não dizem o que ele mostra. */
const GENERICAS = new Set('video videos imagem imagens image foto fotos photo captura tela screenshot screen whatsapp movie clipe clip arquivo gravacao record recording editado final novo nova copia'.split(' '))
const palavras = (s: string) => new Set((s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((p) => !GENERICAS.has(p)))
/** n itens da lista, espalhados do começo ao fim. */
export const espalhar = <T,>(xs: T[], n: number): T[] => (xs.length <= n ? xs : Array.from({ length: Math.max(0, n) }, (_, i) => xs[Math.floor(((i + 0.5) * xs.length) / n)]))
function maisLigadas(xs: MidiaDela[], n: number, fala: string): MidiaDela[] {
  if (xs.length <= n) return xs
  const ditas = palavras(fala)
  const pontos = new Map(xs.map((m) => [m, [...palavras(m.nome.replace(/\.[^.]+$/, ''))].filter((p) => ditas.has(p)).length]))
  const ligadas = xs.filter((m) => pontos.get(m)).sort((a, b) => pontos.get(b)! - pontos.get(a)!).slice(0, n)
  const ficam = new Set([...ligadas, ...espalhar(xs.filter((m) => !ligadas.includes(m)), n - ligadas.length)])
  return xs.filter((m) => ficam.has(m))
}

// ---------- onde cada uma toca ----------

/** Um pedaço de mídia no vídeo. entra/sai = nesta ponta aparece quem fala (a mídia entra ou sai com a dissolução). */
export interface Peca {
  id: string
  a: number
  b: number
  /** De onde o vídeo dela começa a tocar. */
  mi: number
  entra: boolean
  sai: boolean
}
type Bruta = Pick<Peca, 'id' | 'a' | 'b'>

/** Quem fala fica sozinho na tela neste tanto do começo e do fim. */
const COMECO_S = 5
const FIM_S = 4
/** O menor pedaço de mídia e o menor respiro com quem fala: menos que isso, pisca. */
const MIN_PECA = 1.5
const RESPIRO = 1.4
/** Quanto uma imagem fica na tela: cobrindo a fala e no meio de uma gravação. */
const IMAGEM_COBRE = 6
const IMAGEM_CORTA = 5
/** As gravações não dão para tudo: elas entram em pedaços deste tamanho, espalhados. */
const PEDACO_S = 14
/** Uma gravação longa fica dividida em blocos de cerca disto, um por fala: a pessoa tira ou troca um sem mexer nos outros. */
const BLOCO_S = 24
const EPS = 0.02
const soma = (xs: Trecho[]) => xs.reduce((s, [a, b]) => s + b - a, 0)
const r3 = (x: number) => Math.round(x * 1000) / 1000

/** Onde as mídias podem ficar: depois do começo e antes do fim, de preferência na virada de uma fala. */
export function janelaLivre(falas: Trecho[]): Trecho {
  if (!falas.length) return [0, 0]
  const a = falas[0][0]
  const b = falas[falas.length - 1][1]
  const comeco = a + Math.min(COMECO_S, (b - a) * 0.15)
  const fim = b - Math.min(FIM_S, (b - a) * 0.12)
  const viradas = falas.map((f) => f[0])
  const ini = viradas.find((x) => x >= comeco && x <= comeco + 6) ?? comeco
  const ate = viradas.findLast((x) => x <= fim && x >= fim - 6) ?? fim
  return ate - ini > MIN_PECA ? [ini, ate] : [comeco, fim]
}
/** Os trechos sem o que já está tomado (os pequenos demais não contam). */
function tirar(trechos: Trecho[], tomados: Trecho[]): Trecho[] {
  let out = trechos
  for (const [x, y] of tomados) out = out.flatMap(([a, b]): Trecho[] => (y <= a || x >= b ? [[a, b]] : [[a, Math.max(a, x)], [Math.min(b, y), b]]))
  return out.filter(([a, b]) => b - a >= MIN_PECA)
}

/** As curtas, cada uma no momento dela (sem um, espalhadas) e, se são elas que cobrem o vídeo, até a próxima entrar. */
function nosMomentos(curtas: MidiaDela[], momentos: Record<string, number>, livre: Trecho[], comGravacao: boolean): Bruta[] {
  const [ini, fim] = [livre[0][0], livre[livre.length - 1][1]]
  const fila = curtas.map((m, i) => ({ m, em: momentos[m.id] ?? ini + ((i + 0.5) / curtas.length) * (fim - ini) })).sort((p, q) => p.em - q.em)
  // (as últimas não podem ficar sem lugar no fim do vídeo)
  for (let i = fila.length - 1, max = fim - MIN_PECA * 1.4; i >= 0; i--, max -= MIN_PECA * 1.4) fila[i].em = Math.max(ini, Math.min(fila[i].em, max))
  const out: Bruta[] = []
  let t = ini
  fila.forEach(({ m, em }, i) => {
    const x = Math.max(t, em)
    const onde = livre.find(([, b]) => x < b - MIN_PECA + EPS)
    if (!onde) return
    const a = Math.max(onde[0], x)
    const fica = m.video ? m.dur : comGravacao ? IMAGEM_CORTA : IMAGEM_COBRE
    const b = Math.min(onde[1], a + fica, Math.max(a + MIN_PECA, fila[i + 1]?.em ?? Infinity))
    if (b - a < Math.min(MIN_PECA, fica) - EPS) return
    out.push({ id: m.id, a, b })
    t = b
  })
  return out
}

/** As gravações nos trechos livres: em sequência, cada uma com a parte dela; se não dão para tudo, em pedaços espalhados. */
function emSequencia(longas: MidiaDela[], livre: Trecho[], viradas: number[]): Bruta[] {
  const total = soma(livre)
  const tem = longas.reduce((s, m) => s + m.dur, 0)
  if (!longas.length || total < MIN_PECA) return []
  const out: Bruta[] = []
  if (tem >= total * 0.97) {
    let k = 0
    let usado = 0
    for (const [s, e] of livre) {
      let t = s
      while (e - t > EPS && k < longas.length) {
        const m = longas[k]
        const max = Math.min(e, t + m.dur - usado)
        // (a última fica com o que sobrar)
        const vez = k < longas.length - 1 ? Math.min(max, t + Math.max(0, (m.dur * total) / tem - usado)) : max
        // a próxima entra na virada de uma fala, e nunca por um instante só
        const virada = vez < max ? viradas.filter((x) => x > t + 3 && x <= max && Math.abs(x - vez) < 4).sort((x, y) => Math.abs(x - vez) - Math.abs(y - vez))[0] : undefined
        let b = e - (virada ?? vez) < 3 ? max : (virada ?? vez)
        if (b - t < MIN_PECA) b = t
        else out.push({ id: m.id, a: t, b })
        usado += b - t
        const acabou = b < e - EPS || usado >= m.dur - EPS
        t = b
        if (acabou) {
          k++
          usado = 0
        }
      }
    }
    return out
  }
  const pedacos = longas.flatMap((m) => {
    const n = Math.max(1, Math.round(m.dur / PEDACO_S))
    return Array.from({ length: n }, () => ({ id: m.id, d: m.dur / n }))
  })
  // (o respiro depois de cada pedaço; pequeno demais, ele fica todo no fim)
  const g = (total - tem) / pedacos.length
  const vao = g < RESPIRO ? 0 : g
  let x = 0
  for (const { id, d } of pedacos) {
    // no "tempo livre" (os trechos emendados), a partir da fala que começa por ali
    const real = reais(livre, x, x + EPS)[0]?.[0] ?? 0
    const virada = viradas.find((v) => v >= real && v <= real + vao - RESPIRO)
    const anda = virada == null ? 0 : virada - real
    for (const [a, b] of reais(livre, x + anda, x + anda + d)) if (b - a >= 1) out.push({ id, a, b })
    x += d + vao
  }
  return out
}
/** O pedaço [x, y] do tempo livre, em segundos do vídeo. */
function reais(livre: Trecho[], x: number, y: number): Trecho[] {
  const out: Trecho[] = []
  let acc = 0
  for (const [a, b] of livre) {
    const de = Math.max(x, acc)
    const ate = Math.min(y, acc + b - a)
    if (ate > de) out.push([a + de - acc, a + ate - acc])
    acc += b - a
  }
  return out
}

/** Um bloco longo em blocos menores, divididos no começo das falas (o vídeo continua de um para o outro). */
function emBlocos(p: Bruta, viradas: number[]): Bruta[] {
  const out: Bruta[] = []
  let a = p.a
  while (p.b - a > BLOCO_S * 1.5) {
    const alvo = a + BLOCO_S
    const c = viradas.filter((x) => x >= a + 10 && x <= p.b - 8).sort((x, y) => Math.abs(x - alvo) - Math.abs(y - alvo))[0]
    if (c == null) break
    out.push({ ...p, a, b: c })
    a = c
  }
  return [...out, { ...p, a }]
}

export interface OndeCobre extends Reparte {
  /** O momento que a IA escolheu para cada uma das curtas (id → segundo). */
  momentos: Record<string, number>
  /** As falas do vídeo editado, em ordem. */
  falas: Trecho[]
  /** O que já está tomado: a abertura, o encerramento e as mídias que já estavam no vídeo. */
  ocupados: Trecho[]
  /** Os cortes do vídeo (cortesEditados). */
  cortes: number[]
}
export function cobrir({ longas, curtas, momentos, falas, ocupados, cortes }: OndeCobre): Peca[] {
  const livre = tirar([janelaLivre(falas)], ocupados)
  if (!livre.length) return []
  const viradas = falas.map((f) => f[0])
  const pontas = nosMomentos(curtas, momentos, livre, !!longas.length)
  const pecas = [...pontas, ...emSequencia(longas, tirar(livre, pontas.map((p) => [p.a, p.b])), viradas)].sort((p, q) => p.a - q.a)
  // quanto cada vídeo ainda tem para mostrar (uma imagem estica)
  const resta = new Map([...longas, ...curtas].map((m) => [m.id, m.video ? m.dur : Infinity]))
  for (const p of pecas) resta.set(p.id, resta.get(p.id)! - (p.b - p.a))
  const usa = (p: Bruta, s: number) => {
    if (resta.get(p.id)! < s - EPS) return false
    resta.set(p.id, resta.get(p.id)! - s)
    return true
  }
  /** Até onde a peça pode ir sem passar por cima de nada. */
  const limite = (i: number) => Math.min(livre.find(([a, b]) => pecas[i].a >= a - EPS && pecas[i].a < b)?.[1] ?? pecas[i].b, pecas[i + 1]?.a ?? Infinity)
  // quem fala não aparece só por um instante entre duas mídias
  pecas.forEach((p, i) => {
    const q = pecas[i + 1]
    const vao = q ? q.a - p.b : 0
    if (!q || vao <= EPS || vao >= RESPIRO || limite(i) < q.a - EPS) return
    if (usa(p, vao)) p.b = q.a
    else if (usa(q, vao)) q.a = p.b
  })
  const encosta = (x: number) => ocupados.some(([a, b]) => Math.abs(b - x) < EPS || Math.abs(a - x) < EPS)
  const com = pecas.map((p, i) => ({
    ...p,
    entra: !(pecas[i - 1] && p.a - pecas[i - 1].b < EPS) && !encosta(p.a),
    sai: !(pecas[i + 1] && pecas[i + 1].a - p.b < EPS) && !encosta(p.b),
  }))
  // onde aparece quem fala, a troca fica longe dos cortes dele: dois seguidos cansam quem assiste
  const perto = (t: number) => cortes.find((c) => Math.abs(c - t) < PERTO_CORTE)
  com.forEach((p, i) => {
    if (p.entra) {
      let a = p.a
      for (let k = 0, c = perto(a); k < 4 && c != null; k++, c = perto(a)) a = c + FOLGA_CORTE
      if (p.b - a >= MIN_PECA) p.a = a
    }
    const c = p.sai ? perto(p.b) : undefined
    if (c == null) return
    const depois = c + FOLGA_CORTE
    const q = pecas[i + 1]
    if (depois <= limite(i) + EPS && (!q || q.a - depois >= RESPIRO) && perto(depois) == null && usa(p, depois - p.b)) p.b = depois
    else if (c - FOLGA_CORTE - p.a >= MIN_PECA) p.b = c - FOLGA_CORTE
  })
  const tocou = new Map<string, number>()
  return com.flatMap((p) =>
    emBlocos(p, viradas).map((q, k, blocos) => {
      const mi = tocou.get(q.id) ?? 0
      tocou.set(q.id, mi + q.b - q.a)
      return { id: q.id, a: r3(q.a), b: r3(q.b), mi: r3(mi), entra: p.entra && !k, sai: p.sai && k === blocos.length - 1 }
    }),
  )
}
