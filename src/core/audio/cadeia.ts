// A cadeia que trata a voz. É a mesma em todo lugar: na prévia (thread de áudio do navegador), no cálculo do volume final,
// no MP4 e no WAV que o XML usa. Assim o que se ouve na tela é o que sai no arquivo.
//
// Ordem: som estourado → ruído e eco (por frequência) → nivelamento das falas → zumbido → ronco → "P" → equalizador →
// voz abafada → "S" → compressor → volume escolhido na fala e respiros → volume final → limitador.
import { corteRonco, eqDe, filtro, filtroEq, filtroZumbido, TETO_PADRAO, type AjustesAudio, type Coefs } from './ajustes'
import { FFT } from './fft'

/** Volume em que a voz chega ao compressor e ao "S": com toda gravação no mesmo ponto, os controles agem igual. */
export const REF_LUFS = -23

/** Como é o som de cada arquivo (parte do vídeo). */
export interface PerfilParte {
  /** Ruído de fundo: potência por Hz, uma amostra a cada `passo` Hz. */
  psd: Float32Array
  passo: number
  /** Ganho que leva a voz desta parte a REF_LUFS. */
  entradaDb: number
  /** Zumbido da rede elétrica: cada harmônico achado (Hz) e o quanto ele passa do som em volta (dB). */
  zumb?: Harmonico[]
}
export interface Harmonico {
  f: number
  db: number
}
/** Harmônicos tratados, no máximo; e os de uma tomada de 60 Hz, para quando a gravação não mostra nenhum. */
export const MAX_ZUMB = 10
const ZUMB_PADRAO: Harmonico[] = [60, 120, 180, 240, 300].map((f) => ({ f, db: 12 }))

export type AjustesCadeia = Pick<AjustesAudio, 'ruido' | 'eco' | 'ronco' | 'zumbido' | 'estouro' | 'sibilo' | 'pop' | 'abafa' | 'nivel' | 'eq' | 'centro' | 'teto'> & {
  /** Ganho do fim da cadeia (dB), calculado para chegar ao volume final escolhido. */
  saidaDb: number
}

const dB = (x: number) => Math.pow(10, x / 20)

/** Um filtro de segunda ordem com a memória dele. */
class Filtro {
  private x1 = 0
  private x2 = 0
  private y1 = 0
  private y2 = 0
  c: Coefs = { b0: 1, b1: 0, b2: 0, a1: 0, a2: 0 }
  passar(x: number) {
    const c = this.c
    let y = c.b0 * x + c.b1 * this.x1 + c.b2 * this.x2 - c.a1 * this.y1 - c.a2 * this.y2
    // números quase zero deixam a conta lenta no silêncio
    if (y < 1e-18 && y > -1e-18) y = 0
    this.x2 = this.x1
    this.x1 = x
    this.y2 = this.y1
    this.y1 = y
    return y
  }
  /** Fica com a memória de outro. */
  imitar(o: Filtro) {
    this.x1 = o.x1
    this.x2 = o.x2
    this.y1 = o.y1
    this.y2 = o.y2
  }
}

/** Daqui para cima (linear), a onda bateu no máximo da gravação. */
const NO_TOPO = 0.97

/**
 * Som estourado: a ponta da onda que bateu no máximo da gravação volta a ser redonda. A inclinação dos dois lados diz até
 * onde ela subiria (curva de Hermite). Espera `atraso` amostras, para ver onde a ponta termina.
 */
