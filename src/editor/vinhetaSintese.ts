// Os sons prontos da abertura e do encerramento, feitos na hora com Web Audio: sem arquivos, sem licença e sem custo.
// Cada modelo tem uma partitura que bate com o desenho (vinhetaDesenho.ts): a palavra que entra, o clique, o número que troca. As dos estilos
// (papel, retrô, cinema, tech…) estão em vinhetaPartituras.ts.
// Os da biblioteca servem para qualquer imagem. Todos se ajustam à duração da vinheta.
import type { ModeloVinheta } from '../core/vinheta'
import { somDeMotion } from './motionSom'
import { partituraDaArte } from './vinhetaArteSom'
import { CLICA_INSCREVA, tempoContagem, tempoDigita, tempoTipografia } from './vinhetaDesenho'
import { acaso, brilhos, cada, cama, DO, FA, type Jeito, LA_M, type Nota, type Partitura, RE, ritmo, SOL } from './vinhetaNotas'
import { DAS_ABERTURAS } from './vinhetaPartituras'

export type { Nota } from './vinhetaNotas'

// ---------- a mesa ----------
interface Mesa {
  c: OfflineAudioContext
  /** O som direto e o que vai para a sala (o eco). */
  seco: AudioNode
  sala: AudioNode
}
const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12)
const ruidos = new WeakMap<OfflineAudioContext, AudioBuffer>()
function ruido(x: Mesa, t: number, d: number): AudioBufferSourceNode {
  let b = ruidos.get(x.c)
  if (!b) {
    const n = x.c.sampleRate * 3
    ruidos.set(x.c, (b = x.c.createBuffer(2, n, x.c.sampleRate)))
    let s = 4711
    for (const k of [0, 1]) {
      const y = b.getChannelData(k)
      for (let i = 0; i < n; i++) y[i] = ((s = (Math.imul(s, 1664525) + 1013904223) | 0) / 0x80000000)
    }
  }
  const f = new AudioBufferSourceNode(x.c, { buffer: b, loop: true })
  f.start(t, acaso(t * 100) * 2)
  f.stop(t + d)
  return f
}
function osc(x: Mesa, type: OscillatorType, frequency: number, t: number, d: number, detune = 0): OscillatorNode {
  const o = new OscillatorNode(x.c, { type, frequency, detune })
  o.start(t)
  o.stop(t + d)
  return o
}
const filtro = (x: Mesa, type: BiquadFilterType, frequency: number, Q = 0.7) => new BiquadFilterNode(x.c, { type, frequency, Q })
/** Um valor que vai passando por estes pontos: [quando, quanto], em linha reta ou em curva. */
function passa(p: AudioParam, pontos: [number, number][], curva = true) {
  pontos.forEach(([t, v], i) => (i ? (curva ? p.exponentialRampToValueAtTime(Math.max(1e-4, v), t) : p.linearRampToValueAtTime(v, t)) : p.setValueAtTime(curva ? Math.max(1e-4, v) : v, t)))
}
/** Bate e vai sumindo. */
function cai(x: Mesa, t: number, ataque: number, v: number, d: number): GainNode {
  const g = new GainNode(x.c, { gain: 0 })
  passa(g.gain, [[t, 0], [t + ataque, v]], false)
  passa(g.gain, [[t + ataque, v], [t + ataque + d, 0]])
  return g
}
/** Para a saída, de um lado para o outro, com um tanto indo para a sala. */
function sai(x: Mesa, no: AudioNode, sala: number, pan = 0, para = pan, t = 0, d = 0) {
  let y = no
  if (pan || para) {
    const p = new StereoPannerNode(x.c, { pan })
    if (para !== pan) passa(p.pan, [[t, pan], [t + d, para]], false)
    y = no.connect(p)
  }
  y.connect(x.seco)
  if (sala) y.connect(new GainNode(x.c, { gain: sala })).connect(x.sala)
}
/** Esquenta o som: os graves ganham harmônicos e aparecem até no alto-falante do celular. */
function esquenta(x: Mesa, quanto = 2.4) {
  const curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * quanto) / Math.tanh(quanto))
  return new WaveShaperNode(x.c, { curve })
}
/** A sala: um eco que some em `dura` segundos e vai perdendo os agudos. */
function sala(c: OfflineAudioContext, dura: number): AudioBuffer {
  const sr = c.sampleRate
  const n = Math.round(dura * sr)
  const b = c.createBuffer(2, n, sr)
  let s = 90210
  for (const k of [0, 1]) {
    const y = b.getChannelData(k)
    let grave = 0
    for (let i = Math.round((0.011 + 0.006 * k) * sr); i < n; i++) {
      const p = i / n
      s = (Math.imul(s, 1664525) + 1013904223) | 0
      grave += (s / 0x80000000 - grave) * (0.75 - 0.6 * p)
      y[i] = grave * Math.pow(10, -3 * p) * (1 - p)
    }
  }
  return b
}

