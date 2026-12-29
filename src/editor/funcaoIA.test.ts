// O que a pessoa lê quando a chamada à IA não dá certo.
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { chamarIA } = await import('./funcaoIA')
const { marcarAdmin } = await import('./quemVe')

/** O servidor de mentira: `post` é a chamada; `get`, a conferência de que a função existe. */
const servidor = (post: () => Promise<Response>, get: () => Promise<Response> = post) =>
  vi.stubGlobal('fetch', (_: string, o?: { method?: string }) => (o?.method === 'POST' ? post() : get()))
const semRede = async () => Promise.reject(new TypeError('Failed to fetch'))
afterEach(() => marcarAdmin(false))

describe('quando a IA não responde', () => {
  it('sem internet, diz que é a conexão', async () => {
    servidor(semRede)
    await expect(chamarIA('textos-ia', {})).rejects.toThrow('Sem conexão com o servidor.')
  })
  it('função que ainda não está no servidor: o administrador sabe qual é; o público, que nada foi cobrado', async () => {
    servidor(semRede, async () => new Response('{}', { status: 404 }))
    await expect(chamarIA('textos-ia', {})).rejects.toThrow('ainda não está no ar. Nada foi cobrado.')
    marcarAdmin(true)
    await expect(chamarIA('textos-ia', {})).rejects.toThrow('"textos-ia" ainda não foi publicada')
  })
  it('com a função no ar, vale o que ela explicou', async () => {
    servidor(async () => new Response(JSON.stringify({ erro: 'Seus créditos acabaram.' }), { status: 402 }))
    await expect(chamarIA('textos-ia', {})).rejects.toThrow('Seus créditos acabaram.')
  })
})
