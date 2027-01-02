import { describe, expect, it } from 'vitest'
import { etapaCarga, passoCarga } from './cargaVoz'

describe('carregamento do Tratamento da Voz', () => {
  it('é uma carga só, que nunca volta, do começo da leitura até a onda aparecer', () => {
    const fases = [
      { fase: '', pct: 0, volume: null },
      { fase: 'lendo', pct: 0.4, volume: null },
      { fase: 'lendo', pct: 1, volume: null },
      { fase: 'analisando', pct: 1, volume: null },
      { fase: 'pronto', pct: 1, volume: null },
    ]
    let p: number | null = null
    for (const f of fases)
      for (let i = 0; i < 200; i++) {
        const n = passoCarga(p, etapaCarga(f, null)!)
        expect(n).toBeGreaterThanOrEqual(p ?? 0)
        expect(n).toBeLessThan(100)
        p = n
      }
    expect(p!).toBeGreaterThan(95)
  })
  it('some com a onda pronta ou com erro, e volta no 1 clique', () => {
    expect(etapaCarga({ fase: 'pronto', pct: 1, volume: {} }, null)).toBeNull()
    expect(etapaCarga({ fase: 'erro', pct: 0, volume: null }, null)).toBeNull()
    // (a posição é a do cartão Automático, que se enche ao mesmo tempo)
    for (const p of [0, 42.5]) expect(passoCarga(null, etapaCarga({ fase: 'pronto', pct: 1, volume: {} }, p)!)).toBe(p)
  })
})
