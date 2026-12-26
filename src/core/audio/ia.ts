// O que a IA põe no lugar do som original, antes da cadeia: a voz separada (ElevenLabs, src/editor/vozIA.ts), só onde a
// pessoa ligou ("Separar a voz" no vídeo todo ou num trecho), e as palavras regravadas ("Corrigir palavra",
// src/editor/palavraIA.ts). Vale igual na prévia, no volume final, no MP4 e no WAV.

/** Um pedaço de voz da IA: começa em `s` (tempo T, o das gravações), mono, na taxa de quem usa. */
export interface PedacoIA {
  s: number
  x: Float32Array
  /** Só para a prévia: a cópia menor (`menor`) do som gravado ali, para achar o ponto exato. */
  ref?: Float32Array
}
/** Uma palavra regravada: entra inteira no lugar do som de [s, s + x.length / taxa). */
export interface Remendo {
  id: string
  /** Tempo T. */
  s: number
  x: Float32Array
  /** O ruído de fundo da gravação, embaixo dela (com a voz separada pela IA ele sai). */
  fundo: Float32Array
  /** Quanto dura a passagem em cada ponta (s). */
  entra: number
  sai: number
  /** Quanto vai para cada lado (a voz gravada num canal só continua nele). */
  l: number
  r: number
  /** Só para a prévia: o som original dali, a partir de `refS` (tempo T), para achar o ponto exato. */
  ref?: Float32Array
  refS?: number
}
export interface VozIA {
  sr: number
  pedacos: PedacoIA[]
  /** Onde a voz da IA vale (tempo T); fora daqui fica o som original. */
  faixas: [number, number][]
  /** Quanto dela entra, de 0 a 1 (sem valor, toda). */
  forca?: number
  /** As palavras regravadas, na ordem em que foram feitas (a mais nova vale por cima). */
  remendos?: Remendo[]
}
/** Há algo da IA para pôr no som. */
export const temIA = (v: VozIA | null | undefined): v is VozIA => !!v && ((v.pedacos.length > 0 && v.faixas.length > 0) || !!v.remendos?.length)

/** Passagem do som original para o da IA (s): sem estalo nas bordas. */
export const TRANSICAO = 0.012

/** Tudo (o vídeo inteiro). */
export const SEMPRE: [number, number][] = [[-1e9, 1e9]]

/** Peso da voz da IA no tempo t: 0 fora, 1 dentro, subindo e descendo nas bordas. `dica` guarda a última posição achada. */
function peso(faixas: [number, number][], t: number, dica: { i: number }): number {
  let i = dica.i
  if (i >= faixas.length || faixas[i][0] > t) i = 0
  while (i < faixas.length && faixas[i][1] <= t) i++
  dica.i = i
  const f = faixas[i]
  if (!f || f[0] > t) return 0
  return Math.min(1, (t - f[0]) / TRANSICAO, (f[1] - t) / TRANSICAO)
}

/** O pedaço que tem o tempo t (os pedaços estão em ordem e não se cruzam). */
function pedacoEm(ps: PedacoIA[], sr: number, t: number, dica: { i: number }): number {
  let i = dica.i
  const fim = (p: PedacoIA) => p.s + p.x.length / sr
  if (i >= ps.length || ps[i].s > t) i = 0
  while (i < ps.length && fim(ps[i]) <= t) i++
  dica.i = i
  return i < ps.length && ps[i].s <= t ? i : -1
}

export interface CursorIA {
  f: { i: number }
  p: { i: number }
  r: { i: number }
  /** O passa-altas da mistura: o que entrou e o que saiu, de cada lado. */
  h: Float64Array
}
export const cursorIA = (): CursorIA => ({ f: { i: 0 }, p: { i: 0 }, r: { i: 0 }, h: new Float64Array(4) })

/**
 * Troca o som das amostras [de, ate) pela voz da IA onde ela vale. `tempo(i)` = tempo T da amostra i.
 * Escreve em l e r (podem ser o mesmo array).
 */