// ---------- os instrumentos ----------
export const SOM = {
  /** Impacto grave, com cauda. */
  boom(x: Mesa, t: number, v: number, { d = 1.3, n = 29 }: Jeito) {
    const f = hz(n)
    const o = osc(x, 'sine', f, t, d + 0.1)
    passa(o.frequency, [[t, f * 3.6], [t + 0.09, f * 1.2], [t + d, f]])
    const g = cai(x, t, 0.003, v, d)
    o.connect(esquenta(x)).connect(g)
    sai(x, g, 0.12)
    const lp = filtro(x, 'lowpass', 1400)
    passa(lp.frequency, [[t, 1400], [t + 0.2, 180]])
    const h = cai(x, t, 0.002, v * 0.55, 0.2)
    ruido(x, t, 0.3).connect(lp).connect(h)
    sai(x, h, 0.6)
  },
  bumbo(x: Mesa, t: number, v: number, { d = 0.3, n = 31 }: Jeito) {
    const f = hz(n)
    const o = osc(x, 'sine', f, t, d + 0.05)
    passa(o.frequency, [[t, f * 4.2], [t + 0.055, f * 1.1], [t + d, f]])
    const g = cai(x, t, 0.002, v, d)
    o.connect(esquenta(x, 1.8)).connect(g)
    sai(x, g, 0.03)
    const h = cai(x, t, 0.0005, v * 0.3, 0.012)
    ruido(x, t, 0.03).connect(filtro(x, 'highpass', 2500)).connect(h)
    sai(x, h, 0)
  },
  palma(x: Mesa, t: number, v: number) {
    const f = filtro(x, 'bandpass', 1700, 0.8)
    const g = new GainNode(x.c, { gain: 0 })
    const p = v * 2.4
    for (const q of [0, 0.011, 0.023]) passa(g.gain, [[t + q, p], [t + q + 0.009, p * 0.25]])
    passa(g.gain, [[t + 0.034, p * 0.8], [t + 0.2, 0]])
    ruido(x, t, 0.22).connect(f).connect(g)
    sai(x, g, 0.35)
  },
  chiado(x: Mesa, t: number, v: number, { d = 0.05, pan = 0.2 }: Jeito) {
    const g = cai(x, t, 0.001, v, d)
    ruido(x, t, d + 0.02).connect(filtro(x, 'highpass', 7800)).connect(g)
    sai(x, g, 0.05, pan)
  },
  /** Ar passando pela tela. */
  sopro(x: Mesa, t: number, v: number, { d = 0.6, de = 300, ate = 3200, k = 0.6, pan = -0.6, para = 0.6 }: Jeito) {
    const f = filtro(x, 'bandpass', de, 0.9)
    passa(f.frequency, [[t, de], [t + d * k, ate], [t + d, de * 1.7]])
    const g = new GainNode(x.c, { gain: 0 })
    passa(g.gain, [[t, 0.001], [t + d * k, v * 1.5], [t + d, 0]])
    ruido(x, t, d).connect(f).connect(g)
    sai(x, g, 0.25, pan, para, t, d)
  },
  /** Tensão que cresce e para de uma vez: o que vem depois bate mais forte. */
  subida(x: Mesa, t: number, v: number, { d = 1, n = 45 }: Jeito) {
    const cresce = (q: number) => {
      const g = new GainNode(x.c, { gain: 0 })
      passa(g.gain, [[t, q * 0.03], [t + d - 0.015, q]])
      g.gain.linearRampToValueAtTime(0, t + d)
      return g
    }
    const f = filtro(x, 'bandpass', 400, 1.1)
    passa(f.frequency, [[t, 400], [t + d, 7500]])
    const g = cresce(v)
    ruido(x, t, d).connect(f).connect(g)
    sai(x, g, 0.2, -0.3, 0.3, t, d)
    const lp = filtro(x, 'lowpass', 300)
    passa(lp.frequency, [[t, 300], [t + d, 5200]])
    const h = cresce(v * 0.35)
    for (const c of [-9, 0, 8]) {
      const o = osc(x, 'sawtooth', hz(n), t, d, c)
      passa(o.frequency, [[t, hz(n)], [t + d, hz(n + 12)]])
      o.connect(lp)
    }
    lp.connect(h)
    sai(x, h, 0.25)
  },
  /** Acorde que chega devagar e fica embaixo de tudo. */
  acorde(x: Mesa, t: number, v: number, { ns = [], d = 2, a = 0.6, claro = 2000 }: Jeito) {
    vozes(x, t, d, ns, claro, [[t, 260], [t + a, claro], [t + d, claro * 0.4]], (g) => {
      const solta = Math.min(1.1, d * 0.35)
      passa(g, [[t, 0], [t + a, v], [t + Math.max(a, d - solta), v * 0.8], [t + d, 0]], false)
    })
  },
  /** Acorde que bate e vai sumindo. */
  golpe(x: Mesa, t: number, v: number, { ns = [], d = 2, claro = 3600, metal }: Jeito) {
    const a = metal ? 0.05 : 0.004
    vozes(x, t, d, ns, claro, metal ? [[t, 300], [t + a * 2, claro], [t + d, 200]] : [[t, claro], [t + d * 0.35, claro * 0.3], [t + d, 260]], (g) => {
      passa(g, [[t, 0], [t + a, v]], false)
      passa(g, [[t + a, v], [t + d, 0]])
    }, metal ? 0 : 48)
  },
  /** Nota curta e dedilhada. */
  nota(x: Mesa, t: number, v: number, { n = 72, d = 0.35, claro = 4200, pan = 0 }: Jeito) {
    const lp = filtro(x, 'lowpass', claro, 1.4)
    passa(lp.frequency, [[t, claro], [t + d * 0.6, 420]])
    const g = cai(x, t, 0.003, v * 0.45, d)
    for (const c of [-6, 6]) osc(x, 'sawtooth', hz(n), t, d + 0.05, c).connect(lp)
    osc(x, 'square', hz(n - 12), t, d + 0.05).connect(new GainNode(x.c, { gain: 0.5 })).connect(lp)
    lp.connect(g)
    sai(x, g, 0.3, pan)
  },
  /** Tecla de piano: o martelo e a corda, com os harmônicos de cima sumindo antes. */
  piano(x: Mesa, t: number, v: number, { n = 60, d = 1.9, pan = 0 }: Jeito) {
    const f = hz(n)
    const g = new GainNode(x.c, { gain: v * 0.55 })
    ;[1, 0.5, 0.3, 0.17, 0.1, 0.06].forEach((a, i) => {
      const k = i + 1
      const some = d / (1 + i * 0.6)
      // (a corda é dura: os harmônicos sobem um pouquinho além da conta)
      osc(x, 'sine', f * k * Math.sqrt(1 + 0.0004 * k * k), t, some + 0.05).connect(cai(x, t, 0.004, a, some)).connect(g)
    })
    const h = cai(x, t, 0.0008, v * 0.14, 0.03)
    ruido(x, t, 0.05).connect(filtro(x, 'bandpass', 1500, 0.8)).connect(h)
    sai(x, h, 0.1, pan)
    sai(x, g, 0.4, pan)
  },
  /** O chip dos videogames antigos: uma onda quadrada, com o volume em degraus. */
  chip(x: Mesa, t: number, v: number, { n = 72, d = 0.1, pan = 0 }: Jeito) {
    const g = new GainNode(x.c, { gain: 0 })
    passa(g.gain, [[t, 0], [t + 0.002, v * 0.3], [t + d * 0.45, v * 0.3], [t + d * 0.45 + 0.002, v * 0.17], [t + d - 0.004, v * 0.17], [t + d, 0]], false)
    osc(x, 'square', hz(n), t, d).connect(filtro(x, 'lowpass', 9000)).connect(g)
    sai(x, g, 0.05, pan)
  },
  /** Sininho de vidro. */
  sino(x: Mesa, t: number, v: number, { n = 84, d = 1.5, pan = 0 }: Jeito) {
    const f = hz(n)
    const o = osc(x, 'sine', f, t, d + 0.1)
    const funda = new GainNode(x.c, { gain: 0 })
    passa(funda.gain, [[t, f * 1.5], [t + d * 0.3, f * 0.03]])
    osc(x, 'sine', f * 3.01, t, d + 0.1).connect(funda).connect(o.frequency)
    const g = cai(x, t, 0.002, v, d)
    o.connect(g)
    sai(x, g, 0.45, pan)
  },
  /** Sinal digital falhando: pedacinhos de tom e de chiado. */
  falha(x: Mesa, t: number, v: number, { d = 0.4, n = 1 }: Jeito) {
    let q = t
    for (let i = 0; q < t + d; i++) {
      const s = n * 53 + i * 7
      const dur = 0.014 + 0.045 * acaso(s)
      if (acaso(s + 1) > 0.28) {
        const g = new GainNode(x.c, { gain: 0 })
        const f = v * (1 - (0.6 * (q - t)) / d) * (0.5 + 0.5 * acaso(s + 2))
        passa(g.gain, [[q, 0], [q + 0.001, f], [q + dur - 0.001, f], [q + dur, 0]], false)
        if (i % 3 === 1) ruido(x, q, dur).connect(filtro(x, 'bandpass', 900 + 5000 * acaso(s + 3), 2)).connect(g)
        else osc(x, i % 3 ? 'sawtooth' : 'square', 90 * Math.pow(2, 5 * acaso(s + 4)), q, dur).connect(filtro(x, 'lowpass', 5200)).connect(g)
        sai(x, g, 0.12, acaso(s + 5) * 1.4 - 0.7)
      }
      q += dur
    }
  },
  /** A luz de neon ligada: um zumbido baixinho. */
  zumbe(x: Mesa, t: number, v: number, { d = 2 }: Jeito) {
    const f = filtro(x, 'bandpass', 760, 0.6)
    osc(x, 'sawtooth', 110, t, d).connect(f)
    osc(x, 'sawtooth', 110.6, t, d).connect(f)
    osc(x, 'square', 220, t, d).connect(new GainNode(x.c, { gain: 0.4 })).connect(f)
    const g = new GainNode(x.c, { gain: 0 })
    passa(g.gain, [[t, 0], [t + 0.02, v], [t + 0.07, v * 0.2], [t + 0.12, v], [t + 0.2, v * 0.4], [t + 0.26, v], [t + d - 0.2, v * 0.8], [t + d, 0]], false)
    f.connect(g)
    sai(x, g, 0.1)
  },
  faisca(x: Mesa, t: number, v: number) {
    for (let i = 0; i < 5; i++) {
      const q = t + i * 0.017 + 0.012 * acaso(t * 10 + i)
      const g = cai(x, q, 0.0006, v * (1 - i * 0.16), 0.012 + 0.02 * acaso(i + 4))
      ruido(x, q, 0.05).connect(filtro(x, 'highpass', 3200)).connect(g)
      sai(x, g, 0.3, i % 2 ? 0.5 : -0.5)
    }
    const o = osc(x, 'sine', 2600, t, 0.12)
    passa(o.frequency, [[t, 2600], [t + 0.1, 500]])
    const h = cai(x, t, 0.001, v * 0.4, 0.09)
    o.connect(h)
    sai(x, h, 0.3)
  },
  /** O traço de luz correndo. */
  traco(x: Mesa, t: number, v: number, { d = 1 }: Jeito) {
    const f = filtro(x, 'lowpass', 1200, 4)
    passa(f.frequency, [[t, 500], [t + d, 3400]])
    const g = new GainNode(x.c, { gain: 0 })
    passa(g.gain, [[t, 0], [t + d * 0.3, v * 0.4], [t + d * 0.92, v * 0.6], [t + d, 0]], false)
    for (const c of [-12, 12]) {
      const o = osc(x, 'sawtooth', 110, t, d, c)
      passa(o.frequency, [[t, 110], [t + d, 220]])
      o.connect(f)
    }
    f.connect(g)
    sai(x, g, 0.25, -0.7, 0.7, t, d)
  },
  clique(x: Mesa, t: number, v: number) {
    ;[0, 0.075].forEach((q, i) => {
      const g = cai(x, t + q, 0.0005, v * (i ? 1 : 1.8), 0.014)
      ruido(x, t + q, 0.03).connect(filtro(x, 'bandpass', i ? 3400 : 2300, 1.6)).connect(g)
      sai(x, g, 0.12)
      const h = cai(x, t + q, 0.0005, v * 0.7, 0.02)
      osc(x, 'sine', i ? 1500 : 950, t + q, 0.04).connect(h)
      sai(x, h, 0.08)
    })
  },
  /** O estouro do confete e os papeizinhos caindo. */
  estouro(x: Mesa, t: number, v: number) {
    const f = filtro(x, 'bandpass', 1300, 0.7)
    const g = cai(x, t, 0.001, v * 2.4, 0.13)
    ruido(x, t, 0.2).connect(f).connect(g)
    sai(x, g, 0.7)
    for (let i = 0; i < 16; i++) {
      const q = t + 0.08 + 0.9 * acaso(i) ** 1.4
      const h = cai(x, q, 0.001, v * 0.36 * (1 - (q - t) * 0.7), 0.02)
      ruido(x, q, 0.04).connect(filtro(x, 'bandpass', 4200 + 3800 * acaso(i + 30), 3)).connect(h)
      sai(x, h, 0.3, acaso(i + 60) * 1.6 - 0.8)
    }
  },
  /** Alguma coisa raspando: papel que rasga, giz, marca-texto, a fita de vídeo. claro = onde ela soa; k = o quanto ela apita. */
  raspa(x: Mesa, t: number, v: number, { d = 0.3, claro = 2600, k = 0.6, pan = 0, para = pan }: Jeito) {
    const f = filtro(x, 'bandpass', claro, k)
    const g = new GainNode(x.c, { gain: 0 })
    // o volume treme, como na mão de quem raspa
    const n = Math.max(3, Math.round(d * 70))
    passa(g.gain, [[t, 0], ...cada(n, (i): [number, number] => [t + ((i + 1) / (n + 1)) * d, v * 2 * (0.2 + 0.8 * acaso(t * 31 + i)) * Math.sin((Math.PI * (i + 1)) / (n + 1)) ** 0.5]), [t + d, 0]], false)
    ruido(x, t, d).connect(f).connect(g)
    sai(x, g, 0.18, pan, para, t, d)
  },
  /** Alguma coisa pousando: um papel na mesa, um cartão, um carimbo. */
  baque(x: Mesa, t: number, v: number, { n = 40, d = 0.13, claro = 1300, pan = 0 }: Jeito) {
    const f = hz(n)
    const o = osc(x, 'sine', f, t, d + 0.03)
    passa(o.frequency, [[t, f * 2.6], [t + 0.03, f * 1.2], [t + d, f]])
    const g = cai(x, t, 0.0015, v * 0.8, d)
    o.connect(esquenta(x, 1.6)).connect(g)
    sai(x, g, 0.05, pan)
    const h = cai(x, t, 0.0008, v * 1.1, 0.045)
    ruido(x, t, 0.07).connect(filtro(x, 'lowpass', claro)).connect(h)
    sai(x, h, 0.25, pan)
  },
  /** A lata de spray. */
  jato(x: Mesa, t: number, v: number, { d = 0.4, pan = -0.4, para = 0.4 }: Jeito) {
    const g = new GainNode(x.c, { gain: 0 })
    passa(g.gain, [[t, 0], [t + 0.012, v], [t + Math.max(0.02, d - 0.05), v * 0.8], [t + Math.max(0.03, d), 0]], false)
    ruido(x, t, d + 0.02).connect(filtro(x, 'highpass', 3200)).connect(filtro(x, 'lowpass', 9500)).connect(g)
    sai(x, g, 0.12, pan, para, t, d)
  },
  /** O projetor de filme: 18 quadros por segundo, com o motor atrás. */
  projetor(x: Mesa, t: number, v: number, { d = 3 }: Jeito) {
    const g = new GainNode(x.c, { gain: 0 })
    passa(g.gain, [[t, 0], [t + Math.min(0.2, d * 0.1), v], [t + d * 0.8, v * 0.75], [t + d, 0]], false)
    for (const q of cada(d * 18, (i) => t + i / 18)) ruido(x, q, 0.03).connect(filtro(x, 'bandpass', 1500 + 700 * acaso(q * 3), 1.5)).connect(cai(x, q, 0.0008, 0.6 + 0.3 * acaso(q * 7), 0.016)).connect(g)
    ruido(x, t, d).connect(filtro(x, 'bandpass', 420, 0.9)).connect(new GainNode(x.c, { gain: 0.12 })).connect(g)
    sai(x, g, 0.06)
  },
  /** A agulha no disco de vinil. */
  vinil(x: Mesa, t: number, v: number, { d = 3 }: Jeito) {
    for (let i = 0; i < d * 12; i++) {
      const q = t + d * acaso(i * 3.1 + 5)
      const g = cai(x, q, 0.0004, v * (0.2 + 0.8 * acaso(i + 9) ** 3), 0.006)
      ruido(x, q, 0.012).connect(filtro(x, 'bandpass', 2400 + 2600 * acaso(i), 1)).connect(g)
      sai(x, g, 0.02, acaso(i + 2) * 1.2 - 0.6)
    }
  },
  /** Uma gota: a nota escorrega para cima. */
  gota(x: Mesa, t: number, v: number, { n = 76, d = 0.13, pan = 0 }: Jeito) {
    const f = hz(n)
    const o = osc(x, 'sine', f, t, d + 0.04)
    passa(o.frequency, [[t, f * 0.5], [t + 0.05, f * 1.15], [t + d, f * 1.3]])
    const g = cai(x, t, 0.004, v, d)
    o.connect(g)
    sai(x, g, 0.45, pan)
  },
  /** Uma plaquinha que vira: o painel do aeroporto, uma peça que encaixa. */
  aba(x: Mesa, t: number, v: number, { k = 1, pan = 0 }: Jeito) {
    const g = cai(x, t, 0.0004, v * 1.5, 0.015)
    ruido(x, t, 0.03).connect(filtro(x, 'bandpass', 2700 * k, 1.1)).connect(g)
    sai(x, g, 0.12, pan)
    const h = cai(x, t, 0.0004, v * 0.5, 0.028)
    osc(x, 'triangle', 430 * k, t, 0.05).connect(h)
    sai(x, h, 0.05, pan)
  },
  /** Muita gente gritando, longe. */
  torcida(x: Mesa, t: number, v: number, { d = 2, a = 0.5 }: Jeito) {
    ;[[640, -0.55, 1], [1180, 0.55, 0.85], [2300, 0, 0.35]].forEach(([f, pan, s], j) => {
      const g = new GainNode(x.c, { gain: 0 })
      const n = Math.floor((d - a) / 0.22)
      passa(g.gain, [[t, 0], [t + a, v * s], ...cada(n - 1, (i): [number, number] => [t + a + (i + 1) * 0.22, v * s * (0.7 + 0.35 * acaso(i * 3 + j))]), [t + d, 0]], false)
      ruido(x, t, d).connect(filtro(x, 'bandpass', f, 1.3)).connect(g)
      sai(x, g, 0.5, pan)
    })
  },
  tecla: (x: Mesa, t: number, v: number, { n = 0 }: Jeito) => somDeMotion(x.c, x.seco, 'tecla', t, v * 1.6, { var: n }),
  pop: (x: Mesa, t: number, v: number, { k = 1 }: Jeito) => somDeMotion(x.c, x.seco, 'pop', t, v * 1.3, { tom: k }),
  tique: (x: Mesa, t: number, v: number, { k = 1 }: Jeito) => somDeMotion(x.c, x.seco, 'tick', t, v * 1.6, { tom: k }),
}
/** As notas de um acorde: cada uma são duas ondas um pouco desafinadas, uma de cada lado, e o corpo no meio. */
function vozes(x: Mesa, t: number, d: number, ns: number[], claro: number, abre: [number, number][], volume: (g: AudioParam) => void, limpos = 48) {
  const f = filtro(x, 'lowpass', claro, 0.6)
  passa(f.frequency, abre)
  const g = new GainNode(x.c, { gain: 0 })
  volume(g.gain)
  const cada = 0.55 / Math.sqrt(Math.max(1, ns.length))
  const [esq, dir, meio] = [-0.65, 0.65, 0].map((pan) => {
    const p = new StereoPannerNode(x.c, { pan })
    p.connect(f)
    return p
  })
  for (const n of ns) {
    osc(x, 'triangle', hz(n), t, d).connect(new GainNode(x.c, { gain: cada })).connect(meio)
    // (abaixo de `limpos`, as notas graves ficam sem os harmônicos: em dente de serra, elas embolam)
    if (n < limpos) continue
    osc(x, 'sawtooth', hz(n), t, d, -7).connect(new GainNode(x.c, { gain: cada * 0.6 })).connect(esq)
    osc(x, 'sawtooth', hz(n), t, d, 6).connect(new GainNode(x.c, { gain: cada * 0.6 })).connect(dir)
  }
  f.connect(g)
  sai(x, g, 0.35)
}