export class Refaz {
  readonly atraso: number
  private b: Float64Array
  /** Amostras recebidas; onde a ponta de agora começou, a primeira amostra boa depois dela (−1 = ainda não) e o lado. */
  private i = 0
  private ini = -1
  private fim = -1
  private lado = 0
  constructor(atraso: number) {
    this.atraso = atraso
    this.b = new Float64Array(atraso)
  }
  imitar(o: Refaz) {
    this.b.set(o.b)
    this.i = o.i
    this.ini = o.ini
    this.fim = o.fim
    this.lado = o.lado
  }
  passar(x: number, v: number) {
    const { b, atraso: D, i } = this
    const sai = b[i % D]
    b[i % D] = x
    this.i = i + 1
    const lado = x >= NO_TOPO ? 1 : x <= -NO_TOPO ? -1 : 0
    if (this.fim >= 0) {
      // só um tropeço no meio do topo: a ponta continua. Senão, a segunda amostra boa já mostra a inclinação da descida
      if (lado === this.lado) this.fim = -1
      else {
        if (v > 0) this.ponta(this.ini - 1, this.fim, v)
        this.ini = this.fim = -1
      }
    }
    if (this.ini < 0 ? lado : lado === -this.lado) {
      this.ini = i
      this.lado = lado
    } else if (this.ini >= 0 && !lado && this.fim < 0) this.fim = i
    return sai
  }
  /** Refaz as amostras entre `a` (a última boa antes) e `z` (a primeira boa depois). */
  private ponta(a: number, z: number, v: number) {
    const { b, atraso: D } = this
    const L = z - a
    // uma amostra só no topo não é estouro; e a ponta inteira ainda precisa estar aqui
    if (L < 3 || a < 1 || L + 3 > D) return
    const s = this.lado
    const xa = b[a % D] * s
    const xz = b[z % D] * s
    if (xa < 0 || xz < 0) return
    const ma = Math.max(0, xa - b[(a - 1) % D] * s) * L
    const mz = Math.min(0, b[(z + 1) % D] * s - xz) * L
    for (let k = 1; k < L; k++) {
      const t = k / L
      const t2 = t * t
      const t3 = t2 * t
      const p = (2 * t3 - 3 * t2 + 1) * xa + (t3 - 2 * t2 + t) * ma + (3 * t2 - 2 * t3) * xz + (t3 - t2) * mz
      const j = (a + k) % D
      const x = b[j] * s
      if (p > x) b[j] = s * (x + (Math.min(p, 4) - x) * v)
    }
  }
}

/** Limitador com antecedência: o volume baixa antes do pico chegar, e nada passa do teto. */
export class Limitador {
  /** Antecedência, em amostras. */
  readonly atraso: number
  private dl: Float32Array
  private dr: Float32Array
  private req: Float32Array
  private media: Float32Array
  /** Posições em ordem crescente de ganho: a da frente é a menor da janela. */
  private fila: Float64Array
  private ini = 0
  private qtd = 0
  private i = 0
  private env = 1
  private soma: number
  private rel: number
  saiL = 0
  saiR = 0
  /** Nada passa deste pico (linear; o limitador de pico do Tratamento de áudio). */
  teto: number
  constructor(sr: number, tetoDb = TETO_PADRAO) {
    this.teto = dB(tetoDb)
    const L = (this.atraso = Math.round(sr * 0.005))
    this.dl = new Float32Array(L)
    this.dr = new Float32Array(L)
    this.req = new Float32Array(L + 1)
    this.media = new Float32Array(L).fill(1)
    this.fila = new Float64Array(L + 2)
    this.soma = L
    this.rel = 1 - Math.exp(-1 / (sr * 0.06))
  }
  passar(l: number, r: number) {
    const L = this.atraso
    const W = L + 1
    const F = L + 2
    const { req, fila, i } = this
    const pico = Math.max(Math.abs(l), Math.abs(r))
    const g = pico > this.teto ? this.teto / pico : 1
    this.env = Math.min(g, this.env + (1 - this.env) * this.rel)
    req[i % W] = this.env
    if (this.qtd && fila[this.ini] <= i - W) {
      this.ini = (this.ini + 1) % F
      this.qtd--
    }
    while (this.qtd && req[fila[(this.ini + this.qtd - 1) % F] % W] >= this.env) this.qtd--
    fila[(this.ini + this.qtd) % F] = i
    this.qtd++
    const min = req[fila[this.ini] % W]
    const k = i % L
    this.soma += min - this.media[k]
    this.media[k] = min
    const ganho = Math.min(1, this.soma / L)
    this.saiL = this.dl[k] * ganho
    this.saiR = this.dr[k] * ganho
    this.dl[k] = l
    this.dr[k] = r
    this.i = i + 1
  }
}