export function aplicarIA(v: VozIA, l: Float32Array, r: Float32Array, de: number, ate: number, tempo: (i: number) => number, c: CursorIA) {
  separada(v, l, r, de, ate, tempo, c)
  for (const x of v.remendos ?? []) remendar(v, x, l, r, de, ate, tempo, c)
}
/** As amostras [de, ate) com a palavra regravada no lugar. */
export function remendar(v: Pick<VozIA, 'sr' | 'pedacos' | 'faixas' | 'forca'>, m: Remendo, l: Float32Array, r: Float32Array, de: number, ate: number, tempo: (i: number) => number, c: CursorIA) {
  const { sr } = v
  const n = m.x.length
  const fim = m.s + n / sr
  // (o som chega em blocos curtos e em ordem: a maioria deles está longe daqui)
  if (ate <= de) return
  const t0 = tempo(de)
  const t1 = tempo(ate - 1)
  if (t1 >= t0 && t1 - t0 < (ate - de) / sr + 0.001 && (t1 < m.s || t0 >= fim)) return
  for (let i = de; i < ate; i++) {
    const t = tempo(i)
    if (t < m.s || t >= fim) continue
    const pos = (t - m.s) * sr
    const j = Math.min(n - 1, Math.floor(pos + 1e-4))
    const fr = Math.max(0, pos - j)
    const k = j + 1 < n ? j + 1 : j
    // com a voz separada, o som em volta não tem mais o ruído da gravação
    const limpo = v.pedacos.length && v.faixas.length ? (v.forca ?? 1) * peso(v.faixas, t, c.r) : 0
    const som = m.x[j] + (m.x[k] - m.x[j]) * fr + (m.fundo[j] + (m.fundo[k] - m.fundo[j]) * fr) * (1 - limpo)
    const w = Math.max(0, Math.min(1, (t - m.s) / m.entra, (fim - t) / m.sai))
    // (um canal só: os dois lados são o mesmo vetor)
    if (l === r) l[i] = l[i] * (1 - w) + ((som * (m.l + m.r)) / 2) * w
    else {
      l[i] = l[i] * (1 - w) + som * m.l * w
      r[i] = r[i] * (1 - w) + som * m.r * w
    }
  }
}
/** Acima disto (Hz) a ElevenLabs recria a voz: ela soa igual, mas a onda não anda junto com a da gravação. */
const RECRIADA = 900
function separada(v: VozIA, l: Float32Array, r: Float32Array, de: number, ate: number, tempo: (i: number) => number, c: CursorIA) {
  if (!v.pedacos.length || !v.faixas.length) return
  const { sr, forca = 1 } = v
  if (forca <= 0) return
  // Só parte dela: nos graves as duas vozes se somam por inteiro; dali para cima uma apaga um pouco da outra, e meio a meio a
  // voz perderia 3 dB (soa abafada). O que falta volta por um passa-altas.
  const fo = Math.sqrt(1 - forca) - (1 - forca)
  const fi = Math.sqrt(forca) - forca
  const a = 1 / (1 + (2 * Math.PI * Math.min(RECRIADA, sr / 4)) / sr)
  const { h } = c
  for (let i = de; i < ate; i++) {
    const t = tempo(i)
    const wf = peso(v.faixas, t, c.f)
    const k = wf > 0 ? pedacoEm(v.pedacos, sr, t, c.p) : -1
    const p = k < 0 ? null : v.pedacos[k]
    const pos = p ? (t - p.s) * sr : -1
    const j = Math.floor(pos)
    const borda = p && j >= 0 && j < p.x.length ? wf * Math.min(1, (t - p.s) / TRANSICAO, (p.s + p.x.length / sr - t) / TRANSICAO) : 0
    if (!p || borda <= 0) {
      h[0] = h[1] = h[2] = h[3] = 0
      continue
    }
    const ia = p.x[j] + (j + 1 < p.x.length ? (p.x[j + 1] - p.x[j]) * (pos - j) : 0)
    const w = forca * borda
    const ol = l[i]
    const or = r[i]
    l[i] = ol * (1 - w) + ia * w
    // (um canal só: os dois lados são o mesmo vetor)
    if (l !== r) r[i] = or * (1 - w) + ia * w
    if (forca >= 1) continue
    const xl = borda * (fo * ol + fi * ia)
    h[1] = a * (h[1] + xl - h[0])
    h[0] = xl
    l[i] += h[1]
    if (l === r) continue
    const xr = borda * (fo * or + fi * ia)
    h[3] = a * (h[3] + xr - h[2])
    h[2] = xr
    r[i] += h[3]
  }
}

