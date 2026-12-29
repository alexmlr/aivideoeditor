// Num vídeo que a Zivo IA já editou, o que muda nos motions quando a pessoa mexe no plano, e quanto custa.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlanoEdicao } from '../core/edicaoIA'
import type { Motion } from '../core/motion'
import type { ItemRoteiro } from '../core/tipos'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { useEditor } = await import('./store')
const { ajustesDe, conferirFeito, useEdicao } = await import('./editarTudo')
const { contaDoVideo, opcoesEdicao, planoBase } = await import('./catalogoIA')

const fala = (uid: number) => ({ type: 'row', uid, start: uid * 6, end: uid * 6 + 5, cut: false, t: 'uma fala do vídeo', words: [] }) as unknown as ItemRoteiro
const mo = (tpl: Motion['tpl'], n: number) => Array.from({ length: n }, (_, i) => ({ id: tpl + i, tpl, srcT: 6 + i * 12, dur: 3, campos: {}, kit: 'painel' }) as unknown as Motion)
/** O vídeo de 4 minutos, com 40 falas e os motions pedidos. */
const video = (motions: Motion[]) => useEditor.setState({ items: Array.from({ length: 40 }, (_, i) => fala(i)), fontes: [{ id: 1, name: 'aula.mp4', size: 1, off: 0, dur: 240, ok: true, fps: 30 }], motions } as never)
let base: PlanoEdicao
const com = (m: Partial<PlanoEdicao['motions']>): PlanoEdicao => ({ ...base, motions: { ...base.motions, usar: true, doModelo: false, quanto: 'medida', impacto: false, ...m } })
const muda = (de: Partial<PlanoEdicao['motions']>, para: Partial<PlanoEdicao['motions']>) => {
  useEdicao.setState({ feito: com(de) })
  const a = ajustesDe(com(para))
  expect(a.map((x) => x.k)).toEqual(['motions'])
  return { txt: a[0].txt, paga: a[0].custo.max > 0, max: a[0].custo.max }
}
beforeEach(() => {
  video(mo('tt', 12))
  base = planoBase(opcoesEdicao(), contaDoVideo([]))
})

describe('os momentos de impacto', () => {
  it('entram sem refazer os outros motions, e por menos que o pedido inteiro', () => {
    const entram = muda({}, { impacto: true })
    expect(entram).toMatchObject({ txt: 'Mais 5 momentos de impacto', paga: true })
    video([])
    expect(entram.max).toBeLessThan(muda({ usar: false }, { impacto: true }).max)
  })
  it('saem de graça', () => {
    video([...mo('tt', 12), ...mo('xq', 5)])
    expect(muda({ impacto: true }, {})).toMatchObject({ txt: 'Saem os momentos de impacto', paga: false })
    expect(muda({ impacto: true }, { quanto: 'poucos' })).toMatchObject({ txt: 'Ficam cerca de 5, sem os de impacto', paga: false })
  })
  it('junto com a quantidade dos outros', () => {
    expect(muda({}, { quanto: 'muitos', impacto: true })).toMatchObject({ txt: 'Mais 13, 5 de impacto', paga: true })
    expect(muda({}, { quanto: 'poucos', impacto: true })).toMatchObject({ txt: 'Mais 5 momentos de impacto, e ficam cerca de 5 dos outros', paga: true })
    video([...mo('tt', 12), ...mo('xq', 5)])
    expect(muda({ impacto: true }, { quanto: 'muitos' })).toMatchObject({ txt: 'Mais 8, sem os momentos de impacto', paga: true })
  })
  it('com todos os que cabem já no vídeo, não há o que pagar', () => {
    video([...mo('tt', 12), ...mo('xq', 5)])
    expect(muda({}, { impacto: true })).toMatchObject({ txt: 'O vídeo já tem os que cabem nele', paga: false })
  })
})

it('sem mudar os motions, nada muda; e o que a pessoa apagou à mão sai do plano', () => {
  useEdicao.setState({ feito: com({ impacto: true }) })
  expect(ajustesDe(com({ impacto: true }))).toEqual([])
  // (nenhum dos motions do vídeo foi a edição que pôs)
  conferirFeito()
  expect(useEdicao.getState().feito!.motions.usar).toBe(false)
})
