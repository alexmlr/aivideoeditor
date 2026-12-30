import { describe, expect, it } from 'vitest'
import { blocos } from './textoLegal'

describe('texto legal', () => {
  it('separa títulos, listas e parágrafos', () => {
    expect(blocos('# T\r\n\r\n## S\nlinha um\nlinha dois\n\n- a\n- b\n\nfim')).toEqual([
      { t: 'h1', texto: 'T' },
      { t: 'h2', texto: 'S' },
      { t: 'p', texto: 'linha um linha dois' },
      { t: 'ul', itens: ['a', 'b'] },
      { t: 'p', texto: 'fim' },
    ])
  })
  it('não interpreta HTML: ele é só texto', () => {
    expect(blocos('<script>x()</script>')).toEqual([{ t: 'p', texto: '<script>x()</script>' }])
  })
})