/** Quanto do som gravado continua no tempo t: 1 onde a IA não põe nada, 0 onde ela toma o lugar dele. */
export function sobraGravado(v: VozIA, regravadas: Remendo[], t: number, c: CursorIA): number {
  const { sr, forca = 1 } = v
  let b = 1
  const wf = v.pedacos.length ? peso(v.faixas, t, c.f) : 0
  const p = wf > 0 ? v.pedacos[pedacoEm(v.pedacos, sr, t, c.p)] : undefined
  if (p) b -= forca * wf * Math.max(0, Math.min(1, (t - p.s) / TRANSICAO, (p.s + p.x.length / sr - t) / TRANSICAO))
  for (const m of regravadas) b *= 1 - Math.max(0, Math.min(1, (t - m.s) / m.entra, (m.s + m.x.length / sr - t) / m.sai))
  return b
}

/** Quantas amostras viram uma na cópia menor. */
export const PASSO = 8
/** A cópia menor de um som: `k` amostras a partir de `a`, uma a cada 8, para comparar depressa. */
export function menor(y: Float32Array, a = 0, k = Math.floor((y.length - a) / PASSO) - 1): Float32Array {
  const o = new Float32Array(Math.max(0, k))
  // (cada ponto soma também metade do seguinte: sem isto, meio passo de diferença já derruba a comparação dos agudos)
  for (let i = 0; i < k; i++) {
    let s = 0
    for (let j = 0; j < 2 * PASSO; j++) s += y[a + i * PASSO + j]
    o[i] = s / 2
  }
  return o
}
/** Quanto `a` se parece com cada trecho de `b`, de −1 a 1 (null: `a` é silêncio). */
function semelhanca(a: Float32Array, b: Float32Array): Float32Array | null {
  const n = a.length
  let ea = 0
  for (let i = 0; i < n; i++) ea += a[i] * a[i]
  if (ea / n < 1e-5) return null
  let eb = 0
  for (let i = 0; i < n; i++) eb += b[i] * b[i]
  const cs = new Float32Array(b.length - n + 1)
  for (let k = 0; k < cs.length; k++) {
    if (k) eb += b[k + n - 1] * b[k + n - 1] - b[k - 1] * b[k - 1]
    let s = 0
    for (let i = 0; i < n; i++) s += a[i] * b[k + i]
    cs[k] = s / Math.sqrt(ea * Math.max(eb, 1e-9))
  }
  return cs
}
/** A altura da curva entre um ponto e outro: o ponto certo quase nunca cai em cima de um deles. */
const topo = (e: number, c: number, d: number) => (e + d < 2 * c ? c + ((e - d) * (e - d)) / (8 * (2 * c - e - d)) : c)

/**
 * Prévia: onde o som que está chegando (`x`) fica dentro de `ref` (o mesmo som, tirado do arquivo). O relógio do vídeo só dá
 * uma ideia (`esperado`, em amostras), e uma palavra trocada alguns milésimos fora do lugar repete ou engole som. Devolve
 * quantas amostras somar ao esperado; null = não deu para saber (silêncio, ou o som não é este).
 */
export function ondeEsta(ref: Float32Array, x: Float32Array, esperado: number, folga: number): number | null {
  const a = menor(x)
  const de = Math.max(0, Math.round(esperado - folga))
  const b = menor(ref.subarray(0, Math.max(0, Math.round(esperado + folga) + x.length)), de)
  if (b.length < a.length) return null
  // primeiro na taxa 8 vezes menor, depois amostra por amostra em volta dos melhores pontos (a voz quase se repete a cada
  // vibração: na taxa menor, a vizinha às vezes parece melhor que o ponto certo)
  const cs = semelhanca(a, b)
  if (!cs) return null
  let melhor = cs.reduce((p, q) => Math.max(p, q), 0)
  const piso = Math.max(0.7, melhor - 0.15)
  const pontos: { k: number; alto: number }[] = []
  for (let k = 0; k < cs.length; k++) {
    const c = cs[k]
    const e = k ? cs[k - 1] : c
    const d = k + 1 < cs.length ? cs[k + 1] : c
    if (c > piso && c >= e && c >= d) pontos.push({ k, alto: topo(e, c, d) })
  }
  pontos.sort((p, q) => q.alto - p.alto)
  let ex = 1e-9
  for (let i = 0; i < x.length; i += 3) ex += x[i] * x[i]
  melhor = 0.8
  let fino: number | null = null
  for (const p of pontos.slice(0, 5)) {
    const meio = de + p.k * PASSO
    for (let k = Math.max(0, meio - PASSO); k <= Math.min(ref.length - x.length, meio + PASSO); k++) {
      let s = 0
      let er = 1e-9
      for (let i = 0; i < x.length; i += 3) {
        const v = ref[k + i]
        s += x[i] * v
        er += v * v
      }
      const c = s / Math.sqrt(ex * er)
      if (c > melhor) {
        melhor = c
        fino = k
      }
    }
  }
  return fino == null ? null : fino - esperado
}
/**
 * O mesmo só com a cópia menor da gravação (`ref`), para a voz separada, que pode durar o vídeo todo. Devolve quantas amostras
 * somar (com fração: o erro fica em centésimos de milésimo) e o quanto os dois sons se parecem; null = silêncio.
 */
