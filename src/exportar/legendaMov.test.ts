import { describe, expect, it } from 'vitest'
import type { ItemRoteiro } from '../core/tipos'
import { planejarLegenda, type JanelaMotion } from '../editor/legendaDesenho'
import { ESTILOS_LEG, LEG_PADRAO, type CfgLeg } from '../editor/legendas'
import { apagarLegendas, legendasAntigas, nomeLegenda, pesoEstimado } from './legendaMov'

const fala = (s: string) => {
  const words = s.split(' ').map((t, k) => ({ t, s: 0.5 + k * 0.4, e: 0.9 + k * 0.4 }))
  return [{ type: 'row', uid: 1, t: s, cut: false, start: 0.5, end: words[words.length - 1].e, words }] as unknown as ItemRoteiro[]
}
const planejar = (o: Partial<CfgLeg> = {}, x: { s?: string; dur?: number; W?: number; H?: number; motions?: JanelaMotion[] } = {}) => {
  const dur = x.dur ?? 6
  return planejarLegenda({ items: fala(x.s ?? 'quem fala bem vende mais'), cfg: { ...LEG_PADRAO, on: true, estilo: 'destaque', ...o }, W: x.W ?? 1920, H: x.H ?? 1080, ranges: [{ s: 0, e: dur, he: false, acc: 0 }], edDur: dur, motions: x.motions ?? [] })
}

describe('o nome do arquivo', () => {
  it('a mesma legenda tem sempre o mesmo nome', async () => {
    const a = nomeLegenda(await planejar())
    expect(a).toMatch(/^legendas_[a-z0-9]+\.mov$/)
    expect(nomeLegenda(await planejar())).toBe(a)
    // (ligada ou desligada na prévia não muda o desenho)
    expect(nomeLegenda(await planejar({ on: false }))).toBe(a)
  })
  it('qualquer coisa que muda o vídeo muda o nome', async () => {
    const motions = [{ de: 0, ate: 3, caixa: { x0: 20, x1: 80, y0: 70, y1: 95 } }]
    const ps = await Promise.all([
      planejar(), planejar({ estilo: 'pop' }), planejar({ cor: '#ff0000' }), planejar({ ac: '#00ff00' }), planejar({ tam: 120 }), planejar({ y: 40 }), planejar({ x: 30 }), planejar({ fonte: 'montserrat' }), planejar({ peso: 500 }), planejar({ caixa: true }),
      planejar({}, { s: 'quem fala bem vende muito' }), planejar({}, { dur: 7 }), planejar({}, { W: 1080, H: 1920 }), planejar({}, { motions }),
    ])
    const nomes = ps.map(nomeLegenda)
    expect(new Set(nomes).size).toBe(nomes.length)
  })
})

describe('o tamanho estimado', () => {
  const vazio = (n: number) => n * 68 * 15 * 30
  it('sem texto, é só o quadro transparente repetido', async () => {
    const p = await planejar({}, { s: '…' })
    expect(pesoEstimado({ ...p, passos: [{ q: 0, b: -1, i: -1, t0: 0 }] })).toBe(vazio(p.n))
  })
  it('cresce com a duração, com a letra e com o brilho do estilo', async () => {
    const [a, longo, grande] = (await Promise.all([planejar(), planejar({}, { dur: 60 }), planejar({ tam: 150 })])).map(pesoEstimado)
    expect(longo).toBeGreaterThan(a + vazio(1500))
    expect(grande).toBeGreaterThan(a)
    const por = new Map(await Promise.all(ESTILOS_LEG.map(async (e) => [e.id, pesoEstimado(await planejar({ estilo: e.id }))] as const)))
    expect(Math.max(...por.values())).toBe(por.get('neon'))
    for (const v of por.values()) expect(Number.isFinite(v) && v > vazio(170)).toBe(true)
  })
})

/** Uma pasta de mentira, só com a subpasta legendas. */
function pasta(nomes: Record<string, number>) {
  const sub = {
    async *values() {
      for (const [name, size] of Object.entries(nomes)) yield { kind: 'file', name, getFile: async () => ({ name, size }) }
    },
    removeEntry: async (n: string) => void delete nomes[n],
  }
  return { getDirectoryHandle: async (n: string) => (n === 'legendas' ? sub : Promise.reject(new Error('não existe'))) } as unknown as FileSystemDirectoryHandle
}
describe('as versões anteriores', () => {
  it('só as que o app gravou, menos a de agora', async () => {
    const h = pasta({ 'legendas_a1b2.mov': 900, 'legendas_c3d4.mov': 1000, 'legendas_atual.mov': 5, 'legendas_cliente final.mov': 7, 'outro.mov': 9, 'legendas_a1b2.srt': 2 })
    expect(await legendasAntigas(h, ['legendas_atual.mov'])).toEqual({ nomes: ['legendas_a1b2.mov', 'legendas_c3d4.mov'], bytes: 1900 })
    expect(await legendasAntigas(pasta({ 'legendas_atual.mov': 5 }), ['legendas_atual.mov'])).toBeNull()
  })
  it('apaga só o que é do app', async () => {
    const nomes = { 'legendas_a1b2.mov': 900, 'outro.mov': 9 }
    await apagarLegendas(pasta(nomes), ['legendas_a1b2.mov', 'outro.mov', '../fora.mov'])
    expect(Object.keys(nomes)).toEqual(['outro.mov'])
  })
})
