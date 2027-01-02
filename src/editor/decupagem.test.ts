// Decupagem: texto enviado à IA (mesmo formato do claudeDecupar do protótipo) e leitura da resposta em streaming.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { guiaRoteiro, parecerTopicos } from '../core/roteiroTopicos'
import type { Trecho } from '../core/tipos'
import { marcarAdmin } from './quemVe'

// (as mensagens cruas dos serviços só o administrador lê)
marcarAdmin(true)

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }) } },
}))

const { comparacaoExemplo, decupagemExemplo, decupar, montarPedido } = await import('./decupagem')
const { SemChave } = await import('./transcricao')

const trecho = (id: number, start: number, end: number, text: string, parte?: number, spk?: string): Trecho =>
  ({ id, start, end, text, parte, spk, words: [] }) as unknown as Trecho

describe('montarPedido', () => {
  it('um vídeo, sem roteiro', () => {
    const segs = [trecho(0, 0.4, 3.2, 'Olá, pessoal.'), trecho(1, 3.5, 65, 'Vamos começar.', undefined, 'speaker_1')]
    const txt = montarPedido(segs, { fontes: [{ name: 'aula.mp4', off: 0, dur: 70 }], idioma: 'PT-BR', falantes: 1, roteiro: '' })
    expect(txt).toBe(
      'Vídeo: aula.mp4 · duração 1:10 · idioma PT-BR · pessoas falando: 1\n\nTrechos:\n' +
        '0 [0:00–0:03] Olá, pessoal.\n' +
        '1 [0:04–1:05] (speaker_1) Vamos começar.' +
        '\n\nRoteiro: não enviado. Devolva "comparacao" vazia.',
    )
  })

  it('várias partes: cabeçalho por parte, tempo local e roteiro no fim', () => {
    const fontes = [
      { name: 'p1.mp4', off: 0, dur: 10 },
      { name: 'p2.mp4', off: 12, dur: 20 },
    ]
    const segs = [trecho(0, 1, 4, 'A.', 0), trecho(1, 14, 18, 'B.', 1), trecho(2, 20, 25, 'C.', 1)]
    const txt = montarPedido(segs, { fontes, idioma: 'EN', falantes: 2, roteiro: '  Roteiro aqui  ' })
    expect(txt).toBe(
      'Vídeo gravado em 2 partes (arquivos separados, na ordem abaixo; uma fala pode ter sido regravada em outra parte): ' +
        'Parte 1 = p1.mp4 (0:10); Parte 2 = p2.mp4 (0:20)\n' +
        'Vídeo: p1.mp4 · duração 0:30 · idioma EN · pessoas falando: 2\n\nTrechos:\n' +
        '--- Parte 1 (p1.mp4) ---\n0 [0:01–0:04] A.\n' +
        '--- Parte 2 (p2.mp4) ---\n1 [0:02–0:06] B.\n2 [0:08–0:13] C.' +
        '\n\n' +
        guiaRoteiro('Roteiro aqui'),
    )
    expect(txt.endsWith('\n\nO roteiro:\nRoteiro aqui')).toBe(true)
  })
})

