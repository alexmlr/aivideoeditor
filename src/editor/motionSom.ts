// Efeitos sonoros dos motions (motion_som.js do protótipo). Sintetizados com Web Audio, sem arquivos de som nem
// licença: whoosh/swish no movimento, pop/hit no "contato", tique em ênfases pequenas, ding/brilho para fechar.
// Tocam no preview quando o motion entra durante o play e ao clicar num template. (No export, o mesmo gerador vai
// gravar um WAV por motion, numa faixa de áudio própria do XML.)
import type { Campos, Motion, TplId } from '../core/motion'
import { moHl, moItens, moMed, moTwT } from './motionDesenho'

type Ctx = BaseAudioContext
interface Opcoes {
  dur?: number
  alto?: boolean
  off?: number
  pan0?: number
  pan1?: number
  tom?: number
  var?: number
}
type Gerador = (ctx: Ctx, out: AudioNode, t: number, v: number, o: Opcoes) => void

const ruidos = new WeakMap<Ctx, AudioBuffer>()
function moRuido(ctx: Ctx) {
  let b = ruidos.get(ctx)
  if (b) return b
  const n = ctx.sampleRate * 2
  b = ctx.createBuffer(1, n, ctx.sampleRate)
  const d = b.getChannelData(0)
  let s = 22222
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    d[i] = s / 2147483648 - 1
  }
  ruidos.set(ctx, b)
  return b
}
function moFonteRuido(ctx: Ctx, t: number, dur: number, off?: number) {
  const s = ctx.createBufferSource()
  s.buffer = moRuido(ctx)
  s.start(t, off || 0, dur)
  return s
}
function moEnvelope(ctx: Ctx, t: number, ataque: number, pico: number, queda: number) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, pico), t + ataque)
  g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + queda)
  return g
}
function moPan(ctx: Ctx, a: number, b: number | null | undefined, t: number, d: number) {
  const p = ctx.createStereoPanner()
  p.pan.setValueAtTime(a, t)
  if (b != null && b !== a) p.pan.linearRampToValueAtTime(b, t + d)
  return p
}
function moOsc(ctx: Ctx, tipo: OscillatorType, f0: number, f1: number, t: number, d: number) {
  const o = ctx.createOscillator()
  o.type = tipo
  o.frequency.setValueAtTime(f0, t)
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d)
  o.start(t)
  o.stop(t + d + 0.05)
  return o
}

