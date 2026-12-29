import { describe, expect, it } from 'vitest'
import { formasDe, tracado } from './formasKit'
import { KITS, kitDaIA, kitGuardado } from './kits'

const numeros = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)

describe('o traçado de um elemento', () => {
  it('fica centrado e ocupa a caixa, com pontos absolutos', () => {
    expect(tracado('M10 10 L30 10 L30 20 Z')).toBe('M0 25L100 25L100 75Z')
    // o mesmo desenho com pontos relativos, retas curtas e outra posição
    expect(tracado('m 210,10 h20 v10 z')).toBe('M0 25L100 25L100 75Z')
    expect(tracado('m210 10 20 0 0 10z')).toBe('M0 25L100 25L100 75Z')
  })
  it('as curvas continuam dentro da caixa', () => {
    const d = tracado('M50 5C60 30 95 40 95 50S60 70 50 95Q30 70 5 50T50 5Z')!
    expect(d).toMatch(/^M[\d. ]+C[\d. ]+S[\d. ]+Q[\d. ]+T[\d. ]+Z$/)
    expect(numeros(d).every((n) => n >= 0 && n <= 100)).toBe(true)
  })
  it('depois de fechar, os pontos relativos partem do começo', () => {
    expect(tracado('M0 0L100 0L100 100Zm10 10l10 0')).toBe('M0 0L100 0L100 100ZM10 10L20 10')
  })
  it('recusa o que não é um desenho', () => {
    for (const x of [null, 5, '', 'L10 10', 'M10 10', 'M1 1L2 2', 'M0 0L10', 'M0 0A5 5 0 0 1 10 10', 'M0 0L<script>', 'M0 0Lnan 5', 'M0 0L1e9 5', 'M0 0' + 'L50 50L0 0'.repeat(200)]) expect(tracado(x), String(x).slice(0, 30)).toBeNull()
  })
})

describe('os elementos de um template', () => {
  const onda = { d: 'M0 50Q25 20 50 50T100 50', tipo: 'linha', cor: 'extra' }
  it('ficam só os bons, sem repetir, no máximo quatro', () => {
    expect(formasDe('x')).toEqual([])
    expect(formasDe([onda, onda, { d: 'nada' }, null, { d: 'M0 0L50 90L90 0Z', tipo: 'oval', cor: 'azul' }])).toMatchObject([{ tipo: 'linha', cor: 'extra' }, { tipo: 'cheia', cor: 'destaque' }])
    expect(formasDe([10, 20, 30, 40, 50, 60].map((y) => ({ ...onda, d: 'M0 0L100 ' + y })))).toHaveLength(4)
  })
  it('vão e voltam com a ficha; quem não tem continua sem', () => {
    const base = { ...KITS[0], nome: 'Meu', descricao: 'x' }
    const k = kitDaIA({ ...base, formas: [onda] }, 'k1', new Set(['anton']))!
    expect(k.formas).toHaveLength(1)
    expect(kitGuardado(JSON.parse(JSON.stringify(k)), new Set(['anton']))!.formas).toEqual(k.formas)
    expect('formas' in kitDaIA({ ...base, formas: [{ d: 'x' }] }, 'k2', new Set())!).toBe(false)
  })
})
