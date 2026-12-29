// "Títulos e capítulos": o que vai no pedido, voltar para os textos de antes e desfazer um capítulo apagado.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ItemRoteiro } from '../core/tipos'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { useEditor } = await import('./store')
const P = await import('./publicar')

const fala = (uid: number, start: number, t: string) => {
  const ps = t.split(' ')
  return { type: 'row', uid, start, end: start + ps.length * 0.5, cut: false, t, words: ps.map((p, i) => ({ t: p, s: start + i * 0.5, e: start + i * 0.5 + 0.45, type: 'word' })) } as unknown as ItemRoteiro
}
const pedidos: { acao: string; pedido: string }[] = []
let resposta: () => Response
const textos = (n: number) => ({
  titulos: ['Título ' + n, 'Outro ' + n], descricao: 'Descrição ' + n, tags: ['tag'], hashtags: ['Café da manhã'], capas: ['CAPA'],
  capitulos: [{ fala: 1, titulo: 'Começo' }, { fala: 2, titulo: 'Meio' }, { fala: 3, titulo: 'Fim' }, { fala: 99, titulo: 'Não existe' }],
  posts: [{ rede: 'instagram', texto: 'Post ' + n }],
})
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } })
vi.stubGlobal('fetch', async (_: string, o: { body: string }) => (pedidos.push(JSON.parse(o.body)), resposta()))

const EST = P.usePublicar.getState
const nomes = () => EST().r!.capitulos.map((c) => c.titulo)
beforeEach(() => {
  pedidos.length = 0
  P.usePublicar.setState({ r: null, antes: null, voltou: false, tirado: null, indo: null, erro: '', pontos: '' })
  useEditor.setState({ vinhetas: [], titulo: 'Aula de café', items: [fala(1, 1, 'primeira fala do vídeo'), fala(2, 6, 'a segunda fala dele'), fala(3, 12, 'e a última fala')], fontes: [{ id: 1, name: 'a.mp4', size: 1, off: 0, dur: 60, w: 1920, h: 1080, fps: 30 } as never] })
  resposta = () => json(textos(1))
})

describe('escrever os textos', () => {
  it('sobe o texto das falas; os capítulos ficam presos ao que foi dito, e o que não existe é ignorado', async () => {
    P.usePublicar.setState({ pontos: 'o link do curso' })
    await P.escreverTextos()
    expect(pedidos).toHaveLength(1)
    expect(pedidos[0]).toMatchObject({ acao: 'publicar' })
    expect(pedidos[0].pedido).toContain('Aula de café')
    expect(pedidos[0].pedido).toContain('Não pode faltar: o link do curso')
    expect(EST()).toMatchObject({ indo: null, erro: '', antes: null })
    expect(nomes()).toEqual(['Começo', 'Meio', 'Fim'])
    expect(EST().r!.hashtags).toEqual(['#Cafédamanhã'])
  })
  it('se a IA falhar, os textos que já estavam lá continuam', async () => {
    await P.escreverTextos()
    resposta = () => json({ erro: 'Sem créditos.' }, 402)
    await P.escreverTextos()
    expect(EST().erro).toBe('Sem créditos.')
    expect(EST().r!.titulos[0]).toBe('Título 1')
    expect(EST().indo).toBeNull()
  })
})

describe('voltar atrás', () => {
  it('outros textos: a IA sabe o que a pessoa já viu, e dá para ir e voltar entre os dois', async () => {
    await P.escreverTextos()
    resposta = () => json(textos(2))
    await P.escreverTextos()
    expect(pedidos[1].pedido).toContain('Título 1 | Outro 1')
    expect(EST().r!.descricao).toBe('Descrição 2')
    P.voltarTextos()
    expect([EST().r!.descricao, EST().antes!.descricao, EST().voltou]).toEqual(['Descrição 1', 'Descrição 2', true])
    P.voltarTextos()
    expect([EST().r!.descricao, EST().antes!.descricao, EST().voltou]).toEqual(['Descrição 2', 'Descrição 1', false])
  })
  it('sem textos de antes, não há para onde voltar', async () => {
    await P.escreverTextos()
    P.voltarTextos()
    expect(EST().r!.descricao).toBe('Descrição 1')
  })
  it('um capítulo tirado volta para o lugar dele, com o nome que tinha', async () => {
    await P.escreverTextos()
    // (a pessoa apagou o texto do campo: o nome de antes vem junto)
    P.mudarPublicacao({ capitulos: EST().r!.capitulos.map((c, i) => (i === 1 ? { ...c, titulo: '' } : c)) })
    P.tirarCapitulo(1, 'Meio')
    expect(nomes()).toEqual(['Começo', 'Fim'])
    P.desfazerCapitulo()
    expect(nomes()).toEqual(['Começo', 'Meio', 'Fim'])
    expect(EST().tirado).toBeNull()
    P.desfazerCapitulo()
    expect(nomes()).toHaveLength(3)
    P.tirarCapitulo(9)
    expect(nomes()).toHaveLength(3)
  })
  it('num vídeo novo, tudo começa vazio', async () => {
    await P.escreverTextos()
    useEditor.setState((s) => ({ token: s.token + 1 }))
    expect(EST()).toMatchObject({ r: null, antes: null, tirado: null })
  })
})
