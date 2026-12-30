// Achar a logo na arte da pessoa e recortá-la: os desenhos destes testes são feitos aqui, em código, com o contorno suavizado como o de uma imagem.
import { describe, expect, it } from 'vitest'
import { acharLogo, ampliar, arrastarArea, contornosDe, hexDe, partesDaLogo, recortarLogo, semFundo, tamanho, type Area, type Pontos } from './logo'

// ---------- os desenhos ----------
/** x0, y0, x1, y1 */
type Caixa = [number, number, number, number]
interface Forma {
  cx: Caixa
  em: (x: number, y: number) => boolean
}
type Cor = readonly number[]
const cor = (hex: string): Cor => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const volta = (fs: readonly Forma[]): Caixa => fs.reduce<Caixa>(([a, b, c, d], { cx: [e, f, g, h] }) => [Math.min(a, e), Math.min(b, f), Math.max(c, g), Math.max(d, h)], [1e9, 1e9, -1e9, -1e9])
const ret = (x: number, y: number, w: number, h: number): Forma => ({ cx: [x, y, x + w, y + h], em: (a, b) => a >= x && a < x + w && b >= y && b < y + h })
const disco = (x: number, y: number, r: number, menos = 0): Forma => ({
  cx: [x - r, y - r, x + r, y + r],
  em: (a, b) => {
    const q = Math.hypot(a - x, b - y)
    return q < r && q >= menos
  },
})
const juntas = (...fs: Forma[]): Forma => ({ cx: volta(fs), em: (x, y) => fs.some((f) => f.em(x, y)) })
/** Quatro letras (L, o, l, a) com esta altura. */
const palavra = (x: number, y: number, h: number): Forma[] => {
  const t = h * 0.19
  const o = (a: number) => disco(a, y + h * 0.64, h * 0.36, h * 0.36 - t)
  return [juntas(ret(x, y, t, h), ret(x, y + h - t, h * 0.52, t)), o(x + h), ret(x + h * 1.5, y, t, h), juntas(o(x + h * 2.18), ret(x + h * 2.54 - t, y + h * 0.28, t, h * 0.72))]
}
/** Uma onda que atravessa a imagem inteira, de borda a borda. */
const ondaEm = (w: number, y: number, alt: number, grossa: number): Forma => ({
  cx: [0, y - alt - grossa, w, y + alt + grossa],
  em: (a, b) => Math.abs(b - y - Math.sin((a / w) * 7) * alt) < grossa,
})

const papel = (w: number, h: number, f: Cor | ((x: number, y: number) => Cor) | null): Pontos => {
  const d = new Uint8ClampedArray(w * h * 4)
  if (f) for (let i = 0; i < w * h; i++) d.set([...(typeof f === 'function' ? f(i % w, Math.floor(i / w)) : f).slice(0, 3), 255], i * 4)
  return { d, w, h }
}
/** Pinta por cima: cada ponto leva a parte da forma que cai nele. */
function pinta(p: Pontos, formas: readonly Forma[], tinta: Cor | ((x: number, y: number) => Cor)): Pontos {
  for (const { cx: [x0, y0, x1, y1], em } of formas)
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(p.h, Math.ceil(y1)); y++)
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(p.w, Math.ceil(x1)); x++) {
        let n = 0
        for (let q = 0; q < 16; q++) if (em(x + ((q % 4) + 0.5) / 4, y + (Math.floor(q / 4) + 0.5) / 4)) n++
        if (!n) continue
        const [a, i] = [n / 16, (y * p.w + x) * 4]
        const c = typeof tinta === 'function' ? tinta(x, y) : tinta
        const antes = p.d[i + 3] / 255
        const fica = a + antes * (1 - a)
        for (let k = 0; k < 3; k++) p.d[i + k] = (c[k] * a + p.d[i + k] * antes * (1 - a)) / fica
        p.d[i + 3] = fica * 255
      }
  return p
}
/** Um acaso que é sempre o mesmo. */
const acaso = (semente = 7) => () => (semente = (semente * 48271) % 2147483647) / 2147483647
const comGrao = (p: Pontos, n: number): Pontos => {
  const r = acaso()
  for (let i = 0; i < p.d.length; i++) if (i % 4 < 3) p.d[i] += (r() - 0.5) * 2 * n
  return p
}
/** O que uma foto tem: o brilho muda o tempo todo. */
const foto = (de: number, ate: number) => {
  const r = acaso(11)
  return (x: number, y: number): Cor => {
    const v = de + (ate - de) * (0.5 + 0.22 * Math.sin(x / 19) * Math.cos(y / 23) + (r() - 0.5) * 0.5)
    return [v, v * 0.86, v * 0.7]
  }
}
const fracao = ({ w, h }: Pontos, [x0, y0, x1, y1]: Caixa): Area => ({ x: x0 / w, y: y0 / h, w: (x1 - x0) / w, h: (y1 - y0) / h })
/** Quanto as duas caixas se afastam no pior lado (px). */
const erro = (p: Pontos, a: Area, c: Caixa) => Math.max(...[a.x * p.w, a.y * p.h, (a.x + a.w) * p.w, (a.y + a.h) * p.h].map((v, i) => Math.abs(v - c[i])))