const GER: Record<string, Gerador> = {
  // ar passando: ruído num filtro passa-faixa que sobe e desce, atravessando da esquerda para a direita
  whoosh(ctx, out, t, v, o) {
    const d = o.dur || 0.45
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 1.1
    f.frequency.setValueAtTime(350, t)
    f.frequency.exponentialRampToValueAtTime(o.alto ? 3800 : 2400, t + d * 0.62)
    f.frequency.exponentialRampToValueAtTime(800, t + d)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + d * 0.6)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    moFonteRuido(ctx, t, d + 0.05, o.off || 0.3)
      .connect(f)
      .connect(g)
      .connect(moPan(ctx, o.pan0 != null ? o.pan0 : -0.55, o.pan1 != null ? o.pan1 : 0.55, t, d))
      .connect(out)
  },
  // whoosh curto e agudo
  swish(ctx, out, t, v, o) {
    const d = o.dur || 0.2
    const f = ctx.createBiquadFilter()
    f.type = 'highpass'
    f.frequency.setValueAtTime(1500, t)
    f.frequency.exponentialRampToValueAtTime(4200, t + d)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + d * 0.4)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    moFonteRuido(ctx, t, d + 0.05, o.off || 0.9)
      .connect(f)
      .connect(g)
      .connect(moPan(ctx, o.pan0 || 0, o.pan1 != null ? o.pan1 : o.pan0 || 0, t, d))
      .connect(out)
  },
  // bolha estourando: senoide que cai rápido de tom + clique
  pop(ctx, out, t, v, o) {
    const k = o.tom || 1
    const g = moEnvelope(ctx, t, 0.004, v, 0.13)
    moOsc(ctx, 'sine', 760 * k, 230 * k, t, 0.1).connect(g).connect(moPan(ctx, o.pan0 || 0, null, t, 0)).connect(out)
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 3200
    f.Q.value = 2
    moFonteRuido(ctx, t, 0.02, 0.5).connect(f).connect(moEnvelope(ctx, t, 0.002, v * 0.35, 0.015)).connect(out)
  },
  // tique curtinho
  tick(ctx, out, t, v, o) {
    const k = o.tom || 1
    moOsc(ctx, 'triangle', 2300 * k, 1900 * k, t, 0.04).connect(moEnvelope(ctx, t, 0.002, v, 0.045)).connect(moPan(ctx, o.pan0 || 0, null, t, 0)).connect(out)
  },
  // tecla de máquina de escrever: estalo de ruído + batida grave; o.var muda um pouco o timbre de cada tecla
  tecla(ctx, out, t, v, o) {
    const x = o.var || 0
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 1700 + ((x * 7919) % 9) * 120
    f.Q.value = 2.5
    moFonteRuido(ctx, t, 0.04, (x % 17) * 0.05).connect(f).connect(moEnvelope(ctx, t, 0.001, v, 0.035)).connect(out)
    moOsc(ctx, 'sine', 190, 90, t, 0.05).connect(moEnvelope(ctx, t, 0.002, v * 0.55, 0.05)).connect(out)
  },
  // sino: parciais inarmônicas com quedas diferentes
  ding(ctx, out, t, v, o) {
    const b = 1568 * (o.tom || 1)
    for (const [r, a, q] of [
      [1, 1, 1.2],
      [2.76, 0.32, 0.55],
      [5.4, 0.12, 0.28],
    ])
      moOsc(ctx, 'sine', b * r, 0, t, q + 0.1).connect(moEnvelope(ctx, t, 0.004, v * a, q)).connect(out)
  },
  // brilho: arpejo rápido de sininhos agudos
  brilho(ctx, out, t, v, o) {
    ;[1046.5, 1318.5, 1568, 2093].forEach((fr, i) => {
      const ti = t + i * 0.06
      moOsc(ctx, 'sine', fr * (o.tom || 1), 0, ti, 0.6)
        .connect(moEnvelope(ctx, ti, 0.004, v * 0.5, 0.5))
        .connect(moPan(ctx, i % 2 ? 0.35 : -0.35, null, ti, 0))
        .connect(out)
    })
  },
  // impacto grave (batida) com um pouco de ruído
  hit(ctx, out, t, v) {
    moOsc(ctx, 'sine', 150, 42, t, 0.3).connect(moEnvelope(ctx, t, 0.003, v, 0.42)).connect(out)
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 600
    moFonteRuido(ctx, t, 0.14, 1.1).connect(f).connect(moEnvelope(ctx, t, 0.002, v * 0.55, 0.12)).connect(out)
  },
  // bipe de alerta
  bipe(ctx, out, t, v, o) {
    const d = o.dur || 0.12
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + 0.006)
    g.gain.setValueAtTime(v, t + d - 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 3000
    moOsc(ctx, 'square', (o.tom || 1) * 880, 0, t, d).connect(f).connect(g).connect(out)
  },
  // subida (barra enchendo): tom que sobe com um sopro por baixo
  sobe(ctx, out, t, v, o) {
    const d = o.dur || 1
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v * 0.6, t + 0.08)
    g.gain.linearRampToValueAtTime(v, t + d - 0.06)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.05)
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 1800
    moOsc(ctx, 'triangle', 300, 820, t, d).connect(f).connect(g).connect(out)
    const fb = ctx.createBiquadFilter()
    fb.type = 'bandpass'
    fb.Q.value = 1.5
    fb.frequency.setValueAtTime(500, t)
    fb.frequency.exponentialRampToValueAtTime(2500, t + d)
    moFonteRuido(ctx, t, d + 0.05, 1.3).connect(fb).connect(moEnvelope(ctx, t, d * 0.8, v * 0.35, 0.2)).connect(out)
  },
  // "check": dois pops subindo
  check(ctx, out, t, v, o) {
    const k = o.tom || 1
    GER.pop(ctx, out, t, v * 0.8, { tom: 1.15 * k })
    GER.pop(ctx, out, t + 0.07, v, { tom: 1.6 * k })
  },
  // caneta marca-texto riscando
  marcador(ctx, out, t, v, o) {
    const d = o.dur || 0.34
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.setValueAtTime(1100, t)
    f.frequency.linearRampToValueAtTime(1700, t + d)
    f.Q.value = 0.9
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + 0.03)
    g.gain.setValueAtTime(v * 0.85, t + d - 0.05)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    moFonteRuido(ctx, t, d + 0.05, 0.7).connect(f).connect(g).connect(moPan(ctx, -0.3, 0.3, t, d)).connect(out)
  },
}

/** Um dos sons, avulso (os da abertura usam alguns daqui). */
export const somDeMotion = (ctx: Ctx, out: AudioNode, tipo: string, t: number, v: number, o: Opcoes = {}) => GER[tipo](ctx, out, t, v, o)

