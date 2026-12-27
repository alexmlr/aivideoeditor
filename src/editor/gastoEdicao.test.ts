import { beforeEach, describe, expect, it, vi } from 'vitest'

// o extrato de créditos de mentira: cada uso é uma linha
const extrato: { id: number; tipo: string; autor_id: string; quantidade: number }[] = []
let foraDoAr = false
vi.mock('../lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: (campos: string) => {
        if (campos === 'id') return { order: () => ({ limit: async () => (foraDoAr ? { error: 1 } : { data: extrato.slice(-1) }) }) }
        const f: Partial<Record<string, unknown>> = {}
        const q = {
          eq: (k: string, v: unknown) => ((f[k] = v), q),
          gt: async (_: string, id: number) => (foraDoAr ? { error: 1 } : { data: extrato.filter((x) => x.id > id && x.tipo === f.tipo && x.autor_id === f.autor_id) }),
        }
        return q
      },
    }),
  },
}))
const { cabe, definirConta, pagar, resta, useCaixa, zerarCaixa } = await import('./gastoEdicao')
const { useEditor } = await import('./store')

const custo = (usd: number, max = usd * 1.5) => ({ usd, max })
const depois = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
const gasta = (usd: number) => useEditor.setState((s) => ({ custoIA: s.custoIA + usd }))
let id = 100
const usa = (creditos: number, autor = 'eu') => extrato.push({ id: ++id, tipo: 'uso', autor_id: autor, quantidade: -creditos })

beforeEach(() => {
  zerarCaixa()
  extrato.length = 0
  foraDoAr = false
  useEditor.setState({ custoIA: 0.5 })
  definirConta({ admin: true, usuario: 'eu', porDolar: 172 })
})

describe('o administrador (custo em dólar)', () => {
  it('conta só o que foi gasto nas chamadas daqui', async () => {
    await pagar(custo(0.04), async () => gasta(0.03))
    expect(useCaixa.getState()).toMatchObject({ gasto: expect.closeTo(0.03), reservado: 0 })
    // (a pessoa gerou outra coisa por conta própria)
    gasta(1)
    await pagar(custo(0.04), async () => gasta(0.05))
    expect(useCaixa.getState().gasto).toBeCloseTo(0.08)
  })
  it('reserva o máximo de cada chamada enquanto ela corre, mesmo com várias juntas', async () => {
    useCaixa.setState({ limite: 0.5 })
    const a = pagar(custo(0.2, 0.3), () => depois(20).then(() => gasta(0.2)))
    const b = pagar(custo(0.1, 0.1), () => depois(40).then(() => gasta(0.1)))
    expect(resta()).toBeCloseTo(0.1)
    expect(cabe(custo(0.1, 0.11))).toBe(false)
    expect(cabe(custo(0.1, 0.1))).toBe(true)
    await a
    expect(resta()).toBeCloseTo(0.2)
    await b
    expect(useCaixa.getState()).toMatchObject({ gasto: expect.closeTo(0.3), reservado: 0 })
  })
  it('uma chamada que falha devolve o que estava reservado, e o erro segue', async () => {
    useCaixa.setState({ limite: 1 })
    await expect(pagar(custo(0.2), async () => Promise.reject(new Error('caiu')))).rejects.toThrow('caiu')
    expect(useCaixa.getState()).toMatchObject({ gasto: 0, reservado: 0 })
  })
  it('sem um valor escolhido, tudo cabe', () => expect(cabe(custo(99))).toBe(true))
  it('o que termina depois de trocar de vídeo não entra na conta do novo', async () => {
    const a = pagar(custo(0.2), () => depois(20).then(() => gasta(0.2)))
    await depois(5)
    zerarCaixa()
    await a
    expect(useCaixa.getState()).toMatchObject({ gasto: 0, reservado: 0 })
  })
})

describe('os outros usuários (créditos)', () => {
  beforeEach(() => definirConta({ admin: false, usuario: 'eu', porDolar: 200 }))
  it('o gasto sai do extrato, só com o uso da própria pessoa', async () => {
    usa(50)
    await pagar(custo(0.1), async () => {
      usa(18)
      usa(4)
      usa(500, 'colega')
    })
    expect(useCaixa.getState().gasto).toBeCloseTo(22 / 200)
  })
  it('sem conseguir ler o extrato, vale a estimativa', async () => {
    foraDoAr = true
    await pagar(custo(0.1), async () => undefined)
    await pagar(custo(0.2), async () => undefined)
    expect(useCaixa.getState().gasto).toBeCloseTo(0.3)
  })
})