const [ESCURO, AMARELO, AZUL, BRANCO] = ['#0c1026', '#ffcc33', '#2f6bff', '#ffffff'].map(cor)
const NOME = palavra(150, 90, 60)
const naArte = (p: Pontos) => acharLogo(p)

describe('achar a logo', () => {
  it('num fundo liso, num degradê e numa imagem com os grãos da compressão', () => {
    const rampa = (x: number, y: number): Cor => [20 + x * 0.09, 16 + y * 0.1, 70 + x * 0.12]
    for (const p of [papel(460, 240, ESCURO), papel(460, 240, BRANCO), papel(460, 240, rampa), papel(460, 240, ESCURO)].map((x, i) => (i === 3 ? comGrao(pinta(x, NOME, AMARELO), 5) : pinta(x, NOME, i === 1 ? AZUL : AMARELO)))) {
      const a = naArte(p)!
      expect(a.certeza).toBe('sim')
      expect(erro(p, a.area, volta(NOME))).toBeLessThanOrEqual(2.5)
    }
  })
  it('o símbolo, o nome e a linha pequena de baixo são uma logo só', () => {
    const tudo = [disco(110, 120, 34, 14), ...palavra(165, 92, 48), ...Array.from({ length: 9 }, (_, i) => ret(168 + i * 13, 152, 7, 9))]
    const p = pinta(papel(420, 240, BRANCO), tudo, AZUL)
    expect(erro(p, naArte(p)!.area, volta(tudo))).toBeLessThanOrEqual(2.5)
  })
  it('as ondas que passam pela borda são o cenário dela; se elas chamam mais atenção do que ela, vale perguntar', () => {
    for (const [grossa, certeza] of [[1.5, 'sim'], [6, 'talvez']] as const) {
      const p = papel(620, 240, ESCURO)
      for (const y of [26, 216]) pinta(p, [ondaEm(620, y, 12, grossa)], AZUL)
      pinta(p, palavra(230, 90, 60), AMARELO)
      const a = naArte(p)!
      expect(a.certeza).toBe(certeza)
      expect(erro(p, a.area, volta(palavra(230, 90, 60)))).toBeLessThanOrEqual(2.5)
    }
  })
  it('com o fundo transparente', () => {
    const p = pinta(papel(460, 240, null), NOME, AZUL)
    expect(semFundo(p)).toBe(true)
    expect(semFundo(pinta(papel(460, 240, BRANCO), NOME, AZUL))).toBe(false)
    const a = naArte(p)!
    expect(a.certeza).toBe('sim')
    expect(erro(p, a.area, volta(NOME))).toBeLessThanOrEqual(2.5)
  })
  it('cortada rente, vale perguntar à pessoa', () => {
    const selo = pinta(pinta(papel(200, 200, BRANCO), [disco(100, 100, 100)], AZUL), palavra(48, 80, 40), BRANCO)
    expect(naArte(selo)).toMatchObject({ certeza: 'talvez' })
    const letras = palavra(0, 0, 90)
    const [, , x1, y1] = volta(letras)
    const nome = pinta(papel(Math.floor(x1), y1, BRANCO), letras, AZUL)
    expect(naArte(nome)).toMatchObject({ certeza: 'talvez' })
  })
  it('num cartaz, nunca é dada como certa', () => {
    // o título passa por cima de uma figura: o que sobraria dele é um pedaço
    const cortado = pinta(papel(400, 300, cor('#f6e7c8')), [disco(290, 230, 130)], cor('#e4452b'))
    pinta(cortado, palavra(60, 120, 70), cor('#2a1a10'))
    expect(naArte(cortado)).toBeNull()
    // o título solto em cima e uma cena grande embaixo
    const cena = pinta(papel(300, 420, cor('#f6e7c8')), [disco(150, 380, 190)], cor('#e4452b'))
    pinta(cena, palavra(70, 60, 60), cor('#2a1a10'))
    expect(naArte(cena)?.certeza).not.toBe('sim')
    // uma página de texto
    const pagina = papel(300, 420, BRANCO)
    for (let l = 0; l < 14; l++) pinta(pagina, Array.from({ length: 16 }, (_, i) => ret(30 + i * 15, 30 + l * 26, 9, 12)), ESCURO)
    expect(naArte(pagina)).toBeNull()
  })
  it('numa foto, numa figura fotográfica e num fundo vazio, não há logo', () => {
    expect(naArte(papel(300, 200, foto(20, 240)))).toBeNull()
    expect(naArte(pinta(papel(300, 200, BRANCO), [disco(150, 100, 70)], foto(10, 220)))).toBeNull()
    expect(naArte(papel(300, 200, ESCURO))).toBeNull()
    expect(naArte(papel(300, 200, (x, y) => [x * 0.5, 40 + y * 0.4, 200 - x * 0.3]))).toBeNull()
    expect(naArte(papel(300, 200, null))).toBeNull()
    expect(naArte(papel(12, 8, ESCURO))).toBeNull()
  })
})

