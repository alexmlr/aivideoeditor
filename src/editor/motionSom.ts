// Efeitos sonoros dos motions, sintetizados com Web Audio (sem arquivos de som nem licença). Cada peça de um motion avisa o que
// acontece e quando (uma placa entra, um item chega, uma tecla bate…), e o kit diz com que som: papel no Dossiê, vidro no Vidro…
// Tocam na prévia quando o motion entra durante o play e ao clicar num tipo; na exportação, o mesmo gerador grava um WAV por motion,
// numa faixa de áudio própria do XML.
import { wavEstereo } from '../core/audio/wav'
import type { SomKit } from '../core/kits'
import { fichaDoMotion, moSons, type Desenhavel, type Quadro } from './motionDesenho'

/** O que acontece num motion: a placa entra, bate, um item chega, um tique, uma tecla, a caneta marca, um check, um alerta, um clique,
 *  um aviso, algo que sobe e o fechamento. */
export type EventoSom = 'entra' | 'bate' | 'item' | 'tique' | 'digita' | 'marca' | 'certo' | 'alerta' | 'clique' | 'avisa' | 'sobe' | 'fim'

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

// ---------- os sons de cada kit ----------
Object.assign(GER, {
  // papel: um farfalhar em três sopros curtos e desiguais, com a batida leve de quando ele pousa
  papel(ctx, out, t, v, o) {
    const k = o.tom || 1
    ;[[0, 0.07, 1], [0.05, 0.05, 0.6], [0.105, 0.09, 0.85]].forEach(([d, L, a], i) => {
      const f = ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.Q.value = 0.7
      f.frequency.setValueAtTime((2100 + i * 900) * k, t + d)
      f.frequency.linearRampToValueAtTime((3600 - i * 500) * k, t + d + L)
      moFonteRuido(ctx, t + d, L + 0.03, 0.2 + i * 0.31).connect(f).connect(moEnvelope(ctx, t + d, 0.012, v * a, L)).connect(moPan(ctx, -0.25 + i * 0.2, null, t, 0)).connect(out)
    })
    moOsc(ctx, 'sine', 170 * k, 80, t + 0.13, 0.08).connect(moEnvelope(ctx, t + 0.13, 0.003, v * 0.7, 0.08)).connect(out)
  },
  // um papel só, curtinho
  folha(ctx, out, t, v, o) {
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 0.8
    f.frequency.setValueAtTime(2600 * (o.tom || 1), t)
    f.frequency.linearRampToValueAtTime(1500 * (o.tom || 1), t + 0.07)
    moFonteRuido(ctx, t, 0.1, 0.4 + ((o.tom || 1) % 0.5)).connect(f).connect(moEnvelope(ctx, t, 0.004, v, 0.07)).connect(out)
    moOsc(ctx, 'sine', 210, 95, t, 0.05).connect(moEnvelope(ctx, t, 0.002, v * 0.5, 0.05)).connect(out)
  },
  // vidro: parciais altas e longas, bem de leve
  vidro(ctx, out, t, v, o) {
    const b = 1180 * (o.tom || 1)
    ;[[1, 1, 0.9], [2.32, 0.42, 0.6], [4.25, 0.2, 0.35], [6.63, 0.08, 0.2]].forEach(([r, a, q], i) =>
      moOsc(ctx, 'sine', b * r, 0, t, q + 0.1).connect(moEnvelope(ctx, t, 0.005, v * a, q)).connect(moPan(ctx, i % 2 ? 0.4 : -0.3, null, t, 0)).connect(out),
    )
  },
  // sopro macio que abre, para o que surge do desfoque
  sopro(ctx, out, t, v, o) {
    const d = o.dur || 0.6
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.Q.value = 0.6
    f.frequency.setValueAtTime(300, t)
    f.frequency.exponentialRampToValueAtTime(o.alto ? 5200 : 2600, t + d * 0.7)
    f.frequency.exponentialRampToValueAtTime(700, t + d)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + d * 0.5)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    moFonteRuido(ctx, t, d + 0.05, o.off || 0.6).connect(f).connect(g).connect(moPan(ctx, -0.3, 0.3, t, d)).connect(out)
  },
  // batida grave com cauda, para as letras que socam a tela
  soco(ctx, out, t, v, o) {
    const k = o.tom || 1
    moOsc(ctx, 'sine', 132 * k, 38, t, 0.42).connect(moEnvelope(ctx, t, 0.003, v, 0.6)).connect(out)
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(2400, t)
    f.frequency.exponentialRampToValueAtTime(220, t + 0.2)
    moFonteRuido(ctx, t, 0.26, 1.1).connect(f).connect(moEnvelope(ctx, t, 0.002, v * 0.7, 0.2)).connect(out)
  },
  // sinais de computador: dois tons retos e curtíssimos
  sinal(ctx, out, t, v, o) {
    const k = o.tom || 1
    ;[[0, 1760], [0.035, 2637]].forEach(([d, fr]) => {
      const f = ctx.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = 5200
      moOsc(ctx, 'square', fr * k, 0, t + d, 0.03).connect(f).connect(moEnvelope(ctx, t + d, 0.002, v * 0.42, 0.028)).connect(out)
    })
  },
  // varredura digital
  varre(ctx, out, t, v, o) {
    const d = o.dur || 0.3
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 5
    f.frequency.setValueAtTime(500, t)
    f.frequency.exponentialRampToValueAtTime(4200, t + d)
    const g = moEnvelope(ctx, t, d * 0.4, v, d * 0.6)
    moOsc(ctx, 'sawtooth', 90, 180, t, d).connect(f).connect(g).connect(out)
    moFonteRuido(ctx, t, d + 0.03, 0.8).connect(f)
  },
  // lápis no papel: traços curtos que vão e voltam
  lapis(ctx, out, t, v, o) {
    const d = o.dur || 0.42
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 1.6
    f.frequency.value = 3400 * (o.tom || 1)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    const q = Math.max(2, Math.round(d / 0.085))
    for (let i = 0; i < q; i++) {
      const a = t + (i * d) / q
      g.gain.linearRampToValueAtTime(v * (0.65 + 0.35 * Math.abs(Math.sin(i * 2.4))), a + (d / q) * 0.4)
      g.gain.linearRampToValueAtTime(v * 0.12, a + (d / q) * 0.95)
    }
    g.gain.linearRampToValueAtTime(0.0001, t + d + 0.02)
    moFonteRuido(ctx, t, d + 0.04, 0.35).connect(f).connect(g).connect(moPan(ctx, -0.2, 0.25, t, d)).connect(out)
  },
  // o grave longo de cinema, com um ar por cima
  cinema(ctx, out, t, v, o) {
    const d = o.dur || 1.5
    moOsc(ctx, 'sine', 58, 44, t, d).connect(moEnvelope(ctx, t, 0.05, v, d)).connect(out)
    moOsc(ctx, 'triangle', 116, 88, t, d * 0.7).connect(moEnvelope(ctx, t, 0.04, v * 0.3, d * 0.6)).connect(out)
    GER.sopro(ctx, out, t, v * 0.35, { dur: d * 0.7, off: 0.2 })
  },
  // nota de cordas de nylon (retrô), abafada
  nota(ctx, out, t, v, o) {
    const b = 392 * (o.tom || 1)
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(3000, t)
    f.frequency.exponentialRampToValueAtTime(500, t + 0.3)
    f.connect(out)
    moOsc(ctx, 'triangle', b, 0, t, 0.36).connect(moEnvelope(ctx, t, 0.004, v, 0.34)).connect(f)
    moOsc(ctx, 'sine', b * 2, 0, t, 0.2).connect(moEnvelope(ctx, t, 0.004, v * 0.35, 0.18)).connect(f)
  },
  // som de videogame de 8 bits
  oito(ctx, out, t, v, o) {
    const k = o.tom || 1
    ;[523.25, 783.99].forEach((fr, i) => {
      const a = t + i * 0.055
      const f = ctx.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = 4200
      moOsc(ctx, 'square', fr * k, 0, a, 0.05).connect(f).connect(moEnvelope(ctx, a, 0.002, v * 0.42, 0.05)).connect(out)
    })
  },
  // o clique de um mouse: aperta e solta
  clique(ctx, out, t, v, o) {
    ;[[0, 1], [0.075, 0.6]].forEach(([d, a]) => {
      const f = ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.Q.value = 3
      f.frequency.value = (2900 + d * 9000) * (o.tom || 1)
      moFonteRuido(ctx, t + d, 0.02, 0.5 + d).connect(f).connect(moEnvelope(ctx, t + d, 0.001, v * a, 0.016)).connect(out)
      moOsc(ctx, 'sine', 420, 180, t + d, 0.02).connect(moEnvelope(ctx, t + d, 0.001, v * a * 0.4, 0.02)).connect(out)
    })
  },
  // aviso de celular: duas notas redondas
  aviso(ctx, out, t, v, o) {
    ;[[0, 1174.7, 0.18], [0.13, 1760, 0.42]].forEach(([d, fr, q]) => {
      moOsc(ctx, 'sine', fr * (o.tom || 1), 0, t + d, q).connect(moEnvelope(ctx, t + d, 0.006, v, q)).connect(out)
      moOsc(ctx, 'sine', fr * 2 * (o.tom || 1), 0, t + d, q * 0.5).connect(moEnvelope(ctx, t + d, 0.006, v * 0.2, q * 0.4)).connect(out)
    })
  },
} satisfies Record<string, Gerador>)

