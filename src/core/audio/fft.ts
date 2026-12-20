/** FFT complexa de tamanho potência de 2, no próprio vetor (sem alocar nada a cada chamada: roda na thread de áudio). */
export class FFT {
  readonly n: number
  private cos: Float32Array
  private sin: Float32Array
  private rev: Uint16Array
  constructor(n: number) {
    if (n & (n - 1)) throw new Error('O tamanho da FFT precisa ser potência de 2.')
    this.n = n
    this.cos = new Float32Array(n / 2)
    this.sin = new Float32Array(n / 2)
    for (let i = 0; i < n / 2; i++) {
      this.cos[i] = Math.cos((2 * Math.PI * i) / n)
      this.sin[i] = Math.sin((2 * Math.PI * i) / n)
    }
    this.rev = new Uint16Array(n)
    const bits = Math.log2(n)
    for (let i = 0; i < n; i++) {
      let r = 0
      for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b)
      this.rev[i] = r
    }
  }
  direta(re: Float32Array, im: Float32Array) {
    const { n, cos, sin, rev } = this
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
    for (let tam = 2; tam <= n; tam <<= 1) {
      const meio = tam >> 1
      const passo = n / tam
      for (let i = 0; i < n; i += tam)
        for (let j = 0, k = 0; j < meio; j++, k += passo) {
          const a = i + j
          const b = a + meio
          const tr = re[b] * cos[k] + im[b] * sin[k]
          const ti = im[b] * cos[k] - re[b] * sin[k]
          re[b] = re[a] - tr
          im[b] = im[a] - ti
          re[a] += tr
          im[a] += ti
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