describe('recortar', () => {
  /** Posta de volta sobre o fundo, quanto ela muda em relação à arte (o pior ponto). */
  const deVolta = (p: Pontos, r: Pontos, x0: number, y0: number, fundo: (x: number, y: number) => Cor) => {
    let pior = 0
    for (let y = 0; y < r.h; y++)
      for (let x = 0; x < r.w; x++) {
        const [i, j] = [(y * r.w + x) * 4, ((y + y0) * p.w + x + x0) * 4]
        const [a, f] = [r.d[i + 3] / 255, fundo(x + x0, y + y0)]
        for (let k = 0; k < 3; k++) pior = Math.max(pior, Math.abs(r.d[i + k] * a + f[k] * (1 - a) - p.d[j + k]))
      }
    return pior
  }
  const longe = (d: Uint8ClampedArray, i: number, c: Cor) => Math.hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2])
  it('sai sem o fundo, com as cores dela, e posta de volta fica igual à arte', () => {
    const rampa = (_: number, y: number): Cor => [12 + y * 0.12, 16, 38 + y * 0.2]
    for (const fundo of [() => ESCURO, rampa]) {
      const p = pinta(papel(460, 240, fundo), NOME, AMARELO)
      const r = recortarLogo(p, fracao(p, volta(NOME)))!
      expect(r).toMatchObject({ solta: true, difusa: false })
      const [x0, y0, x1, y1] = volta(NOME)
      expect([r.w - (x1 - x0), r.h - (y1 - y0)].every((n) => n >= 0 && n <= 6)).toBe(true)
      expect(r.d[3]).toBe(0)
      // (nenhum ponto leva o fundo junto: até os da beirada, meio transparentes, são da cor dela)
      let pior = 0
      for (let i = 0; i < r.d.length; i += 4) if (r.d[i + 3] > 30) pior = Math.max(pior, longe(r.d, i, AMARELO))
      expect(pior).toBeLessThan(24)
      expect(deVolta(p, r, Math.floor(x0) - 2, Math.floor(y0) - 2, fundo)).toBeLessThan(18)
    }
    const liso = pinta(papel(460, 240, ESCURO), NOME, AMARELO)
    expect(recortarLogo(liso, fracao(liso, volta(NOME)))!.fundo).toBe(hexDe(ESCURO))
  })
  it('o miolo de um "o" fica vazado; as letras vazadas de um selo ficam da cor que tinham', () => {
    const o = [disco(100, 100, 50, 26)]
    const p = pinta(papel(200, 200, ESCURO), o, AMARELO)
    const r = recortarLogo(p, fracao(p, volta(o)))!
    expect(r.d[(Math.floor(r.h / 2) * r.w + Math.floor(r.w / 2)) * 4 + 3]).toBe(0)
    const s = pinta(pinta(papel(240, 240, BRANCO), [disco(120, 120, 90)], AZUL), palavra(66, 98, 42), BRANCO)
    const q = recortarLogo(s, fracao(s, [30, 30, 210, 210]))!
    expect(q.d[3]).toBe(0)
    // o meio do "L"
    const i = ((118 - 28) * q.w + (70 - 28)) * 4
    expect(q.d[i + 3]).toBe(255)
    expect(longe(q.d, i, BRANCO)).toBeLessThan(12)
  })
  it('o cenário que passa pelo retângulo não vem junto', () => {
    const p = pinta(papel(460, 240, ESCURO), [ondaEm(460, 172, 10, 5)], AZUL)
    pinta(p, NOME, AMARELO)
    const r = recortarLogo(p, fracao(p, [140, 80, 320, 178]))!
    expect(r.solta).toBe(true)
    let azuis = 0
    for (let i = 0; i < r.d.length; i += 4) if (r.d[i + 3] > 60 && r.d[i + 2] > 160 && r.d[i] < 120) azuis++
    expect(azuis).toBe(0)
  })
  it('com uma luz em volta, ela vai junto e some aos poucos', () => {
    const p = papel(300, 200, ESCURO)
    for (let y = 0; y < 200; y++)
      for (let x = 0; x < 300; x++) {
        const f = Math.max(0, 1 - Math.max(0, Math.hypot(x - 150, y - 100) - 26) / 34) ** 2
        p.d.set(ESCURO.map((v, k) => v + (AZUL[k] - v) * f), (y * 300 + x) * 4)
      }
    const r = recortarLogo(p, fracao(p, [85, 35, 215, 165]))!
    expect(r).toMatchObject({ solta: true, difusa: true })
    const meio = Array.from({ length: Math.floor(r.w / 2) }, (_, x) => r.d[(Math.floor(r.h / 2) * r.w + x) * 4 + 3])
    expect(meio.filter((a) => a > 12 && a < 240).length).toBeGreaterThan(14)
    expect(meio.every((a, i) => !i || a >= meio[i - 1] - 6)).toBe(true)
  })
  it('com o fundo ligado, ou numa foto, sai o retângulo como ele é', () => {
    const p = pinta(papel(460, 240, ESCURO), NOME, AMARELO)
    const r = recortarLogo(p, { x: 0.25, y: 0.25, w: 0.5, h: 0.5 }, false)!
    expect(r).toMatchObject({ w: 230, h: 120, solta: false, fundo: hexDe(ESCURO) })
    expect(r.d[3]).toBe(255)
    const f = pinta(papel(300, 200, foto(10, 245)), palavra(80, 70, 50), BRANCO)
    expect(recortarLogo(f, fracao(f, volta(palavra(80, 70, 50))))).toMatchObject({ solta: false })
  })
  it('a que já não tinha fundo é só aparada; onde não há nada, não há logo', () => {
    const p = pinta(papel(460, 240, null), NOME, AZUL)
    const r = recortarLogo(p, { x: 0, y: 0, w: 1, h: 1 })!
    const [x0, y0, x1, y1] = volta(NOME)
    expect(r).toMatchObject({ solta: true, fundo: '' })
    expect([Math.abs(r.w - (x1 - x0)) <= 6, Math.abs(r.h - (y1 - y0)) <= 6]).toEqual([true, true])
    expect(recortarLogo(papel(300, 200, ESCURO), { x: 0.2, y: 0.2, w: 0.5, h: 0.5 })).toBeNull()
    expect(recortarLogo(p, { x: 0.5, y: 0.5, w: 0.001, h: 0.001 })).toBeNull()
  })
})