/** Voz abafada: realça os agudos que ela tem e cria os que faltam, a partir dos médios (harmônicos). */
function abrir(e: { prat: Filtro; sobe: Filtro; alto: Filtro; env: number }, x: number, v: number, atq: number, rel: number) {
  const m = e.sobe.passar(x)
  const q = m < 0 ? -m : m
  e.env += (q - e.env) * (q > e.env ? atq : rel)
  const u = m / (e.env + 1e-5)
  // par e ímpar, na medida do volume dos médios: o brilho acompanha a voz
  const novo = e.alto.passar((u * Math.abs(u) + 0.5 * u * u) * e.env)
  return e.prat.passar(x) + novo * 0.9 * v
}

export class CadeiaVoz {
  readonly sr: number
  /** Atraso total, em amostras (o mesmo com o tratamento ligado ou desligado). */
  readonly atraso: number
  /** Atraso até o ponto onde entram os ganhos de cada fala. */
  readonly atrasoGanho: number
  /** Ouvindo o tratado (true) ou o original. */
  ligada = true
  /** Sai antes do volume final e do limitador (para achar o volume final sem refazer a cadeia toda). */
  semFinal = false

  private n: number
  private hop: number
  private fft: FFT
  private jan: Float32Array
  private somaJan = 0
  private eL: Float32Array
  private eR: Float32Array
  private sL: Float32Array
  private sR: Float32Array
  private re: Float32Array
  private im: Float32Array
  private pos = 0
  private nq = 0
  // ruído e eco, por frequência
  private G: Float32Array
  private Gs: Float32Array
  private snrAnt: Float32Array
  private Geco: Float32Array
  private hist: Float32Array[]
  private hi = 0
  private cauda: Float32Array
  private decai: number
  private lamb: Float32Array[] = []
  private perfis: PerfilParte[] = []
  private parte = 0
  private preFala = 0
  // amostra por amostra (um filtro de cada lado)
  private hp = [0, 1].map(() => [new Filtro(), new Filtro()])
  private eq = [0, 1].map(() => [new Filtro(), new Filtro(), new Filtro(), new Filtro()])
  private eqOn = [false, false, false, false]
  private lp = [new Filtro(), new Filtro()]
  // som estourado, zumbido (só os harmônicos em uso), "P" e voz abafada
  private refaz: Refaz[]
  private zb = [0, 1].map(() => Array.from({ length: MAX_ZUMB }, () => new Filtro()))
  private nz = 0
  private lpP = [new Filtro(), new Filtro()]
  private hpP = [new Filtro(), new Filtro()]
  private envP = 0
  private gP = 1
  private gPalvo = 1
  private abre = [0, 1].map(() => ({ prat: new Filtro(), sobe: new Filtro(), alto: new Filtro(), env: 0 }))
  private conta = 0
  private envS = 0
  private envT = 0
  private gS = 1
  private gSalvo = 1
  private envC = 0
  private gC = 1
  private gCalvo = 1
  private pre = 1
  private preAlvo = 1
  private vol = 1
  private volAlvo = 1
  private saida = 1
  private saidaAlvo = 1
  private mix = 0
  private k: { g: number; rap: number; relS: number; lento: number; atq: number; rel: number; mix: number; relP: number }
  private lim: Limitador
  private secoL: Float32Array
  private secoR: Float32Array
  private is = 0
  private a: AjustesCadeia = { ruido: 0, eco: 0, ronco: 0, zumbido: 0, estouro: 0, sibilo: 0, pop: 0, abafa: 0, nivel: 0, eq: eqDe([0, 0, 0, 0]), centro: false, saidaDb: 0 }