// ---------- as partituras ----------
const DO_MODELO: Record<string, Partitura> = {
  ...DAS_ABERTURAS,
  aurora: ({ D, k, m, palavras }) => [
    [0, 'acorde', 0.32, { ns: RE, d: D, a: 1.1 * k, claro: 2100 }],
    [0, 'sopro', 0.16, { d: 1.8 * k, de: 220, ate: 1500, k: 0.5 }],
    [0.2 * k, 'boom', 0.5, { n: 26, d: 1.8 }],
    ...cada(Math.min(6, palavras), (i): Nota => [(0.28 + i * 0.09) * k, 'sino', 0.26, { n: [74, 78, 81, 85, 86, 90][i], d: 2, pan: i % 2 ? 0.35 : -0.35 }]),
    !!m.sub && [0.95 * k, 'sino', 0.2, { n: 93, d: 1.8 }],
    ...ritmo(2 * k, D, 0.75, (i, t) => [[t, 'sino', 0.1, { n: [81, 85, 78, 86][i % 4], d: 1.6, pan: i % 2 ? 0.5 : -0.5 }]]),
  ],
  cinetica: ({ D, m }) => {
    const { gs, passo, fimA } = tempoTipografia(m.titulo, D)
    const sobe = Math.min(0.5, fimA)
    return [
      ...gs.flatMap((_, i): Nota[] => [
        [i * passo, 'bumbo', 0.95],
        [i * passo, 'golpe', 0.6, { ns: [28, 40, 52, 59], d: Math.min(0.45, passo), claro: 2600 }],
        [i * passo, 'palma', i % 2 ? 0.6 : 0.25],
      ]),
      sobe > 0 && [fimA - sobe, 'subida', 0.35, { d: sobe, n: 52 }],
      [fimA, 'boom', 1, { n: 28, d: 1.6 }],
      [fimA, 'golpe', 0.9, { ns: [40, 52, 55, 59, 64, 66], d: Math.min(2.8, D - fimA) }],
      [fimA, 'sopro', 0.42, { d: 0.55, ate: 4200, k: 0.35 }],
      !!m.sub && [fimA + 0.35 * Math.min(1, (D - fimA) / 1.6), 'sopro', 0.28, { d: 0.35, de: 900, ate: 5200, k: 0.5 }],
      ...ritmo(fimA + passo * 2, D, passo * 2, (_, t) => [
        [t, 'bumbo', 0.65],
        [t - passo, 'chiado', 0.2],
        [t, 'golpe', 0.4, { ns: [40, 52, 59, 64], d: passo * 1.6, claro: 1900 }],
        [t + passo, 'palma', 0.32],
      ]),
    ]
  },
  vidro: ({ D, k, m, palavras }) => [
    [0, 'acorde', 0.26, { ns: [41, 53, 60, 64, 67], d: D, a: 0.9 * k, claro: 2700 }],
    [0.08 * k, 'sopro', 0.32, { d: 0.95 * k, de: 500, ate: 5400, k: 0.4 }],
    [0.35 * k, 'boom', 0.5, { n: 29, d: 1.4 }],
    ...cada(Math.min(6, palavras), (i): Nota => [(0.4 + i * 0.08) * k, 'sino', 0.25, { n: [77, 81, 84, 88, 89, 93][i], pan: i % 2 ? 0.3 : -0.3 }]),
    ...brilhos(0.75 * k, 1.2 * k, 9, 0.1, [89, 91, 93, 96, 98]),
    !!m.sub && [k, 'sino', 0.16, { n: 96, d: 1.6 }],
    ...ritmo(2.2 * k, D, 0.6, (i, t) => [[t, 'sino', 0.09, { n: [84, 88, 81, 89][i % 4], d: 1.4, pan: i % 2 ? 0.6 : -0.6 }]]),
  ],
  cortina: ({ D, k, palavras }) => [
    [0, 'sopro', 0.65, { d: 0.66 * k, de: 260, ate: 2600, k: 0.75, pan: -0.8, para: 0.3 }],
    [0.6 * k, 'sopro', 0.65, { d: 0.75 * k, de: 320, ate: 3800, k: 0.35, pan: 0.4, para: -0.8 }],
    [0.62 * k, 'boom', 0.9, { n: 31, d: 1.4 }],
    [0.95 * k, 'golpe', 0.8, { ns: [43, 55, 59, 62, 66, 69], d: 2.4 }],
    [0.7 * k, 'acorde', 0.22, { ns: [43, 50, 59, 66], d: D - 0.7 * k, a: 0.5 * k }],
    ...cada(Math.min(6, palavras), (i): Nota => [(0.95 + i * 0.07) * k, 'nota', 0.45, { n: [67, 71, 74, 78, 79, 83][i], pan: i % 2 ? 0.3 : -0.3 }]),
    [1.1 * k, 'sopro', 0.2, { d: 0.4 * k, de: 1200, ate: 5600, k: 0.5 }],
    ...ritmo(2 * k, D, 0.5, (i, t) => [[t, 'nota', 0.24, { n: [71, 74, 78, 74][i % 4], pan: i % 2 ? 0.5 : -0.5 }]]),
  ],
  neon: ({ D, k }) => [
    [0, 'traco', 0.42, { d: 1.05 * k }],
    [0.95 * k, 'faisca', 0.75],
    [1.08 * k, 'faisca', 0.5],
    [0.95 * k, 'zumbe', 0.12, { d: D - 0.95 * k }],
    [1.25 * k, 'boom', 0.85, { n: 33, d: 1.5 }],
    [1.25 * k, 'golpe', 0.8, { ns: [45, 57, 60, 64, 71], d: 2.4 }],
    ...ritmo(1.25 * k, D, 0.15, (i, t) => [
      [t, 'nota', 0.42, { n: [57, 64, 69, 72, 69, 64, 60, 64][i % 8], d: 0.22, pan: i % 2 ? 0.4 : -0.4 }],
      i % 4 === 0 && i > 0 && [t, 'bumbo', 0.7],
      i % 8 === 4 && [t, 'palma', 0.38],
    ]),
  ],
  glitch: ({ D, k, m }) => [
    [0, 'falha', 0.34, { d: 0.5 * k, n: 1 }],
    [0.5 * k, 'falha', 0.18, { d: 0.6 * k, n: 2 }],
    [0.12 * k, 'boom', 0.95, { n: 26, d: 1.8 }],
    [0.12 * k, 'acorde', 0.36, { ns: [38, 45, 50, 53], d: D - 0.12 * k, a: 0.15, claro: 1100 }],
    [1.1 * k, 'golpe', 0.75, { ns: [50, 57, 62, 65, 69], d: 1.8 }],
    [D * 0.62, 'falha', 0.3, { d: 0.3, n: 3 }],
    [D * 0.62, 'bumbo', 0.8],
    ...(m.sub ? cada(9, (i): Nota => [(0.9 + i * 0.09) * k, 'tique', 0.2, { k: 0.8 + 0.4 * acaso(i) }]) : []),
    ...ritmo(1.6 * k, D, 0.4, (i, t) => [[t, 'nota', 0.36, { n: [50, 62, 57, 65][i % 4], d: 0.2, claro: 2600, pan: i % 2 ? 0.5 : -0.5 }]]),
  ],
  digita: ({ D, k, m }) => {
    const cs = [...m.titulo.trim().replace(/\s+/g, ' ')]
    const { ini, dura } = tempoDigita(cs.length, D)
    const foi = ini + dura + 0.12
    return [
      [0, 'acorde', 0.14, { ns: [41, 48, 57, 64], d: D, a: 0.8 * k, claro: 1500 }],
      [0.05 * k, 'pop', 0.6, { k: 0.8 }],
      ...cs.flatMap((l, i): Nota[] => (l === ' ' ? [] : [[ini + ((i + 0.5) / cs.length) * dura, 'tecla', 0.8, { n: i }]])),
      [foi, 'clique', 1],
      [foi + 0.03, 'sopro', 0.3, { d: 0.5, de: 500, ate: 4600, k: 0.45 }],
      [foi + 0.14, 'sino', 0.3, { n: 84 }],
      [foi + 0.25, 'sino', 0.3, { n: 91, d: 2 }],
      [foi + 0.14, 'acorde', 0.26, { ns: [41, 53, 60, 64, 69], d: Math.max(0.5, D - foi - 0.14), a: 0.12, claro: 2600 }],
    ]
  },
  marca: ({ D, k }) => [
    [0, 'sopro', 0.4, { d: 0.34 * k, de: 300, ate: 4200, k: 0.5, pan: -0.4, para: 0.4 }],
    [0.16 * k, 'boom', 0.9, { n: 24, d: 1.8 }],
    [0.16 * k, 'acorde', 0.32, { ns: DO, d: D - 0.16 * k, a: 0.06, claro: 2800 }],
    [0.16 * k, 'sino', 0.3, { n: 79, d: 2, pan: -0.3 }],
    [0.42 * k, 'sino', 0.3, { n: 84, d: 2, pan: 0.3 }],
    [0.68 * k, 'sino', 0.36, { n: 88, d: 2.6 }],
    ...brilhos(0.85 * k, 0.8 * k, 7, 0.08, [91, 93, 96, 98, 100]),
  ],
  contagem: ({ D }) => {
    const { n, passo } = tempoContagem(D)
    const ult = (n - 1) * passo
    return [
      [0, 'acorde', 0.16, { ns: [33, 45, 52], d: D, a: 0.2, claro: 800 }],
      ...cada(n, (i): Nota[] => [
        [i * passo, 'bumbo', 0.95],
        [i * passo, 'golpe', 0.8, { ns: i === n - 1 ? [57, 69, 76, 81] : [57, 64, 69], d: 0.5 }],
        [i * passo + passo / 2, 'chiado', 0.3],
        [i * passo + passo * 0.75, 'chiado', 0.2, { pan: -0.2 }],
      ]).flat(),
      [ult + 0.1, 'subida', 0.42, { d: passo - 0.12, n: 45 }],
    ]
  },
  inscreva: ({ D, k, palavras }) => {
    const clica = D * CLICA_INSCREVA
    return [
      [0, 'acorde', 0.24, { ns: FA, d: D, a: 0.7 * k, claro: 1900 }],
      ...cada(Math.min(5, palavras), (i): Nota => [(0.1 + i * 0.07) * k, 'nota', 0.45, { n: [65, 69, 72, 76, 77][i], pan: i % 2 ? 0.3 : -0.3 }]),
      [0.42 * k, 'pop', 0.8],
      [clica, 'clique', 1.2],
      [clica, 'boom', 0.55, { n: 29, d: 1 }],
      [clica + 0.14, 'sino', 0.36, { n: 88, d: 1.8 }],
      [clica + 0.32, 'sino', 0.36, { n: 93, d: 2.2 }],
      ...brilhos(clica + 0.12, 0.6, 7, 0.08, [89, 93, 96, 100]),
      ...ritmo(0.9 * k, D, 0.3, (i, t) => [[t, 'nota', 0.26, { n: [65, 72, 69, 76][i % 4], pan: i % 2 ? 0.5 : -0.5 }]]),
    ]
  },
  proximo: ({ D, k }) => [
    ...cama(0, D, [FA, SOL, LA_M, SOL], 0.24),
    [0.3 * k, 'sopro', 0.26, { d: 0.5 * k, k: 0.4 }],
    [0.44 * k, 'sopro', 0.26, { d: 0.5 * k, k: 0.4, pan: 0.6, para: -0.6 }],
    [0.72 * k, 'pop', 0.8],
  ],
  obrigado: ({ D, k }) => [
    [0.1 * k, 'golpe', 0.8, { ns: [36, 48, 55, 60, 64, 67], d: 2.4 }],
    ...[72, 76, 79, 84].map((n, i): Nota => [(0.1 + i * 0.1) * k, 'sino', 0.26, { n, d: 1.8, pan: -0.3 + i * 0.2 }]),
    [0.38 * k, 'estouro', 0.9],
    [0.38 * k, 'boom', 0.5, { n: 24, d: 1.2 }],
    [0.68 * k, 'pop', 0.7],
    ...cama(0.1 * k, D, [DO, SOL, LA_M, FA], 0.2),
  ],
  marcafim: ({ D, k }) => [
    [0, 'acorde', 0.3, { ns: [36, 48, 55, 59, 62], d: D, a: 0.25, claro: 2300 }],
    [0.16 * k, 'boom', 0.6, { n: 24, d: 1.8 }],
    [0.16 * k, 'sino', 0.28, { n: 88, d: 2, pan: 0.3 }],
    [0.44 * k, 'sino', 0.28, { n: 84, d: 2, pan: -0.3 }],
    [0.74 * k, 'sino', 0.34, { n: 79, d: 3 }],
    ...brilhos(0.95 * k, 0.8 * k, 5, 0.07, [91, 95, 98]),
  ],
}
/** Os acordes do Elegante e os do Retrô, e as notas da melodia do Games. */
const DEVAGAR = [DO, LA_M, FA, SOL]
const NOITE = [LA_M, FA, DO, SOL]
const PENTA = [72, 74, 76, 79, 81, 84, 86, 88, 91]

