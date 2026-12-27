// Quadros ProRes de mentira: o cabeçalho e a tabela das fatias são de verdade, e os dados de cada fatia dizem de onde ela veio.
// (Que o quadro montado é igual, byte a byte, ao que o ffmpeg faz com a imagem inteira foi conferido no navegador, com o ffmpeg.wasm.)
import { describe, expect, it } from 'vitest'
import { abrirQuadro, BLOCO, emFatias, FATIA, montarQuadro, separarQuadros } from './prores'

/** Fatias por linha de blocos: de 8 em 8 blocos e, no que sobra, 4, 2 e 1. */
const porLinha = (W: number) => {
  const mb = Math.ceil(W / BLOCO)
  return (mb >> 3) + [4, 2, 1].filter((k) => mb & k).length
}
type Fatia = (linha: number, coluna: number) => number[]
const CAB = 148
function quadro(W: number, H: number, fatia: Fatia): Uint8Array {
  const n = porLinha(W)
  const linhas = Math.ceil(H / BLOCO)
  const fs = Array.from({ length: linhas * n }, (_, i) => fatia(Math.floor(i / n), i % n))
  const dados = fs.flat()
  const out = new Uint8Array(8 + CAB + 8 + 2 * fs.length + dados.length)
  const v = new DataView(out.buffer)
  v.setUint32(0, out.length)
  v.setUint32(4, 0x69637066)
  v.setUint16(8, CAB)
  v.setUint16(16, W)
  v.setUint16(18, H)
  const a = 8 + CAB
  out[a] = 8 << 3
  v.setUint32(a + 1, out.length - a)
  v.setUint16(a + 5, fs.length)
  out[a + 7] = 3 << 4
  fs.forEach((f, i) => v.setUint16(a + 8 + 2 * i, f.length))
  out.set(dados, a + 8 + 2 * fs.length)
  return out
}
const vazia: Fatia = (_, c) => [200, c]
const cheia: Fatia = (l, c) => [1, l, c, ...Array.from({ length: (l * 7 + c * 3) % 5 }, (_, k) => k)]

describe('emFatias', () => {
  it('cobre o desenho com fatias inteiras', () => {
    expect(emFatias(1920, 1080, 700, 850, 1210, 962)).toEqual({ x: 640, y: 848, w: 640, h: 128 })
    expect(emFatias(1920, 1080, 640, 848, 1280, 976)).toEqual({ x: 640, y: 848, w: 640, h: 128 })
  })
  it('na borda direita a última fatia é menor, e embaixo o bloco passa do quadro', () => {
    expect(emFatias(1080, 1920, 1000, 0, 1079, 10)).toEqual({ x: 896, y: 0, w: 184, h: 16 })
    expect(emFatias(1920, 1080, 0, 1070, 10, 1080)).toEqual({ x: 0, y: 1056, w: 128, h: 32 })
  })
  it('um desenho que passa do quadro fica no que aparece dele', () => {
    expect(emFatias(1920, 1080, -90, -40, 2500, 1300)).toEqual({ x: 0, y: 0, w: 1920, h: 1088 })
    const r = emFatias(1920, 1080, 1919.5, 1079.5, 1919.9, 1079.9)
    expect(r.w > 0 && r.h > 0 && r.x + r.w <= 1920).toBe(true)
  })
})

describe('separarQuadros', () => {
  it('separa os quadros gravados um atrás do outro, sem copiar', () => {
    const [a, b] = [quadro(256, 32, cheia), quadro(256, 32, vazia)]
    const d = new Uint8Array(a.length + b.length)
    d.set(a)
    d.set(b, a.length)
    const qs = separarQuadros(d)
    expect(qs.map((q) => [...q])).toEqual([[...a], [...b]])
    expect(qs[1].buffer).toBe(d.buffer)
  })
  it('nada é nada, e o que não é ProRes dá erro', () => {
    expect(separarQuadros(new Uint8Array())).toEqual([])
    expect(() => separarQuadros(new Uint8Array(64))).toThrow(/ProRes/)
    expect(() => separarQuadros(quadro(256, 32, cheia).slice(0, 180))).toThrow(/ProRes/)
  })
})

describe('montarQuadro', () => {
  const linha = (W: number) => abrirQuadro(quadro(W, BLOCO, vazia))
  it('sem pedaço, é o quadro todo transparente', () => {
    for (const [W, H] of [[1920, 1080], [1080, 1920]]) expect([...montarQuadro(W, H, linha(W))]).toEqual([...quadro(W, H, vazia)])
  })
  it('com o pedaço, as fatias dele entram no lugar das transparentes, e o resto não muda', () => {
    for (const [W, H, x0, y0, x1, y1] of [
      [1920, 1080, 700, 850, 1210, 962],
      [1920, 1080, 0, 0, 20, 20],
      [1920, 1080, 1700, 1000, 1920, 1080],
      [1080, 1920, 100, 1400, 980, 1500],
      [1080, 1920, 1000, 1910, 1080, 1920],
    ]) {
      const r = emFatias(W, H, x0, y0, x1, y1)
      const q = abrirQuadro(quadro(r.w, r.h, cheia))
      const [c0, l0] = [r.x / FATIA, r.y / BLOCO]
      const esperado = quadro(W, H, (l, c) => (l >= l0 && l < l0 + q.linhas && c >= c0 && c < c0 + q.porLinha ? cheia(l - l0, c - c0) : vazia(l, c)))
      expect([...montarQuadro(W, H, linha(W), { q, x: r.x, y: r.y })], [W, H, x0, y0].join()).toEqual([...esperado])
    }
  })
  it('o quadro montado abre de novo com as mesmas fatias', () => {
    const q = abrirQuadro(montarQuadro(1080, 1920, linha(1080), { q: abrirQuadro(quadro(256, 32, cheia)), x: 128, y: 64 }))
    expect([q.linhas, q.porLinha]).toEqual([120, porLinha(1080)])
    const f = (l: number, c: number) => [...q.dados.subarray(q.onde[l * q.porLinha + c], q.onde[l * q.porLinha + c + 1])]
    expect(f(4, 1)).toEqual(cheia(0, 0))
    expect(f(5, 2)).toEqual(cheia(1, 1))
    expect(f(5, 3)).toEqual(vazia(5, 3))
    expect(f(3, 1)).toEqual(vazia(3, 1))
  })
})