export function ondeEstaMenor(ref: Float32Array, x: Float32Array, esperado: number, folga: number): { d: number; igual: number } | null {
  const a = menor(x)
  const de = Math.max(0, Math.round((esperado - folga) / PASSO))
  const b = ref.subarray(de, Math.max(de, Math.round((esperado + folga) / PASSO) + a.length + 1))
  const cs = b.length > a.length ? semelhanca(a, b) : null
  if (!cs) return null
  let igual = 0
  let onde = 0
  for (let k = 1; k + 1 < cs.length; k++) {
    const [e, c, d] = [cs[k - 1], cs[k], cs[k + 1]]
    if (c < e || c < d || topo(e, c, d) <= igual) continue
    igual = topo(e, c, d)
    onde = k + (e + d < 2 * c ? (d - e) / (2 * (2 * c - e - d)) : 0)
  }
  return { d: (de + onde) * PASSO - esperado, igual }
}

/** Onde a voz da IA vale: no vídeo todo ou só nos trechos marcados com IA. */
export function faixasIA(todo: boolean, trechos: { t: [number, number][]; ia?: boolean }[]): [number, number][] {
  if (todo) return SEMPRE
  const fs = trechos.filter((t) => t.ia).flatMap((t) => t.t)
  return juntar(fs)
}

/** Junta intervalos que se tocam ou se cruzam (em ordem). */
export function juntar(fs: [number, number][], folga = 0): [number, number][] {
  const o = fs.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])
  const out: [number, number][] = []
  for (const [a, b] of o) {
    const u = out[out.length - 1]
    if (u && a <= u[1] + folga) u[1] = Math.max(u[1], b)
    else out.push([a, b])
  }
  return out
}

/** O que falta cobrir: `quer` menos `tem` (intervalos em ordem). */
export function faltando(quer: [number, number][], tem: [number, number][]): [number, number][] {
  const out: [number, number][] = []
  for (const [a0, b] of juntar(quer)) {
    let a = a0
    for (const [x, y] of juntar(tem)) {
      if (y <= a || x >= b) continue
      if (x > a) out.push([a, x])
      a = Math.max(a, y)
      if (a >= b) break
    }
    if (a < b) out.push([a, b])
  }
  return out.filter(([a, b]) => b - a > 0.05)
}

/** Um pedido de voz separada: pedaços da gravação, colados um no outro. */
export interface PedidoVoz {
  /** De qual intervalo é cada pedaço, o que ler da gravação (tempo T) e onde ele começa no pedido (s). */
  partes: { iv: number; a: number; b: number; o: number }[]
  /** Quanto dura (s): é o que se paga. */
  dur: number
}
/** A ElevenLabs recusa pedidos com menos de 4,6 s. */
const MENOR_PEDIDO = 5
/** Silêncio no fim do pedido (s): a resposta volta um pouco mais curta, e assim não falta voz. */
const SOBRA = 0.1
/** As pontas de cada pedaço sobem e descem neste tempo (s): coladas de uma vez, estalariam. Menor que TRANSICAO: nelas ainda toca o original. */
const PONTA = 0.008

/**
 * Os pedidos que cobrem os intervalos (tempo T), com até `maior` segundos cada. Os curtos vão juntos: são menos pedidos, e
 * nenhum fica abaixo do mínimo. O comprido é dividido, e os pedaços dele se cruzam (`cruza` para cada lado) para a emenda.
 * `limites`: até onde a gravação de cada intervalo vai.
 */
