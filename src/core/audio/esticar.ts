// Toca um som mais depressa ou mais devagar sem mudar o tom, para a velocidade da prévia (WSOLA): pedaços curtos se cruzam, e
// cada um sai do ponto em que a onda melhor continua a do anterior. A voz do vídeo o próprio navegador estica; isto é para o que a
// plataforma põe por cima dela: a voz da IA, as palavras regravadas, a trilha e os efeitos.

/** Lê o som de origem: enche l e r a partir da amostra p (fora do som, silêncio). */
export type LerSom = (l: Float32Array, r: Float32Array, p: number) => void

export interface OpcoesEsticar {
  /** Quanto dura cada pedaço (s): curto para a voz, comprido para a música. */
  pedaco: number
  /** Até quanto para cada lado se procura o melhor encaixe (s). */
  busca: number
  /** De quantas em quantas amostras se compara na primeira passada. */
  salto: number
}
export const ESTICA_VOZ: OpcoesEsticar = { pedaco: 0.012, busca: 0.012, salto: 4 }
export const ESTICA_MUSICA: OpcoesEsticar = { pedaco: 0.03, busca: 0.016, salto: 8 }

export class Esticador {
  private ler: LerSom
  private h: number
  private s: number
  private q: number
  /** De onde saiu o último pedaço (NaN: ainda nada tocou). */
  private ult = NaN
  private i: number
  private sobe: Float32Array
  /** A continuação do pedaço anterior, a região da busca e as duas num canal só. */
  private fl: Float32Array
  private fr: Float32Array
  private bl: Float32Array
  private br: Float32Array
  private f: Float32Array
  private m: Float32Array
  /** O pedaço pronto para sair. */
  private ol: Float32Array
  private or: Float32Array

  constructor(ler: LerSom, sr: number, o: OpcoesEsticar = ESTICA_VOZ) {
    this.ler = ler
    const h = (this.h = Math.round(o.pedaco * sr))
    this.q = o.salto
    const s = (this.s = Math.round((o.busca * sr) / o.salto) * o.salto)
    this.i = h
    this.sobe = Float32Array.from({ length: h }, (_, i) => Math.sin(((i + 0.5) / h) * (Math.PI / 2)) ** 2)
    this.fl = new Float32Array(h)
    this.fr = new Float32Array(h)
    this.f = new Float32Array(h)
    this.ol = new Float32Array(h)
    this.or = new Float32Array(h)
    this.bl = new Float32Array(h + 2 * s)
    this.br = new Float32Array(h + 2 * s)
    this.m = new Float32Array(h + 2 * s)
  }

  /** Esquece o que tocava: o próximo pedaço entra do silêncio. */
  zerar() {
    this.ult = NaN
    this.i = this.h
  }

  /** As próximas amostras. p = onde a primeira delas está no som de origem; v = a velocidade (2 = o dobro). */
  passar(l: Float32Array, r: Float32Array, p: number, v: number) {
    for (let k = 0; k < l.length; k++) {
      if (this.i >= this.h) this.mais(p + k * v)
      l[k] = this.ol[this.i]
      r[k] = this.or[this.i++]
    }
  }

  private mais(p: number) {
    const { h, s, sobe, fl, fr, bl, br, ol, or } = this
    const alvo = Math.round(p) - s
    this.ler(bl, br, alvo)
    let d = s
    if (Number.isNaN(this.ult)) {
      fl.fill(0)
      fr.fill(0)
    } else {
      this.ler(fl, fr, this.ult + h)
      d = this.encaixe()
    }
    for (let i = 0; i < h; i++) {
      const w = sobe[i]
      ol[i] = fl[i] * (1 - w) + bl[d + i] * w
      or[i] = fr[i] * (1 - w) + br[d + i] * w
    }
    this.ult = alvo + d
    this.i = 0
  }

  /** Onde, na região da busca, a onda mais parece a continuação do pedaço anterior. */
  private encaixe(): number {
    const { h, s, q, f, m, fl, fr, bl, br } = this
    let e = 0
    for (let i = 0; i < h; i++) {
      f[i] = fl[i] + fr[i]
      e += f[i] * f[i]
    }
    if (e / h < 1e-8) return s
    for (let i = 0; i < m.length; i++) m[i] = bl[i] + br[i]
    let alto = -Infinity
    let onde = s
    const ver = (k: number, passo: number) => {
      let a = 0
      let b = 1e-9
      for (let i = 0; i < h; i += passo) {
        const x = m[k + i]
        a += f[i] * x
        b += x * x
      }
      const n = (a * Math.abs(a)) / b
      if (n > alto) {
        alto = n
        onde = k
      }
    }
    ver(s, q)
    for (let k = 0; k <= 2 * s; k += q) ver(k, q)
    const meio = onde
    alto = -Infinity
    for (let k = Math.max(0, meio - q + 1); k <= Math.min(2 * s, meio + q - 1); k++) ver(k, 2)
    return onde
  }
}

/**
 * Um som inteiro na velocidade v. É feito aos poucos: depois de cada `lote` amostras espera por `folga()`, para a tela não travar.
 */
export async function esticar(
  l: Float32Array,
  r: Float32Array,
  v: number,
  sr: number,
  o: OpcoesEsticar,
  folga: () => Promise<unknown>,
  lote = sr * 4,
): Promise<{ l: Float32Array; r: Float32Array }> {
  const n = l.length
  const ler: LerSom = (a, b, p) => {
    for (let i = 0; i < a.length; i++) {
      const k = p + i
      const tem = k >= 0 && k < n
      a[i] = tem ? l[k] : 0
      b[i] = tem ? r[k] : 0
    }
  }
  const e = new Esticador(ler, sr, o)
  const N = Math.ceil(n / v)
  const out = { l: new Float32Array(N), r: new Float32Array(N) }
  for (let i = 0; i < N; i += lote) {
    if (i) await folga()
    const ate = Math.min(N, i + lote)
    e.passar(out.l.subarray(i, ate), out.r.subarray(i, ate), i * v, v)
  }
  return out
}