  /** Os dois lados vinham iguais: só o esquerdo passou pelos filtros (e pelo som estourado, com o som mono). */
  private eraIgual = false
  private eraMono = false

  /** Só o limitador do fim da cadeia. */
  static limitador(sr: number, tetoDb?: number) {
    return new Limitador(sr, tetoDb)
  }

  constructor(sr: number) {
    this.sr = sr
    const n = (this.n = sr > 24000 ? 1024 : 512)
    this.hop = n / 4
    this.fft = new FFT(n)
    this.jan = Float32Array.from({ length: n }, (_, i) => Math.sqrt(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)))
    for (const w of this.jan) this.somaJan += w * w
    const v = () => new Float32Array(n)
    this.eL = v()
    this.eR = v()
    this.sL = v()
    this.sR = v()
    this.re = v()
    this.im = v()
    const K = n / 2 + 1
    this.G = new Float32Array(K).fill(1)
    this.Gs = new Float32Array(K).fill(1)
    this.Geco = new Float32Array(K).fill(1)
    this.snrAnt = new Float32Array(K)
    this.cauda = new Float32Array(K)
    this.hist = Array.from({ length: Math.max(1, Math.round((0.045 * sr) / this.hop)) }, () => new Float32Array(K))
    // a cauda do eco perde 60 dB em meio segundo
    this.decai = Math.pow(10, (-6 * this.hop) / sr / 0.5)
    this.lim = new Limitador(sr)
    // 2,7 ms: a ponta estourada mais longa que dá para refazer
    const d = Math.round(sr / 375)
    this.refaz = [new Refaz(d), new Refaz(d)]
    this.atrasoGanho = n + d
    this.atraso = n + d + this.lim.atraso
    this.secoL = new Float32Array(this.atraso)
    this.secoR = new Float32Array(this.atraso)
    const tc = (s: number) => 1 - Math.exp(-1 / (sr * s))
    this.k = { g: tc(0.012), rap: tc(0.001), relS: tc(0.03), lento: tc(0.15), atq: tc(0.006), rel: tc(0.12), mix: tc(0.008), relP: tc(0.05) }
    for (const b of this.lpP) b.c = filtro('passa-baixas', 150, 0, sr)
    for (const b of this.hpP) b.c = filtro('passa-altas', 160, 0, sr)
    for (const x of this.abre) {
      x.sobe.c = filtro('passa-altas', 1800, 0, sr)
      x.alto.c = filtro('passa-altas', 4500, 0, sr)
    }
  }

  ajustar(a: AjustesCadeia) {
    this.a = a
    const { sr } = this
    const hp = filtro('passa-altas', corteRonco(a.ronco / 100), 0, sr)
    const lp = filtro('passa-baixas', 5000, 0, sr)
    for (const lado of [0, 1]) {
      for (const b of this.hp[lado]) b.c = hp
      a.eq.forEach((p, i) => (this.eq[lado][i].c = filtroEq(i, p, sr)))
      this.lp[lado].c = lp
      this.abre[lado].prat.c = filtro('agudos', 4000, 6 * ((a.abafa || 0) / 100), sr)
    }
    this.zumbido()
    this.eqOn = a.eq.map((p) => Math.abs(p.g) > 0.04)
    this.saidaAlvo = dB(a.saidaDb)
    this.lim.teto = dB(a.teto ?? TETO_PADRAO)
  }

  /** Os cortes do zumbido: os harmônicos achados nesta parte do vídeo. */
  private zumbido() {
    const v = (this.a.zumbido || 0) / 100
    const z = this.perfis[this.parte]?.zumb
    const hs = v > 0 ? (z?.length ? z : ZUMB_PADRAO).slice(0, MAX_ZUMB) : []
    this.nz = hs.length
    hs.forEach((h, i) => {
      const c = filtroZumbido(h.f, h.db, v, this.sr)
      this.zb[0][i].c = c
      this.zb[1][i].c = c
    })
  }

  definirPerfis(p: PerfilParte[]) {
    this.perfis = p
    this.zumbido()
    const K = this.n / 2 + 1
    this.lamb = p.map((x) => {
      const out = new Float32Array(K)
      for (let k = 0; k < K; k++) {
        const pos = (k * this.sr) / this.n / x.passo
        const i = Math.min(x.psd.length - 1, Math.floor(pos))
        const j = Math.min(x.psd.length - 1, i + 1)
        out[k] = (x.psd[i] + (x.psd[j] - x.psd[i]) * Math.min(1, pos - i)) * this.sr * this.somaJan + 1e-12
      }
      return out
    })
    this.preAlvo = dB((p[this.parte]?.entradaDb || 0) + this.preFala)
  }

  /** Parte do vídeo e ganhos da fala (dB) neste ponto: antes do compressor (nivelar) e depois (volume da fala). */
  alvo(parte: number, preDb: number, volDb: number) {
    const outra = parte !== this.parte
    this.parte = parte
    if (outra) this.zumbido()
    this.preFala = preDb
    this.preAlvo = dB((this.perfis[parte]?.entradaDb || 0) + preDb)
    this.volAlvo = dB(volDb)
  }

  /** Os ganhos vão direto ao alvo, sem a passagem suave (começo de um arquivo). */
  assentar() {
    this.pre = this.preAlvo
    this.vol = this.volAlvo
    this.saida = this.saidaAlvo
    this.mix = this.ligada ? 1 : 0
  }

  /** O lado direito volta a ser diferente do esquerdo: continua de onde o esquerdo está. */
  private soltarLado() {
    const { hp, eq, lp, zb, lpP, hpP, abre } = this
    for (const [d, e] of [[hp[1], hp[0]], [eq[1], eq[0]], [zb[1], zb[0]]]) d.forEach((f, i) => f.imitar(e[i]))
    for (const f of [lp, lpP, hpP]) f[1].imitar(f[0])
    abre[1].prat.imitar(abre[0].prat)
    abre[1].sobe.imitar(abre[0].sobe)
    abre[1].alto.imitar(abre[0].alto)
    abre[1].env = abre[0].env
  }

  /** Limpa uma janela de som: ruído e eco. */
  private quadro() {
    const { n, jan, re, im, eL, eR, sL, sR, G, Gs, Geco, snrAnt, cauda, decai } = this
    const p0 = this.pos
    const volta = n - 1
    for (let i = 0; i < n; i++) {
      const j = (p0 + i) & volta
      const w = jan[i]
      re[i] = eL[j] * w
      im[i] = eR[j] * w
    }
    const ruido = this.a.ruido / 100
    const eco = this.a.eco / 100
    const lamb = this.lamb[this.parte] || this.lamb[0]
    const usaR = ruido > 0 && !!lamb
    if (usaR || eco > 0) {
      this.fft.direta(re, im)
      const K = n / 2
      const beta = 1 + 1.2 * ruido
      const pisoR = dB(-(4 + 26 * ruido))
      const pisoE = dB(-(3 + 15 * eco))
      const guarda = this.hist[this.hi]
      for (let k = 0; k <= K; k++) {
        const m = (n - k) & volta
        // L e R entram numa FFT só (real e imaginária): esta é a potência média dos dois
        const P = (re[k] * re[k] + im[k] * im[k] + re[m] * re[m] + im[m] * im[m]) * 0.25
        let g = 1
        if (usaR) {
          const gama = Math.min(P / (lamb[k] * beta), 1000)
          const xi = 0.965 * snrAnt[k] + 0.035 * Math.max(gama - 1, 0)
          g = xi / (1 + xi)
          snrAnt[k] = g * g * gama
          if (g < pisoR) g = pisoR
        }
        if (eco > 0) {
          cauda[k] = Math.max(cauda[k] * decai, guarda[k])
          const alvo = Math.max(pisoE, 1 - eco * Math.sqrt((0.16 * cauda[k]) / (P + 1e-12)))
          Geco[k] += (alvo - Geco[k]) * 0.45
          g *= Geco[k]
          guarda[k] = P
        }
        G[k] = g
      }
      this.hi = (this.hi + 1) % this.hist.length
      // suaviza entre as frequências vizinhas, sem baixar as que são voz
      for (let k = 0; k <= K; k++) Gs[k] = Math.max(G[k], 0.25 * G[k ? k - 1 : 0] + 0.5 * G[k] + 0.25 * G[k < K ? k + 1 : K])
      re[0] *= Gs[0]
      im[0] *= Gs[0]
      re[K] *= Gs[K]
      im[K] *= Gs[K]
      for (let k = 1; k < K; k++) {
        const g = Gs[k]
        const m = n - k
        re[k] *= g
        im[k] *= g
        re[m] *= g
        im[m] *= g
      }
      this.fft.inversa(re, im)
    }
    // as 4 janelas que se sobrepõem somam 2
    for (let i = 0; i < n; i++) {
      const j = (p0 + i) & volta
      const w = jan[i] * 0.5
      sL[j] += re[i] * w
      sR[j] += im[i] * w
    }
  }

  /** Trata um pedaço de som, de qualquer tamanho. `entR` pode ser o mesmo vetor de `entL` (mono). */
  processar(entL: Float32Array, entR: Float32Array, saiL: Float32Array, saiR: Float32Array, n = entL.length) {
    const { a, k, n: N, secoL, secoR, eL, eR, sL, sR, lim } = this
    const [hpL, hpR] = this.hp
    const [eqL, eqR] = this.eq
    const [zbL, zbR] = this.zb
    const [abL, abR] = this.abre
    const nz = this.nz
    const est = (a.estouro || 0) / 100
    const pop = (a.pop || 0) / 100
    // a voz chega aqui sempre no mesmo volume (REF_LUFS): o sopro do "P" passa bem do que ela tem nos graves
    const limP = -19 - 8 * pop
    const abafa = (a.abafa || 0) / 100
    const ronco = a.ronco > 0
    const sib = a.sibilo / 100
    const niv = a.nivel / 100
    const razao = 1 + 3 * niv
    const limiar = -25 - 5 * niv
    const limS = -6 - 10 * sib
    const ligada = this.ligada ? 1 : 0
    // som igual dos dois lados (a cópia mono, ou "voz nos dois lados"): filtra um só, em metade do tempo
    const mono = entL === entR
    const igual = mono || a.centro
    if (this.eraIgual && !igual) this.soltarLado()
    if (this.eraMono && !mono) this.refaz[1].imitar(this.refaz[0])
    this.eraIgual = igual
    this.eraMono = mono
    for (let i = 0; i < n; i++) {
      let x = entL[i]
      let y = entR[i]
      // o som original espera o mesmo tempo: trocar entre os dois não dá um pulo
      const is = this.is
      const ol = secoL[is]
      const or = secoR[is]
      secoL[is] = x
      secoR[is] = y
      this.is = is + 1 === this.atraso ? 0 : is + 1
      x = this.refaz[0].passar(x, est)
      y = mono ? x : this.refaz[1].passar(y, est)
      if (a.centro) x = y = (x + y) * 0.5
      const p = this.pos
      const tl = sL[p]
      const tr = sR[p]
      sL[p] = 0
      sR[p] = 0
      eL[p] = x
      eR[p] = y
      this.pos = p + 1 === N ? 0 : p + 1
      if (++this.nq === this.hop) {
        this.nq = 0
        this.quadro()
      }
      const controle = (this.conta = (this.conta + 1) & 15) === 0
      this.pre += (this.preAlvo - this.pre) * k.g
      this.vol += (this.volAlvo - this.vol) * k.g
      this.saida += (this.saidaAlvo - this.saida) * k.g
      let l = tl * this.pre
      let r = tr * this.pre
      for (let z = 0; z < nz; z++) {
        l = zbL[z].passar(l)
        if (!igual) r = zbR[z].passar(r)
      }
      if (ronco) {
        l = hpL[1].passar(hpL[0].passar(l))
        if (!igual) r = hpR[1].passar(hpR[0].passar(r))
      }
      if (pop > 0) {
        // sopro do "P" no microfone: enquanto os graves passam do normal da voz, o som vai para a versão sem eles
        let q = Math.abs(this.lpP[0].passar(l))
        if (!igual) q = Math.max(q, Math.abs(this.lpP[1].passar(r)))
        const sl = this.hpP[0].passar(l)
        const sr = igual ? sl : this.hpP[1].passar(r)
        this.envP += (q - this.envP) * (q > this.envP ? k.atq * 2 : k.relP)
        if (controle) {
          const passa = 20 * Math.log10(this.envP + 1e-6) - limP
          this.gPalvo = passa > 0 ? dB(-Math.min(passa * 1.3, 6 + 22 * pop)) : 1
        }
        this.gP += (this.gPalvo - this.gP) * k.rap
        l = sl + (l - sl) * this.gP
        r = sr + (r - sr) * this.gP
      }
      for (let e = 0; e < 4; e++)
        if (this.eqOn[e]) {
          l = eqL[e].passar(l)
          if (!igual) r = eqR[e].passar(r)
        }
      if (abafa > 0) {
        l = abrir(abL, l, abafa, k.rap, k.relS)
        if (!igual) r = abrir(abR, r, abafa, k.rap, k.relS)
      }
      if (igual) r = l
      if (sib > 0) {
        const bl = this.lp[0].passar(l)
        const br = igual ? bl : this.lp[1].passar(r)
        const hl = l - bl
        const hr = r - br
        const ph = Math.max(Math.abs(hl), Math.abs(hr))
        this.envS += (ph - this.envS) * (ph > this.envS ? k.rap : k.relS)
        this.envT += (Math.max(Math.abs(l), Math.abs(r)) - this.envT) * k.lento
        if (controle) {
          // "S": quando os agudos chegam perto do volume médio da voz
          const passa = 20 * Math.log10((this.envS + 1e-6) / (this.envT + 1e-4)) - limS
          this.gSalvo = passa > 0 ? dB(-Math.min(passa * 0.75, 4 + 12 * sib)) : 1
        }
        this.gS += (this.gSalvo - this.gS) * k.rap
        l = bl + hl * this.gS
        r = br + hr * this.gS
      }
      if (niv > 0) {
        const q = Math.max(l * l, r * r)
        this.envC += (q - this.envC) * (q > this.envC ? k.atq : k.rel)
        if (controle) {
          const passa = 10 * Math.log10(this.envC + 1e-10) - limiar
          // entrada suave (8 dB) em volta do limiar
          const acima = passa <= -4 ? 0 : passa >= 4 ? passa : ((passa + 4) * (passa + 4)) / 16
          this.gCalvo = dB(-acima * (1 - 1 / razao))
        }
        this.gC += (this.gCalvo - this.gC) * k.rap
        l *= this.gC
        r *= this.gC
      }
      l *= this.vol
      r *= this.vol
      if (this.semFinal) {
        saiL[i] = l
        saiR[i] = r
        continue
      }
      lim.passar(l * this.saida, r * this.saida)
      this.mix += (ligada - this.mix) * k.mix
      const m = this.mix
      saiL[i] = lim.saiL * m + ol * (1 - m)
      saiR[i] = lim.saiR * m + or * (1 - m)
    }
  }
}