/** Os sons que servem para qualquer vinheta. */
export interface SomDaBiblioteca {
  id: string
  n: string
  /** O desenho dele no cartão: a altura de cada barra (0 a 9). */
  onda: string
  dica: string
  faz: (D: number) => (Nota | false)[]
}
export const BIBLIOTECA: SomDaBiblioteca[] = [
  {
    id: 'impacto', n: 'Impacto', onda: '1111233469754332222222221111', dica: 'A tensão sobe e bate forte',
    faz: (D) => {
      const h = Math.min(1.3, D * 0.34)
      return [
        [0, 'subida', 0.55, { d: h }],
        [h, 'boom', 1, { n: 28, d: 2 }],
        [h, 'golpe', 0.95, { ns: [40, 52, 55, 59, 64, 66], d: Math.min(3.4, D - h) }],
        [h, 'palma', 0.5],
        [h, 'sopro', 0.42, { d: 0.9, ate: 4200, k: 0.12 }],
        [h, 'acorde', 0.14, { ns: [40, 52, 59, 64], d: D - h, a: 0.4, claro: 1500 }],
      ]
    },
  },
  {
    id: 'cinema', n: 'Cinema', onda: '9754322222233697543332222111', dica: 'Metais graves, como num trailer',
    faz: (D) => {
      const h = Math.max(1.3, D * 0.5)
      const bate = (t: number, n: number): Nota[] => [
        [t, 'boom', 0.95, { n: n - 12, d: 2 }],
        [t, 'golpe', 1, { ns: [n - 12, n, n + 7, n + 12, n + 15], d: Math.min(2.6, D - t), claro: 1700, metal: true }],
      ]
      return [...bate(0, 38), ...(h < D - 0.6 ? bate(h, 36) : []), [0.2, 'acorde', 0.2, { ns: [62, 65, 69], d: D - 0.2, a: Math.min(1.8, D * 0.4), claro: 3200 }]]
    },
  },
  {
    id: 'suave', n: 'Suave', onda: '3487799898898898888787776664', dica: 'Um acorde que abre devagar, com sininhos',
    faz: (D) => [
      [0, 'acorde', 0.32, { ns: RE, d: D, a: Math.min(1, D * 0.25), claro: 2000 }],
      ...ritmo(0.35, D, 0.42, (i, t) => [[t, 'sino', 0.09 + 0.17 / (1 + i * 0.25), { n: [78, 81, 85, 90, 86, 81][i % 6], d: 1.8, pan: i % 2 ? 0.4 : -0.4 }]]),
    ],
  },
  {
    id: 'brilho', n: 'Brilho', onda: '5555599755554444433333332211', dica: 'Sininhos que sobem e um acorde claro',
    faz: (D) => {
      const h = Math.min(0.8, D * 0.25)
      return [
        ...brilhos(0, h, 8, 0.2, [79, 83, 86, 88, 91]),
        [h, 'golpe', 0.75, { ns: [43, 55, 59, 62, 66, 71], d: Math.min(3, D - h) }],
        [h, 'sino', 0.36, { n: 91, d: 2.6 }],
        [h, 'boom', 0.5, { n: 31, d: 1.4 }],
        [h, 'acorde', 0.18, { ns: [43, 55, 62, 66], d: D - h, a: 0.3 }],
        ...brilhos(h + 0.3, 1, 8, 0.08, [91, 95, 98, 102]),
      ]
    },
  },
  {
    id: 'animada', n: 'Animada', onda: '9426268842626974262696426462', dica: 'Palmas e acordes alegres, no ritmo',
    faz: (D) => ritmo(0, D, 0.25, (i, t) => {
      const ns = [DO, SOL, LA_M, FA][Math.floor(i / 4) % 4]
      return [
        i % 4 === 0 && [t, 'bumbo', 0.85],
        i % 4 === 2 && [t, 'palma', 0.6],
        [t, 'chiado', i % 2 ? 0.26 : 0.13],
        (i % 4 === 0 || i % 4 === 3) && [t, 'golpe', 0.7, { ns, d: 0.42 }],
        [t, 'nota', 0.42, { n: ns[[2, 4, 3, 4][i % 4]] + 12, d: 0.25, pan: i % 2 ? 0.4 : -0.4 }],
      ]
    }),
  },
  {
    id: 'batida', n: 'Batida', onda: '9432587329532552329632169421', dica: 'Grave forte e pratos rápidos',
    faz: (D) => [
      ...ritmo(0, D, 1 / 6, (i, t) => [
        [0, 5, 8].includes(i % 16) && [t, 'boom', 0.8, { n: i % 16 === 8 ? 29 : 33, d: 0.65 }],
        [4, 12].includes(i % 16) && [t, 'palma', 0.85],
        [t, 'chiado', i % 2 ? 0.14 : 0.26, { pan: i % 4 ? 0.3 : -0.3 }],
        i % 16 === 14 && [t + 1 / 12, 'chiado', 0.2],
      ]),
      ...ritmo(0, D, 4 / 3, (i, t) => [[t, 'golpe', 0.6, { ns: i % 2 ? [53, 57, 60, 64] : [57, 60, 64, 71], d: 1.2, claro: 2400 }]]),
    ],
  },
  {
    id: 'digital', n: 'Digital', onda: '3439754633363336334643355321', dica: 'Falhas de sinal e sintetizador',
    faz: (D) => [
      [0, 'falha', 0.32, { d: 0.45, n: 5 }],
      [0.45, 'boom', 0.85, { n: 33, d: 1.5 }],
      [0.45, 'golpe', 0.8, { ns: [45, 57, 60, 64, 71], d: Math.min(2.4, D - 0.45) }],
      ...ritmo(0.45, D, 0.15, (i, t) => [
        [t, 'nota', 0.42, { n: [57, 69, 64, 72, 67, 76, 64, 72][i % 8], d: 0.2, pan: i % 2 ? 0.5 : -0.5 }],
        i % 4 === 0 && i > 0 && [t, 'bumbo', 0.7],
      ]),
      [D * 0.66, 'falha', 0.24, { d: 0.25, n: 9 }],
    ],
  },
  {
    id: 'passagem', n: 'Sopro', onda: '0012379632111000000000000000', dica: 'Só um sopro que atravessa a tela',
    faz: (D) => {
      const d = Math.min(1.6, D * 0.6)
      return [
        [0, 'sopro', 1, { d, de: 220, ate: 4200, k: 0.55, pan: -0.9, para: 0.9 }],
        [d * 0.55, 'boom', 0.6, { n: 31, d: 1.2 }],
      ]
    },
  },
  {
    id: 'elegante', n: 'Elegante', onda: '9766454554546697654655545453', dica: 'Piano em arpejo, com cordas ao fundo',
    faz: (D) => [
      ...ritmo(0, D, 2, (i, t) => [[t, 'acorde', 0.2, { ns: DEVAGAR[i % 4], d: Math.min(2.4, D - t), a: 0.6, claro: 2600 }]]),
      ...ritmo(0, D, 0.25, (i, t) => {
        const ns = DEVAGAR[Math.floor(i / 8) % 4]
        // sobe pelo acorde e desce de volta
        const k = [1, 2, 3, 4, 5, 4, 3, 2][i % 8]
        return [
          i % 8 === 0 && [t, 'piano', 0.7, { n: ns[0], d: 2.6 }],
          [t, 'piano', i % 8 ? 0.4 + 0.12 * acaso(i) : 0.6, { n: k === 5 ? ns[1] + 24 : ns[k] + 12, pan: -0.25 + k * 0.1 }],
        ]
      }),
    ],
  },
  {
    id: 'suspense', n: 'Suspense', onda: '6332224543222544333596432211', dica: 'Um coração batendo, até a tensão estourar',
    faz: (D) => {
      const h = D * 0.72
      const sobe = Math.min(1.6, h)
      return [
        [0, 'acorde', 0.34, { ns: [26, 38, 45], d: D, a: Math.min(0.6, D * 0.2), claro: 900 }],
        // duas notas vizinhas, uma arranhando a outra
        [0.2, 'acorde', 0.17, { ns: [74, 75], d: D - 0.2, a: D * 0.5, claro: 3800 }],
        ...ritmo(0, h, 1, (_, t) => [
          [t, 'boom', 0.8, { n: 26, d: 0.5 }],
          [t + 0.27, 'boom', 0.55, { n: 26, d: 0.42 }],
        ]),
        ...ritmo(0.5, h, 0.5, (i, t) => [[t, 'tique', 0.34, { k: i % 2 ? 0.8 : 1 }]]),
        [h - sobe, 'subida', 0.42, { d: sobe, n: 38 }],
        [h, 'boom', 1, { n: 26, d: 2 }],
        [h, 'golpe', 0.9, { ns: [38, 50, 57, 62, 63], d: Math.min(2.6, D - h), claro: 1500, metal: true }],
      ]
    },
  },
  {
    id: 'retro', n: 'Retrô', onda: '9548543845393428448653834282', dica: 'Sintetizador e bateria dos anos 80',
    faz: (D) => {
      const p = 0.136
      return [
        ...ritmo(0, D, p * 16, (i, t) => [[t, 'acorde', 0.24, { ns: NOITE[i % 4].slice(1), d: Math.min(p * 17, D - t), a: 0.06, claro: 2400 }]]),
        ...ritmo(0, D, p, (i, t) => {
          const ns = NOITE[Math.floor(i / 16) % 4]
          return [
            // o baixo pula de oitava
            i % 2 === 0 && [t, 'nota', 0.6, { n: ns[0] + (i % 4 ? 12 : 0), d: 0.22, claro: 1500 }],
            i % 4 === 0 && [t, 'bumbo', 0.85],
            i % 8 === 4 && [t, 'palma', 0.8],
            i % 4 === 2 && [t, 'chiado', 0.3],
            [t, 'nota', 0.24, { n: ns[[1, 3, 4, 2, 3, 4, 2, 4][i % 8]] + 24, d: 0.17, claro: 5200, pan: i % 2 ? 0.55 : -0.55 }],
          ]
        }),
      ]
    },
  },
  {
    id: 'games', n: 'Games', onda: '8997787788788698688698688581', dica: 'Musiquinha de videogame antigo',
    faz: (D) => {
      const p = 0.107
      const ini = 0.34
      return [
        // "começou": quatro notas subindo
        ...cada(4, (i): Nota => [i * 0.065, 'chip', 0.9, { n: [79, 84, 88, 91][i], d: i === 3 ? 0.15 : 0.06 }]),
        ...ritmo(ini, D, p, (i, t) => {
          const [baixo, a] = [[48, 0], [43, 1], [45, 2], [41, 3]][Math.floor(i / 16) % 4]
          const k = [0, 2, 4, 2, 5, 4, 2, 4, 0, 2, 4, 6, 5, 4, 2, 1][i % 16]
          return [
            [t, 'chip', 0.62, { n: PENTA[(k + a) % PENTA.length], d: 0.085, pan: i % 2 ? 0.3 : -0.3 }],
            i % 2 === 0 && [t, 'chip', 0.85, { n: baixo + (i % 4 ? 12 : 0), d: 0.1 }],
            i % 4 === 0 && [t, 'bumbo', 0.55, { d: 0.12 }],
            i % 4 === 2 && [t, 'chiado', 0.5, { d: 0.04, pan: 0 }],
          ]
        }),
      ]
    },
  },
]

