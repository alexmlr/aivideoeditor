// A voz separada pela IA (ElevenLabs, src/editor/vozIA.ts) entra no lugar do som original antes da cadeia, só onde a
// pessoa ligou ("Melhorar com IA" no vídeo todo ou num trecho). Vale igual na prévia, no volume final, no MP4 e no WAV.

/** Um pedaço de voz da IA: começa em `s` (tempo T, o das gravações), mono, na taxa de quem usa. */
export interface PedacoIA {
  s: number
  x: Float32Array
}
export interface VozIA {
  sr: number
  pedacos: PedacoIA[]
  /** Onde a voz da IA vale (tempo T); fora daqui fica o som original. */
  faixas: [number, number][]
}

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
}
export const cursorIA = (): CursorIA => ({ f: { i: 0 }, p: { i: 0 } })

/**
 * Troca o som das amostras [de, ate) pela voz da IA onde ela vale. `tempo(i)` = tempo T da amostra i.
 * Escreve em l e r (podem ser o mesmo array).
 */
export function aplicarIA(v: VozIA, l: Float32Array, r: Float32Array, de: number, ate: number, tempo: (i: number) => number, c: CursorIA) {
  if (!v.pedacos.length || !v.faixas.length) return
  const { sr } = v
  for (let i = de; i < ate; i++) {
    const t = tempo(i)
    const wf = peso(v.faixas, t, c.f)
    if (wf <= 0) continue
    const k = pedacoEm(v.pedacos, sr, t, c.p)
    if (k < 0) continue
    const p = v.pedacos[k]
    const pos = (t - p.s) * sr
    const j = Math.floor(pos)
    if (j < 0 || j >= p.x.length) continue
    const fr = pos - j
    const ia = p.x[j] + (j + 1 < p.x.length ? (p.x[j + 1] - p.x[j]) * fr : 0)
    const w = wf * Math.min(1, (t - p.s) / TRANSICAO, (p.s + p.x.length / sr - t) / TRANSICAO)
    if (w <= 0) continue
    if (l === r) l[i] = l[i] * (1 - w) + ia * w
    else {
      l[i] = l[i] * (1 - w) + ia * w
      r[i] = r[i] * (1 - w) + ia * w
    }
  }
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
