// Quantas colunas deixam uma porção de cartões o maior possível numa área, sem barra de rolagem.

export interface Encaixe {
  /** Quantos cartões. */
  n: number
  /** A área (px). */
  W: number
  H: number
  /** Largura ÷ altura da imagem do cartão. */
  razao: number
  /** O que o cartão tem além da imagem, na largura e na altura (px). */
  lado?: number
  pe?: number
  /** O espaço entre os cartões (px). */
  vao: number
  /** Maior e menor largura de um cartão (px). */
  max: number
  min: number
  /** As linhas vão de uma beira à outra: a altura escolhe quantas colunas, e não a largura do cartão. */
  cheio?: boolean
}

/** cabe = false: nem com o menor cartão cabe tudo (aí a área rola). */
export function encaixar({ n, W, H, razao, lado = 0, pe = 0, vao, max, min, cheio }: Encaixe): { cols: number; w: number; cabe: boolean } {
  const largura = (cols: number) => Math.min(max, (W - vao * (cols - 1)) / cols)
  const altura = (cols: number, w: number) => {
    const linhas = Math.ceil(n / cols)
    return linhas * ((w - lado) / razao + pe) + vao * (linhas - 1)
  }
  let melhor: { cols: number; w: number } | null = null
  // (enchendo as linhas, uma última com um cartão só é a pior escolha: só vale se nenhuma outra couber)
  const sozinho = (cols: number) => !!cheio && cols > 1 && cols < n && n % cols === 1
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    // (sobrou altura de menos: o cartão encolhe até as linhas caberem)
    const linhas = Math.ceil(n / cols)
    // (com menos colunas, o cartão passaria do maior, e a linha não se encheria)
    if (cheio && cols < n && (W - vao * (cols - 1)) / cols > max) continue
    const w = Math.floor(cheio ? largura(cols) : Math.min(largura(cols), ((H - vao * (linhas - 1)) / linhas - pe) * razao + lado))
    // (do mesmo tamanho, com mais colunas: menos linhas)
    if (w < min || altura(cols, w) > H + 1) continue
    if (!melhor || (sozinho(cols) === sozinho(melhor.cols) ? w >= melhor.w : sozinho(melhor.cols))) melhor = { cols, w }
  }
  if (melhor) return { ...melhor, cabe: true }
  const cols = Math.max(1, Math.min(n, Math.floor((W + vao) / (min + vao))))
  return { cols, w: Math.floor(largura(cols)), cabe: false }
}

/** O mesmo; se não couber, tenta sem o pé (o nome embaixo) e com cartões a partir de `aperto` px de largura. */
export function encaixarOuApertar(regra: Encaixe, aperto?: number): { cols: number; w: number; cabe: boolean; apertado: boolean } {
  const normal = encaixar(regra)
  const curto = !normal.cabe && aperto ? encaixar({ ...regra, pe: 0, min: aperto }) : null
  return curto?.cabe ? { ...curto, apertado: true } : { ...normal, apertado: false }
}