export function pedidosVoz(quer: [number, number][], limites: [number, number][], maior: number, cruza: number): PedidoVoz[] {
  const out: PedidoVoz[] = []
  const por = (p: PedidoVoz, iv: number, a: number, b: number) => {
    p.partes.push({ iv, a, b, o: p.dur })
    p.dur += b - a
  }
  quer.forEach(([a, b], iv) => {
    const n = Math.max(1, Math.ceil((b - a) / maior))
    const passo = (b - a) / n
    for (let k = 0; k < n; k++) {
      const x = Math.max(a, a + k * passo - (k ? cruza : 0))
      const y = Math.min(b, a + (k + 1) * passo + (k < n - 1 ? cruza : 0))
      let u = out[out.length - 1]
      if (!u || u.dur + y - x > maior + 2 * cruza) out.push((u = { partes: [], dur: 0 }))
      por(u, iv, x, y)
    }
  })
  const fim = out[out.length - 1]
  if (fim?.dur < MENOR_PEDIDO) {
    if (out.length > 1) {
      // sobrou um resto: vai com o pedido de antes
      out.pop()
      for (const q of fim.partes) por(out[out.length - 1], q.iv, q.a, q.b)
    } else {
      // um pedido só, e curto: cada pedaço cresce dentro da gravação (com mais som em volta a IA separa melhor)
      const cada = (MENOR_PEDIDO - fim.dur) / fim.partes.length
      fim.dur = 0
      for (const q of fim.partes) {
        const antes = Math.max(0, q.a - limites[q.iv][0])
        const depois = Math.min(Math.max(0, limites[q.iv][1] - q.b), cada - Math.min(antes, cada / 2))
        q.a -= Math.min(antes, cada - depois)
        q.b += depois
        q.o = fim.dur
        fim.dur += q.b - q.a
      }
    }
  }
  // (se ainda faltar para o mínimo, o resto é silêncio)
  for (const p of out) p.dur = Math.max(p.dur + SOBRA, MENOR_PEDIDO)
  return out
}

/** O som de um pedido: cada pedaço no lugar dele, com as pontas suaves; o resto fica em silêncio. */
export function somDoPedido(p: PedidoVoz, sons: Float32Array[], sr: number): Float32Array {
  const x = new Float32Array(Math.round(p.dur * sr))
  const f = PONTA * sr
  p.partes.forEach((q, i) => {
    const y = sons[i]
    const o = Math.round(q.o * sr)
    for (let k = 0; k < y.length && o + k < x.length; k++) x[o + k] = y[k] * Math.min(1, (k + 0.5) / f, (y.length - k - 0.5) / f)
  })
  return x
}

/** Quanto dura a troca de uma resposta da IA pela outra (s). */
const EMENDA = 0.02
/**
 * O som do intervalo [a, b), com os pedaços dele. A IA recria a voz a cada pedido, e duas respostas juntas soam como duas
 * vozes: onde os pedaços se cruzam, a troca é rápida e no ponto mais quieto.
 */
export function emendarVoz([a, b]: [number, number], pedacos: PedacoIA[], sr: number): Float32Array {
  const out = new Float32Array(Math.round((b - a) * sr))
  const n = Math.round(EMENDA * sr)
  /** Até onde já há voz. */
  let fim = 0
  for (const { s, x } of [...pedacos].sort((p, q) => p.s - q.s)) {
    const o = Math.round((s - a) * sr)
    const ate = Math.min(out.length, o + x.length)
    let em = Math.max(0, o)
    const cruza = Math.min(fim, ate)
    if (cruza - em > n) {
      const q = (i: number) => out[i] * out[i] + x[i - o] * x[i - o]
      const de = em
      let e = 0
      for (let i = de; i < de + n; i++) e += q(i)
      let quieto = e
      for (let i = de + n; i < cruza; i++) {
        e += q(i) - q(i - n)
        if (e >= quieto) continue
        quieto = e
        em = i - n + 1
      }
    }
    for (let i = em; i < ate; i++) {
      const w = em < fim ? Math.min(1, (i - em + 0.5) / n) : 1
      out[i] = out[i] * (1 - w) + x[i - o] * w
    }
    fim = Math.max(fim, ate)
  }
  return out
}

/**
 * Por quanto multiplicar a voz da IA para ela ficar na altura da gravação (a ElevenLabs devolve cerca de 3 dB mais baixo, e um
 * trecho com ela daria um degrau). Compara os quadros em que a voz da IA é mais forte, descontando o ruído da gravação, que
 * aparece sozinho onde a IA não deixou nada.
 */
