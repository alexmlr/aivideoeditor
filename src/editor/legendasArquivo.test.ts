// O nome dos arquivos de legenda: o mesmo que a exportação usa, para o player achar a legenda ao lado do vídeo.
import { describe, expect, it, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { useEditor } = await import('./store')
const { nomeLegenda, textoDaLegenda } = await import('./legendasArquivo')
const { useTraducoes } = await import('./legendasIdiomas')

describe('a legenda em arquivo', () => {
  it('leva o nome do vídeo; a traduzida, o idioma; a da voz dublada acompanha o vídeo dublado', () => {
    useEditor.setState({ fontes: [{ id: 1, name: 'aula 1.MP4', size: 1, off: 0, dur: 10 } as never] })
    expect(nomeLegenda('srt')).toBe('aula 1_legenda.srt')
    expect(nomeLegenda('vtt', 'es')).toBe('aula 1_legenda_es.vtt')
    expect(nomeLegenda('srt', 'es', true)).toBe('aula 1_editado_es.srt')
  })
  it('uma tradução que ainda não existe não derruba o arquivo', () => {
    useTraducoes.setState({ lista: [] })
    useEditor.setState({ items: [], vinhetas: [] })
    expect(typeof textoDaLegenda('srt', 'fr')).toBe('string')
  })
})
