// O que ainda está em andamento no vídeo aberto: a pessoa é avisada antes de sair dele.
import { beforeEach, expect, it, vi } from 'vitest'

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })
const { emAndamento, largarAndamento } = await import('./emAndamento')
const { useEditor } = await import('./store')
const { useExporta } = await import('./exportaEstado')
const { useEdicao } = await import('./editarTudo')
const { useGeracaoIA, useRegenerar } = await import('./geracaoIA')
const { useIntroIA } = await import('./iaIntro')
const { useInsIA } = await import('./insercaoIA')
const { useLegIA } = await import('./legendasIA')
const { useMotion } = await import('./motionEstado')
const { useDublar } = await import('./dublagem')
const { useTelaIA } = await import('./telaIA')
const { useClipes } = await import('./clipes')
const { usePublicar } = await import('./publicar')
const { useMiniaturas } = await import('./miniatura')
const { useVozIA } = await import('./vozIA')
const { usePalavraIA } = await import('./palavraIA')
const { useSonsIA } = await import('./sonsIA')

beforeEach(() => {
  useEditor.getState().limpar()
  expect(emAndamento()).toBe('')
})
const indo = (set: () => void, volta: () => void, qual: string) => {
  set()
  expect(emAndamento()).toBe(qual)
  volta()
  expect(emAndamento()).toBe('')
}

it('a exportação, até ela terminar (ou dar erro)', () => {
  const prog = (pct: number) => useExporta.setState({ prog: { txt: '', pct, passo: '' }, erro: '' })
  indo(() => prog(0.4), () => prog(1), 'exportar')
  indo(() => prog(0.4), () => useExporta.setState({ erro: 'Sem espaço' }), 'exportar')
  useExporta.setState({ prog: null, erro: '' })
})

it('a edição do vídeo todo; quem sai assim mesmo não deixa ela gastando', () => {
  useEdicao.setState({ rodando: true, parando: false })
  expect(emAndamento()).toBe('editar')
  largarAndamento()
  expect(useEdicao.getState().parando).toBe(true)
  useEdicao.setState({ rodando: false, parando: false })
})

it('a decupagem, mas não a leitura do vídeo (ela não custa nada)', () => {
  const proc = { estados: ['ok', 'run', '', ''] as never, pct: [100, 20, 0, 0], msgs: [] }
  useEditor.getState().set({ proc, enviado: false })
  expect(emAndamento()).toBe('')
  indo(() => useEditor.getState().set({ enviado: true }), () => useEditor.getState().set({ proc: { ...proc, estados: ['ok', 'ok', 'ok', 'ok'] as never } }), 'decupar')
})

it.each<[string, () => void, () => void]>([
  ['mídias', () => useGeracaoIA.setState({ ocupado: true }), () => useGeracaoIA.setState({ ocupado: false })],
  ['o plano das mídias', () => useGeracaoIA.setState({ planejando: true }), () => useGeracaoIA.setState({ planejando: false })],
  ['uma mídia de novo', () => useRegenerar.setState({ indo: { a: 0.2 } }), () => useRegenerar.setState({ indo: {} })],
  ['o momento das mídias', () => useInsIA.setState({ enviando: true }), () => useInsIA.setState({ enviando: false })],
  ['motions', () => useMotion.setState({ ocupado: true }), () => useMotion.setState({ ocupado: false })],
  ['a abertura', () => useIntroIA.setState({ indo: { lado: 'abre', fundo: false, pct: 0 } }), () => useIntroIA.setState({ indo: null })],
  ['as ideias de abertura', () => useIntroIA.setState({ pensando: { pct: 0 } as never }), () => useIntroIA.setState({ pensando: null })],
  ['as legendas', () => useLegIA.setState({ indo: { fn: 'quebrar', pct: 0 } }), () => useLegIA.setState({ indo: null })],
  ['a dublagem', () => useDublar.setState({ indo: { pct: 0, txt: '' } }), () => useDublar.setState({ indo: null })],
  ['os textos da tela', () => useTelaIA.setState({ indo: { voz: false, novos: [], txt: '', pcts: {} } }), () => useTelaIA.setState({ indo: null })],
  ['os vídeos curtos', () => useClipes.setState({ indo: 0 }), () => useClipes.setState({ indo: null })],
  ['os textos para publicar', () => usePublicar.setState({ indo: 0 }), () => usePublicar.setState({ indo: null })],
  ['a miniatura', () => useMiniaturas.setState({ indo: { como: 'ia', pct: 0 } }), () => useMiniaturas.setState({ indo: null })],
  ['a voz', () => useVozIA.setState({ fase: 'enviando' }), () => useVozIA.setState({ fase: '' })],
  ['uma palavra', () => usePalavraIA.setState({ fase: 'gravando' }), () => usePalavraIA.setState({ fase: '' })],
  ['um som', () => useSonsIA.setState({ criando: 'trilha' }), () => useSonsIA.setState({ criando: '' })],
])('a IA criando %s', (_, set, volta) => indo(set, volta, 'ia'))
