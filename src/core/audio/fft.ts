/** FFT complexa de tamanho potência de 2, no próprio vetor (sem alocar nada a cada chamada: roda na thread de áudio). */
export class FFT {
  readonly n: number
  private rev: Uint16Array
  /** Giros das etapas, na ordem em que são usados: cos e sen de W^j e de W^2j. */
  private giros: Float64Array
  /** log2(n) ímpar: a primeira etapa vai sozinha, e as outras de duas em duas. */
  private impar: boolean
  constructor(n: number) {
    if (n & (n - 1)) throw new Error('O tamanho da FFT precisa ser potência de 2.')
    this.n = n
    const bits = Math.log2(n)
    this.impar = bits % 2 === 1
    const g: number[] = []
    for (let q = this.impar ? 2 : 1; q < n; q *= 4)
      for (let j = 0; j < q; j++) {
        const a = (2 * Math.PI * j) / (4 * q)
        g.push(Math.cos(a), Math.sin(a), Math.cos(2 * a), Math.sin(2 * a))
      }
    this.giros = Float64Array.from(g)
    this.rev = new Uint16Array(n)
    for (let i = 0; i < n; i++) {
      let r = 0
      for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b)
      this.rev[i] = r
    }
  }
  direta(re: Float32Array, im: Float32Array) {
    const { n, giros, rev } = this
    for (let i = 0; i < n; i++) {
      const j = rev[i]
      if (j > i) {
        const a = re[i]
        re[i] = re[j]
        re[j] = a
        const b = im[i]
        im[i] = im[j]
        im[j] = b
      }
    }
    let q = 1
    if (this.impar) {
      for (let i = 0; i < n; i += 2) {
        const r = re[i + 1]
        const m = im[i + 1]
        re[i + 1] = re[i] - r
        im[i + 1] = im[i] - m
        re[i] += r
        im[i] += m
      }
      q = 2
    }
    // duas etapas de cada vez: metade das leituras e gravações
    for (let t = 0; q < n; q *= 4) {
      const passo = q * 4
      for (let j = 0; j < q; j++, t += 4) {
        const c1 = giros[t]
        const s1 = giros[t + 1]
        const c2 = giros[t + 2]
        const s2 = giros[t + 3]
        for (let a = j; a < n; a += passo) {
          const b = a + q
          const c = b + q
          const d = c + q
          const br = re[b] * c2 + im[b] * s2
          const bi = im[b] * c2 - re[b] * s2
          const dr = re[d] * c2 + im[d] * s2
          const di = im[d] * c2 - re[d] * s2
          const ar = re[a]
          const ai = im[a]
          const cr = re[c]
          const ci = im[c]
          const pr = ar + br
          const pi = ai + bi
          const mr = ar - br
          const mi = ai - bi
          const xr = cr + dr
          const xi = ci + di
          const yr = cr - dr
          const yi = ci - di
          const er = xr * c1 + xi * s1
          const ei = xi * c1 - xr * s1
          // (o segundo giro é o primeiro um quarto de volta adiante)
          const fr = yi * c1 - yr * s1
          const fi = -(yr * c1 + yi * s1)
          re[a] = pr + er
          im[a] = pi + ei
          re[c] = pr - er
          im[c] = pi - ei
          re[b] = mr + fr
          im[b] = mi + fi
          re[d] = mr - fr
          im[d] = mi - fi
        }
      }
    }
  }
  /** Inversa (já dividida por n): a direta com as partes trocadas. */
  inversa(re: Float32Array, im: Float32Array) {
    this.direta(im, re)
    const k = 1 / this.n
    for (let i = 0; i < this.n; i++) {
      re[i] *= k
      im[i] *= k
    }
  }
}