/** Uma fonte de ruído por um filtro, com ataque e queda. */
function sopra(ctx: Ctx, out: AudioNode, t: number, tipo: BiquadFilterType, f0: number, f1: number, q: number, ataque: number, pico: number, queda: number, off: number) {
  const f = ctx.createBiquadFilter()
  f.type = tipo
  f.Q.value = q
  f.frequency.setValueAtTime(f0, t)
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + ataque + queda)
  moFonteRuido(ctx, t, ataque + queda + 0.03, off).connect(f).connect(moEnvelope(ctx, t, ataque, pico, queda)).connect(out)
}
/** Um número de 0 a 1 que parece sorteado, sempre o mesmo para o mesmo i. */
const sorte = (i: number) => {
  const x = Math.sin(i * 127.1 + 3.7) * 43758.5453
  return x - Math.floor(x)
}
// ---------- os sons dos materiais: luz, metal, tinta, papel, máquinas ----------
Object.assign(GER, {
  // um estalo de eletricidade
  estalo(ctx, out, t, v, o) {
    const k = o.tom || 1
    sopra(ctx, out, t, 'highpass', 3200 * k, 3200 * k, 0.7, 0.001, v, 0.022, 0.45)
    moOsc(ctx, 'square', 1900 * k, 520 * k, t, 0.03).connect(moEnvelope(ctx, t, 0.001, v * 0.24, 0.03)).connect(out)
  },
  // o zumbido de um letreiro de néon, que falha antes de firmar
  zumbido(ctx, out, t, v, o) {
    const d = o.dur || 0.75
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    for (const [a, q] of [[0.01, 0.9], [0.08, 0.02], [0.15, 0.7], [0.22, 0.04], [0.32, 1]]) g.gain.setValueAtTime(v * q, t + a * d)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 1500 * (o.tom || 1)
    f.Q.value = 0.7
    f.connect(g).connect(out)
    moOsc(ctx, 'sawtooth', 120, 0, t, d).connect(f)
    moOsc(ctx, 'square', 240.7, 0, t, d).connect(f)
    GER.estalo(ctx, out, t + 0.01 * d, v * 0.5, {})
    GER.estalo(ctx, out, t + 0.32 * d, v * 0.7, { tom: 1.2 })
  },
  // fliperama: um tom reto que pula
  pulo(ctx, out, t, v, o) {
    const k = o.tom || 1
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 3600
    f.connect(out)
    moOsc(ctx, 'square', 280 * k, 780 * k, t, 0.13).connect(moEnvelope(ctx, t, 0.003, v * 0.42, 0.14)).connect(f)
  },
  // fliperama: o raio que desce
  raio(ctx, out, t, v, o) {
    const k = o.tom || 1
    const d = o.dur || 0.24
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 4200
    f.connect(out)
    moOsc(ctx, 'square', 1500 * k, 170 * k, t, d).connect(moEnvelope(ctx, t, 0.004, v * 0.4, d)).connect(f)
  },
  // fliperama: três notas de quem ganhou algo
  premio(ctx, out, t, v, o) {
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 4600
    f.connect(out)
    ;[587.33, 880, 1174.66].forEach((fr, i) => {
      const a = t + i * 0.07
      moOsc(ctx, 'square', fr * (o.tom || 1), 0, a, i === 2 ? 0.22 : 0.06).connect(moEnvelope(ctx, a, 0.003, v * 0.38, i === 2 ? 0.22 : 0.06)).connect(f)
    })
  },
  // metal batendo: parciais tortas e um raspão
  metal(ctx, out, t, v, o) {
    const b = 380 * (o.tom || 1)
    ;[[1, 0.8, 0.7], [1.48, 0.7, 0.55], [2.09, 0.6, 0.6], [2.56, 0.4, 0.4], [4.07, 0.28, 0.3], [6.12, 0.16, 0.18]].forEach(([r, a, q], i) =>
      moOsc(ctx, 'sine', b * r, 0, t, q + 0.1).connect(moEnvelope(ctx, t, 0.002, v * a * 0.6, q)).connect(moPan(ctx, i % 2 ? 0.25 : -0.25, null, t, 0)).connect(out),
    )
    sopra(ctx, out, t, 'highpass', 2600, 2600, 0.7, 0.001, v * 0.4, 0.03, 0.2)
  },
  // uma lâmina que corre: agudo que abre e fica soando
  lamina(ctx, out, t, v, o) {
    const d = o.dur || 0.55
    const k = o.tom || 1
    sopra(ctx, out, t, 'bandpass', 2600 * k, 7200 * k, 3.5, d * 0.3, v, d * 0.45, 0.6)
    ;[[3150, 0.34], [4720, 0.2], [6930, 0.1]].forEach(([fr, a]) => moOsc(ctx, 'sine', fr * k, fr * k * 1.012, t, d).connect(moEnvelope(ctx, t, d * 0.28, v * a, d * 0.7)).connect(out))
  },
  // carimbo: a batida na mesa e a borracha que descola
  carimbo(ctx, out, t, v, o) {
    const k = o.tom || 1
    moOsc(ctx, 'sine', 128 * k, 46 * k, t, 0.14).connect(moEnvelope(ctx, t, 0.002, v, 0.18)).connect(out)
    sopra(ctx, out, t, 'lowpass', 1500 * k, 300, 0.7, 0.001, v * 0.8, 0.06, 1.1)
    sopra(ctx, out, t + 0.12, 'bandpass', 1700 * k, 2600 * k, 1.4, 0.012, v * 0.16, 0.03, 0.4)
  },
  // a tinta saindo da lata
  spray(ctx, out, t, v, o) {
    const d = o.dur || 0.42
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 0.8
    f.frequency.value = 5400 * (o.tom || 1)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + 0.018)
    const q = Math.max(2, Math.round(d / 0.05))
    for (let i = 1; i < q; i++) g.gain.linearRampToValueAtTime(v * (0.78 + 0.22 * sorte(i)), t + (i * d) / q)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.03)
    moFonteRuido(ctx, t, d + 0.05, 0.15).connect(f).connect(g).connect(moPan(ctx, -0.35, 0.35, t, d)).connect(out)
  },
  // a bolinha dentro da lata
  lata(ctx, out, t, v, o) {
    ;[0, 0.075, 0.135].forEach((d, i) => {
      const k = (o.tom || 1) * (1 + (i % 2) * 0.12)
      for (const [fr, a, q] of [[2350, 0.5, 0.05], [3720, 0.34, 0.035], [5480, 0.16, 0.02]]) moOsc(ctx, 'sine', fr * k, 0, t + d, q).connect(moEnvelope(ctx, t + d, 0.001, v * a * (1 - i * 0.2), q)).connect(out)
      sopra(ctx, out, t + d, 'bandpass', 3000, 3000, 1.5, 0.001, v * 0.4, 0.014, 0.3 + i * 0.1)
    })
  },
  // giz na lousa: a batidinha e o risco, com um fio de chiado
  giz(ctx, out, t, v, o) {
    const d = o.dur || 0.3
    const k = o.tom || 1
    moOsc(ctx, 'triangle', 900 * k, 420 * k, t, 0.02).connect(moEnvelope(ctx, t, 0.001, v * 0.6, 0.025)).connect(out)
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 2.6
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    const q = Math.max(1, Math.round(d / 0.13))
    for (let i = 0; i < q; i++) {
      const a = t + (i * d) / q
      f.frequency.setValueAtTime((2100 + sorte(i + 3) * 900) * k, a)
      f.frequency.linearRampToValueAtTime((2600 + sorte(i + 9) * 900) * k, a + d / q)
      g.gain.linearRampToValueAtTime(v, a + (d / q) * 0.25)
      g.gain.linearRampToValueAtTime(v * 0.1, a + (d / q) * 0.94)
    }
    g.gain.linearRampToValueAtTime(0.0001, t + d + 0.02)
    moFonteRuido(ctx, t, d + 0.04, 0.55).connect(f).connect(g).connect(out)
  },
  // bolha que sobe, com uma pequena atrás
  bolha(ctx, out, t, v, o) {
    const k = o.tom || 1
    ;[[0, 1, 1], [0.075, 1.5, 0.45]].forEach(([d, r, a]) => {
      moOsc(ctx, 'sine', 300 * k * r, 860 * k * r, t + d, 0.1).connect(moEnvelope(ctx, t + d, 0.014, v * a, 0.1)).connect(moPan(ctx, d ? 0.2 : -0.1, null, t, 0)).connect(out)
    })
  },
  // a buzina do ginásio
  buzina(ctx, out, t, v, o) {
    const d = o.dur || 0.55
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 1250
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + 0.02)
    g.gain.setValueAtTime(v, t + d - 0.09)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    f.connect(g).connect(out)
    for (const fr of [220, 221.6, 277.2]) moOsc(ctx, 'sawtooth', fr * (o.tom || 1), 0, t, d).connect(f)
  },
  // a torcida que cresce
  torcida(ctx, out, t, v, o) {
    const d = o.dur || 1.1
    for (const [fr, a, off] of [[620, 1, 0.1], [1150, 0.7, 0.5], [2300, 0.35, 0.9]]) sopra(ctx, out, t, 'bandpass', fr * 0.8, fr * 1.15, 1.1, d * 0.65, v * a, d * 0.4, off)
  },
  // cordas curtas
  corda(ctx, out, t, v, o) {
    const b = 220 * (o.tom || 1)
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(3400, t)
    f.frequency.exponentialRampToValueAtTime(700, t + 0.16)
    f.connect(out)
    for (const [r, a] of [[1, 0.5], [1.004, 0.5], [2.003, 0.25]]) moOsc(ctx, 'sawtooth', b * r, 0, t, 0.18).connect(moEnvelope(ctx, t, 0.008, v * a, 0.17)).connect(f)
  },
  // a batida de abertura de um telejornal
  pulso(ctx, out, t, v, o) {
    const k = o.tom || 1
    ;[[0, 1], [0.12, 1], [0.24, 1.5]].forEach(([d, r]) => GER.corda(ctx, out, t + d, v * 0.8, { tom: r * k }))
    moOsc(ctx, 'sine', 92, 46, t, 0.3).connect(moEnvelope(ctx, t, 0.004, v * 0.9, 0.34)).connect(out)
  },
  // a varinha: sininhos que sobem correndo
  varinha(ctx, out, t, v, o) {
    ;[0, 2, 4, 7, 9, 12, 14, 16, 19].forEach((n, i) => {
      const a = t + i * 0.036
      const fr = 1046.5 * (o.tom || 1) * Math.pow(2, n / 12)
      moOsc(ctx, 'sine', fr, 0, a, 0.4).connect(moEnvelope(ctx, a, 0.003, v * (0.3 + i * 0.035), 0.34)).connect(moPan(ctx, -0.5 + i * 0.12, null, t, 0)).connect(out)
    })
    sopra(ctx, out, t, 'highpass', 6800, 6800, 0.5, 0.22, v * 0.12, 0.36, 0.7)
  },
  // três sininhos
  sininho(ctx, out, t, v, o) {
    ;[1, 1.4983, 2].forEach((r, i) => {
      const a = t + i * 0.05
      moOsc(ctx, 'sine', 1396.9 * (o.tom || 1) * r, 0, a, 0.36).connect(moEnvelope(ctx, a, 0.003, v * 0.6, 0.32)).connect(moPan(ctx, i % 2 ? 0.3 : -0.3, null, t, 0)).connect(out)
    })
  },
  // uma plaquinha que vira
  aba(ctx, out, t, v, o) {
    const k = o.tom || 1
    sopra(ctx, out, t, 'bandpass', 1500 * k, 1100 * k, 1.6, 0.001, v, 0.022, 0.2 + ((k * 7) % 1) * 0.4)
    moOsc(ctx, 'triangle', 270 * k, 150 * k, t, 0.02).connect(moEnvelope(ctx, t, 0.001, v * 0.55, 0.024)).connect(out)
  },
  // o painel do aeroporto: muitas plaquinhas, cada vez mais devagar
  flap(ctx, out, t, v, o) {
    const d = o.dur || 0.62
    let a = 0
    for (let i = 0; a < d; i++) {
      GER.aba(ctx, out, t + a, v * (0.6 + 0.4 * sorte(i)), { tom: 0.85 + sorte(i + 40) * 0.4 })
      a += 0.024 + 0.05 * (a / d) * (a / d)
    }
  },
  // a cabeça de uma impressora correndo no papel
  impressora(ctx, out, t, v, o) {
    const d = o.dur || 0.5
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 1.2
    f.frequency.value = 2300 * (o.tom || 1)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    const q = Math.max(3, Math.round(d / 0.024))
    for (let i = 0; i < q; i++) {
      const a = t + (i * d) / q
      g.gain.linearRampToValueAtTime(v * (0.7 + 0.3 * sorte(i)), a + 0.004)
      g.gain.linearRampToValueAtTime(v * 0.15, a + (d / q) * 0.9)
    }
    g.gain.linearRampToValueAtTime(0.0001, t + d + 0.015)
    f.connect(g).connect(moPan(ctx, -0.35, 0.35, t, d)).connect(out)
    moFonteRuido(ctx, t, d + 0.04, 0.25).connect(f)
    moOsc(ctx, 'square', 186, 0, t, d).connect(f)
  },
  // papel rasgando
  rasga(ctx, out, t, v, o) {
    const d = o.dur || 0.26
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 0.8
    f.frequency.setValueAtTime(2200, t)
    f.frequency.exponentialRampToValueAtTime(5600, t + d)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    const q = Math.round(d / 0.012)
    for (let i = 0; i < q; i++) g.gain.linearRampToValueAtTime(v * (0.25 + 0.75 * sorte(i + 70)) * (0.5 + (0.5 * i) / q), t + ((i + 1) * d) / (q + 1))
    g.gain.linearRampToValueAtTime(0.0001, t + d + 0.02)
    moFonteRuido(ctx, t, d + 0.04, 0.8).connect(f).connect(g).connect(moPan(ctx, -0.2, 0.3, t, d)).connect(out)
  },
} satisfies Record<string, Gerador>)

