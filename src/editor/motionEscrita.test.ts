// As palavras que o desenho de um motion escreve por conta própria, e as que a pessoa põe no lugar delas.
import { describe, expect, it, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { KITS } = await import('../core/kits')
const { fazCtx, fixa, noVazio } = await import('./motionEscrita')

const ctx = (campos?: Record<string, string>) => fazCtx(KITS[0], { w: 1920, h: 1080 }, 1, undefined, null, undefined, campos)

describe('as palavras do desenho', () => {
  it('a de sempre, até a pessoa trocar; e o desenho conta quais ele escreveu', () => {
    const X = ctx()
    expect([fixa(X, 'Seguir'), fixa(X, 'Fonte', 'Source')]).toEqual(['Seguir', 'Source'])
    expect([...X.fixas]).toEqual([['Seguir', 'Seguir'], ['Fonte', 'Source']])
  })
  it('a dela vale por cima, também em outro idioma; vazia, a palavra some', () => {
    const X = ctx({ '#Seguir': 'Quero mais', '#Fonte': '' })
    expect([fixa(X, 'Seguir', 'Follow'), fixa(X, 'Fonte', 'Source')]).toEqual(['Quero mais', ''])
    // (a de sempre continua anotada: é ela que aparece, apagada, no campo)
    expect([...X.fixas]).toEqual([['Seguir', 'Follow'], ['Fonte', 'Source']])
  })
  it('num campo vazio aparece o padrão, e a pessoa o troca escrevendo no campo', () => {
    const X = ctx()
    expect(noVazio(X, 'rotulo', '  ', 'Capítulo')).toBe('Capítulo')
    expect(noVazio(X, 'nome', 'Ana', 'Nome')).toBe('Ana')
    expect([...X.fixas]).toEqual([['@rotulo', 'Capítulo']])
  })
})