/** As notas de um som: `auto` = o do modelo (ou, numa imagem, o suave); `lib:…` = um da biblioteca. */
export function partitura(id: string, m: ModeloVinheta | null, D: number): Nota[] {
  const lib = BIBLIOTECA.find((x) => 'lib:' + x.id === id) ?? (m && (m.arte || DO_MODELO[m.id]) ? null : BIBLIOTECA.find((x) => x.id === 'suave')!)
  const tela = m && { D, k: Math.min(1, D / 4), m, palavras: m.titulo.trim().split(/\s+/).filter(Boolean).length }
  const notas = lib ? lib.faz(D) : m!.arte ? partituraDaArte(tela!, m!.arte) : DO_MODELO[m!.id](tela!)
  return notas.filter((x): x is Nota => !!x && x[0] >= 0 && x[0] < D - 0.03)
}

/** Toca a partitura como ela foi escrita, sem o acabamento. */
export async function soar(notas: Nota[], D: number, sr: number): Promise<AudioBuffer> {
  const c = new OfflineAudioContext(2, Math.ceil((D + 0.05) * sr), sr)
  const seco = new GainNode(c, { gain: 0.8 })
  const eco = new ConvolverNode(c, { buffer: sala(c, 2.2) })
  // (o eco não precisa dos graves: eles só embolam)
  const corta = new BiquadFilterNode(c, { type: 'highpass', frequency: 220 })
  corta.connect(eco).connect(new GainNode(c, { gain: 0.9 })).connect(c.destination)
  seco.connect(c.destination)
  const x: Mesa = { c, seco, sala: corta }
  for (const [t, som, v, jeito] of notas) SOM[som](x, t, v, jeito ?? {})
  return c.startRendering()
}
/** O áudio pronto da partitura, do tamanho da vinheta. */
export async function tocarPartitura(notas: Nota[], D: number, sr: number): Promise<{ l: Float32Array; r: Float32Array }> {
  const b = await soar(notas, D, sr)
  const l = b.getChannelData(0)
  const r = b.getChannelData(1)
  // os picos se arredondam: o conjunto fica mais firme e nada estoura
  let pico = 0
  for (let i = 0; i < l.length; i++) pico = Math.max(pico, Math.abs(l[i]), Math.abs(r[i]))
  const k = 1.5 / Math.max(1e-6, pico)
  const teto = 0.9 / Math.tanh(1.5)
  for (const y of [l, r]) for (let i = 0; i < y.length; i++) y[i] = Math.tanh(y[i] * k) * teto
  return { l, r }
}