/** Trilha de cada template: [instante (s), som, volume, opções]. */
type Evento = [number, string, number, Opcoes?]
const SONS: Record<TplId, (f: Campos) => Evento[]> = {
  let: () => [[0.1, 'whoosh', 0.42], [0.45, 'pop', 0.22]],
  cx: () => [[0, 'whoosh', 0.45, { dur: 0.55, pan0: 0.6, pan1: -0.2 }], [0.5, 'tick', 0.18]],
  tt: () => [[0, 'whoosh', 0.42], [0.3, 'hit', 0.4]],
  nb: () => {
    const e: Evento[] = [[0, 'whoosh', 0.35, { pan0: 0.6, pan1: 0 }]]
    for (let x = 0.25; x < 1.0; x += 0.075) e.push([x, 'tick', 0.11, { tom: 1 + (x - 0.25) * 0.3 }])
    e.push([1.05, 'ding', 0.32])
    return e
  },
  ls: (f) => ([[0, 'whoosh', 0.38, { pan0: -0.6, pan1: 0.1 }]] as Evento[]).concat(moItens(f, 6).map((_, k) => [0.45 + k * 0.18, 'pop', 0.28, { tom: 1 + k * 0.08 }])),
  nc: () => [[0, 'pop', 0.3], [0.18, 'whoosh', 0.38]],
  en: () => [[0, 'whoosh', 0.3, { dur: 0.7 }], [0.4, 'brilho', 0.35]],
  hl: (f) => {
    const L = moHl(moMed(), f)
    return ([[0, 'swish', 0.18]] as Evento[])
      .concat(L.pal.slice(0, 14).map((_, i) => [0.2 + i * 0.09, 'tick', 0.07, { tom: 0.9 + (i % 3) * 0.08 }] as Evento))
      .concat(L.faixas.length ? [[L.tH, 'marcador', 0.4]] : [])
  },
  co: (f) => [[0.02, 'pop', 0.38], [0.22, 'swish', 0.22, { pan0: f.pos === 'esq' ? 0.2 : -0.2, pan1: f.pos === 'esq' ? -0.5 : 0.5 }], [0.6, 'tick', 0.2]],
  pb: () => [[0, 'whoosh', 0.32, { pan0: 0.3, pan1: -0.1 }], [0.4, 'sobe', 0.22, { dur: 1.15 }], [1.55, 'ding', 0.3]],
  vs: () => [[0, 'whoosh', 0.38, { pan0: -0.9, pan1: -0.2 }], [0.15, 'whoosh', 0.38, { pan0: 0.9, pan1: 0.2, off: 0.8 }], [0.58, 'hit', 0.42]],
  et: (f) => ([[0, 'whoosh', 0.3]] as Evento[]).concat(moItens(f, 5).map((_, k) => [0.42 + k * 0.32, 'pop', 0.32, { tom: 1 + k * 0.12 }])),
  qt: () => [[0, 'whoosh', 0.32, { dur: 0.55, pan0: -0.6, pan1: 0.2 }], [0.42, 'brilho', 0.28]],
  ck: (f) => ([[0, 'whoosh', 0.32, { pan0: 0.6, pan1: 0 }]] as Evento[]).concat(moItens(f, 5).map((_, k) => [0.77 + k * 0.38, 'check', 0.3, { tom: 1 + k * 0.06 }])),
  al: () => [[0.02, 'hit', 0.45], [0.32, 'bipe', 0.2], [0.52, 'bipe', 0.2]],
  qz: () => [[0.02, 'pop', 0.42, { tom: 0.8 }], [0.55, 'ding', 0.3, { tom: 1.26 }]],
  tw: (f) => {
    const T = moTwT(f)
    const e: Evento[] = [[0, 'swish', 0.15]]
    for (let i = 0; i < T.s.length; i++) if (T.s[i] !== ' ') e.push([T.ini + i * T.pc, 'tecla', 0.3, { var: i }])
    e.push([T.fim + 0.05, 'ding', 0.2, { tom: 1.5 }])
    return e
  },
}

type Somavel = Pick<Motion, 'tpl' | 'campos' | 'dur'> & { som?: false }

function moSomEventos(m: Somavel): Evento[] {
  const g = SONS[m.tpl]
  if (!g) return []
  let e: Evento[]
  try {
    e = g(m.campos || {}) || []
  } catch (x) {
    console.error(x)
    return []
  }
  return e.filter((x) => x[0] < m.dur - 0.05 && GER[x[1]])
}
function moSomAgendar(ctx: Ctx, out: AudioNode, evs: Evento[], t0: number, desde: number) {
  evs.forEach(([t, tipo, v, o]) => {
    if (t < desde - 0.03) return
    try {
      GER[tipo](ctx, out, t0 + Math.max(0, t - desde), v, o || {})
    } catch (x) {
      console.error(x)
    }
  })
}