export function mesmaAltura(orig: Float32Array, ia: Float32Array, sr: number): number {
  const F = Math.round(sr * 0.02)
  const q: { o: number; v: number }[] = []
  for (let i = 0; i + F <= Math.min(orig.length, ia.length); i += F) {
    let o = 0
    let v = 0
    for (let k = i; k < i + F; k++) {
      o += orig[k] * orig[k]
      v += ia[k] * ia[k]
    }
    // (o silêncio posto no fim do pedido não conta)
    if (o > F * 1e-10) q.push({ o: o / F, v: v / F })
  }
  q.sort((a, b) => b.v - a.v)
  const fortes = q.slice(0, Math.ceil(q.length / 4))
  const meio = (xs: number[]) => xs.sort((a, b) => a - b)[xs.length >> 1] ?? 0
  const alto = meio(fortes.map((x) => x.v))
  if (fortes.length < 5 || alto < 1e-6) return 1
  const ruido = meio(q.filter((x) => x.v < alto * 1e-4).map((x) => x.o))
  const g = Math.sqrt(meio(fortes.map((x) => Math.max(x.o - ruido, x.o * 0.1) / x.v)))
  return Math.min(2.5, Math.max(0.7, g))
}

/**
 * Atraso da resposta da IA em relação ao que foi enviado (amostras; positivo = a IA chegou atrasada). Compara o
 * envelope dos dois num trecho com voz, numa taxa menor, e refina na taxa cheia.
 */
export function alinhar(orig: Float32Array, ia: Float32Array, sr: number, maxS = 0.15): number {
  const dec = Math.max(1, Math.round(sr / 4000))
  const env = (x: Float32Array) => {
    const n = Math.floor(x.length / dec)
    const o = new Float32Array(n)
    let m = 0
    for (let i = 0; i < n; i++) {
      let s = 0
      for (let k = 0; k < dec; k++) s += Math.abs(x[i * dec + k])
      o[i] = s / dec
      m += o[i]
    }
    // envelope (o timbre da IA muda a forma da onda, não onde a voz está), sem a média
    m /= n || 1
    for (let i = 0; i < n; i++) o[i] -= m
    return o
  }
  // a janela com mais som (até 6 s)
  const jan = Math.min(orig.length, ia.length, Math.round(sr * 6))
  let ini = 0
  if (orig.length > jan) {
    let melhor = -1
    const passo = Math.round(sr * 0.5)
    for (let a = 0; a + jan <= Math.min(orig.length, ia.length); a += passo) {
      let e = 0
      for (let i = a; i < a + jan; i += 16) e += orig[i] * orig[i]
      if (e > melhor) {
        melhor = e
        ini = a
      }
    }
  }
  const o = env(orig.subarray(ini, ini + jan))
  const y = env(ia.subarray(ini, Math.min(ia.length, ini + jan)))
  const L = Math.round((maxS * sr) / dec)
  const corr = (a: Float32Array, b: Float32Array, lag: number) => {
    let s = 0
    let na = 0
    let nb = 0
    for (let i = Math.max(0, -lag); i < a.length && i + lag < b.length; i++) {
      s += a[i] * b[i + lag]
      na += a[i] * a[i]
      nb += b[i + lag] * b[i + lag]
    }
    return na && nb ? s / Math.sqrt(na * nb) : 0
  }
  let best = 0
  let bv = -2
  for (let lag = -L; lag <= L; lag++) {
    const v = corr(o, y, lag)
    if (v > bv) {
      bv = v
      best = lag
    }
  }
  // refina na taxa cheia, em volta
  const a = orig.subarray(ini, ini + jan)
  const b = ia.subarray(0, Math.min(ia.length, ini + jan + Math.round(maxS * sr)))
  let fino = best * dec
  let fv = -2
  for (let lag = best * dec - dec; lag <= best * dec + dec; lag++) {
    let s = 0
    let na = 0
    let nb = 0
    for (let i = 0; i < a.length; i += 2) {
      const j = ini + i + lag
      if (j < 0 || j >= b.length) continue
      s += a[i] * b[j]
      na += a[i] * a[i]
      nb += b[j] * b[j]
    }
    const v = na && nb ? s / Math.sqrt(na * nb) : 0
    if (v > fv) {
      fv = v
      fino = lag
    }
  }
  return fino
}
