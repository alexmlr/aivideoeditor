// "Pedir por texto" (Tratamento de áudio): o que vai para o servidor, a leitura da resposta e a volta aos ajustes de antes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ajustesPadrao, eqDe } from '../core/audio/ajustes'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { lerAjuste, pedirAjuste, useAjusteIA, voltarAjuste } = await import('./ajusteIA')
const { useEditor } = await import('./store')
const { useVoz } = await import('./vozEstado')

const RESPOSTA = {
  ajustes: { ruido: 70, eco: 20, nivel: 40, eq: [{ f: 120, g: 2 }, { f: 350, g: 0 }, { f: 3200, g: 1 }, { f: 9000, g: 0 }], alvo: -16, centro: false, teto: -1.5 },
  explicacao: 'Tirei o ventilador e deixei a voz mais cheia.',
  nao_deu: '',
  separar_voz: false,
}

describe('leitura da resposta', () => {
  it('confere os ajustes e separa a explicação', () => {
    const r = lerAjuste({ ...RESPOSTA, separar_voz: true, nao_deu: ' Não tira a música. ' })!
    expect(r.receita).toMatchObject({ ruido: 70, eco: 20, nivel: 40, zumbido: 0, alvo: -16 })
    expect(r.resposta).toEqual({ explicacao: RESPOSTA.explicacao, naoDeu: 'Não tira a música.', separarVoz: true })
  })
  it('sem ajustes, não vale', () => {
    expect(lerAjuste(null)).toBeNull()
    expect(lerAjuste({ explicacao: 'oi' })).toBeNull()
  })
})

describe('pedir ajuste', () => {
  const analise = { partes: [], falas: {}, voz: -28, limpeza: 20, variacao: 2, ronco: -30, sibilo: -10, eco: 0.2, estouros: 0, zumbido: -99, brilho: -10, pops: 0 }
  beforeEach(() => {
    useEditor.setState((s) => ({ token: s.token + 1, audio: { ...ajustesPadrao(), eq: eqDe([1, 0, 0, 0]) } }))
    useVoz.setState({ analise: analise as never, volume: null, fase: 'pronto', original: true })
  })
  afterEach(() => vi.unstubAllGlobals())
  const responder = (status: number, corpo: object) => {
    const f = vi.fn(async (_url: string, _o: RequestInit) => new Response(JSON.stringify(corpo), { status }))
    vi.stubGlobal('fetch', f)
    return f
  }

  it('manda só texto e medidas, aplica a resposta e volta atrás', async () => {
    const f = responder(200, RESPOSTA)
    const antes = useEditor.getState().audio
    await pedirAjuste('  Tem um ventilador no fundo  ')
    const [url, o] = f.mock.calls[0]
    expect(url).toBe('https://exemplo.supabase.co/functions/v1/ajustar-audio')
    const corpo = JSON.parse(String(o.body))
    expect(corpo.pedido).toBe('Tem um ventilador no fundo')
    expect(corpo.lufs).toEqual({ gravacao: -28, agora: null })
    expect(corpo.gravacao.length).toBeGreaterThan(5)
    expect(corpo.agora).toMatchObject({ ruido: 0, ia: false })
    expect(corpo.sugerido.ruido).toBeGreaterThan(0)
    expect(useEditor.getState().audio).toMatchObject({ ruido: 70, alvo: -16, ligado: true, estilo: 'meu' })
    expect(useVoz.getState().original).toBe(false)
    expect(useAjusteIA.getState()).toMatchObject({ fase: '', resposta: { explicacao: RESPOSTA.explicacao } })
    voltarAjuste()
    expect(useEditor.getState().audio).toBe(antes)
    expect(useAjusteIA.getState().resposta).toBeNull()
  })
  it('sem nada para mudar, mostra a resposta e não mexe em nada', async () => {
    const antes = useEditor.getState().audio
    const { eq, alvo, centro } = antes
    responder(200, { ajustes: { eq, alvo, centro, teto: -1.5 }, explicacao: '', nao_deu: 'Aqui eu só cuido do som da voz.', separar_voz: false })
    await pedirAjuste('qual é a capital da França?')
    expect(useEditor.getState().audio).toBe(antes)
    expect(useAjusteIA.getState()).toMatchObject({ fase: '', pct: 0, antes: null, dado: null, resposta: { explicacao: '', naoDeu: 'Aqui eu só cuido do som da voz.' } })
  })
  it('com erro do servidor, os ajustes ficam como estavam', async () => {
    responder(502, { erro: 'A IA está ocupada.' })
    const antes = useEditor.getState().audio
    await pedirAjuste('mais grave')
    expect(useEditor.getState().audio).toBe(antes)
    expect(useAjusteIA.getState()).toMatchObject({ fase: 'erro', erro: 'A IA está ocupada.', pct: 0 })
  })
  it('pedido vazio não chama o servidor', async () => {
    const f = responder(200, RESPOSTA)
    await pedirAjuste('   ')
    expect(f).not.toHaveBeenCalled()
  })
})
