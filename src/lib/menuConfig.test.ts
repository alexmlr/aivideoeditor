import { describe, expect, it } from 'vitest'
import { ehAlfabetica, ITENS_CONFIG, mover, ordenar } from './menuConfig'
import { svgSeguro } from './site'

const nomes = (o: string[] | null) => ordenar(ITENS_CONFIG, o).map((x) => x.nome)

describe('menu Configurações', () => {
  it('começa em ordem alfabética', () => {
    expect(nomes(null)).toEqual(['Analytics', 'Chaves das APIs', 'Geral', 'Organizações', 'Planos', 'Termos e privacidade', 'Usuários'])
    expect(ehAlfabetica(ordenar(ITENS_CONFIG, null))).toBe(true)
  })

  it('segue a ordem do admin e põe itens novos no fim, em ordem alfabética', () => {
    expect(nomes(['planos', 'geral', 'removido'])).toEqual(['Planos', 'Geral', 'Analytics', 'Chaves das APIs', 'Organizações', 'Termos e privacidade', 'Usuários'])
    expect(ehAlfabetica(ordenar(ITENS_CONFIG, ['planos']))).toBe(false)
  })

  it('move um item', () => {
    expect(mover(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd'])
    expect(mover(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
    expect(mover(['a', 'b'], 1, 5)).toEqual(['a', 'b'])
  })
})

describe('SVG da marca', () => {
  it('recusa SVG com código', () => {
    expect(svgSeguro('<svg viewBox="0 0 10 10"><path d="M0 0h10"/></svg>')).toBe(true)
    expect(svgSeguro('<svg><script>alert(1)</script></svg>')).toBe(false)
    expect(svgSeguro('<svg onload="x()"></svg>')).toBe(false)
    expect(svgSeguro('<svg><a href="javascript:x()"/></svg>')).toBe(false)
  })
})