describe('decupar (resposta em streaming)', () => {
  afterEach(() => vi.unstubAllGlobals())
  const segs = [trecho(0, 0, 2, 'Oi.')]
  const ctx = { fontes: [{ name: 'a.mp4', off: 0, dur: 2 }], idioma: 'PT-BR', falantes: 1, roteiro: '' }
  const responder = (status: number, corpo: string, tipo = 'application/x-ndjson') =>
    vi.stubGlobal('fetch', vi.fn(async () => new Response(corpo, { status, headers: { 'content-type': tipo } })))
  const JSON_OK = JSON.stringify({ titulo: 'T', blocos: [], cortes: [{ trecho: 0, motivo: 'vício' }], avisos: [], comparacao: [] })

  it('junta os pedaços, descarta o texto quando o modelo reserva recomeça e devolve o JSON', async () => {
    const linhas = [{ t: '{"lixo":' }, { reinicia: true }, { t: JSON_OK.slice(0, 20) }, { t: JSON_OK.slice(20) }, { fim: 'end_turn' }]
    responder(200, linhas.map((l) => JSON.stringify(l)).join('\n') + '\n')
    const progresso: number[] = []
    const r = await decupar(segs, ctx, (p) => progresso.push(p))
    expect(r.cortes).toEqual([{ trecho: 0, motivo: 'vício' }])
    expect(progresso.length).toBeGreaterThan(0)
    const [url, init] = (fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]
    expect(url).toBe('https://exemplo.supabase.co/functions/v1/decupar')
    expect(JSON.parse(String(init.body)).pedido).toContain('0 [--–0:02] Oi.')
  })

  it('sem chave: SemChave', async () => {
    responder(503, JSON.stringify({ erro: 'sem chave', codigo: 'sem_chave' }), 'application/json')
    await expect(decupar(segs, ctx, () => {})).rejects.toBeInstanceOf(SemChave)
  })

  it('erro no meio do streaming e conexão que cai antes do fim', async () => {
    responder(200, JSON.stringify({ t: '{' }) + '\n' + JSON.stringify({ erro: 'A conta da Anthropic está sem créditos.' }) + '\n')
    await expect(decupar(segs, ctx, () => {})).rejects.toThrow('sem créditos')
    responder(200, JSON.stringify({ t: '{' }) + '\n')
    await expect(decupar(segs, ctx, () => {})).rejects.toThrow('caiu antes do fim')
    responder(200, JSON.stringify({ t: '{' }) + '\n' + JSON.stringify({ fim: 'max_tokens' }) + '\n')
    await expect(decupar(segs, ctx, () => {})).rejects.toThrow('longa demais')
  })
})

describe('comparacaoExemplo', () => {
  const dito = (id: number, text: string): Trecho => ({ ...trecho(id, id * 3, id * 3 + 3, text), words: text.split(' ').map((t) => ({ t, s: 0, e: 0 })) }) as Trecho
  const segs = [dito(0, 'Olá, pessoal, hoje eu apresento a nossa loja.'), dito(1, 'O preço começa em dez reais.')]
  it('um texto: a fala que não aparece e a que mudou', () => {
    const c = comparacaoExemplo(segs, 'Olá, pessoal, hoje eu apresento a nossa loja. O preço começa em vinte reais. A entrega é feita no mesmo dia.')
    expect(c.map((x) => [x.tipo, x.trecho, x.gravado])).toEqual([
      ['diverge', 1, 'dez'],
      ['faltou', 1, ''],
    ])
  })
  it('só os tópicos: cada um é procurado em todas as falas', () => {
    const ts = ['Loja', 'Preços e descontos', 'Entrega']
    const c = comparacaoExemplo(segs, '- Loja\n- Preços e descontos\n- Entrega')
    expect(parecerTopicos(ts, c).topicos.map((x) => x.st)).toEqual(['falou', 'parte', 'faltou'])
    expect(c.find((x) => x.tipo === 'diverge')).toMatchObject({ trecho: 1, gravado: 'preço' })
  })
})

describe('decupagemExemplo', () => {
  it('última tomada vale, hesitação cortada, muleta avisada, blocos nos trechos mantidos', () => {
    const segs = [
      trecho(0, 0, 3, 'Primeiro, vamos separar o material e conferir as medidas.'),
      trecho(1, 3, 6, 'Então, é, primeiro, vamos separar o material e conferir as medidas.'),
      trecho(2, 6, 8, 'Tipo assim, né, deixa eu ver.'),
      trecho(3, 8, 12, 'Então, agora vamos para a montagem.'),
      trecho(4, 12, 15, 'No fim, guardamos as ferramentas.'),
    ]
    const d = decupagemExemplo(segs)
    expect(d.cortes).toEqual([
      { trecho: 0, motivo: 'tomada descartada' },
      { trecho: 2, motivo: 'vício' },
    ])
    expect(d.avisos).toEqual([
      { trecho: 1, texto: 'Cortar "Então," do início.' },
      { trecho: 3, texto: 'Cortar "Então," do início.' },
    ])
    expect(d.blocos.length).toBeGreaterThanOrEqual(1)
    expect(d.blocos[0].primeiro_trecho).toBe(1)
    expect(d.blocos.every((b) => ![0, 2].includes(b.primeiro_trecho))).toBe(true)
  })
})
