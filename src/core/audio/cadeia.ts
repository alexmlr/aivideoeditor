// A cadeia que trata a voz. É a mesma em todo lugar: na prévia (thread de áudio do navegador), no cálculo do volume final,
// no MP4 e no WAV que o XML usa. Assim o que se ouve na tela é o que sai no arquivo.
//
// Ordem: ruído e eco (por frequência) → nivelamento das falas → ronco → equalizador → "S" → compressor → volume escolhido
// na fala e respiros → volume final → limitador.
import { corteRonco, eqDe, filtro, filtroEq, TETO_PADRAO, type AjustesAudio, type Coefs } from './ajustes'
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
}

export type AjustesCadeia = Pick<AjustesAudio, 'ruido' | 'eco' | 'ronco' | 'sibilo' | 'nivel' | 'eq' | 'centro' | 'teto'> & {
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
  private k: { g: number; rap: number; relS: number; lento: number; atq: number; rel: number; mix: number }
  private lim: Limitador
  private secoL: Float32Array
  private secoR: Float32Array
  private is = 0
  private a: AjustesCadeia = { ruido: 0, eco: 0, ronco: 0, sibilo: 0, nivel: 0, eq: eqDe([0, 0, 0, 0]), centro: false, saidaDb: 0 }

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
    this.atrasoGanho = n
    this.atraso = n + this.lim.atraso
    this.secoL = new Float32Array(this.atraso)
    this.secoR = new Float32Array(this.atraso)
    const tc = (s: number) => 1 - Math.exp(-1 / (sr * s))
    this.k = { g: tc(0.012), rap: tc(0.001), relS: tc(0.03), lento: tc(0.15), atq: tc(0.006), rel: tc(0.12), mix: tc(0.008) }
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
    }
    this.eqOn = a.eq.map((p) => Math.abs(p.g) > 0.04)
    this.saidaAlvo = dB(a.saidaDb)
    this.lim.teto = dB(a.teto ?? TETO_PADRAO)
  }

  definirPerfis(p: PerfilParte[]) {
    this.perfis = p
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
    this.parte = parte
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

  /** Limpa uma janela de som: ruído e eco. */
  private quadro() {
    const { n, jan, re, im, eL, eR, sL, sR, G, Gs, Geco, snrAnt, cauda, decai } = this
    const p0 = this.pos
    for (let i = 0; i < n; i++) {
      const j = (p0 + i) % n
      re[i] = eL[j] * jan[i]
      im[i] = eR[j] * jan[i]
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
        const m = (n - k) % n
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
      for (let k = 0; k < n; k++) {
        const g = Gs[k <= K ? k : n - k]
        re[k] *= g
        im[k] *= g
      }
      this.fft.inversa(re, im)
    }
    // as 4 janelas que se sobrepõem somam 2
    for (let i = 0; i < n; i++) {
      const j = (p0 + i) % n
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
    const ronco = a.ronco > 0
    const sib = a.sibilo / 100
    const niv = a.nivel / 100
    const razao = 1 + 3 * niv
    const limiar = -25 - 5 * niv
    const limS = -6 - 10 * sib
    const ligada = this.ligada ? 1 : 0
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
      if (ronco) {
        l = hpL[1].passar(hpL[0].passar(l))
        r = hpR[1].passar(hpR[0].passar(r))
      }
      for (let e = 0; e < 4; e++)
        if (this.eqOn[e]) {
          l = eqL[e].passar(l)
          r = eqR[e].passar(r)
        }
      if (sib > 0) {
        const bl = this.lp[0].passar(l)
        const br = this.lp[1].passar(r)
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