describe('aumentar', () => {
  it('fica do tamanho pedido, com o contorno limpo e as mesmas cores', () => {
    const p = pinta(papel(60, 40, null), [ret(15.5, 10, 30, 20)], AMARELO)
    const g = ampliar(p, 4)
    expect([g.w, g.h]).toEqual([240, 160])
    const linhaDe = ({ d }: Pontos) => Array.from({ length: 240 }, (_, x) => d[(80 * 240 + x) * 4 + 3])
    const linha = linhaDe(g)
    expect([linha[4], linha[120], linha[235]]).toEqual([0, 255, 0])
    const borrao = (l: number[]) => l.filter((a) => a > 12 && a < 243).length
    expect(borrao(linha)).toBeLessThan(borrao(linhaDe(ampliar(p, 4, false))) * 0.7)
    expect(Array.from(g.d.subarray((80 * 240 + 120) * 4, (80 * 240 + 120) * 4 + 3))).toEqual([...AMARELO])
    expect(ampliar(p, 1)).toEqual(p)
  })
  it('um traço de um ponto continua um traço', () => {
    const g = ampliar(pinta(papel(60, 40, null), [ret(10, 20, 40, 1)], AZUL), 3)
    const coluna = Array.from({ length: g.h }, (_, y) => g.d[(y * g.w + 90) * 4 + 3])
    expect(Math.max(...coluna)).toBeGreaterThan(215)
    expect(coluna.filter((a) => a > 128).length).toBeLessThanOrEqual(6)
  })
})