/** O som de cada acontecimento: [gerador, volume, opções]. */
type Voz = [string, number, Opcoes?]
const BASE: Record<EventoSom, Voz> = {
  entra: ['whoosh', 0.3], bate: ['pop', 0.2, { tom: 0.7 }], item: ['pop', 0.24], tique: ['tick', 0.1], digita: ['tecla', 0.24], marca: ['marcador', 0.34], certo: ['check', 0.26], alerta: ['bipe', 0.18],
  clique: ['clique', 0.6], avisa: ['aviso', 0.26], sobe: ['sobe', 0.17, { dur: 0.9 }], fim: ['ding', 0.2],
}
const VOZES: Record<SomKit, Record<EventoSom, Voz>> = {
  suave: BASE,
  papel: { ...BASE, entra: ['papel', 0.5], bate: ['folha', 0.4], item: ['folha', 0.42], tique: ['tecla', 0.16], marca: ['marcador', 0.42], certo: ['lapis', 0.4, { dur: 0.16 }], fim: ['folha', 0.45, { tom: 0.7 }] },
  vidro: { ...BASE, entra: ['sopro', 0.34, { alto: true }], bate: ['vidro', 0.12, { tom: 0.75 }], item: ['vidro', 0.15], tique: ['vidro', 0.05, { tom: 1.6 }], marca: ['sopro', 0.2, { dur: 0.3 }], certo: ['vidro', 0.17, { tom: 1.33 }], fim: ['brilho', 0.22] },
  pop: { ...BASE, entra: ['pop', 0.42, { tom: 0.62 }], bate: ['pop', 0.3, { tom: 0.8 }], item: ['pop', 0.32, { tom: 1.05 }], marca: ['swish', 0.2], fim: ['check', 0.26] },
  grave: { ...BASE, entra: ['whoosh', 0.46, { dur: 0.36, alto: true }], bate: ['soco', 0.5], item: ['soco', 0.26, { tom: 1.5 }], tique: ['tick', 0.13], marca: ['swish', 0.3], fim: ['soco', 0.46] },
  digital: { ...BASE, entra: ['varre', 0.4], bate: ['sinal', 0.16, { tom: 0.6 }], item: ['sinal', 0.24], tique: ['sinal', 0.09, { tom: 1.3 }], digita: ['tick', 0.14, { tom: 1.2 }], marca: ['varre', 0.24, { dur: 0.2 }], certo: ['sinal', 0.26, { tom: 1.25 }], fim: ['sinal', 0.26, { tom: 1.5 }] },
  lapis: { ...BASE, entra: ['papel', 0.36], bate: ['folha', 0.26], item: ['lapis', 0.42, { dur: 0.16 }], tique: ['tick', 0.08, { tom: 0.7 }], digita: ['lapis', 0.42, { dur: 0.55 }], marca: ['lapis', 0.5, { dur: 0.34, tom: 0.8 }], certo: ['lapis', 0.46, { dur: 0.2 }], sobe: ['lapis', 0.36, { dur: 0.9 }], fim: ['pop', 0.22] },
  cinema: { ...BASE, entra: ['cinema', 0.4], bate: ['cinema', 0.3, { dur: 0.9 }], item: ['vidro', 0.1, { tom: 0.5 }], tique: ['tick', 0.05, { tom: 0.6 }], marca: ['sopro', 0.24], certo: ['vidro', 0.12, { tom: 0.66 }], sobe: ['sopro', 0.26, { dur: 1.1 }], fim: ['vidro', 0.14, { tom: 0.5 }] },
  retro: { ...BASE, entra: ['whoosh', 0.24, { dur: 0.5 }], bate: ['nota', 0.3, { tom: 0.75 }], item: ['nota', 0.36], tique: ['nota', 0.09, { tom: 2 }], marca: ['swish', 0.2], certo: ['nota', 0.36, { tom: 1.26 }], fim: ['nota', 0.36, { tom: 1.5 }] },
  janela: { ...BASE, entra: ['oito', 0.3, { tom: 0.75 }], bate: ['oito', 0.2, { tom: 0.5 }], item: ['oito', 0.26], tique: ['tick', 0.12, { tom: 0.8 }], digita: ['tecla', 0.24], marca: ['oito', 0.2], certo: ['oito', 0.3, { tom: 1.5 }], fim: ['oito', 0.3, { tom: 2 }] },
  neon: { ...BASE, entra: ['zumbido', 0.42], bate: ['estalo', 0.26], item: ['estalo', 0.34], tique: ['estalo', 0.08, { tom: 1.3 }], digita: ['tick', 0.12, { tom: 1.1 }], marca: ['zumbido', 0.26, { dur: 0.34 }], certo: ['vidro', 0.16, { tom: 1.2 }], fim: ['zumbido', 0.32, { dur: 0.5, tom: 1.3 }] },
  fliper: { ...BASE, entra: ['raio', 0.4], bate: ['pulo', 0.24, { tom: 0.6 }], item: ['pulo', 0.36], tique: ['tick', 0.12, { tom: 0.9 }], digita: ['tick', 0.16, { tom: 0.7 }], marca: ['raio', 0.26, { tom: 1.4, dur: 0.16 }], certo: ['premio', 0.36], alerta: ['bipe', 0.18, { tom: 0.7 }], fim: ['premio', 0.4, { tom: 1.2 }] },
  metal: { ...BASE, entra: ['lamina', 0.34], bate: ['metal', 0.32], item: ['metal', 0.26, { tom: 1.7 }], tique: ['metal', 0.05, { tom: 3 }], marca: ['lamina', 0.24, { dur: 0.36 }], certo: ['metal', 0.24, { tom: 2.2 }], fim: ['metal', 0.4, { tom: 0.75 }] },
  carimbo: { ...BASE, entra: ['papel', 0.4], bate: ['carimbo', 0.5], item: ['carimbo', 0.36, { tom: 1.35 }], tique: ['tecla', 0.14], marca: ['marcador', 0.36], certo: ['carimbo', 0.4, { tom: 1.5 }], fim: ['carimbo', 0.5, { tom: 0.85 }] },
  spray: { ...BASE, entra: ['spray', 0.36], bate: ['lata', 0.24], item: ['spray', 0.3, { dur: 0.15 }], tique: ['tick', 0.08, { tom: 0.8 }], digita: ['tecla', 0.18], marca: ['spray', 0.34, { dur: 0.3 }], certo: ['lata', 0.28], fim: ['lata', 0.34, { tom: 0.9 }] },
  giz: { ...BASE, entra: ['giz', 0.4, { dur: 0.36 }], bate: ['giz', 0.34, { dur: 0.08 }], item: ['giz', 0.44, { dur: 0.14 }], tique: ['tick', 0.08, { tom: 0.6 }], digita: ['giz', 0.42, { dur: 0.52 }], marca: ['giz', 0.48, { dur: 0.36 }], certo: ['giz', 0.46, { dur: 0.2, tom: 1.15 }], sobe: ['giz', 0.32, { dur: 0.9 }], fim: ['folha', 0.34, { tom: 0.7 }] },
  bolha: { ...BASE, entra: ['bolha', 0.42, { tom: 0.6 }], bate: ['bolha', 0.28, { tom: 0.8 }], item: ['bolha', 0.36], tique: ['bolha', 0.09, { tom: 2 }], digita: ['tick', 0.1, { tom: 0.7 }], marca: ['sopro', 0.2, { dur: 0.3 }], certo: ['bolha', 0.36, { tom: 1.5 }], fim: ['bolha', 0.4, { tom: 1.25 }] },
  placar: { ...BASE, entra: ['whoosh', 0.42, { dur: 0.36, alto: true }], bate: ['soco', 0.34], item: ['aba', 0.5, { tom: 0.8 }], tique: ['aba', 0.16, { tom: 1.3 }], marca: ['swish', 0.28], sobe: ['torcida', 0.26, { dur: 1 }], alerta: ['buzina', 0.16, { dur: 0.3 }], fim: ['buzina', 0.2] },
  noticia: { ...BASE, entra: ['pulso', 0.34], bate: ['corda', 0.3, { tom: 0.5 }], item: ['corda', 0.28], tique: ['tick', 0.12], digita: ['tecla', 0.22], marca: ['swish', 0.24], certo: ['corda', 0.28, { tom: 1.5 }], fim: ['pulso', 0.34, { tom: 0.75 }] },
  magia: { ...BASE, entra: ['varinha', 0.3], bate: ['vidro', 0.1], item: ['sininho', 0.12], tique: ['vidro', 0.05, { tom: 1.8 }], marca: ['sopro', 0.2, { dur: 0.3, alto: true }], certo: ['sininho', 0.24, { tom: 1.25 }], fim: ['varinha', 0.3, { tom: 1.2 }] },
  flap: { ...BASE, entra: ['flap', 0.4], bate: ['aba', 0.32], item: ['flap', 0.34, { dur: 0.26 }], tique: ['aba', 0.18, { tom: 1.2 }], digita: ['aba', 0.24], marca: ['swish', 0.18], certo: ['aba', 0.4, { tom: 1.3 }], fim: ['flap', 0.36, { dur: 0.34 }] },
  impressora: { ...BASE, entra: ['impressora', 0.4], bate: ['folha', 0.3], item: ['impressora', 0.34, { dur: 0.14 }], tique: ['tick', 0.1, { tom: 0.7 }], digita: ['tecla', 0.2], marca: ['marcador', 0.32], certo: ['carimbo', 0.36, { tom: 1.4 }], fim: ['rasga', 0.42] },
}

