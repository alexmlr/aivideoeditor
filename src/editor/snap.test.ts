import { describe, expect, it } from 'vitest'
import { comSnap, pontoPerto, pontosSnap } from './snap'

describe('ímã ao arrastar mídias', () => {
  const camadas = [
    [{ i: 1, a: 2, b: 4 }, { i: 5, a: 10, b: 12 }],
    [{ i: 3, a: 6, b: 8 }],
  ]
  it('pega as bordas das outras mídias de todas as camadas (sem a arrastada)', () => {
    expect(pontosSnap(camadas, 0, 5).sort((a, b) => a - b)).toEqual([0, 2, 4, 6, 8])
  })
  it('mover: o começo ou o fim gruda na borda mais perto, dentro da tolerância e dos limites', () => {
    const p = pontosSnap(camadas, 0, 5)
    expect(comSnap('m', { s: 8.1, e: 10.1 }, p, 0.2, 4, 100)).toEqual({ s: 8, e: 10, lado: 's' })
    expect(comSnap('m', { s: 8.5, e: 10.5 }, p, 0.2, 4, 100)).toEqual({ s: 8.5, e: 10.5 })
    // grudar passaria do limite da camada: não gruda
    expect(comSnap('m', { s: 8.1, e: 10.1 }, p, 0.2, 8.05, 100)).toEqual({ s: 8.1, e: 10.1 })
  })
  it('alças: só a ponta puxada gruda, sem ficar menor que o mínimo', () => {
    const p = [0, 6, 8]
    expect(comSnap('e', { s: 6.1, e: 9 }, p, 0.2, 0, 100)).toEqual({ s: 6, e: 9, lado: 's' })
    expect(comSnap('d', { s: 5, e: 7.9 }, p, 0.2, 0, 100)).toEqual({ s: 5, e: 8, lado: 'e' })
  })
})

describe('pontoPerto (ímã da agulha)', () => {
  it('gruda no ponto mais perto dentro da tolerância', () => {
    expect(pontoPerto(5.1, [0, 5, 5.3, 9], 0.2)).toBe(5)
    expect(pontoPerto(5.2, [0, 5, 5.3, 9], 0.2)).toBe(5.3)
  })
  it('longe de todos, fica solta', () => {
    expect(pontoPerto(7, [0, 5, 9], 0.2)).toBeNull()
    expect(pontoPerto(7, [], 0.2)).toBeNull()
  })
})
