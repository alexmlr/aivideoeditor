import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** A conta do volume, de mentira: cada teste diz quanto ela demora. */
const conta = { ms: 0, vezes: 0, analise: {} as unknown }
vi.mock('./vozEstado', () => ({
  useVoz: { getState: () => ({ analise: conta.analise }) },
  calcularVoz: () => {
    conta.vezes++
    return new Promise<void>((ok) => setTimeout(ok, conta.ms))
  },
}))
const { aplicar, CHEIO, enchido, enchidoAgora, MINIMO, useAplica } = await import('./aplicaEstilo')

beforeEach(() => {
  vi.useFakeTimers()
  Object.assign(conta, { ms: 0, vezes: 0, analise: {} })
})
afterEach(async () => {
  await vi.advanceTimersByTimeAsync(60_000)
  vi.useRealTimers()
})
const passa = (ms: number) => vi.advanceTimersByTimeAsync(ms)

describe('o cartão do estilo se enche', () => {
  it('sempre para a frente, rápido no tempo esperado e devagar depois, sem chegar ao fim sozinho', () => {
    let antes = -1
    for (let ms = 0; ms <= 30_000; ms += 100) {
      const p = enchido(ms, 2000)
      expect(p).toBeGreaterThan(antes)
      expect(p).toBeLessThan(99)
      antes = p
    }
    expect(enchido(-50, 2000)).toBe(0)
    expect(enchido(2000, 2000)).toBeCloseTo(90)
    // (na metade do tempo já passou da metade do cartão)
    expect(enchido(1000, 2000)).toBeGreaterThan(50)
  })

  it('uma conta rápida fica o bastante na tela, completa e some', async () => {
    const f = vi.fn()
    conta.ms = 30
    void aplicar('podcast', f)
    expect(f).toHaveBeenCalledTimes(1)
    expect(useAplica.getState()).toMatchObject({ k: 'podcast', fim: false })
    await passa(MINIMO - 10)
    expect(useAplica.getState()).toMatchObject({ k: 'podcast', fim: false })
    expect(enchidoAgora()).toBeGreaterThan(85)
    await passa(20)
    expect(useAplica.getState()).toMatchObject({ k: 'podcast', fim: true })
    await passa(CHEIO)
    expect(useAplica.getState().k).toBeNull()
    expect(enchidoAgora()).toBe(0)
  })

  it('espera a conta que demora, e a próxima já anda no passo dela', async () => {
    conta.ms = 4000
    void aplicar('locucao', () => undefined)
    await passa(3900)
    expect(useAplica.getState()).toMatchObject({ k: 'locucao', fim: false })
    await passa(150)
    expect(useAplica.getState().fim).toBe(true)
    await passa(CHEIO)
    void aplicar('podcast', () => undefined)
    expect(useAplica.getState().esperado).toBeGreaterThanOrEqual(4000)
  })

  it('outro clique no meio passa para o cartão novo, e o primeiro não o apaga', async () => {
    conta.ms = 1500
    void aplicar('podcast', () => undefined)
    await passa(1000)
    void aplicar('clareza', () => undefined)
    expect(useAplica.getState()).toMatchObject({ k: 'clareza', fim: false })
    // a conta do primeiro acaba aqui: o segundo continua
    await passa(700)
    expect(useAplica.getState()).toMatchObject({ k: 'clareza', fim: false })
    await passa(900)
    expect(useAplica.getState()).toMatchObject({ k: 'clareza', fim: true })
  })

  it('sem a gravação analisada não há conta, e um erro não deixa o cartão cheio', async () => {
    conta.analise = null
    void aplicar('nada', () => undefined)
    await passa(MINIMO + CHEIO + 10)
    expect(conta.vezes).toBe(0)
    expect(useAplica.getState().k).toBeNull()
    const falhou = aplicar('auto', () => Promise.reject(new Error('x'))).catch((e: Error) => e.message)
    await passa(CHEIO + 10)
    expect(await falhou).toBe('x')
    expect(useAplica.getState().k).toBeNull()
  })
})
