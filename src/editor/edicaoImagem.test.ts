import { describe, expect, it } from 'vitest'
import {
  corteNaProporcao, edicaoPadrao, ehPadrao, espelhar, espelharCorte, filtroCss, girar90, girarCorte, nomeEditado,
  dimsPares, nomeEditadoExt, normalizarHex, precisaPng, razaoDe, tamanhoSaida, type Corte,
} from './edicaoImagem'

describe('filtroCss', () => {
  it('sem edição: none', () => {
    expect(filtroCss(edicaoPadrao(), 1000)).toBe('none')
  })
  it('ajustes viram filtros do canvas', () => {
    const e = { ...edicaoPadrao(), brilho: 50, contraste: -50, saturacao: 100, matiz: 10 }
    expect(filtroCss(e, 1000)).toBe('brightness(1.25) contrast(0.7) saturate(2) hue-rotate(18deg)')
  })
  it('o filtro pronto segue a intensidade', () => {
    const cheio = { ...edicaoPadrao(), filtro: 'pb' }
    expect(filtroCss(cheio, 1000)).toBe('grayscale(1) contrast(1.1)')
    expect(filtroCss({ ...cheio, intensidade: 50 }, 1000)).toBe('grayscale(0.5) contrast(1.05)')
    expect(filtroCss({ ...cheio, intensidade: 0 }, 1000)).toBe('none')
  })
  it('o desfoque é proporcional ao lado menor (prévia e arquivo final iguais)', () => {
    const e = { ...edicaoPadrao(), desfoque: 100 }
    expect(filtroCss(e, 1000)).toBe('blur(15px)')
    expect(filtroCss(e, 500)).toBe('blur(7.5px)')
  })
})

describe('corte', () => {
  it('a proporção cabe centralizada', () => {
    expect(corteNaProporcao(1, 2000, 1000)).toEqual([0.25, 0, 0.5, 1])
    expect(corteNaProporcao(16 / 9, 1000, 1000)).toEqual([0, 0.21875, 1, 0.5625])
  })
  it('razão de cada proporção', () => {
    expect(razaoDe('livre', 100, 50)).toBeNull()
    expect(razaoDe('original', 100, 50)).toBe(2)
    expect(razaoDe('9:16', 100, 50)).toBeCloseTo(9 / 16)
  })
  it('girar 4 vezes volta ao mesmo corte; horário e anti-horário se desfazem', () => {
    const c: Corte = [0.1, 0.2, 0.3, 0.4]
    let g = c
    for (let i = 0; i < 4; i++) g = girarCorte(g, 1)
    expect(g.map((v) => +v.toFixed(6))).toEqual(c)
    expect(girarCorte(girarCorte(c, 1), -1).map((v) => +v.toFixed(6))).toEqual(c)
    expect(girarCorte(c, 1)).toEqual([0.4, 0.1, 0.4, 0.3])
  })
  it('espelhar move o corte para o outro lado', () => {
    expect(espelharCorte([0.1, 0.2, 0.3, 0.4], 'h')).toEqual([0.6, 0.2, 0.3, 0.4])
    expect(espelharCorte([0.1, 0.2, 0.3, 0.4], 'v')).toEqual([0.1, 0.4, 0.3, 0.4])
  })
})

describe('giro e espelho', () => {
  it('girar com espelho troca o eixo do espelho', () => {
    const e = espelhar(edicaoPadrao(), 'h')
    const g = girar90(e, 1)
    expect(g.giro).toBe(90)
    expect(g.espH).toBe(false)
    expect(g.espV).toBe(true)
  })
  it('giro anti-horário a partir de 0 vai para 270', () => {
    expect(girar90(edicaoPadrao(), -1).giro).toBe(270)
  })
})

describe('tamanho de saída', () => {
  it('girar 90° troca largura e altura; o corte reduz', () => {
    const e = { ...edicaoPadrao(), giro: 90 as const, corte: [0, 0, 0.5, 1] as Corte }
    expect(tamanhoSaida(1600, 900, e)).toMatchObject({ w: 450, h: 1600, W: 900, H: 1600 })
  })
  it('maxLado limita a prévia', () => {
    expect(tamanhoSaida(4000, 2000, edicaoPadrao(), 800)).toMatchObject({ w: 800, h: 400 })
  })
})

describe('arquivo', () => {
  it('nome editado sem acumular sufixos', () => {
    expect(nomeEditado('foto.jpg', false, 'ab12')).toBe('foto_edab12.jpg')
    expect(nomeEditado('foto_edab12.jpg', true, 'cd34')).toBe('foto_edcd34.png')
  })
  it('PNG quando há cantos ou o original pode ter transparência', () => {
    expect(precisaPng(edicaoPadrao(), 'image/jpeg')).toBe(false)
    expect(precisaPng({ ...edicaoPadrao(), cantos: 10 }, 'image/jpeg')).toBe(true)
    expect(precisaPng(edicaoPadrao(), 'image/png')).toBe(true)
  })
  it('ehPadrao: a proporção sozinha não conta', () => {
    expect(ehPadrao({ ...edicaoPadrao(), proporcao: '1:1' })).toBe(true)
    expect(ehPadrao({ ...edicaoPadrao(), vinheta: 5 })).toBe(false)
  })
})

describe('girar90 e a proporção', () => {
  it('troca 16:9 por 9:16 e mantém as simétricas', () => {
    expect(girar90({ ...edicaoPadrao(), proporcao: '16:9' }, 1).proporcao).toBe('9:16')
    expect(girar90({ ...edicaoPadrao(), proporcao: '3:4' }, -1).proporcao).toBe('4:3')
    expect(girar90({ ...edicaoPadrao(), proporcao: '1:1' }, 1).proporcao).toBe('1:1')
    expect(girar90({ ...edicaoPadrao(), proporcao: 'original' }, 1).proporcao).toBe('original')
  })
})

describe('normalizarHex', () => {
  it('aceita com e sem #, 3 ou 6 dígitos, e recusa o resto', () => {
    expect(normalizarHex('#7C5CFF')).toBe('#7c5cff')
    expect(normalizarHex('7c5cff')).toBe('#7c5cff')
    expect(normalizarHex('#abc')).toBe('#aabbcc')
    expect(normalizarHex('7c5cf')).toBeNull()
    expect(normalizarHex('gggggg')).toBeNull()
    expect(normalizarHex('')).toBeNull()
  })
})

describe('vídeo editado', () => {
  it('nome com extensão própria, sem acumular sufixos', () => {
    expect(nomeEditadoExt('clipe.mov', 'mp4', 'ab12')).toBe('clipe_edab12.mp4')
    expect(nomeEditadoExt('clipe_edab12.mp4', 'mp4', 'cd34')).toBe('clipe_edcd34.mp4')
  })
  it('dimensões pares para o H.264', () => {
    expect(dimsPares(1171, 659)).toEqual([1170, 658])
    expect(dimsPares(1920, 1080)).toEqual([1920, 1080])
    expect(dimsPares(1, 1)).toEqual([2, 2])
  })
})
