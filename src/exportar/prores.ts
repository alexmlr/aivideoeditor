// Quadros ProRes montados por fatias. No ProRes cada quadro se basta, e cada fatia dele (até 8 blocos de 16 × 16 px, lado a lado) é
// independente das vizinhas. Então, num vídeo quase todo transparente, só o pedaço desenhado passa pelo ffmpeg: o resto do quadro é a
// fatia transparente, sempre a mesma. O quadro que sai é um quadro comum, igual ao que o ffmpeg faria com a imagem inteira.

/** Um bloco do ProRes e uma fatia inteira (px). */
export const BLOCO = 16
export const FATIA = 128

/** Um retângulo do quadro (px). */
export interface Pedaco {
  x: number
  y: number
  w: number
  h: number
}
/** O menor pedaço feito de fatias inteiras que cobre de x0 a x1 e de y0 a y1. (Na borda direita, a última fatia pode ser menor; embaixo, o bloco
 *  passa do quadro e quem abre o vídeo corta.) */
export function emFatias(W: number, H: number, x0: number, y0: number, x1: number, y1: number): Pedaco {
  const chao = (v: number, passo: number, max: number) => Math.floor(Math.min(max - 1, Math.max(0, v)) / passo) * passo
  const x = chao(x0, FATIA, W)
  const y = chao(y0, BLOCO, H)
  const dir = Math.min(W, Math.ceil(Math.max(x + 1, x1) / FATIA) * FATIA)
  const pe = Math.ceil(Math.min(H, Math.max(y + 1, y1)) / BLOCO) * BLOCO
  return { x, y, w: dir - x, h: pe - y }
}

/** Os quadros que o ffmpeg gravou um atrás do outro (cada um começa com o próprio tamanho). */
export function separarQuadros(d: Uint8Array): Uint8Array[] {
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength)
  const out: Uint8Array[] = []
  for (let i = 0; i + 8 <= d.length; ) {
    const n = v.getUint32(i)
    if (n < 28 || i + n > d.length || v.getUint32(i + 4) !== 0x69637066) throw new Error('o ffmpeg devolveu um quadro que não é ProRes')
    out.push(d.subarray(i, i + n))
    i += n
  }
  return out
}

/** Um quadro aberto: o cabeçalho, quantas fatias por linha de blocos e onde cada fatia começa e acaba. */
export interface QuadroPR {
  cab: Uint8Array
  /** O cabeçalho da imagem (antes da tabela das fatias). */
  img: Uint8Array
  linhas: number
  porLinha: number
  /** Onde cada fatia começa nos dados; a última posição é o fim. */
  onde: Uint32Array
  dados: Uint8Array
}
export function abrirQuadro(q: Uint8Array): QuadroPR {
  const v = new DataView(q.buffer, q.byteOffset, q.byteLength)
  const a = 8 + v.getUint16(8)
  const linhas = Math.ceil(v.getUint16(18) / BLOCO)
  const n = v.getUint16(a + 5)
  const tab = a + (q[a] >> 3)
  const onde = new Uint32Array(n + 1)
  for (let i = 0; i < n; i++) onde[i + 1] = onde[i] + v.getUint16(tab + 2 * i)
  return { cab: q.subarray(0, a), img: q.subarray(a, tab), linhas, porLinha: n / linhas, onde, dados: q.subarray(tab + 2 * n, tab + 2 * n + onde[n]) }
}

/**
 * Um quadro de W × H, transparente, com um pedaço por cima. `vazia` = uma linha de blocos (W × 16 px) toda transparente; `q` = o pedaço, já
 * montado pelo ffmpeg, com o canto em (x, y): sempre no começo de uma fatia (emFatias).
 */
export function montarQuadro(W: number, H: number, vazia: QuadroPR, peca?: { q: QuadroPR; x: number; y: number }): Uint8Array<ArrayBuffer> {
  const linhas = Math.ceil(H / BLOCO)
  const n = vazia.porLinha
  const c0 = peca ? peca.x / FATIA : 0
  const c1 = peca ? c0 + peca.q.porLinha : 0
  const l0 = peca ? peca.y / BLOCO : 0
  const l1 = peca ? l0 + peca.q.linhas : 0
  const [antes, depois, fim] = [vazia.onde[c0], vazia.onde[c1], vazia.onde[n]]
  const cab = vazia.cab.length
  const img = vazia.img.length
  const total = cab + img + 2 * n * linhas + fim * linhas + (peca ? peca.q.dados.length - (depois - antes) * peca.q.linhas : 0)
  const out = new Uint8Array(total)
  const v = new DataView(out.buffer)
  out.set(vazia.cab)
  v.setUint32(0, total)
  v.setUint16(16, W)
  v.setUint16(18, H)
  out.set(vazia.img, cab)
  v.setUint32(cab + 1, total - cab)
  v.setUint16(cab + 5, n * linhas)
  let t = cab + img
  let d = t + 2 * n * linhas
  const fatias = (f: QuadroPR, de: number, ate: number) => {
    for (let i = de; i < ate; i++, t += 2) v.setUint16(t, f.onde[i + 1] - f.onde[i])
    out.set(f.dados.subarray(f.onde[de], f.onde[ate]), d)
    d += f.onde[ate] - f.onde[de]
  }
  for (let l = 0; l < linhas; l++) {
    if (!peca || l < l0 || l >= l1) {
      fatias(vazia, 0, n)
      continue
    }
    const { q } = peca
    fatias(vazia, 0, c0)
    fatias(q, (l - l0) * q.porLinha, (l - l0 + 1) * q.porLinha)
    fatias(vazia, c1, n)
  }
  return out
}