/** Para todos os kits soarem com a mesma força (medido na exportação: pico médio perto de −14 dBFS). */
const NIVEL: Record<SomKit, number> = { suave: 1.6, papel: 1, vidro: 1.6, pop: 1.2, grave: 0.66, digital: 2.1, lapis: 1.2, cinema: 0.9, retro: 0.92, janela: 1.65,
  neon: 0.68, fliper: 1.35, metal: 1, carimbo: 0.86, spray: 0.86, giz: 1.05, bolha: 1.1, placar: 1, noticia: 0.78, magia: 1.1, flap: 1.45, impressora: 1 }

type Evento = [number, string, number, Opcoes?]
type Somavel = Desenhavel & { som?: false }

/** A trilha de um motion: o que acontece nele, com as vozes do kit. */
function moSomEventos(m: Somavel, Q: Quadro): Evento[] {
  const { som } = fichaDoMotion(m)
  const V = VOZES[som]
  const ult = new Map<EventoSom, number>()
  const out: Evento[] = []
  for (const [t, e, tom] of moSons(m, Q).sort((x, y) => x[0] - y[0])) {
    const antes = ult.get(e)
    // (dois iguais quase juntos soam como um só; as placas depois da primeira entram mais baixo)
    if (t >= m.dur - 0.05 || (antes != null && t - antes < 0.04)) continue
    ult.set(e, t)
    const [g, v, o] = V[e]
    out.push([Math.max(0, t), g, v * NIVEL[som] * (e === 'entra' && antes != null ? 0.42 : 1), { ...o, tom: (o?.tom ?? 1) * (tom ?? 1), var: out.length }])
  }
  return out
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
/** Toca a trilha do motion a partir de `desde` segundos (chave 'tpl' = o tipo clicado). Q é o formato do vídeo. */
export function moSomTocar(chave: string, m: Somavel, desde: number, ligado: boolean, Q: Quadro) {
  if (!ligado || m.som === false) return
  const ctx = moAudio()
  if (!ctx) return
  moSomParar(chave)
  const evs = moSomEventos(m, Q)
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
export function moSomPreview(tocando: boolean, ligado: boolean, x: number, objs: { m: Somavel; s: number; chave: string }[], Q: Quadro) {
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
      if (!ant.has(o.chave)) moSomTocar(o.chave, o.m, x - o.s, ligado, Q)
    }
  }
  ant = at
}

