import { describe, expect, it } from 'vitest'
import { documentoValido, formatarDocumento } from './documento'

describe('documentoValido', () => {
  it('aceita CPF e CNPJ válidos, com ou sem pontuação', () => {
    expect(documentoValido('529.982.247-25')).toBe('52998224725')
    expect(documentoValido('11.222.333/0001-81')).toBe('11222333000181')
    expect(documentoValido('11222333000181')).toBe('11222333000181')
  })
  it('recusa dígito verificador errado, repetições e tamanhos errados', () => {
    expect(documentoValido('529.982.247-24')).toBeNull()
    expect(documentoValido('11.222.333/0001-80')).toBeNull()
    expect(documentoValido('111.111.111-11')).toBeNull()
    expect(documentoValido('1234')).toBeNull()
    expect(documentoValido('')).toBeNull()
    expect(documentoValido(null)).toBeNull()
  })
})

describe('formatarDocumento', () => {
  it('formata CPF e CNPJ enquanto digita', () => {
    expect(formatarDocumento('529982')).toBe('529.982')
    expect(formatarDocumento('52998224725')).toBe('529.982.247-25')
    expect(formatarDocumento('11222333000181')).toBe('11.222.333/0001-81')
  })
})
