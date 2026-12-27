// As mídias que a IA termina ao mesmo tempo vão todas para a mesma pasta de Minhas mídias.
import { expect, it, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const feito = vi.hoisted(() => ({ pastas: 0, destinos: [] as (string | null)[] }))
vi.mock('./pool', async (original) => {
  const m = await original<typeof import('./pool')>()
  return {
    ...m,
    carregarPool: async () => {},
    criarPasta: async (nome: string) => {
      await new Promise((ok) => setTimeout(ok, 5))
      const p = { id: 'p' + ++feito.pastas, nome, criado: 0, pai: null }
      m.usePool.setState((s) => ({ pastas: [...s.pastas, p] }))
      return p
    },
    enviarParaPool: async ([f]: File[], pasta: string | null) => (feito.destinos.push(pasta), [{ id: f.name }]),
  }
})
const { guardarNoPool } = await import('./geracaoIA')

it('três imagens prontas juntas criam uma pasta só, e a próxima usa a mesma', async () => {
  const ia = { tipo: 'imagem', cena: 'A desk.', cena_pt: 'Uma mesa' } as never
  const uma = () => guardarNoPool(new Blob(['x'], { type: 'image/png' }), ia)
  await Promise.all([uma(), uma(), uma()])
  await uma()
  expect(feito.pastas).toBe(1)
  expect(feito.destinos).toEqual(['p1', 'p1', 'p1', 'p1'])
})