describe('as partes e o contorno', () => {
  const alfaDe = (p: Pontos) => Uint8Array.from({ length: p.w * p.h }, (_, i) => p.d[i * 4 + 3])
  it('cada letra é uma parte, na ordem da leitura, e o pingo é da letra dele', () => {
    const i = [ret(330, 118, 11, 32), disco(335.5, 104, 7)]
    const p = pinta(papel(460, 240, null), [...NOME, ...i], AZUL)
    const { mapa, ps } = partesDaLogo(alfaDe(p), p.w, p.h)
    expect(ps).toHaveLength(5)
    expect(ps.every((q, n) => !n || q.x0 > ps[n - 1].x0)).toBe(true)
    expect(ps[4].y0).toBeLessThan(100)
    // todo ponto é de alguma (os transparentes, da mais próxima)
    expect(mapa.every((n) => n >= 1 && n <= 5)).toBe(true)
    expect([mapa[0], mapa[mapa.length - 1]]).toEqual([1, 5])
  })
  it('em duas linhas, a de cima vem primeiro; muitas letras se juntam às vizinhas', () => {
    const duas = pinta(papel(230, 200, null), [ret(70, 30, 40, 50), ret(120, 30, 40, 50), ret(20, 110, 40, 50), ret(70, 110, 40, 50), ret(120, 110, 40, 50)], AZUL)
    expect(partesDaLogo(alfaDe(duas), 230, 200).ps.map((q) => [q.x0, q.y0])).toEqual([[70, 30], [120, 30], [20, 110], [70, 110], [120, 110]])
    const muitas = pinta(papel(500, 60, null), Array.from({ length: 20 }, (_, i) => ret(10 + i * 24, 15, 14, 30)), AZUL)
    const { ps } = partesDaLogo(alfaDe(muitas), 500, 60)
    expect(ps).toHaveLength(12)
    expect([ps[0].x0, ps[11].x1]).toEqual([10, 10 + 19 * 24 + 14])
  })
  it('o contorno se fecha em volta do desenho e dos vãos dele, com poucos pontos', () => {
    const q = pinta(papel(80, 80, null), [ret(20, 20, 40, 40)], AZUL)
    const [quadrado, ...resto] = contornosDe(alfaDe(q), 80, 80)
    expect(resto).toEqual([])
    expect(tamanho(quadrado)).toBeGreaterThan(154)
    expect(tamanho(quadrado)).toBeLessThan(166)
    expect(quadrado.length).toBeLessThanOrEqual(12)
    const o = contornosDe(alfaDe(pinta(papel(200, 200, null), [disco(100, 100, 80, 40)], AZUL)), 200, 200)
    expect(o).toHaveLength(2)
    expect(tamanho(o[0]) / (2 * Math.PI * 80)).toBeCloseTo(1, 1)
    expect(tamanho(o[1]) / (2 * Math.PI * 40)).toBeCloseTo(1, 1)
    // (o que encosta na borda da imagem também se fecha)
    expect(contornosDe(new Uint8Array(400).fill(255), 20, 20)).toHaveLength(1)
  })
})

describe('o retângulo em volta dela', () => {
  const a: Area = { x: 0.2, y: 0.3, w: 0.4, h: 0.2 }
  const perto = (b: Area, c: Area) => (['x', 'y', 'w', 'h'] as const).forEach((k) => expect(b[k]).toBeCloseTo(c[k], 9))
  it('arrastado inteiro, não sai da imagem', () => {
    perto(arrastarArea(a, 'inteiro', [0.3, 0.4], [0.4, 0.35]), { ...a, x: 0.3, y: 0.25 })
    perto(arrastarArea(a, 'inteiro', [0, 0], [5, -5]), { ...a, x: 0.6, y: 0 })
  })
  it('um lado mexe só nele, e um canto, nos dois', () => {
    perto(arrastarArea(a, [1, 0], [0.6, 0.4], [0.7, 0.9]), { ...a, w: 0.5 })
    perto(arrastarArea(a, [-1, -1], [0.2, 0.3], [0.1, 0.35]), { x: 0.1, y: 0.35, w: 0.5, h: 0.15 })
    perto(arrastarArea(a, [0, 1], [0.4, 0.5], [0.4, 3]), { ...a, h: 0.7 })
  })
  it('puxado para lá do outro lado, ele se vira; e um novo começa onde se clica', () => {
    perto(arrastarArea(a, [1, 0], [0.6, 0.4], [0.1, 0.4]), { ...a, x: 0.1, w: 0.1 })
    perto(arrastarArea(a, 'novo', [0.8, 0.9], [0.5, 0.6]), { x: 0.5, y: 0.6, w: 0.3, h: 0.3 })
  })
})
