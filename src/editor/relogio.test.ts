import { afterEach, beforeEach, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

/** Um worker de faz de conta, que devolve o pedido na hora. */
class Pronto {
  static pedidos: [number, number][] = []
  onmessage: ((e: { data: number }) => void) | null = null
  onerror: (() => void) | null = null
  postMessage(x: [number, number]) {
    Pronto.pedidos.push(x)
    queueMicrotask(() => this.onmessage?.({ data: x[0] }))
  }
}

it('espera pelo relógio do worker, que não atrasa com a aba escondida', async () => {
  Pronto.pedidos = []
  vi.stubGlobal('Worker', Pronto)
  const { pausa } = await import('./relogio')
  await Promise.all([pausa(5000), pausa(9000)])
  expect(Pronto.pedidos).toEqual([
    [1, 5000],
    [2, 9000],
  ])
})

it('sem worker, vale o relógio da página', async () => {
  vi.stubGlobal('Worker', undefined)
  vi.useFakeTimers()
  const { pausa } = await import('./relogio')
  let passou = false
  void pausa(300).then(() => (passou = true))
  await vi.advanceTimersByTimeAsync(299)
  expect(passou).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(passou).toBe(true)
})

it('se o worker não abrir, quem já esperava continua', async () => {
  const feitos: Quebrado[] = []
  class Quebrado {
    onmessage = null
    onerror: (() => void) | null = null
    constructor() {
      feitos.push(this)
    }
    postMessage() {}
  }
  vi.stubGlobal('Worker', Quebrado)
  const { pausa } = await import('./relogio')
  const espera = pausa(60000)
  feitos[0].onerror?.()
  await espera
  expect(feitos.length).toBe(1)
})

it('ate: para na condição ou no tempo', async () => {
  vi.stubGlobal('Worker', undefined)
  const { ate } = await import('./relogio')
  let n = 0
  expect(await ate(() => ++n > 2, 2000)).toBe(true)
  expect(await ate(() => false, 100)).toBe(false)
})
