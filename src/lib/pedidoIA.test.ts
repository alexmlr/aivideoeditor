// A regra do servidor antes de cada chamada à IA (supabase/functions/_shared/saldo.ts): quando barra e quando libera a reserva.
import { describe, expect, it, vi } from 'vitest'
import { comPedidos, pedirIA, segurarReserva } from '../../supabase/functions/_shared/saldo'

const banco = (resposta: unknown, erro: unknown = null) =>
  ({ rpc: vi.fn(async (nome: string) => (nome === 'ia_pedir' ? { data: resposta, error: erro } : { error: null })) })
const pedido = () => new Request('http://x', { method: 'POST' })
const concluidos = (b: ReturnType<typeof banco>) => b.rpc.mock.calls.filter((c) => c[0] === 'ia_concluir').length

describe('pedirIA', () => {
  it('administrador não passa pelo banco', async () => {
    const b = banco(null)
    expect(await pedirIA(pedido(), b, 'u', 'admin', 'decupar')).toBeNull()
    expect(b.rpc).not.toHaveBeenCalled()
  })
  it('libera a reserva quando a função responde, mesmo com erro', async () => {
    const b = banco({ ok: true, id: 7 })
    const f = comPedidos(async (req) => {
      await pedirIA(req, b, 'u', 'user', 'motion')
      throw new Error('falhou')
    })
    await expect(f(pedido())).rejects.toThrow('falhou')
    expect(concluidos(b)).toBe(1)
  })
  it('em resposta em fluxo, a reserva espera o fim', async () => {
    const b = banco({ ok: true, id: 7 })
    let liberar = async () => {}
    const f = comPedidos(async (req) => {
      await pedirIA(req, b, 'u', 'user', 'decupar')
      liberar = segurarReserva(req)
      return new Response('ok')
    })
    await f(pedido())
    expect(concluidos(b)).toBe(0)
    await liberar()
    expect(concluidos(b)).toBe(1)
  })
  it('saldo que não cobre: 402, com os valores', async () => {
    const r = await pedirIA(pedido(), banco({ ok: false, motivo: 'saldo', saldo: 5, precisa: 20 }), 'u', 'user', 'motion')
    expect(r?.status).toBe(402)
    expect(r?.corpo.codigo).toBe('sem_saldo')
    expect(r?.corpo.erro).toContain('cerca de 20 e você tem 5 livres')
  })
  it('limite por minuto e por dia: 429', async () => {
    for (const [motivo, texto] of [['minuto', 'Espere um minuto'], ['dia', '24 horas']]) {
      const r = await pedirIA(pedido(), banco({ ok: false, motivo }), 'u', 'user', 'motion')
      expect(r?.status).toBe(429)
      expect(r?.corpo.erro).toContain(texto)
    }
  })
  it('falha do banco não trava quem está editando', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await pedirIA(pedido(), banco(null, new Error('fora')), 'u', 'user', 'motion')).toBeNull()
  })
})