// ---------- exportação: WAV estéreo 48 kHz 16 bits de cada motion ----------
const MO_SR = 48000
/** Versão do som (entra no nome do arquivo: mudar a trilha gera arquivos novos). */
export const MO_SOM_VER = 2
const MO_SOM_GANHO = 0.55 // pico típico perto de −12 dBFS; nunca passa de −3 dBFS

/** Os efeitos sonoros do motion, prontos (null = sem som). */
async function moSomBuf(m: Somavel, Q: Quadro): Promise<AudioBuffer | null> {
  const evs = moSomEventos(m, Q)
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
  return buf
}
/** Renderiza os efeitos sonoros do motion num WAV (null = sem som). */
export async function moSomWav(m: Somavel, Q: Quadro): Promise<{ blob: Blob; duracao: number; buf: AudioBuffer } | null> {
  const buf = await moSomBuf(m, Q)
  return buf && { blob: wavEstereo(buf.getChannelData(0), buf.getChannelData(1), MO_SR), duracao: buf.length / MO_SR, buf }
}
/** A altura do som (0 a 1) em n pedaços dos primeiros `dur` segundos: a onda dele, para desenhar. */
export async function moSomOnda(m: Somavel, Q: Quadro, n: number, dur: number): Promise<number[]> {
  const d = (await moSomBuf(m, Q))?.getChannelData(0)
  if (!d) return []
  const passo = Math.floor((dur * MO_SR) / n)
  const hs = Array.from({ length: n }, (_, i) => {
    let p = 0
    for (let k = i * passo; k < Math.min(d.length, (i + 1) * passo); k++) p = Math.max(p, Math.abs(d[k]))
    return p
  })
  const teto = Math.max(...hs, 1e-4)
  // (a raiz deixa ver também o que é baixinho)
  return hs.map((h) => Math.sqrt(h / teto))
}