// ---------- preview ----------
let ac: AudioContext | null = null
let saida: GainNode | null = null
function moAudio() {
  if (!ac) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ac = new AC()
    saida = ac.createGain()
    saida.gain.value = 0.9
    saida.connect(ac.destination)
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {})
  return ac
}
const vivos = new Map<string, { g: GainNode; fim: number }>()
export function moSomParar(chave?: string) {
  const tira = (k: string) => {
    const x = vivos.get(k)
    if (x) {
      try {
        x.g.disconnect()
      } catch {
        /* já desligado */
      }
      vivos.delete(k)
    }
  }
  if (chave == null) [...vivos.keys()].forEach(tira)
  else tira(chave)
}
/** Toca a trilha do motion a partir de `desde` segundos (chave 'tpl' = template clicado). */
export function moSomTocar(chave: string, m: Somavel, desde: number, ligado: boolean) {
  if (!ligado || m.som === false) return
  const ctx = moAudio()
  if (!ctx) return
  moSomParar(chave)
  const evs = moSomEventos(m)
  if (!evs.length) return
  const g = ctx.createGain()
  g.connect(saida!)
  moSomAgendar(ctx, g, evs, ctx.currentTime + 0.02, desde || 0)
  vivos.set(chave, { g, fim: ctx.currentTime + Math.max(...evs.map((e) => e[0])) + 2 })
}

let ant = new Set<string>()
let ultX: number | null = null
let ultT = 0
/** Chamado a cada quadro do preview: objs = motions com o início no vídeo editado (s). */
export function moSomPreview(tocando: boolean, ligado: boolean, x: number, objs: { m: Somavel; s: number; chave: string }[]) {
  if (ac) vivos.forEach((v, k) => k !== 'tpl' && ac!.currentTime > v.fim && moSomParar(k))
  const pararTodos = () => [...vivos.keys()].filter((k) => k !== 'tpl').forEach((k) => moSomParar(k))
  if (!tocando || !ligado) {
    if (ultX != null) {
      ultX = null
      ant = new Set()
      pararTodos()
    }
    return
  }
  const agora = performance.now() / 1000
  // pulo da agulha durante o play: corta o que estava tocando
  if (ultX != null && Math.abs(x - (ultX + (agora - ultT))) > 0.35) {
    pararTodos()
    ant = new Set()
  }
  ultX = x
  ultT = agora
  const at = new Set<string>()
  for (const o of objs) {
    if (x >= o.s && x < o.s + o.m.dur) {
      at.add(o.chave)
      if (!ant.has(o.chave)) moSomTocar(o.chave, o.m, x - o.s, ligado)
    }
  }
  ant = at
}

// ---------- exportação: WAV estéreo 48 kHz 16 bits de cada motion ----------
const MO_SR = 48000
/** Versão do som (entra no nome do arquivo: mudar a trilha gera arquivos novos). */
export const MO_SOM_VER = 1
const MO_SOM_GANHO = 0.55 // pico típico perto de −12 dBFS; nunca passa de −3 dBFS

function moWav(buf: AudioBuffer): Blob {
  const n = buf.length
  const ch = 2
  const dv = new DataView(new ArrayBuffer(44 + n * ch * 2))
  let p = 0
  const s = (x: string) => {
    for (let i = 0; i < x.length; i++) dv.setUint8(p++, x.charCodeAt(i))
  }
  const u32 = (x: number) => {
    dv.setUint32(p, x, true)
    p += 4
  }
  const u16 = (x: number) => {
    dv.setUint16(p, x, true)
    p += 2
  }
  s('RIFF'); u32(36 + n * ch * 2); s('WAVE'); s('fmt '); u32(16); u16(1); u16(ch); u32(buf.sampleRate); u32(buf.sampleRate * ch * 2); u16(ch * 2); u16(16); s('data'); u32(n * ch * 2)
  const L = buf.getChannelData(0)
  const R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L
  for (let i = 0; i < n; i++)
    for (const d of [L, R]) {
      const v = Math.max(-1, Math.min(1, d[i]))
      dv.setInt16(p, v < 0 ? v * 32768 : v * 32767, true)
      p += 2
    }
  return new Blob([dv], { type: 'audio/wav' })
}

/** Renderiza os efeitos sonoros do motion num WAV (null = template sem som). */
export async function moSomWav(m: Somavel): Promise<{ blob: Blob; duracao: number; buf: AudioBuffer } | null> {
  const evs = moSomEventos(m)
  if (!evs.length) return null
  const fim = Math.max(...evs.map((e) => e[0])) + 1.6
  const n = Math.ceil(fim * MO_SR)
  const ctx = new OfflineAudioContext(2, n, MO_SR)
  const g = ctx.createGain()
  g.gain.value = MO_SOM_GANHO
  g.connect(ctx.destination)
  moSomAgendar(ctx, g, evs, 0, 0)
  const buf = await ctx.startRendering()
  let pk = 0
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c)
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i])
      if (a > pk) pk = a
    }
  }
  if (pk > 0.7)
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c)
      const k = 0.7 / pk
      for (let i = 0; i < d.length; i++) d[i] *= k
    }
  return { blob: moWav(buf), duracao: n / MO_SR, buf }
}

